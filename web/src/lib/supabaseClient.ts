import { createClient, type PostgrestError, type SupabaseClient } from '@supabase/supabase-js';
import type { DataClient } from './dataClient';
import { getAppEnv, type AppEnv } from './env';
import type {
  ActualizarConfigPayload,
  ActualizarUsuarioPayload,
  AuthUser,
  ConfiguracionApp,
  CrearUsuarioPayload,
  PerfilUsuario,
  Rol,
  SesionActiva,
  Sucursal,
  UsuarioAdmin,
} from './types';

const ROLES: Rol[] = ['admin', 'gerente', 'jefe_operativo', 'supervisor'];

function mapRol(value: string): Rol {
  return ROLES.includes(value as Rol) ? (value as Rol) : 'supervisor';
}

function mensajeError(error: PostgrestError | null, fallback: string): string {
  if (!error) return fallback;
  if (error.code === '23505') return 'Ya existe un registro con ese valor';
  if (error.code === '23514') return 'Los datos no cumplen las validaciones';
  if (error.code === '42501' || error.code === 'PGRST301') return 'No tienes permiso para esta acción';
  return error.message || fallback;
}

export function createSupabaseDataClient(env: AppEnv): DataClient {
  const client: SupabaseClient = createClient(env.supabaseUrl, env.supabaseAnonKey);

  async function apiRequest<T>(path: string, method: string, body?: unknown): Promise<T> {
    const { data: sessionData } = await client.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new Error('Sesión requerida');

    const response = await fetch(`${env.apiUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) {
      throw new Error(payload.error ?? 'No se pudo completar la operación');
    }
    return payload as T;
  }

  return {
    async getConfigPublica(): Promise<ConfiguracionApp> {
      const { data, error } = await client
        .from('configuracion_app')
        .select('nombre_empresa, logo_url, radio_tolerancia_metros')
        .eq('id', true)
        .single();
      if (error) throw new Error(mensajeError(error, 'No se pudo cargar la configuración'));
      return {
        nombreEmpresa: data.nombre_empresa as string,
        logoUrl: (data.logo_url as string | null) ?? null,
        radioToleranciaMetros: data.radio_tolerancia_metros as number,
      };
    },

    async actualizarConfig(input: ActualizarConfigPayload): Promise<void> {
      const { data, error } = await client
        .from('configuracion_app')
        .update({
          nombre_empresa: input.nombreEmpresa,
          logo_url: input.logoUrl,
          radio_tolerancia_metros: input.radioToleranciaMetros,
        })
        .eq('id', true)
        .select('id');
      if (error) throw new Error(mensajeError(error, 'No se pudo guardar la configuración'));
      if (!data || data.length === 0) {
        throw new Error('No tienes permiso para esta acción');
      }
    },

    async getSesion(): Promise<SesionActiva | null> {
      const { data, error } = await client.auth.getSession();
      if (error || !data.session?.user) return null;
      return {
        user: { id: data.session.user.id, email: data.session.user.email ?? '' },
      };
    },

    onAuthStateChange(callback) {
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        callback(
          session?.user
            ? { user: { id: session.user.id, email: session.user.email ?? '' } }
            : null,
        );
      });
      return () => data.subscription.unsubscribe();
    },

    async signIn(email: string, password: string): Promise<AuthUser> {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data.user) throw new Error('Correo o contraseña incorrectos');
      return { id: data.user.id, email: data.user.email ?? email };
    },

    async signOut(): Promise<void> {
      await client.auth.signOut();
    },

    async getPerfil(userId: string): Promise<PerfilUsuario | null> {
      const { data, error } = await client
        .from('profiles')
        .select('id, nombre_completo, email, rol, activo')
        .eq('id', userId)
        .maybeSingle();
      if (error) throw new Error(mensajeError(error, 'No se pudo cargar el perfil'));
      if (!data) return null;
      return {
        id: data.id as string,
        nombreCompleto: data.nombre_completo as string,
        email: data.email as string,
        rol: mapRol(data.rol as string),
        activo: data.activo as boolean,
      };
    },

    async getMisSucursales(userId: string): Promise<string[]> {
      const { data, error } = await client
        .from('usuario_sucursales')
        .select('sucursal_id')
        .eq('usuario_id', userId);
      if (error) throw new Error(mensajeError(error, 'No se pudieron cargar tus sucursales'));
      return (data ?? []).map((row) => row.sucursal_id as string);
    },

    async actualizarPassword(password: string): Promise<void> {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw new Error('No se pudo actualizar la contraseña');
    },

    async listarSucursales(): Promise<Sucursal[]> {
      const { data, error } = await client
        .from('sucursales')
        .select('id, nombre')
        .order('nombre');
      if (error) throw new Error(mensajeError(error, 'No se pudieron cargar las sucursales'));
      return (data ?? []).map((row) => ({ id: row.id as string, nombre: row.nombre as string }));
    },

    async crearSucursal(nombre: string): Promise<Sucursal> {
      const { data, error } = await client
        .from('sucursales')
        .insert({ nombre })
        .select('id, nombre')
        .single();
      if (error) {
        if (error.code === '23505') throw new Error('Ya existe una sucursal con ese nombre');
        throw new Error(mensajeError(error, 'No se pudo crear la sucursal'));
      }
      return { id: data.id as string, nombre: data.nombre as string };
    },

    async renombrarSucursal(id: string, nombre: string): Promise<Sucursal> {
      const { data, error } = await client
        .from('sucursales')
        .update({ nombre })
        .eq('id', id)
        .select('id, nombre')
        .single();
      if (error) {
        if (error.code === '23505') throw new Error('Ya existe una sucursal con ese nombre');
        throw new Error(mensajeError(error, 'No se pudo renombrar la sucursal'));
      }
      return { id: data.id as string, nombre: data.nombre as string };
    },

    async listarUsuarios(): Promise<UsuarioAdmin[]> {
      const [perfilesResult, asignacionesResult] = await Promise.all([
        client
          .from('profiles')
          .select('id, nombre_completo, email, rol, activo')
          .order('nombre_completo'),
        client.from('usuario_sucursales').select('usuario_id, sucursal_id'),
      ]);

      if (perfilesResult.error) {
        throw new Error(mensajeError(perfilesResult.error, 'No se pudieron cargar los usuarios'));
      }
      if (asignacionesResult.error) {
        throw new Error(
          mensajeError(asignacionesResult.error, 'No se pudieron cargar las asignaciones'),
        );
      }

      const asignaciones = new Map<string, string[]>();
      for (const row of asignacionesResult.data ?? []) {
        const usuarioId = row.usuario_id as string;
        const lista = asignaciones.get(usuarioId) ?? [];
        lista.push(row.sucursal_id as string);
        asignaciones.set(usuarioId, lista);
      }

      return (perfilesResult.data ?? []).map((row) => ({
        id: row.id as string,
        nombreCompleto: row.nombre_completo as string,
        email: row.email as string,
        rol: mapRol(row.rol as string),
        activo: row.activo as boolean,
        sucursalIds: asignaciones.get(row.id as string) ?? [],
      }));
    },

    async crearUsuario(input: CrearUsuarioPayload): Promise<{ id: string }> {
      return apiRequest<{ id: string }>('/admin/usuarios', 'POST', {
        nombre_completo: input.nombreCompleto,
        email: input.email,
        password_temporal: input.passwordTemporal,
        rol: input.rol,
        sucursal_ids: input.sucursalIds,
      });
    },

    async actualizarUsuario(id: string, input: ActualizarUsuarioPayload): Promise<{ id: string }> {
      const body: Record<string, unknown> = {};
      if (input.nombreCompleto !== undefined) body.nombre_completo = input.nombreCompleto;
      if (input.rol !== undefined) body.rol = input.rol;
      if (input.sucursalIds !== undefined) body.sucursal_ids = input.sucursalIds;
      if (input.activo !== undefined) body.activo = input.activo;
      if (input.passwordTemporal !== undefined) body.password_temporal = input.passwordTemporal;
      return apiRequest<{ id: string }>(`/admin/usuarios/${id}`, 'PATCH', body);
    },
  };
}

export function createRealDataClient(): DataClient {
  return createSupabaseDataClient(getAppEnv());
}
