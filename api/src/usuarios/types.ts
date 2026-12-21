export type Rol = 'admin' | 'gerente' | 'jefe_operativo' | 'supervisor';

export interface Perfil {
  id: string;
  nombre_completo: string;
  email: string;
  rol: Rol;
  activo: boolean;
}

export interface PerfilConSucursales extends Perfil {
  sucursalIds: string[];
}

export interface DatosPerfil {
  nombre_completo: string;
  rol: Rol;
  activo: boolean;
  sucursalIds: string[];
}

export interface CrearUsuarioInput {
  nombreCompleto: string;
  email: string;
  password: string;
  rol: Rol;
  sucursalIds: string[];
}

export interface ActualizarUsuarioInput {
  nombreCompleto?: string;
  rol?: Rol;
  sucursalIds?: string[];
  activo?: boolean;
  password?: string;
}

export interface UsuariosRepository {
  obtenerPerfil(id: string): Promise<Perfil | null>;
  obtenerPerfilConSucursales(id: string): Promise<PerfilConSucursales | null>;
  contarAdmins(): Promise<number>;
  contarAdminsActivosExcluyendo(id: string): Promise<number>;
  sucursalesExistentes(ids: string[]): Promise<string[]>;
  guardarPerfilYSucursales(id: string, datos: DatosPerfil): Promise<void>;
}

export interface AuthGateway {
  verificarToken(token: string): Promise<{ id: string } | null>;
  crearUsuario(input: {
    email: string;
    password: string;
    nombreCompleto: string;
    rol: Rol;
  }): Promise<{ id: string }>;
  eliminarUsuario(id: string): Promise<void>;
  banearUsuario(id: string): Promise<void>;
  desbanearUsuario(id: string): Promise<void>;
  cambiarPassword(id: string, password: string): Promise<void>;
}

export class ErrorEmailDuplicado extends Error {
  constructor() {
    super('Ya existe un usuario con ese correo');
    this.name = 'ErrorEmailDuplicado';
  }
}

export class ErrorUltimoAdmin extends Error {
  constructor() {
    super('No se puede desactivar o degradar al último admin activo');
    this.name = 'ErrorUltimoAdmin';
  }
}
