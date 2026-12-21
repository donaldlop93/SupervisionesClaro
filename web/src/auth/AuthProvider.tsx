import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useDataClient } from '../lib/services';
import type { AuthUser, ConfiguracionApp, PerfilUsuario } from '../lib/types';

interface AuthContextValue {
  config: ConfiguracionApp | null;
  configError: string | null;
  user: AuthUser | null;
  perfil: PerfilUsuario | null;
  sucursalIds: string[];
  loading: boolean;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  refreshConfig(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useDataClient();
  const [config, setConfig] = useState<ConfiguracionApp | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null);
  const [sucursalIds, setSucursalIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const limpiarSesion = useCallback(() => {
    setUser(null);
    setPerfil(null);
    setSucursalIds([]);
  }, []);

  const refreshConfig = useCallback(async () => {
    try {
      const actualizada = await client.getConfigPublica();
      setConfig(actualizada);
      setConfigError(null);
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : 'No se pudo cargar la configuración';
      setConfigError(mensaje);
      throw error;
    }
  }, [client]);

  useEffect(() => {
    let activo = true;

    async function iniciar() {
      const configPromise = client
        .getConfigPublica()
        .then((data) => {
          if (!activo) return;
          setConfig(data);
          setConfigError(null);
        })
        .catch((error: unknown) => {
          if (!activo) return;
          setConfigError(
            error instanceof Error ? error.message : 'No se pudo cargar la configuración',
          );
        });

      const sesionPromise = (async () => {
        try {
          const sesion = await client.getSesion();
          if (!sesion) return;
          const perfilCargado = await client.getPerfil(sesion.user.id);
          if (!perfilCargado || !perfilCargado.activo) {
            await client.signOut().catch(() => undefined);
            return;
          }
          const sucursales = await client.getMisSucursales(sesion.user.id);
          if (!activo) return;
          setUser(sesion.user);
          setPerfil(perfilCargado);
          setSucursalIds(sucursales);
        } catch {
          if (activo) limpiarSesion();
        }
      })();

      await Promise.all([configPromise, sesionPromise]);
      if (activo) setLoading(false);
    }

    void iniciar();
    const unsubscribe = client.onAuthStateChange((sesion) => {
      if (!sesion && activo) limpiarSesion();
    });

    return () => {
      activo = false;
      unsubscribe();
    };
  }, [client, limpiarSesion]);

  useEffect(() => {
    if (!user) return;
    let cancelado = false;

    async function revalidar() {
      try {
        const actualizado = await client.getPerfil(user!.id);
        if (cancelado) return;
        if (!actualizado || !actualizado.activo) {
          await client.signOut().catch(() => undefined);
          if (!cancelado) limpiarSesion();
          return;
        }
        setPerfil(actualizado);
        const sucursales = await client.getMisSucursales(user!.id);
        if (!cancelado) setSucursalIds(sucursales);
      } catch {
        // Error transitorio de red: se reintenta al siguiente foco o intervalo.
      }
    }

    function alEnfocar() {
      void revalidar();
    }
    function alCambiarVisibilidad() {
      if (document.visibilityState === 'visible') void revalidar();
    }

    window.addEventListener('focus', alEnfocar);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    const intervalo = window.setInterval(() => void revalidar(), 60_000);

    return () => {
      cancelado = true;
      window.removeEventListener('focus', alEnfocar);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      window.clearInterval(intervalo);
    };
  }, [client, user, limpiarSesion]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const usuario = await client.signIn(email.trim().toLowerCase(), password);
      const perfilCargado = await client.getPerfil(usuario.id);
      if (!perfilCargado) {
        await client.signOut().catch(() => undefined);
        throw new Error('No se encontró tu perfil. Contacta al administrador.');
      }
      if (!perfilCargado.activo) {
        await client.signOut().catch(() => undefined);
        throw new Error('Tu usuario está inactivo. Contacta al administrador.');
      }
      const sucursales = await client.getMisSucursales(usuario.id);
      setUser(usuario);
      setPerfil(perfilCargado);
      setSucursalIds(sucursales);
    },
    [client],
  );

  const signOut = useCallback(async () => {
    try {
      await client.signOut();
    } finally {
      limpiarSesion();
    }
  }, [client, limpiarSesion]);

  const value = useMemo<AuthContextValue>(
    () => ({
      config,
      configError,
      user,
      perfil,
      sucursalIds,
      loading,
      signIn,
      signOut,
      refreshConfig,
    }),
    [config, configError, user, perfil, sucursalIds, loading, signIn, signOut, refreshConfig],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return context;
}
