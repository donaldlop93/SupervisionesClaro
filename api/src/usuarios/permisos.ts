import { AppError } from '../errors';
import type { Perfil, Rol } from './types';

export function validarSucursalesPorRol(rol: Rol, sucursalIds: string[]): void {
  const unique = new Set(sucursalIds);

  if (unique.size !== sucursalIds.length) {
    throw new AppError(422, 'No se permiten sucursales duplicadas');
  }

  if (rol === 'supervisor' && unique.size !== 1) {
    throw new AppError(422, 'Un supervisor debe tener exactamente una sucursal asignada');
  }
  if (rol === 'jefe_operativo' && unique.size < 2) {
    throw new AppError(422, 'Un jefe operativo debe tener al menos dos sucursales asignadas');
  }
  if ((rol === 'admin' || rol === 'gerente') && unique.size !== 0) {
    throw new AppError(422, 'Los roles admin y gerente no llevan sucursales asignadas');
  }
}

export function validarPassword(password: string): void {
  if (password.length < 8) {
    throw new AppError(422, 'La contraseña debe tener al menos 8 caracteres');
  }
}

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizarNombre(nombre: string): string {
  const resultado = nombre.trim();
  if (!resultado) {
    throw new AppError(422, 'El nombre completo es obligatorio');
  }
  return resultado;
}

export function validarEmail(email: string): string {
  const normalizado = normalizarEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizado)) {
    throw new AppError(422, 'El correo electrónico no es válido');
  }
  return normalizado;
}

export function validarAccesoAdmin(perfil: Perfil | null): Perfil {
  if (!perfil) {
    throw new AppError(403, 'Se requiere rol admin');
  }
  if (!perfil.activo) {
    throw new AppError(403, 'Usuario inactivo');
  }
  if (perfil.rol !== 'admin') {
    throw new AppError(403, 'Se requiere rol admin');
  }
  return perfil;
}
