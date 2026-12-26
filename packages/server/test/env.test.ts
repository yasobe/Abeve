import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { loadServerConfig } from '../src/env';

const supabase = { url: 'https://project.supabase.co', publishableKey: 'sb_publishable_x' };
const secret = `sb_secret_${randomBytes(12).toString('hex')}`;
const env = { SUPABASE_SECRET_KEY: secret, CRON_SECRET: randomBytes(32).toString('hex') };
const load = (
  extra: Record<string, string> = {},
  appEnv: 'development' | 'production' = 'production',
) => loadServerConfig({ ...env, ...extra }, { appEnv, supabase });

describe('the settings of the server', () => {
  it('turn the background services off when there is no secret key', () => {
    expect(loadServerConfig({}, { appEnv: 'production', supabase })).toBeNull();
    expect(loadServerConfig(env, { appEnv: 'development', supabase: null })).toBeNull();
  });

  it('use the local mailbox in development, and send nothing elsewhere until a provider is chosen', () => {
    expect(load({}, 'development')).toMatchObject({
      email: { provider: 'local' },
      push: { provider: 'local' },
    });
    expect(load()).toMatchObject({ email: null, push: null, webhookSecrets: {} });
  });

  it('accept real providers', () => {
    const values = { RESEND_API_KEY: 'key', EMAIL_FROM: 'app@example.com' };
    expect(load({ EMAIL_PROVIDER: 'resend', PUSH_PROVIDER: 'expo', ...values })).toMatchObject({
      email: { provider: 'resend', apiKey: 'key', from: 'app@example.com' },
      push: { provider: 'expo', accessToken: null },
    });
  });

  it('keep what was given, without the spaces around it', () => {
    const webhook = `whsec_${randomBytes(24).toString('base64')}`;
    const values = { WEBHOOK_SECRET_EXAMPLE: ` ${webhook} `, EXPO_ACCESS_TOKEN: 'token' };
    expect(load({ ...values, PUSH_PROVIDER: 'expo' })).toEqual({
      supabase: { url: supabase.url, secretKey: secret },
      cronSecret: env.CRON_SECRET,
      webhookSecrets: { example: webhook },
      email: null,
      push: { provider: 'expo', accessToken: 'token' },
      localMailUrl: 'http://127.0.0.1:54324',
    });
    expect(load({ LOCAL_MAIL_URL: 'http://localhost:1025' })?.localMailUrl).toBe(
      'http://localhost:1025',
    );
    const shortest = 'x'.repeat(32);
    expect(load({ CRON_SECRET: shortest })?.cronSecret).toBe(shortest);
    expect(load({ EMAIL_PROVIDER: 'off', PUSH_PROVIDER: 'off' }, 'development')).toMatchObject({
      ...{ email: null, push: null },
    });
  });

  it('report every problem at once', () => {
    expect(() => load({ CRON_SECRET: 'x'.repeat(31), EMAIL_PROVIDER: 'other' })).toThrow(
      /\n- CRON_SECRET must have at least 32 characters\n- EMAIL_PROVIDER must be resend or off$/,
    );
  });

  it.each([
    [{ SUPABASE_SECRET_KEY: 'sb_publishable_x' }, 'SUPABASE_SECRET_KEY'],
    [{ CRON_SECRET: 'short' }, 'CRON_SECRET'],
    [{ WEBHOOK_SECRET_EXAMPLE: 'whsec_short' }, 'WEBHOOK_SECRET_EXAMPLE'],
    [{ EMAIL_PROVIDER: 'local' }, 'EMAIL_PROVIDER=local'],
    [{ PUSH_PROVIDER: 'local' }, 'PUSH_PROVIDER=local'],
    [{ EMAIL_PROVIDER: 'resend' }, 'RESEND_API_KEY is missing'],
    [{ EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 'key' }, 'EMAIL_FROM is missing'],
    [{ PUSH_PROVIDER: 'other' }, 'PUSH_PROVIDER must be expo or off'],
    [{ WEBHOOK_SECRET_EXAMPLE: `x whsec_${'A'.repeat(32)}` }, 'must be whsec_ and at least'],
    [{ WEBHOOK_SECRET_EXAMPLE: `whsec_${'A'.repeat(32)} x` }, 'must be whsec_ and at least'],
    [{ WEBHOOK_SECRET_EXAMPLE: `whsec_${'A'.repeat(32)}===` }, 'must be whsec_ and at least'],
    [{ LOCAL_MAIL_URL: 'x http://127.0.0.1:1' }, 'LOCAL_MAIL_URL must point to this computer'],
    [{ LOCAL_MAIL_URL: 'http://127.0.0.1:1.example.com' }, 'LOCAL_MAIL_URL'],
    [{ LOCAL_MAIL_URL: 'https://mail.example.com' }, 'LOCAL_MAIL_URL'],
  ])('refuse a wrong value without printing it: %j', (extra, problem) => {
    expect(() => load(extra)).toThrow(problem);
    expect(() => load({ ...extra, CRON_SECRET: 'short-secret' })).not.toThrow('short-secret');
  });
});
