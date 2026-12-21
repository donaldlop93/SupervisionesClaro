import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthProvider';
import {
  cardClass,
  errorClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  successClass,
} from '../components/styles';
import { useDataClient } from '../lib/services';
import { etiquetaRol } from '../lib/roles';

export default function PerfilPage() {
  const { perfil } = useAuth();
  const client = useDataClient();
  const [password, setPassword] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (!perfil) return null;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setExito(null);

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres');
      return;
    }
    if (password !== confirmar) {
      setError('Las contraseñas no coinciden');
      return;
    }

    setEnviando(true);
    try {
      await client.actualizarPassword(password);
      setPassword('');
      setConfirmar('');
      setExito('Contraseña actualizada');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar la contraseña');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold text-texto">Mi perfil</h1>

      <div className={cardClass}>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase text-secundario">Nombre</dt>
            <dd className="text-sm text-texto">{perfil.nombreCompleto}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-secundario">Correo</dt>
            <dd className="text-sm text-texto">{perfil.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-secundario">Rol</dt>
            <dd className="text-sm text-texto">{etiquetaRol(perfil.rol)}</dd>
          </div>
        </dl>
      </div>

      <div className={cardClass}>
        <h2 className="text-base font-semibold text-texto">Cambiar contraseña</h2>
        <form onSubmit={onSubmit} className="mt-3 max-w-sm space-y-3" noValidate>
          <div>
            <label htmlFor="perfil-password" className={labelClass}>
              Nueva contraseña
            </label>
            <input
              id="perfil-password"
              type="password"
              autoComplete="new-password"
              className={inputClass}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="perfil-confirmar" className={labelClass}>
              Confirmar contraseña
            </label>
            <input
              id="perfil-confirmar"
              type="password"
              autoComplete="new-password"
              className={inputClass}
              value={confirmar}
              onChange={(event) => setConfirmar(event.target.value)}
            />
          </div>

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

          <button type="submit" className={primaryButtonClass} disabled={enviando}>
            {enviando ? 'Guardando…' : 'Cambiar contraseña'}
          </button>
        </form>
      </div>
    </section>
  );
}
