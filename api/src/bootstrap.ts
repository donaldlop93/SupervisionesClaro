import { normalizarNombre, validarEmail, validarPassword } from './usuarios/permisos';
import type { AuthGateway, UsuariosRepository } from './usuarios/types';

export interface BootstrapEnv {
  BOOTSTRAP_ADMIN_EMAIL?: string;
  BOOTSTRAP_ADMIN_PASSWORD?: string;
  BOOTSTRAP_ADMIN_NOMBRE?: string;
}

export async function bootstrapAdmin(deps: {
  repo: UsuariosRepository;
  auth: AuthGateway;
  env: BootstrapEnv;
}): Promise<{ created: boolean; id?: string }> {
  const admins = await deps.repo.contarAdmins();
  if (admins > 0) return { created: false };

  const faltantes: string[] = [];
  if (!deps.env.BOOTSTRAP_ADMIN_EMAIL) faltantes.push('BOOTSTRAP_ADMIN_EMAIL');
  if (!deps.env.BOOTSTRAP_ADMIN_PASSWORD) faltantes.push('BOOTSTRAP_ADMIN_PASSWORD');
  if (!deps.env.BOOTSTRAP_ADMIN_NOMBRE) faltantes.push('BOOTSTRAP_ADMIN_NOMBRE');
  if (faltantes.length > 0) {
    throw new Error(
      `No hay ningún admin y faltan variables de bootstrap: ${faltantes.join(', ')}`,
    );
  }

  const email = validarEmail(deps.env.BOOTSTRAP_ADMIN_EMAIL!);
  validarPassword(deps.env.BOOTSTRAP_ADMIN_PASSWORD!);
  const nombre = normalizarNombre(deps.env.BOOTSTRAP_ADMIN_NOMBRE!);

  const creado = await deps.auth.crearUsuario({
    email,
    password: deps.env.BOOTSTRAP_ADMIN_PASSWORD!,
    nombreCompleto: nombre,
    rol: 'admin',
  });

  try {
    await deps.repo.guardarPerfilYSucursales(creado.id, {
      nombre_completo: nombre,
      rol: 'admin',
      activo: true,
      sucursalIds: [],
    });
  } catch (error) {
    await deps.auth.eliminarUsuario(creado.id).catch(() => undefined);
    throw error;
  }

  return { created: true, id: creado.id };
}
