import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { AuthProvider } from '../auth/AuthProvider';
import type { DataClient } from '../lib/dataClient';
import { ServicesProvider } from '../lib/services';

export function renderApp(client: DataClient, ruta = '/') {
  return render(
    <ServicesProvider client={client}>
      <MemoryRouter initialEntries={[ruta]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    </ServicesProvider>,
  );
}
