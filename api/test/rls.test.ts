import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const migrationsDir = resolve(process.cwd(), '../supabase/migrations');

const ADMIN_ID = '11111111-1111-1111-1111-111111111111';
const SUPERVISOR_ID = '22222222-2222-2222-2222-222222222222';
const OTHER_SUPERVISOR_ID = '33333333-3333-3333-3333-333333333333';
const INACTIVE_ADMIN_ID = '44444444-4444-4444-4444-444444444444';

let db: PGlite;

async function asSuperuser() {
  await db.exec('reset role');
}

async function asUser(role: 'anon' | 'authenticated', sub: string | null = null) {
  await db.exec('reset role');
  const claims = sub ? JSON.stringify({ sub, role: 'authenticated' }) : '';
  await db.query("select set_config('request.jwt.claims', $1, false)", [claims]);
  await db.exec(`set role ${role}`);
}

async function rows<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const result = await db.query<T>(sql, params);
  return result.rows;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin;
    create schema auth;
    create table auth.users (
      id uuid primary key,
      email text not null,
      raw_app_meta_data jsonb default '{}'::jsonb,
      raw_user_meta_data jsonb default '{}'::jsonb
    );
    grant usage on schema auth to anon, authenticated, service_role;
    create function auth.uid() returns uuid
      language sql stable
      as $$
        select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
      $$;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    grant usage on schema public to anon, authenticated, service_role;
  `);

  for (const file of ['0001_base.sql', '0002_rls.sql']) {
    await db.exec(readFileSync(resolve(migrationsDir, file), 'utf8'));
  }

  await db.exec(`
    insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
      ('${ADMIN_ID}', 'admin@test.local', '{"rol":"admin"}', '{"nombre_completo":"Admin Uno"}'),
      ('${SUPERVISOR_ID}', 'super@test.local', '{"rol":"supervisor"}', '{"nombre_completo":"Supervisor Uno"}'),
      ('${OTHER_SUPERVISOR_ID}', 'super2@test.local', '{"rol":"supervisor"}', '{"nombre_completo":"Supervisor Dos"}'),
      ('${INACTIVE_ADMIN_ID}', 'admin2@test.local', '{"rol":"admin"}', '{"nombre_completo":"Admin Dos"}');
    insert into public.sucursales (nombre) values ('JINOTEGA'), ('GRANADA');
    insert into public.usuario_sucursales (usuario_id, sucursal_id)
      select '${SUPERVISOR_ID}', id from public.sucursales where nombre = 'JINOTEGA';
    insert into public.usuario_sucursales (usuario_id, sucursal_id)
      select '${OTHER_SUPERVISOR_ID}', id from public.sucursales where nombre = 'GRANADA';
  `);
});

afterAll(async () => {
  await db.close();
});

describe('trigger de perfiles', () => {
  it('crea el perfil con rol y nombre desde metadata', async () => {
    await asSuperuser();
    const result = await rows<{ rol: string; nombre_completo: string; email: string }>(
      'select rol::text, nombre_completo, email from public.profiles where id = $1',
      [SUPERVISOR_ID],
    );
    expect(result).toEqual([
      { rol: 'supervisor', nombre_completo: 'Supervisor Uno', email: 'super@test.local' },
    ]);
  });

  it('rechaza rol inválido en metadata', async () => {
    await asSuperuser();
    await expect(
      db.exec(`insert into auth.users (id, email, raw_app_meta_data)
        values ('55555555-5555-5555-5555-555555555555', 'bad@test.local', '{"rol":"inventor"}')`),
    ).rejects.toThrow(/rol inválido/);
  });
});

describe('permisos anónimos', () => {
  it('lee la configuración pública', async () => {
    await asUser('anon');
    const result = await rows<{ nombre_empresa: string }>('select nombre_empresa from public.configuracion_app');
    expect(result).toEqual([{ nombre_empresa: 'M&M Comunicaciones' }]);
  });

  it('no puede leer perfiles', async () => {
    await asUser('anon');
    await expect(db.query('select * from public.profiles')).rejects.toThrow(/permission denied/i);
  });
});

describe('RLS de perfiles y sucursales', () => {
  it('supervisor solo se ve a sí mismo', async () => {
    await asUser('authenticated', SUPERVISOR_ID);
    const perfiles = await rows<{ id: string }>('select id from public.profiles');
    expect(perfiles).toEqual([{ id: SUPERVISOR_ID }]);
  });

  it('admin ve todos los perfiles', async () => {
    await asUser('authenticated', ADMIN_ID);
    const perfiles = await rows<{ id: string }>('select id from public.profiles order by id');
    expect(perfiles).toHaveLength(4);
  });

  it('supervisor solo ve sus sucursales', async () => {
    await asUser('authenticated', SUPERVISOR_ID);
    const result = await rows<{ nombre: string }>(`
      select s.nombre from public.sucursales s
      join public.usuario_sucursales us on us.sucursal_id = s.id
    `);
    expect(result).toEqual([{ nombre: 'JINOTEGA' }]);
  });

  it('admin ve todas las asignaciones', async () => {
    await asUser('authenticated', ADMIN_ID);
    const result = await rows('select * from public.usuario_sucursales');
    expect(result).toHaveLength(2);
  });

  it('supervisor no puede cambiar su rol ni su estado', async () => {
    await asUser('authenticated', SUPERVISOR_ID);
    await expect(
      db.query("update public.profiles set rol = 'admin' where id = $1", [SUPERVISOR_ID]),
    ).rejects.toThrow(/permission denied/i);
    await expect(
      db.query('update public.profiles set activo = false where id = $1', [SUPERVISOR_ID]),
    ).rejects.toThrow(/permission denied/i);
  });

  it('supervisor puede cambiar su nombre', async () => {
    await asUser('authenticated', SUPERVISOR_ID);
    await db.query("update public.profiles set nombre_completo = 'Supervisor Editado' where id = $1", [
      SUPERVISOR_ID,
    ]);
    await asSuperuser();
    const result = await rows<{ nombre_completo: string }>(
      'select nombre_completo from public.profiles where id = $1',
      [SUPERVISOR_ID],
    );
    expect(result).toEqual([{ nombre_completo: 'Supervisor Editado' }]);
  });

  it('supervisor no puede editar el perfil de otro', async () => {
    await asUser('authenticated', SUPERVISOR_ID);
    const result = await db.query(
      "update public.profiles set nombre_completo = 'Hackeado' where id = $1",
      [OTHER_SUPERVISOR_ID],
    );
    expect(result.affectedRows ?? 0).toBe(0);
  });

  it('supervisor no puede crear sucursales ni asignarse sucursales', async () => {
    await asUser('authenticated', SUPERVISOR_ID);
    await expect(db.query("insert into public.sucursales (nombre) values ('MANAGUA')")).rejects.toThrow(/row-level security/i);
    await expect(
      db.query('insert into public.usuario_sucursales (usuario_id, sucursal_id) select $1, id from public.sucursales limit 1', [
        SUPERVISOR_ID,
      ]),
    ).rejects.toThrow(/permission denied/i);
  });

  it('admin crea sucursales normalizadas y rechaza duplicados', async () => {
    await asUser('authenticated', ADMIN_ID);
    await db.query("insert into public.sucursales (nombre) values ('  managua  ')");
    await asSuperuser();
    const created = await rows<{ nombre: string }>("select nombre from public.sucursales where nombre = 'MANAGUA'");
    expect(created).toEqual([{ nombre: 'MANAGUA' }]);
    await asUser('authenticated', ADMIN_ID);
    await expect(db.query("insert into public.sucursales (nombre) values ('Managua')")).rejects.toThrow(/duplicate key/i);
  });

  it('admin actualiza la configuración con validaciones', async () => {
    await asUser('authenticated', ADMIN_ID);
    await db.query(
      "update public.configuracion_app set nombre_empresa = 'Claro Nicaragua', logo_url = 'https://cdn.test/logo.png', radio_tolerancia_metros = 200 where id = true",
    );
    await asSuperuser();
    const result = await rows<{ nombre_empresa: string; radio_tolerancia_metros: number }>(
      'select nombre_empresa, radio_tolerancia_metros from public.configuracion_app',
    );
    expect(result).toEqual([{ nombre_empresa: 'Claro Nicaragua', radio_tolerancia_metros: 200 }]);
    await asUser('authenticated', ADMIN_ID);
    await expect(
      db.query("update public.configuracion_app set logo_url = 'http://inseguro.test/logo.png' where id = true"),
    ).rejects.toThrow(/check constraint/i);
    await expect(
      db.query('update public.configuracion_app set radio_tolerancia_metros = 5001 where id = true'),
    ).rejects.toThrow(/check constraint/i);
  });

  it('supervisor no puede actualizar la configuración', async () => {
    await asUser('authenticated', SUPERVISOR_ID);
    const result = await db.query("update public.configuracion_app set nombre_empresa = 'Hackeado' where id = true");
    expect(result.affectedRows ?? 0).toBe(0);
  });

  it('un admin inactivo pierde permisos de administración', async () => {
    await asSuperuser();
    await db.query('update public.profiles set activo = false where id = $1', [INACTIVE_ADMIN_ID]);
    await asUser('authenticated', INACTIVE_ADMIN_ID);
    const result = await db.query("update public.configuracion_app set nombre_empresa = 'Hackeado' where id = true");
    expect(result.affectedRows ?? 0).toBe(0);
  });

  it('las funciones de identidad devuelven el perfil y sucursales del usuario', async () => {
    await asUser('authenticated', SUPERVISOR_ID);
    const perfil = await rows<{ id: string; rol: string }>('select id, rol::text from public.mi_perfil()');
    expect(perfil).toEqual([{ id: SUPERVISOR_ID, rol: 'supervisor' }]);
    const sucursales = await rows<{ count: string }>('select count(*)::text as count from public.mis_sucursales()');
    expect(sucursales).toEqual([{ count: '1' }]);
  });
});
