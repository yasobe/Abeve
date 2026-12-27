import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Runs the real pages and actions, so removing the guard of any of them fails here.
const fetchSpy = vi.fn<typeof fetch>();

let jar: { name: string; value: string }[] = [];
vi.mock('next/headers', () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) => jar.find((cookie) => cookie.name === name),
      getAll: () => jar,
      set: () => undefined,
    }),
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const USER_ID = '66666666-6666-4666-8666-666666666666';
const props = {
  params: Promise.resolve({ id: USER_ID }),
  searchParams: Promise.resolve({}),
};
const PAGES = {
  home: async () => {
    const page = await import('../src/app/dashboard/page');
    return { open: () => page.default(), title: page.generateMetadata };
  },
  users: async () => {
    const page = await import('../src/app/dashboard/users/page');
    return { open: () => page.default(props), title: page.generateMetadata };
  },
  'one user': async () => {
    const page = await import('../src/app/dashboard/users/[id]/page');
    return { open: () => page.default(props), title: page.generateMetadata };
  },
  switches: async () => {
    const page = await import('../src/app/dashboard/switches/page');
    return { open: () => page.default(), title: page.generateMetadata };
  },
  log: async () => {
    const page = await import('../src/app/dashboard/log/page');
    return { open: () => page.default(props), title: page.generateMetadata };
  },
  jobs: async () => {
    const page = await import('../src/app/dashboard/jobs/page');
    return { open: () => page.default(props), title: page.generateMetadata };
  },
  project: async () => {
    const page = await import('../src/app/project/page');
    return { open: () => page.default(), title: page.generateMetadata };
  },
  stages: async () => {
    const page = await import('../src/app/project/stages/page');
    return { open: () => page.default(), title: page.generateMetadata };
  },
  tasks: async () => {
    const page = await import('../src/app/project/tasks/page');
    return { open: () => page.default(), title: page.generateMetadata };
  },
  control: async () => {
    const page = await import('../src/app/project/control/page');
    return { open: () => page.default(), title: page.generateMetadata };
  },
  design: async () => {
    const page = await import('../src/app/project/design/page');
    return { open: () => page.default(), title: page.generateMetadata };
  },
  lessons: async () => {
    const page = await import('../src/app/learn/page');
    return { open: () => page.default(), title: page.generateMetadata };
  },
  'one lesson': async () => {
    const page = await import('../src/app/learn/[lesson]/page');
    const lesson = { params: Promise.resolve({ lesson: 'app' }) };
    return { open: () => page.default(lesson), title: () => page.generateMetadata(lesson) };
  },
  map: async () => {
    const page = await import('../src/app/learn/map/page');
    return { open: () => page.default(), title: page.generateMetadata };
  },
  glossary: async () => {
    const page = await import('../src/app/learn/glossary/page');
    return { open: () => page.default(), title: page.generateMetadata };
  },
  practice: async () => {
    const page = await import('../src/app/learn/practice/page');
    return { open: () => page.default(), title: page.generateMetadata };
  },
};
const PAGE_LIST = Object.entries(PAGES);

const SEEN = { key: 'a', seenAt: '2026-01-02T03:04:05.123456+00:00' };
const ACTION_INPUTS = {
  setBlocked: { userId: USER_ID, blocked: true, reason: 'spam' },
  setSwitch: { ...SEEN, enabled: true },
  setSetting: { ...SEEN, typed: 'x' },
  retryJob: USER_ID,
  chooseLook: 'bold',
};
const ACTION_LIST = Object.entries(ACTION_INPUTS) as [keyof typeof ACTION_INPUTS, unknown][];
/** Every file with actions that need an admin, also one that is added later. */
const ACTION_FILES = import.meta.glob<Record<string, (input: unknown) => Promise<unknown>>>(
  '../src/app/{dashboard,project,learn}/**/actions.ts',
);
async function loadActions() {
  const files = await Promise.all(Object.values(ACTION_FILES).map((load) => load()));
  return files.flatMap((file) => Object.entries(file));
}
const NOT_FOUND = 'NEXT_HTTP_ERROR_FALLBACK;404';

