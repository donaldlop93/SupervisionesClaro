export interface AppEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
  apiUrl: string;
}

export function getAppEnv(source: Record<string, string | undefined> = import.meta.env): AppEnv {
  const supabaseUrl = source.VITE_SUPABASE_URL?.trim().replace(/\/$/, '');
  const supabaseAnonKey = source.VITE_SUPABASE_ANON_KEY?.trim();
  const apiUrl = (source.VITE_API_URL?.trim() || '/api').replace(/\/$/, '');

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY');
  }

  return { supabaseUrl, supabaseAnonKey, apiUrl };
}
