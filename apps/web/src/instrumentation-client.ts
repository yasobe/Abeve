import { z } from 'zod';

// In a browser zod tries if it may build code from text, which the policy of the page forbids. Nothing
// breaks, but every visit would look like an attack that was blocked. It has to be before the first schema
// is built, and Next.js runs this file before everything else.
z.config({ jitless: true });
