import { createClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSupabaseDataClient } from './supabaseClient';

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(),
}));

const env = {
  supabaseUrl: 'https://app.test/supabase',
  supabaseAnonKey: 'anon',
  apiUrl: '/api',
};

describe('actualizarConfig', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lanza error si la actualización no afecta filas por RLS', async () => {
    const select = vi.fn(async () => ({ data: [], error: null }));
    const eq = vi.fn(() => ({ select }));
    const update = vi.fn(() => ({ eq }));
    vi.mocked(createClient).mockReturnValue({
      from: vi.fn(() => ({ update })),
    } as never);

    const client = createSupabaseDataClient(env);
    await expect(
      client.actualizarConfig({
        nombreEmpresa: 'Empresa',
        logoUrl: null,
        radioToleranciaMetros: 150,
      }),
    ).rejects.toThrow(/permiso/i);
    expect(select).toHaveBeenCalledWith('id');
  });

  it('resuelve cuando la fila se actualizó', async () => {
    const select = vi.fn(async () => ({ data: [{ id: true }], error: null }));
    const eq = vi.fn(() => ({ select }));
    const update = vi.fn(() => ({ eq }));
    vi.mocked(createClient).mockReturnValue({
      from: vi.fn(() => ({ update })),
    } as never);

    const client = createSupabaseDataClient(env);
    await expect(
      client.actualizarConfig({
        nombreEmpresa: 'Empresa',
        logoUrl: null,
        radioToleranciaMetros: 150,
      }),
    ).resolves.toBeUndefined();
  });
});
