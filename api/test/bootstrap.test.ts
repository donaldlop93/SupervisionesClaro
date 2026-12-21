import { describe, expect, it } from 'vitest';
import { bootstrapAdmin } from '../src/bootstrap';
import { FakeAuthGateway, InMemoryUsuariosRepository } from './helpers/fakes';

function entornoVacio() {
  const repo = new InMemoryUsuariosRepository();
  const auth = new FakeAuthGateway(repo);
  return { repo, auth };
}

const envCompleto = {
  BOOTSTRAP_ADMIN_EMAIL: 'Admin@Ejemplo.com',
  BOOTSTRAP_ADMIN_PASSWORD: 'AdminInicial123!',
  BOOTSTRAP_ADMIN_NOMBRE: 'Administrador Inicial',
};

describe('bootstrapAdmin', () => {
  it('crea el admin inicial si no existe ninguno', async () => {
    const { repo, auth } = entornoVacio();
    const resultado = await bootstrapAdmin({ repo, auth, env: envCompleto });
    expect(resultado.created).toBe(true);
    expect(resultado.id).toBeTruthy();
    expect(auth.creados[0]).toMatchObject({ email: 'admin@ejemplo.com', rol: 'admin' });
    expect(repo.perfiles.get(resultado.id!)).toMatchObject({
      rol: 'admin',
      activo: true,
      nombre_completo: 'Administrador Inicial',
      sucursalIds: [],
    });
  });

  it('no hace nada si ya existe un admin', async () => {
    const { repo, auth } = entornoVacio();
    await bootstrapAdmin({ repo, auth, env: envCompleto });
    const segundo = await bootstrapAdmin({ repo, auth, env: envCompleto });
    expect(segundo.created).toBe(false);
    expect(auth.creados).toHaveLength(1);
  });

  it('falla con mensaje claro si no hay admin y faltan variables', async () => {
    const { repo, auth } = entornoVacio();
    await expect(bootstrapAdmin({ repo, auth, env: {} })).rejects.toThrow(/BOOTSTRAP_ADMIN_EMAIL/);
    expect(auth.creados).toHaveLength(0);
  });

  it('valida contraseña y email antes de crear', async () => {
    const { repo, auth } = entornoVacio();
    await expect(
      bootstrapAdmin({ repo, auth, env: { ...envCompleto, BOOTSTRAP_ADMIN_PASSWORD: '123' } }),
    ).rejects.toThrow(/8 caracteres/);
    await expect(
      bootstrapAdmin({ repo, auth, env: { ...envCompleto, BOOTSTRAP_ADMIN_EMAIL: 'malo' } }),
    ).rejects.toThrow(/correo/i);
    expect(auth.creados).toHaveLength(0);
  });

  it('elimina el usuario de Auth si falla guardar el perfil', async () => {
    const { repo, auth } = entornoVacio();
    repo.failNextSave = true;
    await expect(bootstrapAdmin({ repo, auth, env: envCompleto })).rejects.toThrow(/base/);
    expect(auth.eliminados).toHaveLength(1);
    expect(repo.perfiles.size).toBe(0);
  });
});
