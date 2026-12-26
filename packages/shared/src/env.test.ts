import { describe, expect, it } from 'vitest';
import { loadConfig, type RawEnv } from './env';

const URL_OK = 'https://example.supabase.co';
const KEY_OK = 'sb_publishable_example';

function load(raw: Partial<RawEnv>) {
  return loadConfig(
    { appEnv: undefined, supabaseUrl: undefined, supabasePublishableKey: undefined, ...raw },
    'TEST_',
  );
}

describe('loadConfig', () => {
  it('allows development without a server', () => {
    expect(load({ appEnv: 'development' })).toEqual({ appEnv: 'development', supabase: null });
  });

  it('runs the demo without a server', () => {
    expect(load({ appEnv: 'demo' })).toEqual({ appEnv: 'demo', supabase: null });
  });

  it.each([{ supabaseUrl: URL_OK }, { supabasePublishableKey: KEY_OK }])(
    'refuses a demo that knows a server: %j',
    (values) => {
      expect(() => load({ appEnv: 'demo', ...values })).toThrow('must be empty in demo');
    },
  );

  it('treats empty values from the example file as not set', () => {
    const config = load({ appEnv: 'development', supabaseUrl: '', supabasePublishableKey: ' ' });
    expect(config.supabase).toBeNull();
  });

  it('accepts a complete production configuration', () => {
    expect(
      load({ appEnv: 'production', supabaseUrl: URL_OK, supabasePublishableKey: KEY_OK }),
    ).toEqual({ appEnv: 'production', supabase: { url: URL_OK, publishableKey: KEY_OK } });
  });

  it.each(['staging', 'production'])('requires a server in %s', (appEnv) => {
    expect(() => load({ appEnv })).toThrow(/TEST_SUPABASE_URL is missing[\s\S]*KEY is missing/);
  });

  it.each([undefined, '', 'prod'])('rejects the environment name %j', (appEnv) => {
    expect(() => load({ appEnv })).toThrow(
      'TEST_APP_ENV must be one of: development, demo, staging, production',
    );
  });

  it('checks an unknown environment like production', () => {
    expect(() =>
      load({ supabaseUrl: 'http://example.supabase.co', supabasePublishableKey: KEY_OK }),
    ).toThrow('must use https in production');
  });

  it.each(['http://127.0.0.1:54321', ' http://192.168.1.5:54321 '])(
    'accepts %j in development, without the spaces',
    (supabaseUrl) => {
      const config = load({
        ...{ appEnv: 'development', supabaseUrl, supabasePublishableKey: ` ${KEY_OK} ` },
      });
      expect(config.supabase).toEqual({ url: supabaseUrl.trim(), publishableKey: KEY_OK });
    },
  );

  it('rejects a half-configured server in development', () => {
    expect(() => load({ appEnv: 'development', supabaseUrl: URL_OK })).toThrow('KEY is missing');
    expect(() => load({ appEnv: 'development', supabasePublishableKey: KEY_OK })).toThrow(
      'URL is missing',
    );
  });

  it.each([
    ['http://example.supabase.co', 'must use https'],
    ['https://localhost:54321', 'must not point to this computer'],
    ['http://127.0.0.1:54321', 'must not point to this computer'],
    ['https://[::1]:54321', 'must not point to this computer'],
    ['ftp://example.supabase.co', 'must be an http(s) URL'],
    ['not a url', 'is not a valid URL'],
  ])('rejects %s in production', (supabaseUrl, message) => {
    expect(() =>
      load({ appEnv: 'production', supabaseUrl, supabasePublishableKey: KEY_OK }),
    ).toThrow(message);
  });

  it('rejects a secret key and does not print it', () => {
    const secret = ['sb', 'secret', 'do_not_print'].join('_');
    let message = '';
    try {
      load({ appEnv: 'production', supabaseUrl: URL_OK, supabasePublishableKey: secret });
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain('must start with sb_publishable_');
    expect(message).not.toContain('do_not_print');
  });
});
