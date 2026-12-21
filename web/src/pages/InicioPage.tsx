import { useAuth } from '../auth/AuthProvider';
import { cardClass } from '../components/styles';
import { etiquetaRol } from '../lib/roles';

export default function InicioPage() {
  const { perfil, sucursalIds } = useAuth();
  if (!perfil) return null;

  const primerNombre = perfil.nombreCompleto.split(' ')[0];

  return (
    <section className="space-y-4">
      <div className={`${cardClass}`}>
        <h1 className="text-xl font-bold text-texto">Hola, {primerNombre}</h1>
        <p className="mt-1 text-sm text-secundario">
          Rol: {etiquetaRol(perfil.rol)}
          {sucursalIds.length > 0 ? ` · ${sucursalIds.length} sucursal(es) asignada(s)` : ''}
        </p>
      </div>

      <div className={cardClass}>
        <h2 className="text-base font-semibold text-texto">Próximamente</h2>
        <p className="mt-1 text-sm text-secundario">
          La captura de supervisiones, clientes y reportes se habilitará en las siguientes fases.
        </p>
      </div>
    </section>
  );
}
