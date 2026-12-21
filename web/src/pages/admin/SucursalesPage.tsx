import { useEffect, useState, type FormEvent } from 'react';
import {
  cardClass,
  errorClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  successClass,
} from '../../components/styles';
import { useDataClient } from '../../lib/services';
import type { Sucursal } from '../../lib/types';

export default function SucursalesPage() {
  const client = useDataClient();
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [nueva, setNueva] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editNombre, setEditNombre] = useState('');

  useEffect(() => {
    let activo = true;
    client
      .listarSucursales()
      .then((lista) => {
        if (activo) setSucursales(lista);
      })
      .catch((err: unknown) => {
        if (activo) setError(err instanceof Error ? err.message : 'No se pudieron cargar las sucursales');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [client]);

  async function onCrear(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setExito(null);
    const nombre = nueva.trim();
    if (!nombre) {
      setError('El nombre de la sucursal es obligatorio');
      return;
    }
    setEnviando(true);
    try {
      const creada = await client.crearSucursal(nombre);
      setSucursales((prev) => [...prev, creada].sort((a, b) => a.nombre.localeCompare(b.nombre)));
      setNueva('');
      setExito('Sucursal creada');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la sucursal');
    } finally {
      setEnviando(false);
    }
  }

  function iniciarEdicion(sucursal: Sucursal) {
    setError(null);
    setExito(null);
    setEditandoId(sucursal.id);
    setEditNombre(sucursal.nombre);
  }

  async function guardarEdicion(id: string) {
    setError(null);
    setExito(null);
    const nombre = editNombre.trim();
    if (!nombre) {
      setError('El nombre de la sucursal es obligatorio');
      return;
    }
    setEnviando(true);
    try {
      const actualizada = await client.renombrarSucursal(id, nombre);
      setSucursales((prev) =>
        prev
          .map((item) => (item.id === id ? actualizada : item))
          .sort((a, b) => a.nombre.localeCompare(b.nombre)),
      );
      setEditandoId(null);
      setExito('Sucursal actualizada');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo renombrar la sucursal');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold text-texto">Sucursales</h1>

      <form onSubmit={onCrear} className={`${cardClass} grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end`} noValidate>
        <div>
          <label htmlFor="sucursal-nueva" className={labelClass}>
            Nueva sucursal
          </label>
          <input
            id="sucursal-nueva"
            className={inputClass}
            placeholder="Ej. SUCURSAL JINOTEGA"
            value={nueva}
            onChange={(event) => setNueva(event.target.value)}
          />
        </div>
        <button type="submit" className={primaryButtonClass} disabled={enviando}>
          Agregar
        </button>
      </form>

      {error ? (
        <p className={errorClass} role="alert">
          {error}
        </p>
      ) : null}
      {exito ? (
        <p className={successClass} role="status">
          {exito}
        </p>
      ) : null}

      <div className="space-y-2">
        {cargando ? <p className="text-sm text-secundario">Cargando sucursales…</p> : null}
        {!cargando && sucursales.length === 0 ? (
          <p className="text-sm text-secundario">No hay sucursales registradas.</p>
        ) : null}
        {sucursales.map((sucursal) => (
          <div key={sucursal.id} className={`${cardClass} flex flex-wrap items-center justify-between gap-2`}>
            {editandoId === sucursal.id ? (
              <>
                <input
                  aria-label={`Nombre de ${sucursal.nombre}`}
                  className={`${inputClass} max-w-xs`}
                  value={editNombre}
                  onChange={(event) => setEditNombre(event.target.value)}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    className={primaryButtonClass}
                    disabled={enviando}
                    onClick={() => void guardarEdicion(sucursal.id)}
                  >
                    Guardar
                  </button>
                  <button
                    type="button"
                    className={secondaryButtonClass}
                    onClick={() => setEditandoId(null)}
                  >
                    Cancelar
                  </button>
                </div>
              </>
            ) : (
              <>
                <span className="font-medium text-texto">{sucursal.nombre}</span>
                <button
                  type="button"
                  className={secondaryButtonClass}
                  aria-label={`Renombrar ${sucursal.nombre}`}
                  onClick={() => iniciarEdicion(sucursal)}
                >
                  Renombrar
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
