import 'server-only';
import { createBackground, loadServerConfig, type Background } from '@repo/server';
import { config } from '@/env';

let background: Background | null | undefined;

/** `null` when the secret key is not set. Then the addresses below answer 404. */
export function getBackground(): Background | null {
  if (background === undefined) {
    const serverConfig = loadServerConfig(process.env, config);
    background = serverConfig && createBackground(serverConfig);
  }
  return background;
}
