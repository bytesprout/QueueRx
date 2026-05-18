import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  JWT_SECRET: z.string().min(8).default('change_me'),
  JWT_REFRESH_SECRET: z.string().min(8).default('change_me_refresh'),
});

export const env = envSchema.parse(process.env);
