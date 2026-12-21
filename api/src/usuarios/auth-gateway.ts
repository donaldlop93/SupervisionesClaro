import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ErrorEmailDuplicado, type AuthGateway, type Rol } from './types';

export class SupabaseAuthGateway implements AuthGateway {
  private readonly adminClient: SupabaseClient;
  private readonly anonClient: SupabaseClient;

  constructor(options: { url: string; anonKey: string; serviceRoleKey: string }) {
    const base = { auth: { autoRefreshToken: false, persistSession: false } };
    this.adminClient = createClient(options.url, options.serviceRoleKey, base);
    this.anonClient = createClient(options.url, options.anonKey, base);
  }

  async verificarToken(token: string): Promise<{ id: string } | null> {
    const { data, error } = await this.anonClient.auth.getUser(token);
    if (error || !data.user) return null;
    return { id: data.user.id };
  }

  async crearUsuario(input: {
    email: string;
    password: string;
    nombreCompleto: string;
    rol: Rol;
  }): Promise<{ id: string }> {
    const { data, error } = await this.adminClient.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      app_metadata: { rol: input.rol },
      user_metadata: { nombre_completo: input.nombreCompleto },
    });
    if (error) {
      const code = (error as { code?: string }).code;
      if (code === 'email_exists' || /already been registered|already exists/i.test(error.message)) {
        throw new ErrorEmailDuplicado();
      }
      throw error;
    }
    if (!data.user) throw new Error('Auth no devolvió el usuario creado');
    return { id: data.user.id };
  }

  async eliminarUsuario(id: string): Promise<void> {
    const { error } = await this.adminClient.auth.admin.deleteUser(id);
    if (error) throw error;
  }

  async banearUsuario(id: string): Promise<void> {
    const { error } = await this.adminClient.auth.admin.updateUserById(id, { ban_duration: '876000h' });
    if (error) throw error;
  }

  async desbanearUsuario(id: string): Promise<void> {
    const { error } = await this.adminClient.auth.admin.updateUserById(id, { ban_duration: 'none' });
    if (error) throw error;
  }

  async cambiarPassword(id: string, password: string): Promise<void> {
    const { error } = await this.adminClient.auth.admin.updateUserById(id, { password });
    if (error) throw error;
  }
}
