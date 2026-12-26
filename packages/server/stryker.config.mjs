import { mutationConfig } from '../../scripts/lib/mutation.mjs';

export default mutationConfig([
  'src/background.ts',
  'src/deliveries.ts',
  'src/email.ts',
  'src/env.ts',
  'src/files.ts',
  'src/jobs.ts',
  'src/push.ts',
  'src/send.ts',
  'src/signature.ts',
]);
