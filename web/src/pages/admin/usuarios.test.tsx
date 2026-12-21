import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  ADMIN_BASE,
  crearClienteAdmin,
  SUCURSAL_GRANADA,
  SUCURSAL_JINOTEGA,
  SUPERVISOR_BASE,
  usuarioAdmin,
} from '../../test/fakeClient';
import { renderApp } from '../../test/renderApp';

function clienteUsuarios(overrides = {}) {
  return crearClienteAdmin({
    listarSucursales: vi.fn(async () => [SUCURSAL_JINOTEGA, SUCURSAL_GRANADA]),
    listarUsuarios: vi.fn(async () => [
      usuarioAdmin(ADMIN_BASE),
      usuarioAdmin(SUPERVISOR_BASE, [SUCURSAL_JINOTEGA.id]),
    ]),
    ...overrides,
  });
}

describe('Usuarios', () => {
  it('valida cardinalidad y crea un supervisor con una sucursal', async () => {
    const user = userEvent.setup();
    const client = clienteUsuarios();
    renderApp(client, '/admin/usuarios');

    await screen.findByText('Admin Uno');
    await user.type(screen.getByLabelText('Nombre completo'), 'Nuevo Supervisor');
    await user.type(screen.getByLabelText('Correo electrónico'), 'nuevo@test.local');
    await user.type(screen.getByLabelText('Contraseña temporal'), 'Secreta123!');

    await user.click(screen.getByRole('button', { name: 'Crear usuario' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/exactamente una sucursal/);
    expect(client.crearUsuario).not.toHaveBeenCalled();

    await user.click(screen.getByRole('checkbox', { name: 'JINOTEGA' }));
    await user.click(screen.getByRole('button', { name: 'Crear usuario' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Usuario creado');
    expect(client.crearUsuario).toHaveBeenCalledWith({
      nombreCompleto: 'Nuevo Supervisor',
      email: 'nuevo@test.local',
      passwordTemporal: 'Secreta123!',
      rol: 'supervisor',
      sucursalIds: [SUCURSAL_JINOTEGA.id],
    });
  });

  it('exige dos sucursales para jefe operativo', async () => {
    const user = userEvent.setup();
    const client = clienteUsuarios();
    renderApp(client, '/admin/usuarios');

    await screen.findByText('Admin Uno');
    await user.type(screen.getByLabelText('Nombre completo'), 'Jefe');
    await user.type(screen.getByLabelText('Correo electrónico'), 'jefe@test.local');
    await user.type(screen.getByLabelText('Contraseña temporal'), 'Secreta123!');
    await user.selectOptions(screen.getByLabelText('Rol'), 'jefe_operativo');
    await user.click(screen.getByRole('checkbox', { name: 'JINOTEGA' }));
    await user.click(screen.getByRole('button', { name: 'Crear usuario' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/al menos dos sucursales/);
    expect(client.crearUsuario).not.toHaveBeenCalled();
  });

  it('muestra el error de correo duplicado de la API', async () => {
    const user = userEvent.setup();
    const client = clienteUsuarios({
      crearUsuario: vi.fn(async () => {
        throw new Error('Ya existe un usuario con ese correo');
      }),
    });
    renderApp(client, '/admin/usuarios');

    await screen.findByText('Admin Uno');
    await user.type(screen.getByLabelText('Nombre completo'), 'Repetido');
    await user.type(screen.getByLabelText('Correo electrónico'), 'super@test.local');
    await user.type(screen.getByLabelText('Contraseña temporal'), 'Secreta123!');
    await user.click(screen.getByRole('checkbox', { name: 'JINOTEGA' }));
    await user.click(screen.getByRole('button', { name: 'Crear usuario' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe un usuario con ese correo');
  });

  it('muestra el 409 al desactivar al último admin', async () => {
    const user = userEvent.setup();
    const client = clienteUsuarios({
      listarUsuarios: vi.fn(async () => [usuarioAdmin(ADMIN_BASE)]),
      actualizarUsuario: vi.fn(async () => {
        throw new Error('No se puede desactivar o degradar al último admin activo');
      }),
    });
    renderApp(client, '/admin/usuarios');

    await screen.findByText('Admin Uno');
    await user.click(screen.getByRole('button', { name: 'Desactivar a Admin Uno' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/último admin activo/);
    expect(client.actualizarUsuario).toHaveBeenCalledWith(ADMIN_BASE.id, { activo: false });
  });

  it('edita rol y sucursales de un usuario', async () => {
    const user = userEvent.setup();
    const client = clienteUsuarios();
    renderApp(client, '/admin/usuarios');

    await screen.findByText('Supervisor Uno');
    await user.click(screen.getByRole('button', { name: 'Editar a Supervisor Uno' }));

    expect(await screen.findByRole('heading', { name: 'Editar a Supervisor Uno' })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Rol'), 'jefe_operativo');
    await user.click(screen.getByRole('checkbox', { name: 'GRANADA' }));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Usuario actualizado');
    expect(client.actualizarUsuario).toHaveBeenCalledWith(SUPERVISOR_BASE.id, {
      nombreCompleto: 'Supervisor Uno',
      rol: 'jefe_operativo',
      sucursalIds: [SUCURSAL_JINOTEGA.id, SUCURSAL_GRANADA.id],
    });
  });
});
