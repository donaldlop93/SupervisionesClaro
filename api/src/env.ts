import { z } from 'zod';

const optionalText = z
  .string()
  .optional()
  .transform((value) => (value?.trim() ? value.trim() : undefined));

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL requerido'),
  SUPABASE_URL: z.string().url('SUPABASE_URL debe ser una URL'),
  SUPABASE_ANON_KEY: z.string().min(1, 'SUPABASE_ANON_KEY requerido'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, 'SUPABASE_SERVICE_ROLE_KEY requerido'),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
  BOOTSTRAP_ADMIN_EMAIL: optionalText,
  BOOTSTRAP_ADMIN_PASSWORD: optionalText,
  BOOTSTRAP_ADMIN_NOMBRE: optionalText,
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const preparado: NodeJS.ProcessEnv = { ...source };

  if (!preparado.DATABASE_URL && preparado.POSTGRES_PASSWORD) {
    preparado.DATABASE_URL = `postgresql://postgres:${encodeURIComponent(preparado.POSTGRES_PASSWORD)}@localhost:5432/postgres`;
  }
  if (!preparado.SUPABASE_URL) preparado.SUPABASE_URL = 'http://localhost:8000';
  if (!preparado.SUPABASE_ANON_KEY) preparado.SUPABASE_ANON_KEY = preparado.ANON_KEY;
  if (!preparado.SUPABASE_SERVICE_ROLE_KEY) {
    preparado.SUPABASE_SERVICE_ROLE_KEY = preparado.SERVICE_ROLE_KEY;
  }

  const parsed = envSchema.safeParse(preparado);
  if (!parsed.success) {
    const detalle = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Configuración de entorno inválida: ${detalle}`);
  }
  return parsed.data;
}
