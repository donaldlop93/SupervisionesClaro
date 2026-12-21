import { useCallback, useEffect, useState } from 'react';
import {
  cardClass,
  dangerButtonClass,
  errorClass,
  primaryButtonClass,
  secondaryButtonClass,
  successClass,
} from '../../components/styles';
import { UsuarioForm, type ValoresUsuarioForm } from '../../components/UsuarioForm';
import { etiquetaRol } from '../../lib/roles';
import { useDataClient } from '../../lib/services';
import type { Sucursal, UsuarioAdmin } from '../../lib/types';

export default function UsuariosPage() {
  const client = useDataClient();
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [versionForm, setVersionForm] = useState(0);

  const cargar = useCallback(async () => {
    const [listaUsuarios, listaSucursales] = await Promise.all([
      client.listarUsuarios(),
      client.listarSucursales(),
    ]);
    setUsuarios(listaUsuarios);
    setSucursales(listaSucursales);
  }, [client]);

  useEffect(() => {
    let activo = true;
    cargar()
      .catch((err: unknown) => {
        if (activo) setError(err instanceof Error ? err.message : 'No se pudieron cargar los usuarios');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [cargar]);

  const usuarioEditado = editandoId ? usuarios.find((usuario) => usuario.id === editandoId) ?? null : null;

  async function crear(valores: ValoresUsuarioForm) {
    setError(null);
    setExito(null);
    setEnviando(true);
    try {
      await client.crearUsuario({
        nombreCompleto: valores.nombreCompleto,
        email: valores.email,
        passwordTemporal: valores.passwordTemporal,
        rol: valores.rol,
        sucursalIds: valores.sucursalIds,
      });
      await cargar();
      setVersionForm((prev) => prev + 1);
      setExito('Usuario creado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el usuario');
    } finally {
      setEnviando(false);
    }
  }

  async function actualizar(id: string, valores: ValoresUsuarioForm) {
    setError(null);
    setExito(null);
    setEnviando(true);
    try {
      await client.actualizarUsuario(id, {
        nombreCompleto: valores.nombreCompleto,
        rol: valores.rol,
        sucursalIds: valores.sucursalIds,
        ...(valores.passwordTemporal ? { passwordTemporal: valores.passwordTemporal } : {}),
      });
      await cargar();
      setEditandoId(null);
      setExito('Usuario actualizado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el usuario');
    } finally {
      setEnviando(false);
    }
  }

  async function cambiarEstado(usuario: UsuarioAdmin) {
    setError(null);
    setExito(null);
    setEnviando(true);
    try {
      await client.actualizarUsuario(usuario.id, { activo: !usuario.activo });
      await cargar();
      setExito(usuario.activo ? 'Usuario desactivado' : 'Usuario reactivado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el usuario');
    } finally {
      setEnviando(false);
    }
  }

  function nombresSucursales(ids: string[]): string {
    if (ids.length === 0) return 'Sin sucursales';
    return ids
      .map((id) => sucursales.find((sucursal) => sucursal.id === id)?.nombre ?? 'Sucursal desconocida')
      .join(', ');
  }

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold text-texto">Usuarios</h1>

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

      <div className={cardClass}>
        <h2 className="mb-3 text-base font-semibold text-texto">
          {usuarioEditado ? `Editar a ${usuarioEditado.nombreCompleto}` : 'Nuevo usuario'}
        </h2>
        {usuarioEditado ? (
          <UsuarioForm
            key={`editar-${usuarioEditado.id}-${versionForm}`}
            modo="editar"
            valoresIniciales={{
              nombreCompleto: usuarioEditado.nombreCompleto,
              email: usuarioEditado.email,
              rol: usuarioEditado.rol,
              sucursalIds: usuarioEditado.sucursalIds,
            }}
            sucursales={sucursales}
            enviando={enviando}
            onSubmit={(valores) => actualizar(usuarioEditado.id, valores)}
            onCancelar={() => setEditandoId(null)}
          />
        ) : (
          <UsuarioForm
            key={`crear-${versionForm}`}
            modo="crear"
            sucursales={sucursales}
            enviando={enviando}
            onSubmit={crear}
          />
        )}
      </div>

      <div className="space-y-2">
        {cargando ? <p className="text-sm text-secundario">Cargando usuarios…</p> : null}
        {!cargando && usuarios.length === 0 ? (
          <p className="text-sm text-secundario">No hay usuarios registrados.</p>
        ) : null}
        {usuarios.map((usuario) => (
          <article key={usuario.id} className={`${cardClass} flex flex-wrap items-start justify-between gap-3`}>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-texto">{usuario.nombreCompleto}</h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    usuario.activo ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'
                  }`}
                >
                  {usuario.activo ? 'Activo' : 'Inactivo'}
                </span>
              </div>
              <p className="text-sm text-secundario">{usuario.email}</p>
              <p className="text-sm text-texto">
                {etiquetaRol(usuario.rol)} · {nombresSucursales(usuario.sucursalIds)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={secondaryButtonClass}
                aria-label={`Editar a ${usuario.nombreCompleto}`}
                disabled={enviando}
                onClick={() => {
                  setError(null);
                  setExito(null);
                  setEditandoId(usuario.id);
                }}
              >
                Editar
              </button>
              {usuario.activo ? (
                <button
                  type="button"
                  className={dangerButtonClass}
                  aria-label={`Desactivar a ${usuario.nombreCompleto}`}
                  disabled={enviando}
                  onClick={() => void cambiarEstado(usuario)}
                >
                  Desactivar
                </button>
              ) : (
                <button
                  type="button"
                  className={primaryButtonClass}
                  aria-label={`Reactivar a ${usuario.nombreCompleto}`}
                  disabled={enviando}
                  onClick={() => void cambiarEstado(usuario)}
                >
                  Reactivar
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
