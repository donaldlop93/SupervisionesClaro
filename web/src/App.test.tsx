import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { crearClienteFalso } from './test/fakeClient';
import { renderApp } from './test/renderApp';

describe('App', () => {
  it('muestra el nombre de la empresa desde la configuración en el login', async () => {
    renderApp(crearClienteFalso());
    expect(
      await screen.findByRole('heading', { name: 'M&M Comunicaciones' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeInTheDocument();
  });

  it('redirige a login si no hay sesión en una ruta protegida', async () => {
    renderApp(crearClienteFalso(), '/perfil');
    expect(
      await screen.findByRole('heading', { name: 'M&M Comunicaciones' }),
    ).toBeInTheDocument();
  });
});
