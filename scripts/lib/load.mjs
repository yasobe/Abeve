// The logic of the load test: tokens, measuring, and what counts as too slow.
import { createHmac } from 'node:crypto';

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** A sign-in token for the throwaway API server, which knows only the secret of this run. */
export function signToken(claims, secret) {
  const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}`;
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

export function percentile(times, percent) {
  const sorted = [...times].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil((percent / 100) * sorted.length) - 1)] ?? NaN;
}

/** Many people at once, each one asks again as soon as the last answer arrived. */
export async function measure({ people, seconds, ask }) {
  const times = [];
  const failures = [];
  const until = performance.now() + seconds * 1000;
  await Promise.all(
    Array.from({ length: people }, async (_, person) => {
      for (let turn = 0; performance.now() < until; turn++) {
        const started = performance.now();
        const problem = await ask(person, turn).catch((error) => String(error));
        times.push(performance.now() - started);
        if (problem) failures.push(problem);
      }
    }),
  );
  return {
    requests: times.length,
    perSecond: Math.round(times.length / seconds),
    middle: Math.round(percentile(times, 50)),
    slow: Math.round(percentile(times, 95)),
    failures,
  };
}

export function findSlow(name, { slow, requests, failures }, limit) {
  const problems = [];
  // A few answers say nothing about the slowest ones.
  if (requests < 20) problems.push(`${name}: only ${requests} requests, too few to judge`);
  if (failures.length > 0) {
    problems.push(`${name}: ${failures.length} of ${requests} failed. The first: ${failures[0]}`);
  }
  if (!(slow <= limit)) problems.push(`${name}: 95% took up to ${slow} ms, the limit is ${limit}`);
  return problems;
}
