import { AppError } from '../errors';
import { ErrorUltimoAdmin } from './types';
import {
  normalizarNombre,
  validarAccesoAdmin,
  validarEmail,
  validarPassword,
  validarSucursalesPorRol,
} from './permisos';
import type {
  ActualizarUsuarioInput,
  AuthGateway,
  CrearUsuarioInput,
  ErrorEmailDuplicado,
  Perfil,
  Rol,
  UsuariosRepository,
} from './types';

function esEmailDuplicado(error: unknown): boolean {
  if (error instanceof Error && error.name === 'ErrorEmailDuplicado') return true;
  if (error instanceof Error && error.name === 'AuthApiError') {
    const code = (error as { code?: string }).code;
    return code === 'email_exists' || /already been registered|already exists/i.test(error.message);
  }
  const message = error instanceof Error ? error.message : String(error);
  return /already been registered|already exists|email_exists/i.test(message);
}

export class AdminUsuariosService {
  constructor(
    private readonly repo: UsuariosRepository,
    private readonly auth: AuthGateway,
  ) {}

  async requireAdmin(authHeader: string | undefined): Promise<Perfil> {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new AppError(401, 'Sesión requerida');
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) throw new AppError(401, 'Sesión requerida');

    const usuario = await this.auth.verificarToken(token);
    if (!usuario) throw new AppError(401, 'Token inválido');

    const perfil = await this.repo.obtenerPerfil(usuario.id);
    return validarAccesoAdmin(perfil);
  }

  async crear(input: CrearUsuarioInput): Promise<{ id: string }> {
    const nombre = normalizarNombre(input.nombreCompleto);
    const email = validarEmail(input.email);
    validarPassword(input.password);
    validarSucursalesPorRol(input.rol, input.sucursalIds);
    await this.validarSucursalesExistentes(input.sucursalIds);

    let creado: { id: string };
    try {
      creado = await this.auth.crearUsuario({
        email,
        password: input.password,
        nombreCompleto: nombre,
        rol: input.rol,
      });
    } catch (error) {
      if (esEmailDuplicado(error)) {
        throw new AppError(409, 'Ya existe un usuario con ese correo');
      }
      throw error;
    }

    try {
      await this.repo.guardarPerfilYSucursales(creado.id, {
        nombre_completo: nombre,
        rol: input.rol,
        activo: true,
        sucursalIds: input.sucursalIds,
      });
    } catch (error) {
      try {
        await this.auth.eliminarUsuario(creado.id);
      } catch {
        // La compensación es best effort; el error original es el relevante.
      }
      throw error;
    }

    return { id: creado.id };
  }

  async actualizar(id: string, input: ActualizarUsuarioInput): Promise<{ id: string }> {
    const actual = await this.repo.obtenerPerfilConSucursales(id);
    if (!actual) throw new AppError(404, 'Usuario no encontrado');

    const nombre =
      input.nombreCompleto !== undefined ? normalizarNombre(input.nombreCompleto) : actual.nombre_completo;
    const rol: Rol = input.rol ?? actual.rol;
    const sucursalIds = input.sucursalIds ?? actual.sucursalIds;
    const activo = input.activo ?? actual.activo;

    if (input.password !== undefined) validarPassword(input.password);
    validarSucursalesPorRol(rol, sucursalIds);
    await this.validarSucursalesExistentes(sucursalIds);

    const dejaDeSerAdminActivo =
      actual.rol === 'admin' && actual.activo && (rol !== 'admin' || !activo);
    if (dejaDeSerAdminActivo) {
      const otrosAdmins = await this.repo.contarAdminsActivosExcluyendo(id);
      if (otrosAdmins === 0) {
        throw new AppError(409, 'No se puede desactivar o degradar al último admin activo');
      }
    }

    let cambioBan: 'banear' | 'desbanear' | null = null;
    if (actual.activo && !activo) cambioBan = 'banear';
    if (!actual.activo && activo) cambioBan = 'desbanear';

    if (cambioBan === 'banear') await this.auth.banearUsuario(id);
    if (cambioBan === 'desbanear') await this.auth.desbanearUsuario(id);

    try {
      if (input.password !== undefined) {
        await this.auth.cambiarPassword(id, input.password);
      }

      await this.repo.guardarPerfilYSucursales(id, {
        nombre_completo: nombre,
        rol,
        activo,
        sucursalIds,
      });
    } catch (error) {
      if (cambioBan === 'banear') {
        await this.auth.desbanearUsuario(id).catch(() => undefined);
      } else if (cambioBan === 'desbanear') {
        await this.auth.banearUsuario(id).catch(() => undefined);
      }
      if (error instanceof ErrorUltimoAdmin) {
        throw new AppError(409, error.message);
      }
      throw error;
    }

    return { id };
  }

  private async validarSucursalesExistentes(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const existentes = await this.repo.sucursalesExistentes(ids);
    if (existentes.length !== ids.length) {
      throw new AppError(422, 'Una o más sucursales no existen');
    }
  }
}
