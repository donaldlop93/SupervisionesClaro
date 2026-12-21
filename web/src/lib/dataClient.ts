import type {
  ActualizarConfigPayload,
  ActualizarUsuarioPayload,
  AuthUser,
  ConfiguracionApp,
  CrearUsuarioPayload,
  PerfilUsuario,
  SesionActiva,
  Sucursal,
  UsuarioAdmin,
} from './types';

export interface DataClient {
  getConfigPublica(): Promise<ConfiguracionApp>;
  actualizarConfig(input: ActualizarConfigPayload): Promise<void>;
  getSesion(): Promise<SesionActiva | null>;
  onAuthStateChange(callback: (sesion: SesionActiva | null) => void): () => void;
  signIn(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  getPerfil(userId: string): Promise<PerfilUsuario | null>;
  getMisSucursales(userId: string): Promise<string[]>;
  actualizarPassword(password: string): Promise<void>;
  listarSucursales(): Promise<Sucursal[]>;
  crearSucursal(nombre: string): Promise<Sucursal>;
  renombrarSucursal(id: string, nombre: string): Promise<Sucursal>;
  listarUsuarios(): Promise<UsuarioAdmin[]>;
  crearUsuario(input: CrearUsuarioPayload): Promise<{ id: string }>;
  actualizarUsuario(id: string, input: ActualizarUsuarioPayload): Promise<{ id: string }>;
}
