import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireRole } from './auth/RequireAuth';
import { Layout } from './components/Layout';
import InicioPage from './pages/InicioPage';
import LoginPage from './pages/LoginPage';
import PerfilPage from './pages/PerfilPage';
import ConfiguracionPage from './pages/admin/ConfiguracionPage';
import SucursalesPage from './pages/admin/SucursalesPage';
import UsuariosPage from './pages/admin/UsuariosPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route path="/" element={<InicioPage />} />
          <Route path="/perfil" element={<PerfilPage />} />
          <Route element={<RequireRole roles={['admin']} />}>
            <Route path="/admin/configuracion" element={<ConfiguracionPage />} />
            <Route path="/admin/sucursales" element={<SucursalesPage />} />
            <Route path="/admin/usuarios" element={<UsuariosPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
