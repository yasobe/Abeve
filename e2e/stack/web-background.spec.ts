import { createHmac, randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import {
  API_URL,
  asOwner,
  callApi,
  mailCount,
  newEmail,
  setting,
  signInByApi,
  type ApiUser,
} from './local';

const SITE = 'http://localhost:3200';
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

async function runJobs(secret = setting('CRON_SECRET')) {
  return fetch(`${SITE}/api/jobs/run`, {
    method: 'POST',
    headers: { authorization: `Bearer ${secret}` },
  });
}
const enqueue = (kind: string, payload: object, userId: string, key: string = randomUUID()) =>
  asOwner('select public.enqueue_job($1, $2, $3, $4)', [kind, payload, key, userId]);
const jobsLike = (key: string) =>
  asOwner('select status, attempts from private.jobs where idempotency_key like $1', [key]);

const upload = (user: ApiUser, path: string, body: Buffer, type: string) =>
  fetch(`${API_URL}/storage/v1/object/user-files/${path}`, {
    method: 'POST',
    headers: {
      apikey: setting('STACK_PUBLISHABLE_KEY'),
      authorization: `Bearer ${user.token}`,
      'content-type': type,
    },
    body: new Uint8Array(body),
  });
const download = (path: string, token?: string) =>
  fetch(`${API_URL}/storage/v1/object/${token === undefined ? 'public/' : ''}user-files/${path}`, {
    headers: {
      apikey: setting('STACK_PUBLISHABLE_KEY'),
      ...(token !== undefined && { authorization: `Bearer ${token}` }),
    },
  });

test('several workers at once send every mail exactly once', async () => {
  const email = newEmail();
  const user = await signInByApi(email);
  const before = await mailCount(email);
  for (let i = 0; i < 12; i++) await enqueue('email.send', { template: 'welcome' }, user.id);

  const answers = await Promise.all([runJobs(), runJobs(), runJobs(), runJobs()]);
  expect(answers.map(({ status }) => status)).toEqual([200, 200, 200, 200]);
  await expect.poll(() => mailCount(email)).toBe(before + 12);
  await runJobs();
  expect(await mailCount(email)).toBe(before + 12);
});

test('nobody runs the jobs without the secret', async () => {
  expect((await runJobs('wrong')).status).toBe(401);
  expect((await fetch(`${SITE}/api/jobs/run`)).status).toBe(405);
});

test('a notification reaches a phone only while the person is signed in there', async () => {
  const user = await signInByApi();
  const token = randomUUID();
  const register = {
    method: 'POST',
    token: user.token,
    body: {
      device_installation_id: randomUUID(),
      device_platform: 'ios',
      device_push_token: `ExponentPushToken[${token}]`,
    },
  };
  expect((await callApi('/rest/v1/rpc/register_device', register)).status).toBe(204);
  // LOCAL SUBSTITUTE: the local provider shows notifications in the mailbox.
  const phone = `ExponentPushToken${token}@push.example.com`;

  await enqueue('push.send', { title: 'Hello', body: 'First' }, user.id);
  await runJobs();
  await expect.poll(() => mailCount(phone)).toBe(1);

  await callApi('/auth/v1/logout?scope=local', { method: 'POST', token: user.token });
  await enqueue('push.send', { title: 'Hello', body: 'Second' }, user.id);
  await runJobs();
  expect(await mailCount(phone)).toBe(1);
});

test('files are limited by type, size and owner, and leave with the account', async () => {
  const [alice, bob] = [await signInByApi(), await signInByApi()];
  const photo = `${bob.id}/photo.png`;
  expect((await upload(bob, photo, PNG, 'image/png')).status).toBe(200);

  const refused = async (answer: Promise<Response>) => {
    expect((await answer).status).toBeGreaterThanOrEqual(400);
  };
  await refused(upload(bob, `${bob.id}/page.html`, Buffer.from('<p>'), 'text/html'));
  await refused(upload(bob, `${bob.id}/big.png`, Buffer.alloc(5 * 1024 * 1024 + 1), 'image/png'));
  await refused(upload(bob, photo, PNG, 'image/png'));
  await refused(upload(alice, `${bob.id}/planted.png`, PNG, 'image/png'));
  await refused(download(photo, alice.token));
  await refused(download(photo));
  await callApi(`/storage/v1/object/user-files/${photo}`, { method: 'DELETE', token: alice.token });
  expect((await download(photo, bob.token)).status).toBe(200);

  // The check would read the picture above instead of this one.
  await refused(upload(bob, `${bob.id}/photo.png%3Fx`, Buffer.from('<p>'), 'image/png'));

  // A page that says it is a picture gets in, and is removed when its content is checked.
  const disguised = `${bob.id}/disguised.png`;
  expect((await upload(bob, disguised, Buffer.from('<script>'), 'image/png')).status).toBe(200);
  await runJobs();
  await refused(download(disguised, bob.token));
  expect((await download(photo, bob.token)).status).toBe(200);

  await callApi('/rest/v1/rpc/delete_my_account', { method: 'POST', token: bob.token });
  await runJobs();
  expect(
    await asOwner('select name from storage.objects where name like $1', [`${bob.id}/%`]),
  ).toEqual([]);
});

test('nobody stores more than the limit, also with many uploads at once and without the app', async () => {
  const user = await signInByApi();
  const fill = (from: number, to: number, size: number) =>
    asOwner(
      `insert into storage.objects (bucket_id, name, metadata)
       select 'user-files', $1 || '/' || n || '.png', jsonb_build_object('size', $4::bigint)
       from generate_series($2::int, $3::int) n`,
      [user.id, from, to, size],
    );
  const stored = async () =>
    (await callApi('/rest/v1/rpc/my_file_use', { method: 'POST', token: user.token })).body;

  await fill(1, 98, 1);
  const answers = await Promise.all(
    Array.from({ length: 6 }, (_, n) =>
      upload(user, `${user.id}/together-${n}.png`, PNG, 'image/png'),
    ),
  );
  expect(answers.filter(({ ok }) => ok)).toHaveLength(2);
  expect(await stored()).toEqual({ files: 100, bytes: 98 + 2 * PNG.byteLength });
  const refused = await upload(user, `${user.id}/one-more.png`, PNG, 'image/png');
  expect(refused.status).toBeGreaterThanOrEqual(400);
  expect(await refused.json()).toMatchObject({ statusCode: '403' });

  // The size is known only after the content arrived. A file that has no room does not stay.
  const other = await signInByApi();
  await asOwner(
    `insert into storage.objects (bucket_id, name, metadata)
     values ('user-files', $1 || '/large.png', jsonb_build_object('size', 100 * 1024 * 1024 - 10))`,
    [other.id],
  );
  const path = `${other.id}/no-room.png`;
  expect((await upload(other, path, PNG, 'image/png')).status).toBeGreaterThanOrEqual(400);
  expect(await asOwner('select 1 from storage.objects where name = $1', [path])).toEqual([]);
  expect((await upload(other, path, PNG.subarray(0, 10), 'image/png')).status).toBe(200);
  // The rows above have no content, so there is nothing to check in them, and they must not stay.
  await asOwner(`delete from private.jobs where kind = 'files.check' and user_id = any ($1)`, [
    [user.id, other.id],
  ]);
  for (const { token } of [user, other]) {
    await callApi('/rest/v1/rpc/delete_my_account', { method: 'POST', token });
  }
  await runJobs();
  expect(
    await asOwner(`select 1 from storage.objects where split_part(name, '/', 1) = any ($1)`, [
      [user.id, other.id],
    ]),
  ).toEqual([]);
});

test('requests that arrive together do not pass the limits of a person', async () => {
  const user = await signInByApi();
  const own = async (table: 'items' | 'devices') =>
    ((await callApi(`/rest/v1/${table}?select=id`, { token: user.token })).body as unknown[])
      .length;
  const together = (path: string, body: (n: number) => object) =>
    Promise.all(
      Array.from({ length: 12 }, (_, n) =>
        callApi(path, { method: 'POST', token: user.token, body: body(n) }),
      ),
    );

  await asOwner(
    `insert into public.items (owner_id, title) select $1, 'Item ' || n from generate_series(1, 997) n`,
    [user.id],
  );
  const items = await together('/rest/v1/items', (n) => ({ title: `Together ${n}` }));
  expect(items.filter(({ status }) => status === 201)).toHaveLength(3);
  const refused = items.filter(({ status }) => status === 403);
  expect(refused).toHaveLength(9);
  expect(refused[0]?.body).toMatchObject({ message: 'too many items' });
  // Also what an app that is already installed asks for: the whole list, with nothing left out.
  expect(await own('items')).toBe(1000);

  await asOwner(
    `insert into public.devices (user_id, installation_id, platform)
     select $1, gen_random_uuid(), 'ios' from generate_series(1, 17)`,
    [user.id],
  );
  const devices = await together('/rest/v1/devices', () => ({
    installation_id: randomUUID(),
    platform: 'ios',
  }));
  expect(devices.filter(({ status }) => status === 201)).toHaveLength(3);
  expect(await own('devices')).toBe(20);
  // A phone that registers takes a place, so all of them are accepted and the limit still holds.
  const phones = await together('/rest/v1/rpc/register_device', (n) => ({
    device_installation_id: randomUUID(),
    device_platform: 'ios',
    device_push_token: `ExponentPushToken[${user.id}-${n}]`,
  }));
  expect(phones.map(({ status }) => status)).toEqual(phones.map(() => 204));
  expect(await own('devices')).toBe(20);
  await callApi('/rest/v1/rpc/delete_my_account', { method: 'POST', token: user.token });
});

test('a signed upload link does not go around the checks', async () => {
  const user = await signInByApi();
  const path = `${user.id}/link.png`;
  const makeLink = (headers: Record<string, string>) =>
    fetch(`${API_URL}/storage/v1/object/upload/sign/user-files/${path}`, {
      method: 'POST',
      headers: { 'x-upsert': 'true', 'content-type': 'application/json', ...headers },
      body: '{}',
    });
  const asUser = {
    apikey: setting('STACK_PUBLISHABLE_KEY'),
    authorization: `Bearer ${user.token}`,
  };
  expect((await makeLink(asUser)).status).toBeGreaterThanOrEqual(400);
  const metadata = { bucketName: 'user-files', objectName: path, contentType: 'image/png' };
  const resumable = await fetch(`${API_URL}/storage/v1/upload/resumable`, {
    method: 'POST',
    headers: {
      ...asUser,
      'tus-resumable': '1.0.0',
      'upload-length': String(PNG.length),
      'upload-metadata': Object.entries(metadata)
        .map(([key, value]) => `${key} ${Buffer.from(value).toString('base64')}`)
        .join(','),
    },
  });
  expect(resumable.status).toBe(403);

  // The server itself may make a link. What arrives through it is checked every time.
  const made = await makeLink({ apikey: setting('SUPABASE_SECRET_KEY') });
  expect(made.status).toBe(200);
  const { url } = (await made.json()) as { url: string };
  const send = async (body: Buffer) => {
    const answer = await fetch(`${API_URL}/storage/v1${url}`, {
      method: 'PUT',
      headers: { apikey: setting('STACK_PUBLISHABLE_KEY'), 'content-type': 'image/png' },
      body: new Uint8Array(body),
    });
    expect(answer.status).toBe(200);
    await runJobs();
  };
  await send(PNG);
  expect((await download(path, user.token)).status).toBe(200);
  await send(Buffer.from('<script>alert(1)</script>'));
  expect((await download(path, user.token)).status).toBeGreaterThanOrEqual(400);

  await callApi('/rest/v1/rpc/delete_my_account', { method: 'POST', token: user.token });
  await runJobs();
  await send(PNG);
  expect(await asOwner('select name from storage.objects where name = $1', [path])).toEqual([]);
});

test('a signed event is accepted once, even when it arrives five times together', async () => {
  const id = `msg_${randomUUID()}`;
  const send = (body: string, signedBody = body) => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const key = Buffer.from(setting('WEBHOOK_SECRET_EXAMPLE').slice(6), 'base64');
    const signature = createHmac('sha256', key).update(`${id}.${timestamp}.${signedBody}`);
    return fetch(`${SITE}/api/webhooks/example`, {
      method: 'POST',
      headers: {
        'webhook-id': id,
        'webhook-timestamp': timestamp,
        'webhook-signature': `v1,${signature.digest('base64')}`,
      },
      body,
    });
  };
  const body = JSON.stringify({ type: 'item.created' });
  expect((await send('{"type":"item.deleted"}', body)).status).toBe(401);
  expect(await jobsLike(`webhook:example:${id}`)).toEqual([]);

  const answers = await Promise.all(Array.from({ length: 5 }, () => send(body)));
  expect(answers.map(({ status }) => status)).toEqual([200, 200, 200, 200, 200]);
  const results = await Promise.all(
    answers.map(async (answer) => ((await answer.json()) as { duplicate: boolean }).duplicate),
  );
  expect(results.filter((isDuplicate) => !isDuplicate)).toHaveLength(1);
  await runJobs();
  expect(await jobsLike(`webhook:example:${id}`)).toEqual([{ status: 'done', attempts: 1 }]);
});