beforeEach(() => {
  jar = [];
  fetchSpy.mockReset();
  vi.resetModules();
  vi.stubGlobal('fetch', fetchSpy);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_example');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe.each(['staging', 'production'])('without a session in %s', (appEnv) => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_APP_ENV', appEnv);
  });

  it.each(PAGE_LIST)('the page %s is not found', async (_name, load) => {
    const { open, title } = await load();
    await expect(open()).rejects.toThrow(NOT_FOUND);
    // A title would tell that the page exists.
    expect(await title()).toEqual({});
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each(ACTION_LIST)('the action %s is not found', async (name, input) => {
    const action = Object.fromEntries(await loadActions())[name];
    await expect(action?.(input)).rejects.toThrow(NOT_FOUND);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

it('every page that needs an admin is tested here', () => {
  const pages = import.meta.glob('../src/app/{dashboard,project,learn}/**/page.tsx');
  expect(PAGE_LIST).toHaveLength(Object.keys(pages).length);
});

it('every action that exists is tested here', async () => {
  vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'production');
  const names = (await loadActions()).map(([name]) => name);
  expect(names.sort()).toEqual(Object.keys(ACTION_INPUTS).sort());
});

describe('with a session', () => {
  const USER = {
    id: '55555555-5555-4555-8555-555555555555',
    aud: 'authenticated',
    email: 'a@b.co',
  };
  const answer = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'production');
    const session = {
      access_token: ['e30', 'e30', 'e30'].join('.'),
      refresh_token: 'r',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: USER,
    };
    const value = `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`;
    jar = [{ name: 'sb-example-auth-token', value }];
  });
  it.each([
    ['the person is not an admin', () => answer(false)],
    ['the answer is not a clear yes', () => answer('true')],
    ['the database refuses', () => answer({ message: 'permission denied' }, 403)],
  ])('everything stays closed when %s', async (_name, isAdmin) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fetchSpy.mockImplementation(() => Promise.resolve(isAdmin()));
    const actions = Object.fromEntries(await loadActions());
    const attempts = [
      ...PAGE_LIST.map(
        ([, load]) =>
          async () =>
            (await load()).open(),
      ),
      ...ACTION_LIST.map(
        ([name, input]) =>
          () =>
            actions[name]?.(input),
      ),
    ];
    for (const attempt of attempts) {
      fetchSpy.mockClear();
      await expect(attempt()).rejects.toThrow(NOT_FOUND);
      // Nothing was asked except who this is.
      expect(fetchSpy.mock.calls.map((_call, i) => requestedPath(i))).toEqual([
        '/rest/v1/rpc/is_admin',
      ]);
    }
  });

  it('no title tells someone who is not an admin that the page exists', async () => {
    fetchSpy.mockImplementation(() => Promise.resolve(answer(false)));
    for (const [name, load] of PAGE_LIST) {
      expect(await (await load()).title(), name).toEqual({});
    }
  });

  it('opens for an admin', async () => {
    fetchSpy.mockResolvedValueOnce(answer(true)).mockResolvedValueOnce(answer([]));
    const { open } = await PAGES.home();
    await expect(open()).resolves.toBeTruthy();
    expect(requestedPath(1)).toBe('/rest/v1/items');
  });

  it('opens the project site for an admin, and asks nothing else', async () => {
    fetchSpy.mockImplementation(() => Promise.resolve(answer(true)));
    for (const name of ['project', 'tasks', 'one lesson'] as const) {
      const { open, title } = await PAGES[name]();
      await expect(open()).resolves.toBeTruthy();
      expect(await title()).toHaveProperty('title');
    }
    expect(fetchSpy.mock.calls.every((_call, i) => requestedPath(i)?.endsWith('is_admin'))).toBe(
      true,
    );
  });

  it('refuses a value that does not fit, also from an admin', async () => {
    const { setBlocked, setSwitch, setSetting, retryJob } =
      await import('../src/app/dashboard/actions');
    fetchSpy.mockImplementation(() => Promise.resolve(answer(true)));
    const results = [
      await setBlocked({ userId: USER_ID, blocked: true, reason: 'free text' }),
      await setSwitch({ ...SEEN, enabled: 'yes' }),
      await setSetting({ ...SEEN, typed: 'x'.repeat(1001) }),
      await retryJob({ id: USER_ID }),
    ];
    expect(results).toEqual(results.map(() => ({ problem: 'problem.unknown' })));
    expect(fetchSpy.mock.calls.every((_call, i) => requestedPath(i)?.endsWith('is_admin'))).toBe(
      true,
    );
  });

  it.each([
    ['done', null],
    ['unchanged', 'dashboard.changed'],
    ['self', 'users.self'],
    ['admin', 'users.isAdmin'],
  ])('explains when the database answers %s', async (result, problem) => {
    const { setBlocked } = await import('../src/app/dashboard/actions');
    fetchSpy.mockResolvedValueOnce(answer(true)).mockResolvedValueOnce(answer(result));
    expect(await setBlocked(ACTION_INPUTS.setBlocked)).toEqual({ problem });
  });

  it('keeps the kind of a setting', async () => {
    const { setSetting } = await import('../src/app/dashboard/actions');
    const row = { key: 'a', value: 5, description: null, is_public: false };
    fetchSpy
      .mockResolvedValueOnce(answer(true))
      .mockResolvedValueOnce(answer([{ ...row, updated_at: SEEN.seenAt }]));
    expect(await setSetting({ ...SEEN, typed: 'words' })).toEqual({ problem: 'switches.badValue' });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  function requestedPath(call: number) {
    const [input] = fetchSpy.mock.calls[call] ?? [];
    return input === undefined
      ? null
      : new URL(input instanceof Request ? input.url : input).pathname;
  }
});
