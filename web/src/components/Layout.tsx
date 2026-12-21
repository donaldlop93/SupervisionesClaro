import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';

const ROL_LABEL: Record<string, string> = {
  admin: 'Administrador',
  gerente: 'Gerente',
  jefe_operativo: 'Jefe operativo',
  supervisor: 'Supervisor',
};

export function Layout() {
  const { config, perfil, signOut } = useAuth();
  const navigate = useNavigate();

  async function cerrarSesion() {
    await signOut();
    navigate('/login', { replace: true });
  }

  const nombreEmpresa = config?.nombreEmpresa ?? 'Supervisiones Claro';

  return (
    <div className="min-h-screen bg-fondo pb-20">
      <header className="border-b border-gray-200 bg-tarjeta px-4 py-3">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            {config?.logoUrl ? (
              <img src={config.logoUrl} alt="Logo" className="h-8 w-8 rounded object-contain" />
            ) : null}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-texto">{nombreEmpresa}</p>
              {perfil ? (
                <p className="truncate text-xs text-secundario">
                  {perfil.nombreCompleto} · {ROL_LABEL[perfil.rol] ?? perfil.rol}
                </p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={cerrarSesion}
            className="shrink-0 rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-texto hover:bg-gray-50"
          >
            Cerrar sesión
          </button>
        </div>
      </header>

      <nav className="border-b border-gray-200 bg-tarjeta">
        <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2 py-2">
          <EnlaceNav to="/" texto="Inicio" end />
          {perfil?.rol === 'admin' ? (
            <>
              <EnlaceNav to="/admin/configuracion" texto="Configuración" />
              <EnlaceNav to="/admin/sucursales" texto="Sucursales" />
              <EnlaceNav to="/admin/usuarios" texto="Usuarios" />
            </>
          ) : null}
          <EnlaceNav to="/perfil" texto="Perfil" />
        </div>
      </nav>

      <main className="mx-auto max-w-5xl p-4">
        <Outlet />
      </main>
    </div>
  );
}

function EnlaceNav({ to, texto, end }: { to: string; texto: string; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ${
          isActive ? 'bg-brand text-white' : 'text-texto hover:bg-gray-100'
        }`
      }
    >
      {texto}
    </NavLink>
  );
}
