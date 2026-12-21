import type { Rol } from './types';

export const OPCIONES_ROL: Array<{ value: Rol; label: string }> = [
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'jefe_operativo', label: 'Jefe operativo' },
  { value: 'gerente', label: 'Gerente' },
  { value: 'admin', label: 'Administrador' },
];

export function etiquetaRol(rol: Rol): string {
  return OPCIONES_ROL.find((opcion) => opcion.value === rol)?.label ?? rol;
}

export function rolRequiereSucursales(rol: Rol): boolean {
  return rol === 'supervisor' || rol === 'jefe_operativo';
}

export function validarAsignacionSucursales(rol: Rol, sucursalIds: string[]): string | null {
  if (rol === 'supervisor' && sucursalIds.length !== 1) {
    return 'Un supervisor debe tener exactamente una sucursal asignada';
  }
  if (rol === 'jefe_operativo' && sucursalIds.length < 2) {
    return 'Un jefe operativo debe tener al menos dos sucursales asignadas';
  }
  if ((rol === 'admin' || rol === 'gerente') && sucursalIds.length !== 0) {
    return 'Los roles admin y gerente no llevan sucursales asignadas';
  }
  return null;
}
