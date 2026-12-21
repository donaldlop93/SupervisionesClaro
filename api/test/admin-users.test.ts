import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { AdminUsuariosService } from '../src/usuarios/service';
import { crearEntorno, FakeAuthGateway, IDS, InMemoryUsuariosRepository, SUCURSALES } from './helpers/fakes';

function payloadCrear(overrides: Record<string, unknown> = {}) {
  return {
    nombre_completo: '  Nuevo Usuario  ',
    email: '  NUEVO@Example.com ',
    password_temporal: 'Secreta123!',
    rol: 'supervisor',
    sucursal_ids: [SUCURSALES.jinotega],
    ...overrides,
  };
}

describe('API admin de usuarios', () => {
  let repo: InMemoryUsuariosRepository;
  let auth: FakeAuthGateway;
  let app: ReturnType<typeof buildApp>;

  beforeEach(() => {
    const entorno = crearEntorno();
    repo = entorno.repo;
    auth = entorno.auth;
    app = buildApp({ adminService: new AdminUsuariosService(repo, auth) });
  });

  afterEach(async () => {
    await app.close();
  });

  function post(body: unknown, token = 'token-admin') {
    return app.inject({
      method: 'POST',
      url: '/api/admin/usuarios',
      headers: token ? { authorization: `Bearer ${token}` } : {},
      payload: body as object,
    });
  }

  function patch(id: string, body: unknown, token = 'token-admin') {
    return app.inject({
      method: 'PATCH',
      url: `/api/admin/usuarios/${id}`,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      payload: body as object,
    });
  }

  describe('autenticación y autorización', () => {
    it('rechaza sin token con 401', async () => {
      const response = await post(payloadCrear(), '');
      expect(response.statusCode).toBe(401);
    });

    it('rechaza token inválido con 401', async () => {
      const response = await post(payloadCrear(), 'token-malo');
      expect(response.statusCode).toBe(401);
    });

    it('rechaza a un supervisor con 403', async () => {
      const response = await post(payloadCrear(), 'token-supervisor');
      expect(response.statusCode).toBe(403);
      expect(response.json().error).toMatch(/admin/i);
    });

    it('rechaza a un usuario sin perfil con 403', async () => {
      const response = await post(payloadCrear(), 'token-sin-perfil');
      expect(response.statusCode).toBe(403);
    });

    it('rechaza a un admin inactivo con 403', async () => {
      repo.seedPerfil({
        id: IDS.admin2,
        nombre_completo: 'Admin Dos',
        email: 'admin2@test.local',
        rol: 'admin',
        activo: false,
        sucursalIds: [],
      });
      auth.seedToken('token-admin-inactivo', IDS.admin2);
      const response = await post(payloadCrear(), 'token-admin-inactivo');
      expect(response.statusCode).toBe(403);
      expect(response.json().error).toMatch(/inactivo/i);
    });
  });

  describe('crear usuario', () => {
    it('crea supervisor con una sucursal y normaliza los datos', async () => {
      auth.fijarProximoId(IDS.nuevo);
      const response = await post(payloadCrear());
      expect(response.statusCode).toBe(201);
      expect(response.json()).toEqual({ id: IDS.nuevo });

      expect(auth.creados).toEqual([
        {
          id: IDS.nuevo,
          email: 'nuevo@example.com',
          rol: 'supervisor',
          nombreCompleto: 'Nuevo Usuario',
        },
      ]);
      const perfil = repo.perfiles.get(IDS.nuevo);
      expect(perfil).toMatchObject({
        nombre_completo: 'Nuevo Usuario',
        rol: 'supervisor',
        activo: true,
        sucursalIds: [SUCURSALES.jinotega],
      });
    });

    it('rechaza supervisor sin sucursales o con dos', async () => {
      const sin = await post(payloadCrear({ sucursal_ids: [] }));
      expect(sin.statusCode).toBe(422);
      expect(sin.json().error).toMatch(/exactamente una/i);

      const dos = await post(payloadCrear({ sucursal_ids: [SUCURSALES.jinotega, SUCURSALES.granada] }));
      expect(dos.statusCode).toBe(422);
      expect(auth.creados).toHaveLength(0);
    });

    it('rechaza jefe operativo con una sucursal y acepta con dos', async () => {
      const una = await post(payloadCrear({ rol: 'jefe_operativo', sucursal_ids: [SUCURSALES.jinotega] }));
      expect(una.statusCode).toBe(422);
      expect(una.json().error).toMatch(/al menos dos/i);

      const dos = await post(
        payloadCrear({
          rol: 'jefe_operativo',
          sucursal_ids: [SUCURSALES.jinotega, SUCURSALES.granada],
        }),
      );
      expect(dos.statusCode).toBe(201);
    });

    it('rechaza admin y gerente con sucursales', async () => {
      for (const rol of ['admin', 'gerente']) {
        const response = await post(payloadCrear({ rol, sucursal_ids: [SUCURSALES.jinotega] }));
        expect(response.statusCode).toBe(422);
        expect(response.json().error).toMatch(/no llevan sucursales/i);
      }
      expect(auth.creados).toHaveLength(0);
    });

    it('rechaza sucursales inexistentes', async () => {
      const response = await post(payloadCrear({ sucursal_ids: [SUCURSALES.managua] }));
      expect(response.statusCode).toBe(422);
      expect(response.json().error).toMatch(/no existen/i);
      expect(auth.creados).toHaveLength(0);
    });

    it('rechaza sucursales duplicadas', async () => {
      const response = await post(
        payloadCrear({ sucursal_ids: [SUCURSALES.jinotega, SUCURSALES.jinotega] }),
      );
      expect(response.statusCode).toBe(422);
      expect(response.json().error).toMatch(/duplicadas/i);
    });

    it('rechaza contraseña menor a 8 y email inválido', async () => {
      const corta = await post(payloadCrear({ password_temporal: 'corta' }));
      expect(corta.statusCode).toBe(422);

      const email = await post(payloadCrear({ email: 'no-es-email' }));
      expect(email.statusCode).toBe(422);
      expect(auth.creados).toHaveLength(0);
    });

    it('mapea email duplicado a 409', async () => {
      const response = await post(payloadCrear({ email: 'super@test.local' }));
      expect(response.statusCode).toBe(409);
      expect(response.json().error).toMatch(/ya existe/i);
    });

    it('compensa el usuario de Auth si falla guardar en base', async () => {
      auth.fijarProximoId(IDS.nuevo);
      repo.failNextSave = true;
      const response = await post(payloadCrear());
      expect(response.statusCode).toBe(500);
      expect(auth.eliminados).toEqual([IDS.nuevo]);
      expect(repo.perfiles.has(IDS.nuevo)).toBe(false);
    });
  });

  describe('actualizar usuario', () => {
    it('devuelve 404 si el usuario no existe', async () => {
      const response = await patch('99999999-9999-4999-8999-999999999999', { activo: false });
      expect(response.statusCode).toBe(404);
    });

    it('rechaza id inválido con 422', async () => {
      const response = await patch('no-es-uuid', { activo: false });
      expect(response.statusCode).toBe(422);
    });

    it('rechaza body vacío con 422', async () => {
      const response = await patch(IDS.supervisor, {});
      expect(response.statusCode).toBe(422);
    });

    it('no permite desactivar al último admin activo', async () => {
      const response = await patch(IDS.admin, { activo: false });
      expect(response.statusCode).toBe(409);
      expect(response.json().error).toMatch(/último admin/i);
      expect(auth.baneados.size).toBe(0);
      expect(repo.perfiles.get(IDS.admin)?.activo).toBe(true);
    });

    it('no permite degradar al último admin activo', async () => {
      const response = await patch(IDS.admin, { rol: 'supervisor', sucursal_ids: [SUCURSALES.jinotega] });
      expect(response.statusCode).toBe(409);
      expect(repo.perfiles.get(IDS.admin)?.rol).toBe('admin');
    });

    it('desactiva admin si existe otro admin activo y aplica ban', async () => {
      repo.seedPerfil({
        id: IDS.admin2,
        nombre_completo: 'Admin Dos',
        email: 'admin2@test.local',
        rol: 'admin',
        activo: true,
        sucursalIds: [],
      });
      const response = await patch(IDS.admin2, { activo: false });
      expect(response.statusCode).toBe(200);
      expect(auth.baneados.has(IDS.admin2)).toBe(true);
      expect(repo.perfiles.get(IDS.admin2)?.activo).toBe(false);
    });

    it('reactiva usuario y quita el ban', async () => {
      repo.seedPerfil({
        id: IDS.admin2,
        nombre_completo: 'Admin Dos',
        email: 'admin2@test.local',
        rol: 'admin',
        activo: false,
        sucursalIds: [],
      });
      auth.baneados.add(IDS.admin2);
      const response = await patch(IDS.admin2, { activo: true });
      expect(response.statusCode).toBe(200);
      expect(auth.baneados.has(IDS.admin2)).toBe(false);
      expect(repo.perfiles.get(IDS.admin2)?.activo).toBe(true);
    });

    it('resetea contraseña solo si cumple mínimo', async () => {
      const corta = await patch(IDS.supervisor, { password_temporal: '123' });
      expect(corta.statusCode).toBe(422);
      expect(auth.passwords.has(IDS.supervisor)).toBe(false);

      const valida = await patch(IDS.supervisor, { password_temporal: 'NuevaClave123!' });
      expect(valida.statusCode).toBe(200);
      expect(auth.passwords.get(IDS.supervisor)).toBe('NuevaClave123!');
    });

    it('valida cardinalidad al cambiar rol sin enviar sucursales', async () => {
      const response = await patch(IDS.supervisor, { rol: 'jefe_operativo' });
      expect(response.statusCode).toBe(422);
      expect(repo.perfiles.get(IDS.supervisor)?.rol).toBe('supervisor');
    });

    it('cambia rol y sucursales en una sola operación', async () => {
      const response = await patch(IDS.supervisor, {
        rol: 'jefe_operativo',
        sucursal_ids: [SUCURSALES.jinotega, SUCURSALES.granada],
        nombre_completo: 'Jefe Nuevo',
      });
      expect(response.statusCode).toBe(200);
      expect(repo.perfiles.get(IDS.supervisor)).toMatchObject({
        rol: 'jefe_operativo',
        nombre_completo: 'Jefe Nuevo',
        sucursalIds: [SUCURSALES.jinotega, SUCURSALES.granada],
      });
    });

    it('revierte el ban si falla guardar en base', async () => {
      repo.seedPerfil({
        id: IDS.admin2,
        nombre_completo: 'Admin Dos',
        email: 'admin2@test.local',
        rol: 'admin',
        activo: true,
        sucursalIds: [],
      });
      repo.failNextSave = true;
      const response = await patch(IDS.admin2, { activo: false });
      expect(response.statusCode).toBe(500);
      expect(auth.baneados.has(IDS.admin2)).toBe(false);
      expect(repo.perfiles.get(IDS.admin2)?.activo).toBe(true);
    });

    it('serializa la desactivación concurrente de los dos últimos admins', async () => {
      repo.seedPerfil({
        id: IDS.admin2,
        nombre_completo: 'Admin Dos',
        email: 'admin2@test.local',
        rol: 'admin',
        activo: true,
        sucursalIds: [],
      });
      auth.seedToken('token-admin2', IDS.admin2);
      // Simula la lectura no atómica: ambas peticiones creen que el otro admin sigue activo.
      repo.contarAdminsActivosExcluyendo = vi.fn(async () => 1);

      const [r1, r2] = await Promise.all([
        patch(IDS.admin, { activo: false }, 'token-admin'),
        patch(IDS.admin2, { activo: false }, 'token-admin2'),
      ]);

      const estados = [r1.statusCode, r2.statusCode].sort((a, b) => a - b);
      expect(estados).toEqual([200, 409]);
      const rechazada = r1.statusCode === 409 ? r1 : r2;
      expect(rechazada.json().error).toMatch(/último admin activo/);

      const activos = [...repo.perfiles.values()].filter(
        (perfil) => perfil.rol === 'admin' && perfil.activo,
      );
      expect(activos).toHaveLength(1);
      const inactivo = [repo.perfiles.get(IDS.admin), repo.perfiles.get(IDS.admin2)].find(
        (perfil) => perfil?.activo === false,
      );
      expect(inactivo).toBeDefined();
      expect(auth.baneados.has(inactivo!.id)).toBe(true);
      const activo = activos[0];
      expect(auth.baneados.has(activo.id)).toBe(false);
    });
  });
});
