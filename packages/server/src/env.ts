import type { AppConfig } from '@repo/shared';

/** Values that only the server has. Never give them a NEXT_PUBLIC_ or EXPO_PUBLIC_ name. */
export interface ServerConfig {
  supabase: { url: string; secretKey: string };
  cronSecret: string;
  /** Who may send us events, and the secret of each one. */
  webhookSecrets: Record<string, string>;
  /** Both kinds of local substitutes write to a mailbox on this computer. */
  email: { provider: 'local' } | { provider: 'resend'; apiKey: string; from: string } | null;
  push: { provider: 'local' } | { provider: 'expo'; accessToken: string | null } | null;
  localMailUrl: string;
}

/** The sources that this app knows. Each one needs WEBHOOK_SECRET_<NAME>. */
const WEBHOOK_SOURCES = ['example'];

/**
 * Checks the values of the server and reports every problem at once, without printing a value.
 * `null` means the background services are off, because no secret key was set.
 */
export function loadServerConfig(
  env: Record<string, string | undefined>,
  { appEnv, supabase }: AppConfig,
): ServerConfig | null {
  const read = (name: string) => env[name]?.trim() ?? '';
  const secretKey = read('SUPABASE_SECRET_KEY');
  if (secretKey === '' || supabase === null) return null;

  const problems: string[] = [];
  if (!secretKey.startsWith('sb_secret_')) {
    problems.push('SUPABASE_SECRET_KEY must start with sb_secret_');
  }
  const cronSecret = read('CRON_SECRET');
  if (cronSecret.length < 32) problems.push('CRON_SECRET must have at least 32 characters');

  const webhookSecrets: Record<string, string> = {};
  for (const source of WEBHOOK_SOURCES) {
    const name = `WEBHOOK_SECRET_${source.toUpperCase()}`;
    const secret = read(name);
    if (secret === '') continue;
    if (/^whsec_[A-Za-z0-9+/]{32,}={0,2}$/.test(secret)) webhookSecrets[source] = secret;
    else problems.push(`${name} must be whsec_ and at least 24 bytes in base64`);
  }

  const isDevelopment = appEnv === 'development';
  // Outside development nothing is sent until a provider is chosen on purpose.
  const provider = (name: string, real: string) => {
    const value = read(name) || (isDevelopment ? 'local' : 'off');
    if (value === 'local' && !isDevelopment)
      problems.push(`${name}=local works in development only`);
    if (![real, 'local', 'off'].includes(value)) problems.push(`${name} must be ${real} or off`);
    return value;
  };
  let email: ServerConfig['email'] = null;
  const emailProvider = provider('EMAIL_PROVIDER', 'resend');
  if (emailProvider === 'local') email = { provider: 'local' };
  if (emailProvider === 'resend') {
    email = { provider: 'resend', apiKey: read('RESEND_API_KEY'), from: read('EMAIL_FROM') };
    if (email.apiKey === '') problems.push('RESEND_API_KEY is missing');
    if (email.from === '') problems.push('EMAIL_FROM is missing');
  }
  let push: ServerConfig['push'] = null;
  const pushProvider = provider('PUSH_PROVIDER', 'expo');
  if (pushProvider === 'local') push = { provider: 'local' };
  if (pushProvider === 'expo') {
    push = { provider: 'expo', accessToken: read('EXPO_ACCESS_TOKEN') || null };
  }
  const localMailUrl = read('LOCAL_MAIL_URL') || 'http://127.0.0.1:54324';
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(localMailUrl)) {
    problems.push('LOCAL_MAIL_URL must point to this computer');
  }

  if (problems.length > 0) {
    throw new Error(`Invalid environment variables of the server:\n- ${problems.join('\n- ')}`);
  }
  return {
    supabase: { url: supabase.url, secretKey },
    cronSecret,
    webhookSecrets,
    email,
    push,
    localMailUrl,
  };
}
