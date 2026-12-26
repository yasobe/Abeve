import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadTelemetryConfig, type TelemetryConfig } from './config';
import { describeProblem, scrubText } from './scrub';
import { createTelemetry, type TelemetryOptions } from './telemetry';

// Made here and not written down, so the check for secrets in the repository stays strict.
const WORD = 'hunter2';
const TOKEN = ['eyJ', '.eyJ', '.sig'].map((start) => start + WORD.repeat(4)).join('');
const key = (prefix: string) => `${prefix}_${WORD}${WORD}`;

describe('what is removed before anything leaves', () => {
  it.each([
    ['an address', 'No user dana.levi+x@example.co.il here', 'dana'],
    ['an encoded address in a path', 'GET https://a.co/u/dana%40example.com failed', 'dana'],
    ['a token', `invalid ${TOKEN}`, WORD],
    ['a token in a header', 'Authorization: Bearer abc.def-123', 'abc'],
    ['a server key', `key ${key('sb_secret')} refused`, WORD],
    ['a mail key', `key ${key('re')} refused`, WORD],
    ['a named secret', `password=${WORD} refused`, WORD],
    ['a named secret in JSON', `{"token": "${WORD}"}`, WORD],
    ['a secret with a longer name', `client_secret=${WORD}`, WORD],
    ['another token', `refresh_token=${WORD} expired`, WORD],
    ['a name in one word', `accessToken: ${WORD}`, WORD],
    ['a sign-in code', 'code: 12345678', '12345678'],
    ['a password in a link', `postgres://me:${WORD}@db.example.com/x`, WORD],
    ['a push address', 'ExponentPushToken[abcDEF] is gone', 'abcDEF'],
    ['a network address', 'refused 192.168.10.20', '192.168'],
    ['a long network address', 'refused 2001:db8:85a3::8a2e:370:7334', '8a2e'],
    ['the id of a person', 'user 11111111-2222-4333-8444-555555555555 is gone', '2222'],
    ['a phone number', 'sent to +972 50-123-4567', '123'],
    ['what the database repeats', 'Key (title)=(my private note) already exists', 'private'],
    ['a quoted text', 'invalid input "my private note"', 'private'],
    ['a quoted text with one mark', "Cannot read 'my private note'", 'private'],
    ['Hebrew', 'Could not save דנה לוי', 'דנה'],
    ['the name on a computer', 'at /Users/dana/app/file.ts:3:5', 'dana'],
    ['a long random value', `value ${'a1b2'.repeat(10)}`, 'a1b2'],
  ])('%s', (_name, text, secret) => {
    const result = scrubText(text);
    expect(result).not.toContain(secret);
    expect(result).toMatch(/\[/);
  });

  it('leaves nothing of what comes after the address of a page', () => {
    const text = 'GET https://a.co/u?name=dana&x=1#dana failed';
    expect(scrubText(text)).toBe('GET https://a.co/u failed');
  });

  it('leaves what is needed to find the problem', () => {
    const stack =
      "TypeError: Cannot read properties of undefined (reading 'id')\n    at save (app/src/item.ts:12:5)";
    expect(scrubText(stack)).toBe(stack);
  });

  it('cuts a huge text without leaving a part of a secret', () => {
    const result = scrubText(`${'word '.repeat(798)}${TOKEN}`);
    expect(result.length).toBeLessThan(4100);
    expect(result).not.toContain('eyJ');
  });

  it('stays fast on a text that was built to be slow', () => {
    const started = performance.now();
    for (const part of ['a', '1', '1.', 'a:', '"', "'", '@', 'eyJ', '1 ', 'a-', '/home/']) {
      scrubText(part.repeat(4000));
    }
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it('reads an error, its cause and nothing else', () => {
    const cause = { message: 'Key (email)=(a@b.co)', code: '23505', details: 'private' };
    const [first, second] = describeProblem(new Error('Could not save', { cause }));
    expect(first).toMatchObject({ type: 'Error', message: 'Could not save' });
    expect(second?.message).toContain('23505');
    expect(JSON.stringify([first, second])).not.toMatch(/private|a@b/);
    const loop: { message: string; cause?: unknown } = { message: 'loop' };
    loop.cause = loop;
    expect(describeProblem(loop)).toHaveLength(3);
    for (const odd of [null, undefined, 5, {}, []]) {
      expect(describeProblem(odd)[0]?.message).toBe('unknown');
    }
  });
});

describe('the addresses of the services', () => {
  const DSN = 'https://abc123@o1.ingest.de.sentry.io/456';
  it('come from the environment', () => {
    expect(loadTelemetryConfig({ sentryDsn: DSN, posthogKey: 'phc_abc' }, 'X_')).toEqual({
      sentry: { key: 'abc123', url: 'https://o1.ingest.de.sentry.io/api/456/envelope/' },
      posthogKey: 'phc_abc',
    });
  });
  it.each([undefined, '', ' '])('may be empty: %j', (empty) => {
    const config = loadTelemetryConfig({ sentryDsn: empty, posthogKey: empty }, 'X_');
    expect(config).toEqual({ sentry: null, posthogKey: null });
  });
  it.each([
    { sentryDsn: 'https://abc@evil.example.com/1', posthogKey: '' },
    { sentryDsn: 'https://abc@sentry.io.example.com/1', posthogKey: '' },
    { sentryDsn: 'http://abc@o1.sentry.io/1', posthogKey: '' },
    { sentryDsn: '', posthogKey: 'phx_other' },
  ])('stop the start when they are wrong, without showing them: %j', (raw) => {
    expect(() => loadTelemetryConfig(raw, 'X_')).toThrow(/^Invalid environment variables:\n- X_/);
    expect(() => loadTelemetryConfig(raw, 'X_')).not.toThrow(/evil|other/);
  });
});

describe('sending', () => {
  const CONNECTED: TelemetryConfig = {
    sentry: { url: 'https://o1.sentry.io/api/1/envelope/', key: 'k' },
    posthogKey: 'phc_abc',
  };
  const ON = { problems: true, usage: true };
  const send = vi.fn<typeof fetch>();
  const info = vi.fn();
  let device: string | null = null;
  let work: Promise<void>[] = [];
  const deviceId = {
    get: () => Promise.resolve((device ??= 'device-1')),
    forget: () => {
      device = null;
      return Promise.resolve();
    },
  };
  const create = (options: Partial<TelemetryOptions> = {}) =>
    createTelemetry({
      appEnv: 'production',
      area: 'app',
      config: CONNECTED,
      deviceId,
      send,
      loadSwitches: () => Promise.resolve(ON),
      newId: () => '11111111-2222-4333-8444-555555555555',
      keepAlive: (one) => work.push(one),
      ...options,
    });
  const settle = () => Promise.all(work);
  const sent = () => {
    const [url, init] = send.mock.calls[0] ?? [];
    const text = (value: unknown) => (typeof value === 'string' ? value : '');
    return { url: text(url), body: text(init?.body) };
  };

  beforeEach(() => {
    device = null;
    work = [];
    send.mockReset();
    send.mockImplementation(() => Promise.resolve(new Response('{}')));
    vi.spyOn(console, 'info').mockImplementation(info.mockReset());
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const PERSONAL = new Error('No user dana@example.com');

  it('sends a problem to Sentry, without personal data', async () => {
    create().reportProblem('Could not save', PERSONAL);
    await settle();
    expect(sent().url).toContain('https://o1.sentry.io/api/1/envelope/?sentry_version=7');
    const [, , event] = sent()
      .body.split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(event).toMatchObject({ transaction: 'Could not save', environment: 'production' });
    expect(event).toMatchObject({ sdk: { settings: { infer_ip: 'never' } } });
    expect(event).not.toHaveProperty('user');
    expect(sent().body).toContain('No user [email]');
    expect(sent().body).not.toContain('dana');
  });

  it.each<[string, Partial<TelemetryOptions>]>([
    [
      'the switch is off',
      { loadSwitches: () => Promise.resolve({ problems: false, usage: false }) },
    ],
    ['no service is connected', { config: { sentry: null, posthogKey: null } }],
  ])('sends nothing when %s', async (_name, options) => {
    for (const appEnv of ['development', 'production'] as const) {
      const telemetry = create({ ...options, appEnv });
      telemetry.setUsageConsent(true);
      telemetry.reportProblem('Could not save', PERSONAL);
      telemetry.trackUsage({ name: 'item_created' });
    }
    await settle();
    expect(send).not.toHaveBeenCalled();
    // The local substitute shows both, and only in development. Also there without personal data.
    const lines = info.mock.calls.flat().map(String);
    expect(lines).toHaveLength(2);
    expect(lines.every((line) => line.startsWith('LOCAL SUBSTITUTE'))).toBe(true);
    expect(lines.join('')).not.toContain('dana');
  });

  it('sends the same problem once an hour, and not without end', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const telemetry = create();
    for (let i = 0; i < 5; i++) telemetry.reportProblem('Same', new Error('same'));
    await settle();
    expect(send).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 100; i++) telemetry.reportProblem('Other', new Error(`kind ${i}`));
    await settle();
    expect(send).toHaveBeenCalledTimes(30);
    vi.setSystemTime(Date.now() + 61 * 60_000);
    telemetry.reportProblem('Same', new Error('same'));
    await settle();
    expect(send).toHaveBeenCalledTimes(31);
  });

  it('never fails, and never reports that a report failed', async () => {
    send.mockRejectedValueOnce(new Error('offline'));
    send.mockResolvedValueOnce(new Response('', { status: 429 }));
    const telemetry = create();
    telemetry.reportProblem('One', new Error('one'));
    telemetry.reportProblem('Two', new Error('two'));
    await expect(settle()).resolves.toBeDefined();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('measures nothing before the person agreed', async () => {
    create().trackUsage({ name: 'item_created' });
    await settle();
    expect(send).not.toHaveBeenCalled();
    expect(device).toBeNull();
  });

  it('measures after the person agreed, without saying who it is', async () => {
    const telemetry = create();
    telemetry.setUsageConsent(true);
    telemetry.trackUsage({ name: 'screen_opened', screen: '/settings' });
    await settle();
    expect(sent().url).toBe('https://eu.i.posthog.com/i/v0/e/');
    expect(JSON.parse(sent().body)).toEqual({
      api_key: 'phc_abc',
      event: 'screen_opened',
      distinct_id: 'device-1',
      properties: {
        screen: '/settings',
        app_env: 'production',
        $process_person_profile: false,
        $geoip_disable: true,
      },
    });
  });

  it('stops when the person takes it back, and forgets the device', async () => {
    const telemetry = create();
    telemetry.setUsageConsent(true);
    telemetry.trackUsage({ name: 'item_created' });
    await settle();
    telemetry.setUsageConsent(false);
    telemetry.trackUsage({ name: 'item_created' });
    await settle();
    expect(send).toHaveBeenCalledTimes(1);
    expect(device).toBeNull();
  });

  it('does not send what was waiting when the person took it back', async () => {
    let answer: (switches: typeof ON) => void = () => undefined;
    const telemetry = create({
      loadSwitches: () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    });
    telemetry.setUsageConsent(true);
    telemetry.trackUsage({ name: 'item_created' });
    telemetry.setUsageConsent(false);
    answer(ON);
    await settle();
    expect(send).not.toHaveBeenCalled();
    expect(device).toBeNull();
  });

  it('refuses a value that is not on the list', async () => {
    const telemetry = create();
    telemetry.setUsageConsent(true);
    telemetry.trackUsage({ name: 'item_created', title: 'private' } as never);
    telemetry.trackUsage({ name: 'screen_opened', screen: '/users/dana' } as never);
    await settle();
    expect(send).not.toHaveBeenCalled();
  });
});
