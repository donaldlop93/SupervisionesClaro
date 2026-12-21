import { Pool } from 'pg';
import { buildApp } from './app';
import { bootstrapAdmin } from './bootstrap';
import { loadEnv } from './env';
import { runMigrations } from './migrate';
import { SupabaseAuthGateway } from './usuarios/auth-gateway';
import { PgUsuariosRepository } from './usuarios/repository';
import { AdminUsuariosService } from './usuarios/service';

async function main() {
  const env = loadEnv();
  await runMigrations(env.DATABASE_URL);

  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const repo = new PgUsuariosRepository(pool);
  const auth = new SupabaseAuthGateway({
    url: env.SUPABASE_URL,
    anonKey: env.SUPABASE_ANON_KEY,
    serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
  });

  const bootstrap = await bootstrapAdmin({
    repo,
    auth,
    env: {
      BOOTSTRAP_ADMIN_EMAIL: env.BOOTSTRAP_ADMIN_EMAIL,
      BOOTSTRAP_ADMIN_PASSWORD: env.BOOTSTRAP_ADMIN_PASSWORD,
      BOOTSTRAP_ADMIN_NOMBRE: env.BOOTSTRAP_ADMIN_NOMBRE,
    },
  });
  console.log(
    bootstrap.created ? `Admin inicial creado: ${bootstrap.id}` : 'Admin inicial ya configurado',
  );

  const adminService = new AdminUsuariosService(repo, auth);
  const app = buildApp({ adminService, corsOrigin: env.WEB_ORIGIN });

  await app.listen({ port: env.PORT, host: '0.0.0.0' });
  console.log(`API escuchando en puerto ${env.PORT}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
