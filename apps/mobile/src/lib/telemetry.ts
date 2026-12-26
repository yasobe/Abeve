import { reportProblem, startTelemetry } from '@repo/shared';
import { randomUUID } from 'expo-crypto';
import { config, telemetryConfig } from './env';
import { onUncaughtError } from './platform';
import { services } from './services';
import { storage } from './storage';

const DEVICE_KEY = 'usage-device';

startTelemetry({
  appEnv: config.appEnv,
  area: 'app',
  config: telemetryConfig,
  loadSwitches: services.loadTelemetrySwitches,
  newId: randomUUID,
  deviceId: {
    get: async () => {
      const saved = await storage.getItem(DEVICE_KEY);
      if (saved !== null) return saved;
      const created = randomUUID();
      await storage.setItem(DEVICE_KEY, created);
      return created;
    },
    forget: () => storage.removeItem(DEVICE_KEY),
  },
});

onUncaughtError((error) => {
  reportProblem('Something in the app failed, and nobody handled it', error);
});
