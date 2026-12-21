-- Fase 1: funciones de identidad, trigger de perfiles, RLS y permisos.

create or replace function public.mi_perfil()
returns public.profiles
language sql
stable
security definer
set search_path = public, auth
as $$
  select p.*
  from public.profiles p
  where p.id = auth.uid()
$$;

create or replace function public.mis_sucursales()
returns setof uuid
language sql
stable
security definer
set search_path = public, auth
as $$
  select us.sucursal_id
  from public.usuario_sucursales us
  join public.profiles p on p.id = us.usuario_id
  where us.usuario_id = auth.uid()
    and p.activo
$$;

create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.rol = 'admin'
      and p.activo
  )
$$;

create or replace function public.es_usuario_activo()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.activo
  )
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_rol public.rol_usuario;
  v_nombre text;
begin
  if nullif(new.raw_app_meta_data ->> 'rol', '') is not null then
    begin
      v_rol := (new.raw_app_meta_data ->> 'rol')::public.rol_usuario;
    exception
      when invalid_text_representation then
        raise exception 'rol inválido: %', new.raw_app_meta_data ->> 'rol'
          using errcode = '23514';
    end;
  else
    v_rol := 'supervisor';
  end if;

  v_nombre := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'nombre_completo'), ''),
    split_part(new.email, '@', 1)
  );

  insert into public.profiles (id, nombre_completo, email, rol)
  values (new.id, v_nombre, lower(new.email), v_rol);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.proteger_ultimo_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  otros integer;
begin
  if old.rol = 'admin' and old.activo and (new.rol <> 'admin' or not new.activo) then
    perform pg_advisory_xact_lock(hashtext('public.proteger_ultimo_admin'));
    select count(*)::int into otros
    from public.profiles
    where rol = 'admin'
      and activo
      and id <> old.id;
    if otros = 0 then
      raise exception 'No se puede desactivar o degradar al último admin activo'
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_proteger_ultimo_admin on public.profiles;

create trigger profiles_proteger_ultimo_admin
before update on public.profiles
for each row execute function public.proteger_ultimo_admin();

revoke all on function public.mi_perfil() from public;
revoke all on function public.mis_sucursales() from public;
revoke all on function public.es_admin() from public;
revoke all on function public.es_usuario_activo() from public;

grant execute on function public.mi_perfil() to authenticated, service_role;
grant execute on function public.mis_sucursales() to authenticated, service_role;
grant execute on function public.es_admin() to authenticated, service_role;
grant execute on function public.es_usuario_activo() to authenticated, service_role;

alter table public.configuracion_app enable row level security;
alter table public.sucursales enable row level security;
alter table public.profiles enable row level security;
alter table public.usuario_sucursales enable row level security;

alter role service_role bypassrls;

grant usage on schema public to anon, authenticated, service_role;

grant select on public.configuracion_app to anon, authenticated;
grant update (nombre_empresa, logo_url, radio_tolerancia_metros)
  on public.configuracion_app to authenticated;

grant select, insert, update, delete on public.sucursales to authenticated;

grant select on public.profiles to authenticated;
grant update (nombre_completo) on public.profiles to authenticated;

grant select on public.usuario_sucursales to authenticated;

grant all on public.configuracion_app, public.sucursales, public.profiles, public.usuario_sucursales
  to service_role;

create policy configuracion_lectura on public.configuracion_app
for select to anon, authenticated
using (true);

create policy configuracion_admin_actualiza on public.configuracion_app
for update to authenticated
using (public.es_admin())
with check (public.es_admin());

create policy sucursales_lectura on public.sucursales
for select to authenticated
using (public.es_usuario_activo());

create policy sucursales_admin_insert on public.sucursales
for insert to authenticated
with check (public.es_admin());

create policy sucursales_admin_update on public.sucursales
for update to authenticated
using (public.es_admin())
with check (public.es_admin());

create policy sucursales_admin_delete on public.sucursales
for delete to authenticated
using (public.es_admin());

create policy perfiles_lectura on public.profiles
for select to authenticated
using (id = auth.uid() or public.es_admin());

create policy perfiles_actualizar_propio on public.profiles
for update to authenticated
using (id = auth.uid() and public.es_usuario_activo())
with check (id = auth.uid() and public.es_usuario_activo());

create policy usuario_sucursales_lectura on public.usuario_sucursales
for select to authenticated
using (public.es_usuario_activo() and (usuario_id = auth.uid() or public.es_admin()));
