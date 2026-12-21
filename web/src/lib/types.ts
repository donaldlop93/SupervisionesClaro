export type Rol = 'admin' | 'gerente' | 'jefe_operativo' | 'supervisor';

export interface ConfiguracionApp {
  nombreEmpresa: string;
  logoUrl: string | null;
  radioToleranciaMetros: number;
}

export interface Sucursal {
  id: string;
  nombre: string;
}

export interface PerfilUsuario {
  id: string;
  nombreCompleto: string;
  email: string;
  rol: Rol;
  activo: boolean;
}

export interface UsuarioAdmin extends PerfilUsuario {
  sucursalIds: string[];
}

export interface AuthUser {
  id: string;
  email: string;
}

export interface SesionActiva {
  user: AuthUser;
}

export interface CrearUsuarioPayload {
  nombreCompleto: string;
  email: string;
  passwordTemporal: string;
  rol: Rol;
  sucursalIds: string[];
}

export interface ActualizarUsuarioPayload {
  nombreCompleto?: string;
  rol?: Rol;
  sucursalIds?: string[];
  activo?: boolean;
  passwordTemporal?: string;
}

export interface ActualizarConfigPayload {
  nombreEmpresa: string;
  logoUrl: string | null;
  radioToleranciaMetros: number;
}
