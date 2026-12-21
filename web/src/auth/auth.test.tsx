import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  ADMIN_BASE,
  crearClienteFalso,
  sesionDe,
  SUPERVISOR_BASE,
} from '../test/fakeClient';
import { renderApp } from '../test/renderApp';

describe('autenticación', () => {
  it('inicia sesión como admin y muestra la navegación de administración', async () => {
    const user = userEvent.setup();
    const client = crearClienteFalso({
      getPerfil: vi.fn(async () => ({ ...ADMIN_BASE })),
      getMisSucursales: vi.fn(async () => []),
    });
    renderApp(client, '/login');

    await user.type(await screen.findByLabelText('Correo electrónico'), 'Admin@Test.local');
    await user.type(screen.getByLabelText('Contraseña'), 'Clave12345');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByRole('heading', { name: /Hola, Admin/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Usuarios' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Configuración' })).toBeInTheDocument();
    expect(client.signIn).toHaveBeenCalledWith('admin@test.local', 'Clave12345');
  });

  it('muestra error si el usuario está inactivo y cierra la sesión', async () => {
    const user = userEvent.setup();
    const client = crearClienteFalso({
      getPerfil: vi.fn(async () => ({ ...ADMIN_BASE, activo: false })),
    });
    renderApp(client, '/login');

    await user.type(await screen.findByLabelText('Correo electrónico'), 'admin@test.local');
    await user.type(screen.getByLabelText('Contraseña'), 'Clave12345');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/inactivo/i);
    await waitFor(() => expect(client.signOut).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeInTheDocument();
  });

  it('muestra error con credenciales inválidas', async () => {
    const user = userEvent.setup();
    const client = crearClienteFalso({
      signIn: vi.fn(async () => {
        throw new Error('Correo o contraseña incorrectos');
      }),
    });
    renderApp(client, '/login');

    await user.type(await screen.findByLabelText('Correo electrónico'), 'admin@test.local');
    await user.type(screen.getByLabelText('Contraseña'), 'mala');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos');
  });

  it('un supervisor no puede entrar a rutas de administración', async () => {
    const client = crearClienteFalso({
      getSesion: vi.fn(async () => sesionDe(SUPERVISOR_BASE)),
      getPerfil: vi.fn(async () => ({ ...SUPERVISOR_BASE })),
      getMisSucursales: vi.fn(async () => ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa']),
    });
    renderApp(client, '/admin/usuarios');

    expect(await screen.findByRole('heading', { name: /Hola, Supervisor/ })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Usuarios' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Usuarios' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Perfil' })).toBeInTheDocument();
  });

  it('cierra sesión y vuelve al login', async () => {
    const user = userEvent.setup();
    const client = crearClienteFalso({
      getSesion: vi.fn(async () => sesionDe(ADMIN_BASE)),
      getPerfil: vi.fn(async () => ({ ...ADMIN_BASE })),
    });
    renderApp(client, '/');

    await screen.findByRole('heading', { name: /Hola, Admin/ });
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    expect(
      await screen.findByRole('heading', { name: 'M&M Comunicaciones' }),
    ).toBeInTheDocument();
    expect(client.signOut).toHaveBeenCalled();
  });

  it('carga la sesión existente y muestra el perfil', async () => {
    const user = userEvent.setup();
    const client = crearClienteFalso({
      getSesion: vi.fn(async () => sesionDe(ADMIN_BASE)),
      getPerfil: vi.fn(async () => ({ ...ADMIN_BASE })),
    });
    renderApp(client, '/perfil');

    expect(await screen.findByRole('heading', { name: 'Mi perfil' })).toBeInTheDocument();
    expect(screen.getByText('admin@test.local')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Nueva contraseña'), 'NuevaClave1');
    await user.type(screen.getByLabelText('Confirmar contraseña'), 'OtraClave1');
    await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Las contraseñas no coinciden');

    await user.clear(screen.getByLabelText('Confirmar contraseña'));
    await user.type(screen.getByLabelText('Confirmar contraseña'), 'NuevaClave1');
    await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Contraseña actualizada');
    expect(client.actualizarPassword).toHaveBeenCalledWith('NuevaClave1');
  });

  it('cierra la sesión al revalidar si el usuario fue desactivado', async () => {
    const getPerfil = vi
      .fn()
      .mockResolvedValueOnce({ ...ADMIN_BASE })
      .mockResolvedValue({ ...ADMIN_BASE, activo: false });
    const client = crearClienteFalso({
      getSesion: vi.fn(async () => sesionDe(ADMIN_BASE)),
      getPerfil,
    });
    renderApp(client, '/');

    await screen.findByRole('heading', { name: /Hola, Admin/ });
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(
      await screen.findByRole('heading', { name: 'M&M Comunicaciones' }),
    ).toBeInTheDocument();
    expect(client.signOut).toHaveBeenCalled();
  });

  it('actualiza el rol al revalidar y quita la navegación de administración', async () => {
    const getPerfil = vi
      .fn()
      .mockResolvedValueOnce({ ...ADMIN_BASE })
      .mockResolvedValue({ ...ADMIN_BASE, rol: 'supervisor' });
    const client = crearClienteFalso({
      getSesion: vi.fn(async () => sesionDe(ADMIN_BASE)),
      getPerfil,
    });
    renderApp(client, '/');

    await screen.findByRole('heading', { name: /Hola, Admin/ });
    expect(screen.getByRole('link', { name: 'Usuarios' })).toBeInTheDocument();
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Usuarios' })).not.toBeInTheDocument(),
    );
    expect(client.signOut).not.toHaveBeenCalled();
  });
});
