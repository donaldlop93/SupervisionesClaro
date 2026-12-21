import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CONFIG_BASE, crearClienteAdmin } from '../../test/fakeClient';
import { renderApp } from '../../test/renderApp';

describe('Configuración', () => {
  it('valida el radio y la URL del logo antes de guardar', async () => {
    const user = userEvent.setup();
    const client = crearClienteAdmin();
    renderApp(client, '/admin/configuracion');

    const radio = await screen.findByLabelText('Radio de tolerancia GPS (metros)');
    await user.clear(radio);
    await user.type(radio, '5001');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/entre 10 y 5000/);
    expect(client.actualizarConfig).not.toHaveBeenCalled();

    await user.clear(radio);
    await user.type(radio, '200');
    await user.clear(screen.getByLabelText('URL del logo (HTTPS)'));
    await user.type(screen.getByLabelText('URL del logo (HTTPS)'), 'http://inseguro.test/logo.png');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/HTTPS/);
    expect(client.actualizarConfig).not.toHaveBeenCalled();
  });

  it('guarda la configuración y refresca el nombre en el encabezado', async () => {
    const user = userEvent.setup();
    let configActual = { ...CONFIG_BASE };
    const client = crearClienteAdmin({
      getConfigPublica: vi.fn(async () => ({ ...configActual })),
      actualizarConfig: vi.fn(async (input) => {
        configActual = { ...input };
      }),
    });
    renderApp(client, '/admin/configuracion');

    const nombre = await screen.findByLabelText('Nombre de la empresa');
    await user.clear(nombre);
    await user.type(nombre, 'Claro Nicaragua');
    await user.type(screen.getByLabelText('URL del logo (HTTPS)'), 'https://cdn.test/logo.png');
    const radio = screen.getByLabelText('Radio de tolerancia GPS (metros)');
    await user.clear(radio);
    await user.type(radio, '250');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Configuración guardada');
    expect(client.actualizarConfig).toHaveBeenCalledWith({
      nombreEmpresa: 'Claro Nicaragua',
      logoUrl: 'https://cdn.test/logo.png',
      radioToleranciaMetros: 250,
    });
    expect(await screen.findByText('Claro Nicaragua')).toBeInTheDocument();
  });

  it('muestra el mensaje de error del cliente', async () => {
    const user = userEvent.setup();
    const client = crearClienteAdmin({
      actualizarConfig: vi.fn(async () => {
        throw new Error('No tienes permiso para esta acción');
      }),
    });
    renderApp(client, '/admin/configuracion');

    await user.click(await screen.findByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permiso para esta acción');
  });
});
