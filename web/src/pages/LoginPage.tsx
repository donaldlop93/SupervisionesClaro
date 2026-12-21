import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import {
  cardClass,
  errorClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from '../components/styles';

export default function LoginPage() {
  const { config, configError, perfil, loading, signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (!loading && perfil) return <Navigate to="/" replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Ingresa correo y contraseña');
      return;
    }
    setEnviando(true);
    try {
      await signIn(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-fondo p-4">
      <section className={`w-full max-w-sm ${cardClass}`}>
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          {config?.logoUrl ? (
            <img src={config.logoUrl} alt="Logo" className="h-14 w-14 rounded object-contain" />
          ) : null}
          <h1 className="text-xl font-bold text-texto">
            {config?.nombreEmpresa ?? 'Supervisiones Claro'}
          </h1>
          <p className="text-sm text-secundario">Supervisiones de campo</p>
        </div>

        {configError ? (
          <p className={`mb-4 ${errorClass}`} role="alert">
            {configError}
          </p>
        ) : null}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className={labelClass}>
              Correo electrónico
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              className={inputClass}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="login-password" className={labelClass}>
              Contraseña
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              className={inputClass}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          {error ? (
            <p className={errorClass} role="alert">
              {error}
            </p>
          ) : null}

          <button type="submit" className={`w-full ${primaryButtonClass}`} disabled={enviando}>
            {enviando ? 'Ingresando…' : 'Iniciar sesión'}
          </button>
        </form>
      </section>
    </main>
  );
}
