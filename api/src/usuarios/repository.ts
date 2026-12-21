import type { Pool } from 'pg';
import { ErrorUltimoAdmin } from './types';
import type { DatosPerfil, Perfil, PerfilConSucursales, Rol, UsuariosRepository } from './types';

function esErrorUltimoAdmin(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  const mensaje = error instanceof Error ? error.message : String(error);
  return code === 'P0001' && /último admin activo/i.test(mensaje);
}

export class PgUsuariosRepository implements UsuariosRepository {
  constructor(private readonly pool: Pool) {}

  async obtenerPerfil(id: string): Promise<Perfil | null> {
    const result = await this.pool.query<Perfil>(
      `select id, nombre_completo, email, rol::text as rol, activo
       from public.profiles where id = $1`,
      [id],
    );
    return result.rows[0] ?? null;
  }

  async obtenerPerfilConSucursales(id: string): Promise<PerfilConSucursales | null> {
    const perfil = await this.obtenerPerfil(id);
    if (!perfil) return null;
    const sucursales = await this.pool.query<{ sucursal_id: string }>(
      'select sucursal_id from public.usuario_sucursales where usuario_id = $1 order by sucursal_id',
      [id],
    );
    return { ...perfil, sucursalIds: sucursales.rows.map((row) => row.sucursal_id) };
  }

  async contarAdmins(): Promise<number> {
    const result = await this.pool.query<{ count: number }>(
      "select count(*)::int as count from public.profiles where rol = 'admin'",
    );
    return result.rows[0]?.count ?? 0;
  }

  async contarAdminsActivosExcluyendo(id: string): Promise<number> {
    const result = await this.pool.query<{ count: number }>(
      `select count(*)::int as count from public.profiles
       where rol = 'admin' and activo and id <> $1`,
      [id],
    );
    return result.rows[0]?.count ?? 0;
  }

  async sucursalesExistentes(ids: string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const result = await this.pool.query<{ id: string }>(
      'select id from public.sucursales where id = any($1::uuid[])',
      [ids],
    );
    return result.rows.map((row) => row.id);
  }

  async guardarPerfilYSucursales(id: string, datos: DatosPerfil): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      const updated = await client.query(
        `update public.profiles
         set nombre_completo = $2, rol = $3, activo = $4
         where id = $1`,
        [id, datos.nombre_completo, datos.rol, datos.activo],
      );
      if ((updated.rowCount ?? 0) !== 1) {
        throw new Error('Perfil no encontrado al guardar');
      }
      await client.query('delete from public.usuario_sucursales where usuario_id = $1', [id]);
      for (const sucursalId of datos.sucursalIds) {
        await client.query(
          'insert into public.usuario_sucursales (usuario_id, sucursal_id) values ($1, $2)',
          [id, sucursalId],
        );
      }
      await client.query('commit');
    } catch (error) {
      await client.query('rollback');
      if (esErrorUltimoAdmin(error)) throw new ErrorUltimoAdmin();
      throw error;
    } finally {
      client.release();
    }
  }
}

export type { Rol };
