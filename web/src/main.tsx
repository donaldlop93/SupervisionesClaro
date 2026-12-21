import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './auth/AuthProvider';
import { ServicesProvider } from './lib/services';
import { createRealDataClient } from './lib/supabaseClient';
import './index.css';

const client = createRealDataClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ServicesProvider client={client}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </ServicesProvider>
  </StrictMode>,
);
