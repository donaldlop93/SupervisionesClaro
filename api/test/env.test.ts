import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/env';

describe('loadEnv', () => {
  it('deriva los valores locales desde los secretos de Supabase', () => {
    const env = loadEnv({
      POSTGRES_PASSWORD: 'secreto-local',
      ANON_KEY: 'anon-key',
      SERVICE_ROLE_KEY: 'service-key',
    });
    expect(env.DATABASE_URL).toBe('postgresql://postgres:secreto-local@localhost:5432/postgres');
    expect(env.SUPABASE_URL).toBe('http://localhost:8000');
    expect(env.SUPABASE_ANON_KEY).toBe('anon-key');
    expect(env.SUPABASE_SERVICE_ROLE_KEY).toBe('service-key');
    expect(env.PORT).toBe(3000);
  });

  it('respeta valores explícitos de la API', () => {
    const env = loadEnv({
      DATABASE_URL: 'postgresql://usuario:clave@db:5432/otra',
      SUPABASE_URL: 'http://api-gw:8000',
      SUPABASE_ANON_KEY: 'anon-explicita',
      SUPABASE_SERVICE_ROLE_KEY: 'service-explicita',
      PORT: '4000',
      WEB_ORIGIN: 'https://app.ejemplo.test',
    });
    expect(env.DATABASE_URL).toBe('postgresql://usuario:clave@db:5432/otra');
    expect(env.SUPABASE_URL).toBe('http://api-gw:8000');
    expect(env.SUPABASE_ANON_KEY).toBe('anon-explicita');
    expect(env.SUPABASE_SERVICE_ROLE_KEY).toBe('service-explicita');
    expect(env.PORT).toBe(4000);
    expect(env.WEB_ORIGIN).toBe('https://app.ejemplo.test');
  });

  it('falla si no hay forma de construir la conexión a base', () => {
    expect(() => loadEnv({ SUPABASE_ANON_KEY: 'a', SUPABASE_SERVICE_ROLE_KEY: 'b' })).toThrow(
      /DATABASE_URL/,
    );
  });
});
