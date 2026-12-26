import { z } from 'zod';

export const APP_ENVS = ['development', 'demo', 'staging', 'production'] as const;
const appEnvSchema = z.enum(APP_ENVS);

/** `demo` is a test version on the internet with sample data only. It never has a server. */
export type AppEnv = z.infer<typeof appEnvSchema>;

/** Values as read from the environment. Each app passes its own prefixed variables. */
export interface RawEnv {
  appEnv: string | undefined;
  supabaseUrl: string | undefined;
  supabasePublishableKey: string | undefined;
}

export interface AppConfig {
  appEnv: AppEnv;
  /** `null` means no server is configured: the app runs on temporary in-memory data. */
  supabase: { url: string; publishableKey: string } | null;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function urlProblem(value: string, appEnv: AppEnv): string | null {
  if (!URL.canParse(value)) return 'is not a valid URL';
  const url = new URL(value);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'must be an http(s) URL';
  if (appEnv === 'development') return null;
  if (LOCAL_HOSTS.has(url.hostname)) return `must not point to this computer in ${appEnv}`;
  return url.protocol === 'https:' ? null : `must use https in ${appEnv}`;
}

/**
 * Validates the environment once, at startup, and fails with every problem at the same time.
 * Messages name the variable but never print its value, so a misplaced secret is not logged.
 */
export function loadConfig(raw: RawEnv, prefix: string): AppConfig {
  const problems: string[] = [];
  // An empty line in a .env file means "not set".
  const url = raw.supabaseUrl?.trim() ?? '';
  const key = raw.supabasePublishableKey?.trim() ?? '';

  const parsed = appEnvSchema.safeParse(raw.appEnv);
  if (!parsed.success) {
    problems.push(`${prefix}APP_ENV must be one of: ${appEnvSchema.options.join(', ')}`);
  }
  // Treat an unknown environment as the strictest one.
  const appEnv = parsed.success ? parsed.data : 'production';

  if (appEnv === 'demo') {
    if (url !== '') problems.push(`${prefix}SUPABASE_URL must be empty in demo`);
    if (key !== '') problems.push(`${prefix}SUPABASE_PUBLISHABLE_KEY must be empty in demo`);
  }

  // A local app may run without a server. A deployed one may not, except the demo.
  const serverRequired =
    appEnv !== 'demo' && (appEnv !== 'development' || url !== '' || key !== '');
  if (serverRequired) {
    const problem = url === '' ? 'is missing' : urlProblem(url, appEnv);
    if (problem !== null) problems.push(`${prefix}SUPABASE_URL ${problem}`);
    if (key === '') {
      problems.push(`${prefix}SUPABASE_PUBLISHABLE_KEY is missing`);
    } else if (!key.startsWith('sb_publishable_')) {
      // Rejects sb_secret_ and legacy service_role keys, which would expose every row.
      problems.push(
        `${prefix}SUPABASE_PUBLISHABLE_KEY must start with sb_publishable_ (never use a secret key here)`,
      );
    }
  }

  if (problems.length > 0) {
    throw new Error(
      `Invalid environment variables:\n- ${problems.join('\n- ')}\nSee .env.example in the app folder.`,
    );
  }
  return { appEnv, supabase: serverRequired ? { url, publishableKey: key } : null };
}
