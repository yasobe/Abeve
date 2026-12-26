/**
 * Removes personal data and secrets from a text before it leaves for another company. It is meant to
 * remove too much and not too little: a report that lost a word still says where the problem is.
 */
const RULES: readonly (readonly [RegExp, string])[] = [
  // Signed tokens, and the keys of the services we use.
  [/\beyJ[\w-]+(?:\.[\w-]+)*/g, '[token]'],
  [
    /\b(?:sb_(?:secret|publishable)|sbp|whsec|phc|phx|re|sk|pk|rk|gh[oprsu]|github_pat|sntry[su]|npm|xox[a-z])[_-][\w+/=-]{6,}/g,
    '[key]',
  ],
  [/ExponentPushToken\[[^\]]*\]/g, '[push address]'],
  [/\b(bearer|basic)\s+[\w.~+/=-]+/gi, '$1 [token]'],
  [
    /([\w-]{0,40}(?:password|passwd|secret|token|api[_-]?key|authorization|cookie|code))(["']?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;&)}]+)/gi,
    '$1$2[secret]',
  ],
  // Addresses: of a person, and what comes after ? or # in a link. A name before @ in a link is a password.
  [/[^\s"'<>()=:;,]+(?:@|%40)[^\s"'<>()=:;,/]+/gi, '[email]'],
  [/(\b[a-z][a-z\d+.-]*:\/\/[^\s?#"')]*)[?#][^\s"')]*/gi, '$1'],
  [/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[address]'],
  [/(?<![\w:])[\da-f]{0,4}(?::[\da-f]{0,4}){2,7}(?![\w:])/gi, '[address]'],
  [/\b[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\b/gi, '[id]'],
  // Postgres and JSON errors repeat what a person typed: `Key (email)=(...)`, `"..." is not valid`.
  [/=\([^)]*\)/g, '=([text])'],
  [/(["“”„«»`])[^"“”„«»`\n]*["“”„«»`]/g, '[text]'],
  [/'[^'\n]*[^\w$.'\n][^'\n]*'/g, '[text]'],
  // Hebrew is always something that a person wrote. Our own errors are in English.
  [/[\u0590-\u05ff][\u0590-\u05ff\s'"״׳-]*/g, '[text] '],
  // The name of the person on their own computer.
  [/([/\\](?:Users|home)[/\\])[^/\\\s:]+/g, '$1[name]'],
  // Phone and card numbers, and long random values.
  [/\+?\d[\d\s().-]{7,}\d/g, '[number]'],
  [/\b(?=[\w+/=-]*\d)(?=[\w+/=-]*[a-z])[\w+=-]{24,}\b/gi, '[key]'],
];

const MAX_LENGTH = 4000;

export function scrubText(text: string): string {
  // Cut first, so a huge text never keeps the phone busy. A secret that was cut in the middle is dropped.
  const short = text.length > MAX_LENGTH ? text.slice(0, MAX_LENGTH).replace(/\S*$/, '…') : text;
  return RULES.reduce((result, [pattern, instead]) => result.replace(pattern, instead), short);
}

export interface ProblemPart {
  type: string;
  message: string;
  stack: string | null;
}

/**
 * What may be told about an error: its kind, its message and where it happened, without personal data.
 * Other fields of an error are left out, because nobody knows what is in them.
 */
export function describeProblem(error: unknown): ProblemPart[] {
  const parts: ProblemPart[] = [];
  let current: unknown = error;
  while (parts.length < 3 && current !== undefined && current !== null) {
    const read = (name: string): string | null => {
      const value =
        typeof current === 'object' ? (current as Record<string, unknown>)[name] : undefined;
      return typeof value === 'string' && value !== '' ? value : null;
    };
    const code = read('code');
    const message = read('message') ?? (typeof current === 'string' ? current : 'unknown');
    const stack = read('stack');
    parts.push({
      type: scrubText(read('name') ?? 'Error'),
      message: scrubText(code === null ? message : `${message} (${code})`),
      stack: stack === null ? null : scrubText(stack),
    });
    current = typeof current === 'object' ? (current as { cause?: unknown }).cause : undefined;
  }
  return parts.length > 0 ? parts : [{ type: 'Error', message: 'unknown', stack: null }];
}
