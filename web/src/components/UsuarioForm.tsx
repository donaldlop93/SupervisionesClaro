import { useState, type FormEvent } from 'react';
import { OPCIONES_ROL, rolRequiereSucursales, validarAsignacionSucursales } from '../lib/roles';
import type { Rol, Sucursal } from '../lib/types';
import {
  errorClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from './styles';

export interface ValoresUsuarioForm {
  nombreCompleto: string;
  email: string;
  passwordTemporal: string;
  rol: Rol;
  sucursalIds: string[];
}

interface Props {
  modo: 'crear' | 'editar';
  valoresIniciales?: Partial<ValoresUsuarioForm>;
  sucursales: Sucursal[];
  enviando: boolean;
  onSubmit: (valores: ValoresUsuarioForm) => void | Promise<void>;
  onCancelar?: () => void;
}

export function UsuarioForm({ modo, valoresIniciales, sucursales, enviando, onSubmit, onCancelar }: Props) {
  const [nombreCompleto, setNombreCompleto] = useState(valoresIniciales?.nombreCompleto ?? '');
  const [email, setEmail] = useState(valoresIniciales?.email ?? '');
  const [passwordTemporal, setPasswordTemporal] = useState('');
  const [rol, setRol] = useState<Rol>(valoresIniciales?.rol ?? 'supervisor');
  const [sucursalIds, setSucursalIds] = useState<string[]>(valoresIniciales?.sucursalIds ?? []);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  const idPrefix = modo === 'crear' ? 'crear-usuario' : 'editar-usuario';

  function cambiarRol(nuevoRol: Rol) {
    setRol(nuevoRol);
    if (!rolRequiereSucursales(nuevoRol)) setSucursalIds([]);
  }

  function alternarSucursal(id: string) {
    setSucursalIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function manejarEnvio(event: FormEvent) {
    event.preventDefault();
    setErrorLocal(null);

    if (!nombreCompleto.trim()) {
      setErrorLocal('El nombre completo es obligatorio');
      return;
    }
    if (modo === 'crear' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorLocal('Ingresa un correo electrónico válido');
      return;
    }
    if (modo === 'crear' && passwordTemporal.length < 8) {
      setErrorLocal('La contraseña temporal debe tener al menos 8 caracteres');
      return;
    }
    if (modo === 'editar' && passwordTemporal && passwordTemporal.length < 8) {
      setErrorLocal('La nueva contraseña debe tener al menos 8 caracteres');
      return;
    }
    const errorSucursales = validarAsignacionSucursales(rol, sucursalIds);
    if (errorSucursales) {
      setErrorLocal(errorSucursales);
      return;
    }

    void onSubmit({
      nombreCompleto: nombreCompleto.trim(),
      email: email.trim().toLowerCase(),
      passwordTemporal,
      rol,
      sucursalIds,
    });
  }

  return (
    <form onSubmit={manejarEnvio} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-nombre`} className={labelClass}>
            Nombre completo
          </label>
          <input
            id={`${idPrefix}-nombre`}
            className={inputClass}
            value={nombreCompleto}
            onChange={(event) => setNombreCompleto(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-email`} className={labelClass}>
            Correo electrónico
          </label>
          <input
            id={`${idPrefix}-email`}
            type="email"
            className={inputClass}
            value={email}
            disabled={modo === 'editar'}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-password`} className={labelClass}>
            {modo === 'crear' ? 'Contraseña temporal' : 'Nueva contraseña temporal (opcional)'}
          </label>
          <input
            id={`${idPrefix}-password`}
            type="password"
            autoComplete="new-password"
            className={inputClass}
            value={passwordTemporal}
            onChange={(event) => setPasswordTemporal(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-rol`} className={labelClass}>
            Rol
          </label>
          <select
            id={`${idPrefix}-rol`}
            className={inputClass}
            value={rol}
            onChange={(event) => cambiarRol(event.target.value as Rol)}
          >
            {OPCIONES_ROL.map((opcion) => (
              <option key={opcion.value} value={opcion.value}>
                {opcion.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {rolRequiereSucursales(rol) ? (
        <fieldset>
          <legend className={labelClass}>
            Sucursales asignadas ({rol === 'supervisor' ? 'exactamente 1' : 'mínimo 2'})
          </legend>
          <div className="flex flex-wrap gap-3">
            {sucursales.map((sucursal) => (
              <label key={sucursal.id} className="flex items-center gap-2 text-sm text-texto">
                <input
                  type="checkbox"
                  checked={sucursalIds.includes(sucursal.id)}
                  onChange={() => alternarSucursal(sucursal.id)}
                />
                {sucursal.nombre}
              </label>
            ))}
          </div>
          {sucursales.length === 0 ? (
            <p className="mt-1 text-xs text-secundario">Primero crea sucursales en el módulo Sucursales.</p>
          ) : null}
        </fieldset>
      ) : (
        <p className="text-sm text-secundario">Este rol no requiere sucursales asignadas.</p>
      )}

      {errorLocal ? (
        <p className={errorClass} role="alert">
          {errorLocal}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button type="submit" className={primaryButtonClass} disabled={enviando}>
          {modo === 'crear' ? 'Crear usuario' : 'Guardar cambios'}
        </button>
        {modo === 'editar' && onCancelar ? (
          <button type="button" className={secondaryButtonClass} onClick={onCancelar} disabled={enviando}>
            Cancelar
          </button>
        ) : null}
      </div>
    </form>
  );
}
