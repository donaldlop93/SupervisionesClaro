import { vi } from 'vitest';
import type { DataClient } from '../lib/dataClient';
import type {
  ConfiguracionApp,
  PerfilUsuario,
  SesionActiva,
  Sucursal,
  UsuarioAdmin,
} from '../lib/types';

export const CONFIG_BASE: ConfiguracionApp = {
  nombreEmpresa: 'M&M Comunicaciones',
  logoUrl: null,
  radioToleranciaMetros: 150,
};

export const ADMIN_BASE: PerfilUsuario = {
  id: '11111111-1111-4111-8111-111111111111',
  nombreCompleto: 'Admin Uno',
  email: 'admin@test.local',
  rol: 'admin',
  activo: true,
};

export const SUPERVISOR_BASE: PerfilUsuario = {
  id: '33333333-3333-4333-8333-333333333333',
  nombreCompleto: 'Supervisor Uno',
  email: 'super@test.local',
  rol: 'supervisor',
  activo: true,
};

export const SUCURSAL_JINOTEGA: Sucursal = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  nombre: 'JINOTEGA',
};

export const SUCURSAL_GRANADA: Sucursal = {
  id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  nombre: 'GRANADA',
};

export function sesionDe(perfil: PerfilUsuario): SesionActiva {
  return { user: { id: perfil.id, email: perfil.email } };
}

export function crearClienteFalso(overrides: Partial<DataClient> = {}) {
  const base: DataClient = {
    getConfigPublica: vi.fn(async () => ({ ...CONFIG_BASE })),
    actualizarConfig: vi.fn(async () => undefined),
    getSesion: vi.fn(async () => null),
    onAuthStateChange: vi.fn(() => () => undefined),
    signIn: vi.fn(async (email: string) => ({ id: ADMIN_BASE.id, email })),
    signOut: vi.fn(async () => undefined),
    getPerfil: vi.fn(async () => null),
    getMisSucursales: vi.fn(async () => []),
    actualizarPassword: vi.fn(async () => undefined),
    listarSucursales: vi.fn(async () => []),
    crearSucursal: vi.fn(async (nombre: string) => ({ id: crypto.randomUUID(), nombre: nombre.trim().toUpperCase() })),
    renombrarSucursal: vi.fn(async (id: string, nombre: string) => ({ id, nombre: nombre.trim().toUpperCase() })),
    listarUsuarios: vi.fn(async () => []),
    crearUsuario: vi.fn(async () => ({ id: crypto.randomUUID() })),
    actualizarUsuario: vi.fn(async (id: string) => ({ id })),
  };
  return { ...base, ...overrides };
}

export function crearClienteAdmin(overrides: Partial<DataClient> = {}) {
  return crearClienteFalso({
    getSesion: vi.fn(async () => sesionDe(ADMIN_BASE)),
    getPerfil: vi.fn(async () => ({ ...ADMIN_BASE })),
    getMisSucursales: vi.fn(async () => []),
    ...overrides,
  });
}

export function usuarioAdmin(
  perfil: PerfilUsuario,
  sucursalIds: string[] = [],
): UsuarioAdmin {
  return { ...perfil, sucursalIds };
}
