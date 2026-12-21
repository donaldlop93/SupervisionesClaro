import type {
  AuthGateway,
  DatosPerfil,
  Perfil,
  PerfilConSucursales,
  Rol,
  UsuariosRepository,
} from '../../src/usuarios/types';
import { ErrorEmailDuplicado, ErrorUltimoAdmin } from '../../src/usuarios/types';

export const IDS = {
  admin: '11111111-1111-4111-8111-111111111111',
  admin2: '22222222-2222-4222-8222-222222222222',
  supervisor: '33333333-3333-4333-8333-333333333333',
  jefe: '44444444-4444-4444-8444-444444444444',
  nuevo: '55555555-5555-4555-8555-555555555555',
} as const;

export const SUCURSALES = {
  jinotega: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  granada: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  managua: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
} as const;

export class InMemoryUsuariosRepository implements UsuariosRepository {
  perfiles = new Map<string, PerfilConSucursales>();
  sucursales = new Map<string, string>([
    [SUCURSALES.jinotega, 'JINOTEGA'],
    [SUCURSALES.granada, 'GRANADA'],
  ]);
  failNextSave = false;

  seedPerfil(perfil: PerfilConSucursales) {
    this.perfiles.set(perfil.id, { ...perfil, sucursalIds: [...perfil.sucursalIds] });
  }

  async obtenerPerfil(id: string): Promise<Perfil | null> {
    const perfil = this.perfiles.get(id);
    if (!perfil) return null;
    const { id: _id, nombre_completo, email, rol, activo } = perfil;
    return { id: _id, nombre_completo, email, rol, activo };
  }

  async obtenerPerfilConSucursales(id: string): Promise<PerfilConSucursales | null> {
    const perfil = this.perfiles.get(id);
    return perfil ? { ...perfil, sucursalIds: [...perfil.sucursalIds] } : null;
  }

  async contarAdmins(): Promise<number> {
    return [...this.perfiles.values()].filter((perfil) => perfil.rol === 'admin').length;
  }

  async contarAdminsActivosExcluyendo(id: string): Promise<number> {
    return [...this.perfiles.values()].filter(
      (perfil) => perfil.rol === 'admin' && perfil.activo && perfil.id !== id,
    ).length;
  }

  async sucursalesExistentes(ids: string[]): Promise<string[]> {
    return ids.filter((id) => this.sucursales.has(id));
  }

  async guardarPerfilYSucursales(id: string, datos: DatosPerfil): Promise<void> {
    if (this.failNextSave) {
      this.failNextSave = false;
      throw new Error('fallo de base simulado');
    }
    const actual = this.perfiles.get(id);
    if (!actual) throw new Error('Perfil no encontrado al guardar');
    const dejaDeSerAdminActivo =
      actual.rol === 'admin' && actual.activo && (datos.rol !== 'admin' || !datos.activo);
    if (dejaDeSerAdminActivo) {
      const otrosActivos = [...this.perfiles.values()].some(
        (perfil) => perfil.id !== id && perfil.rol === 'admin' && perfil.activo,
      );
      if (!otrosActivos) throw new ErrorUltimoAdmin();
    }
    this.perfiles.set(id, {
      ...actual,
      nombre_completo: datos.nombre_completo,
      rol: datos.rol,
      activo: datos.activo,
      sucursalIds: [...datos.sucursalIds],
    });
  }
}

export class FakeAuthGateway implements AuthGateway {
  private readonly tokens = new Map<string, string>();
  private readonly emailToId = new Map<string, string>();
  creados: Array<{ id: string; email: string; rol: Rol; nombreCompleto: string }> = [];
  eliminados: string[] = [];
  baneados = new Set<string>();
  passwords = new Map<string, string>();
  private nextId: string | null = null;

  constructor(private readonly repo: InMemoryUsuariosRepository) {}

  seedToken(token: string, id: string) {
    this.tokens.set(token, id);
  }

  seedEmail(email: string, id: string) {
    this.emailToId.set(email.toLowerCase(), id);
  }

  fijarProximoId(id: string) {
    this.nextId = id;
  }

  async verificarToken(token: string): Promise<{ id: string } | null> {
    const id = this.tokens.get(token);
    return id ? { id } : null;
  }

  async crearUsuario(input: {
    email: string;
    password: string;
    nombreCompleto: string;
    rol: Rol;
  }): Promise<{ id: string }> {
    const email = input.email.toLowerCase();
    if (this.emailToId.has(email)) throw new ErrorEmailDuplicado();
    const id = this.nextId ?? crypto.randomUUID();
    this.nextId = null;
    this.emailToId.set(email, id);
    this.creados.push({ id, email, rol: input.rol, nombreCompleto: input.nombreCompleto });
    this.repo.seedPerfil({
      id,
      nombre_completo: input.nombreCompleto,
      email,
      rol: input.rol,
      activo: true,
      sucursalIds: [],
    });
    this.passwords.set(id, input.password);
    return { id };
  }

  async eliminarUsuario(id: string): Promise<void> {
    this.eliminados.push(id);
    this.baneados.delete(id);
    const perfil = await this.repo.obtenerPerfil(id);
    if (perfil) {
      this.emailToId.delete(perfil.email);
      this.repo.perfiles.delete(id);
    }
  }

  async banearUsuario(id: string): Promise<void> {
    this.baneados.add(id);
  }

  async desbanearUsuario(id: string): Promise<void> {
    this.baneados.delete(id);
  }

  async cambiarPassword(id: string, password: string): Promise<void> {
    this.passwords.set(id, password);
  }
}

export function crearEntorno() {
  const repo = new InMemoryUsuariosRepository();
  repo.seedPerfil({
    id: IDS.admin,
    nombre_completo: 'Admin Uno',
    email: 'admin@test.local',
    rol: 'admin',
    activo: true,
    sucursalIds: [],
  });
  repo.seedPerfil({
    id: IDS.supervisor,
    nombre_completo: 'Supervisor Uno',
    email: 'super@test.local',
    rol: 'supervisor',
    activo: true,
    sucursalIds: [SUCURSALES.jinotega],
  });

  const auth = new FakeAuthGateway(repo);
  auth.seedToken('token-admin', IDS.admin);
  auth.seedToken('token-supervisor', IDS.supervisor);
  auth.seedToken('token-sin-perfil', '99999999-9999-4999-8999-999999999999');
  auth.seedEmail('admin@test.local', IDS.admin);
  auth.seedEmail('super@test.local', IDS.supervisor);

  return { repo, auth };
}
