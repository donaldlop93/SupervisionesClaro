import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import {
  cardClass,
  errorClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  successClass,
} from '../../components/styles';
import { useDataClient } from '../../lib/services';

export default function ConfiguracionPage() {
  const { config, refreshConfig } = useAuth();
  const client = useDataClient();
  const [nombre, setNombre] = useState(config?.nombreEmpresa ?? '');
  const [logo, setLogo] = useState(config?.logoUrl ?? '');
  const [radio, setRadio] = useState(String(config?.radioToleranciaMetros ?? 150));
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!config) return;
    setNombre(config.nombreEmpresa);
    setLogo(config.logoUrl ?? '');
    setRadio(String(config.radioToleranciaMetros));
  }, [config]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setExito(null);

    const nombreLimpio = nombre.trim();
    if (!nombreLimpio) {
      setError('El nombre de la empresa es obligatorio');
      return;
    }

    const logoLimpio = logo.trim();
    if (logoLimpio && !/^https:\/\/\S+$/i.test(logoLimpio)) {
      setError('El logo debe ser una URL HTTPS');
      return;
    }

    const radioNumero = Number(radio);
    if (!Number.isInteger(radioNumero) || radioNumero < 10 || radioNumero > 5000) {
      setError('El radio debe ser un número entero entre 10 y 5000 metros');
      return;
    }

    setGuardando(true);
    try {
      await client.actualizarConfig({
        nombreEmpresa: nombreLimpio,
        logoUrl: logoLimpio || null,
        radioToleranciaMetros: radioNumero,
      });
      await refreshConfig();
      setExito('Configuración guardada');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la configuración');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold text-texto">Configuración</h1>
      <form onSubmit={onSubmit} className={`${cardClass} max-w-xl space-y-4`} noValidate>
        <div>
          <label htmlFor="config-nombre" className={labelClass}>
            Nombre de la empresa
          </label>
          <input
            id="config-nombre"
            className={inputClass}
            value={nombre}
            onChange={(event) => setNombre(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="config-logo" className={labelClass}>
            URL del logo (HTTPS)
          </label>
          <input
            id="config-logo"
            className={inputClass}
            placeholder="https://…"
            value={logo}
            onChange={(event) => setLogo(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="config-radio" className={labelClass}>
            Radio de tolerancia GPS (metros)
          </label>
          <input
            id="config-radio"
            type="number"
            min={10}
            max={5000}
            className={inputClass}
            value={radio}
            onChange={(event) => setRadio(event.target.value)}
          />
          <p className="mt-1 text-xs text-secundario">Entre 10 y 5000 metros. Valor por defecto: 150.</p>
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

        <button type="submit" className={primaryButtonClass} disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </form>
    </section>
  );
}
