import { describe, expect, it } from 'vitest';
import { appLockKey, LOCK_AFTER_MS, shouldLock, unlockResultOf } from './app-lock';

describe('coming back to the app', () => {
  const left = 1_000_000;
  it.each([
    ['at once', 0, false],
    ['just before the time is over', LOCK_AFTER_MS - 1, false],
    ['when the time is over', LOCK_AFTER_MS, true],
    ['a day later', 86_400_000, true],
    // Moving the clock of the phone back must not keep the app open.
    ['with a clock that was moved back', -1, true],
  ])('%s', (_when, passed, expected) => {
    expect(shouldLock(left, left + passed)).toBe(expected);
  });

  it('changes nothing for a person who never left', () => {
    expect(shouldLock(null, left)).toBe(false);
  });
});

describe('the answer of the phone', () => {
  it('opens only after a success', () => {
    expect(unlockResultOf({ success: true })).toBe('unlocked');
  });

  it.each([
    ['user_cancel', 'cancelled'],
    ['app_cancel', 'cancelled'],
    ['system_cancel', 'cancelled'],
    ['not_enrolled', 'unavailable'],
    ['not_available', 'unavailable'],
    ['passcode_not_set', 'unavailable'],
    ['missing_usage_description', 'unavailable'],
    ['authentication_failed', 'failed'],
    ['lockout', 'failed'],
    ['timeout', 'failed'],
    ['user_fallback', 'failed'],
    // Phones also answer with texts that nobody listed.
    ['unknown: -1000, something', 'failed'],
    ['', 'failed'],
  ])('%s is %s', (error, expected) => {
    expect(unlockResultOf({ success: false, error })).toBe(expected);
  });
});

it('is kept for each account by itself', () => {
  expect(appLockKey('a')).not.toBe(appLockKey('b'));
});
