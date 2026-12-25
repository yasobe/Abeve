// The single list of secret formats. Used by the Claude hook, the git hook and `pnpm verify`.

const FORMATS = [
  ['private key', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----/],
  ['Supabase secret key', /\bsb_secret_[A-Za-z0-9_-]{8,}/],
  ['Supabase access token', /\bsbp_[A-Za-z0-9]{20,}/],
  ['GitHub token', /\b(?:gh[oprsu]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/],
  ['AWS access key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['Google API key', /\bAIza[A-Za-z0-9_-]{35}/],
  ['Stripe secret key', /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{10,}/],
  ['Anthropic or OpenAI key', /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}/],
  ['Resend key', /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}/],
  ['Sentry token', /\bsntry[su]_[A-Za-z0-9_=+/-]{20,}/],
  ['PostHog personal key', /\bphx_[A-Za-z0-9]{20,}/],
  ['Slack token', /\bxox[abeoprs]-[A-Za-z0-9-]{10,}/],
  ['npm token', /\bnpm_[A-Za-z0-9]{36}/],
];

const JWT = /\beyJ[A-Za-z0-9_-]{8,}\.(eyJ[A-Za-z0-9_-]{8,})\.[A-Za-z0-9_-]{8,}/g;
const DATABASE_URL = /\bpostgres(?:ql)?:\/\/[^\s:/@]+:([^\s@/]+)@([^\s:/?'"`]+)/g;
const ASSIGNMENT =
  /(?:secret|token|passw(?:or)?d|api_?key|private_?key|auth_?key)[A-Za-z0-9_]*["']?\s*[:=]\s*(["'`]?)([A-Za-z0-9_+/=.~-]{20,})\1/gi;

// People choose shorter passwords than the keys that services create.
const PASSWORD = /passw(?:or)?d["']?\s*[:=]\s*(["'`]?)([\w+/=.~!@#$%^&*-]{12,})\1/gi;

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', 'db', 'host.docker.internal']);

/** Legacy Supabase "anon" keys are public by design. Every other token is treated as a secret. */
function isPublicJwt(payload) {
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString()).role === 'anon';
  } catch {
    return false;
  }
}

function looksRandom(value, minimumVariety = 12) {
  if (/^(?:sb_publishable_|process\.env|import\.meta)/.test(value)) return false;
  // Code that reads a value, such as `form.field2`.
  if (/^[a-z_$][\w$]*(?:\.[a-z_$][\w$]*)+$/i.test(value)) return false;
  return /[0-9]/.test(value) && /[a-z]/i.test(value) && new Set(value).size >= minimumVariety;
}

/** Returns what was found and on which line. Never returns the secret itself. */
export function findSecrets(text) {
  const found = [];
  text.split('\n').forEach((line, index) => {
    const report = (kind) => found.push({ kind, line: index + 1 });
    for (const [kind, pattern] of FORMATS) if (pattern.test(line)) report(kind);
    for (const [, payload] of line.matchAll(JWT)) if (!isPublicJwt(payload)) report('signed token');
    for (const [, password, host] of line.matchAll(DATABASE_URL)) {
      const isPlaceholder = /^[[<${]/.test(password);
      if (!isPlaceholder && !LOCAL_HOSTS.has(host)) report('database password');
    }
    for (const [, , value] of line.matchAll(ASSIGNMENT)) {
      if (!value.startsWith('eyJ') && looksRandom(value)) report('hard-coded secret value');
    }
    for (const [, , value] of line.matchAll(PASSWORD)) {
      if (value.length < 20 && looksRandom(value, 8)) report('password');
    }
  });
  return found;
}

const SECRET_FILE =
  /^(?:\.env(?:\..+|[*?[{].*)?|.*\.(?:p8|p12|pem|key|jks|keystore|mobileprovision)|credentials\.json|google-services\.json|GoogleService-Info\.plist|\.netrc|\.npmrc|\.pgpass|id_(?:rsa|ed25519|ecdsa))$/;

/** Files that hold secrets. The committed .env.example files are safe to read. */
export function isSecretFile(path) {
  const name = path.split(/[\\/]/).at(-1) ?? '';
  return name !== '.env.example' && SECRET_FILE.test(name);
}
