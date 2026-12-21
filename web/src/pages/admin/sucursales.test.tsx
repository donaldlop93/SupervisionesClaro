import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  crearClienteAdmin,
  SUCURSAL_GRANADA,
  SUCURSAL_JINOTEGA,
} from '../../test/fakeClient';
import { renderApp } from '../../test/renderApp';

describe('Sucursales', () => {
  it('lista, crea y muestra la sucursal normalizada', async () => {
    const user = userEvent.setup();
    const client = crearClienteAdmin({
      listarSucursales: vi.fn(async () => [SUCURSAL_JINOTEGA]),
      crearSucursal: vi.fn(async (nombre: string) => ({
        id: SUCURSAL_GRANADA.id,
        nombre: nombre.trim().toUpperCase(),
      })),
    });
    renderApp(client, '/admin/sucursales');

    expect(await screen.findByText('JINOTEGA')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Nueva sucursal'), '  granada  ');
    await user.click(screen.getByRole('button', { name: 'Agregar' }));

    expect(await screen.findByText('GRANADA')).toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent('Sucursal creada');
    expect(client.crearSucursal).toHaveBeenCalledWith('granada');
  });

  it('muestra error cuando la sucursal está duplicada', async () => {
    const user = userEvent.setup();
    const client = crearClienteAdmin({
      listarSucursales: vi.fn(async () => [SUCURSAL_JINOTEGA]),
      crearSucursal: vi.fn(async () => {
        throw new Error('Ya existe una sucursal con ese nombre');
      }),
    });
    renderApp(client, '/admin/sucursales');

    await screen.findByText('JINOTEGA');
    await user.type(screen.getByLabelText('Nueva sucursal'), 'Jinotega');
    await user.click(screen.getByRole('button', { name: 'Agregar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe una sucursal con ese nombre');
  });

  it('renombra una sucursal', async () => {
    const user = userEvent.setup();
    const client = crearClienteAdmin({
      listarSucursales: vi.fn(async () => [SUCURSAL_JINOTEGA]),
      renombrarSucursal: vi.fn(async (id: string, nombre: string) => ({
        id,
        nombre: nombre.trim().toUpperCase(),
      })),
    });
    renderApp(client, '/admin/sucursales');

    await screen.findByText('JINOTEGA');
    await user.click(screen.getByRole('button', { name: 'Renombrar JINOTEGA' }));
    const input = screen.getByLabelText('Nombre de JINOTEGA');
    await user.clear(input);
    await user.type(input, 'Jinotega Centro');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('JINOTEGA CENTRO')).toBeInTheDocument();
    expect(client.renombrarSucursal).toHaveBeenCalledWith(SUCURSAL_JINOTEGA.id, 'Jinotega Centro');
  });
});
