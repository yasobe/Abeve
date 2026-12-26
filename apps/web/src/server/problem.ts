import 'server-only';
import { AuthProblemError } from '@repo/shared';

const SENTENCES = {
  wrong_code: 'הקוד לא נכון, או שפג תוקפו.',
  too_many_attempts: 'יותר מדי ניסיונות. אפשר לנסות שוב בעוד כמה דקות.',
  offline: 'השרת לא זמין כרגע. אפשר לנסות שוב.',
  unknown: 'משהו השתבש. אפשר לנסות שוב.',
};

export function explain(error: unknown): string {
  const problem = error instanceof AuthProblemError ? error.problem : 'unknown';
  if (problem === 'unknown') console.error('An action failed', error);
  return SENTENCES[problem];
}
