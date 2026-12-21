-- Fase 1: configuración, sucursales, perfiles y asignaciones de sucursales.

create type public.rol_usuario as enum ('admin', 'gerente', 'jefe_operativo', 'supervisor');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table public.configuracion_app (
  id boolean primary key default true check (id),
  nombre_empresa text not null check (btrim(nombre_empresa) <> ''),
  logo_url text check (logo_url is null or logo_url ~ '^https://'),
  radio_tolerancia_metros integer not null default 150
    check (radio_tolerancia_metros between 10 and 5000),
  updated_at timestamptz not null default now()
);

create trigger configuracion_app_updated_at
before update on public.configuracion_app
for each row execute function public.set_updated_at();

insert into public.configuracion_app (id, nombre_empresa)
values (true, 'M&M Comunicaciones');

create or replace function public.normalizar_sucursal()
returns trigger
language plpgsql
as $$
begin
  new.nombre := upper(btrim(new.nombre));
  if new.nombre = '' then
    raise exception 'El nombre de la sucursal es obligatorio' using errcode = '23514';
  end if;
  return new;
end;
$$;

create table public.sucursales (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  created_at timestamptz not null default now(),
  constraint sucursales_nombre_normalizado
    check (nombre = upper(btrim(nombre)) and nombre <> '')
);

create trigger sucursales_normalizar
before insert or update of nombre on public.sucursales
for each row execute function public.normalizar_sucursal();

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  nombre_completo text not null check (btrim(nombre_completo) <> ''),
  email text not null unique check (email = lower(btrim(email)) and email <> ''),
  rol public.rol_usuario not null default 'supervisor',
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create index profiles_rol_activo_idx on public.profiles (rol) where activo;

create table public.usuario_sucursales (
  usuario_id uuid not null references public.profiles(id) on delete cascade,
  sucursal_id uuid not null references public.sucursales(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (usuario_id, sucursal_id)
);

create index usuario_sucursales_sucursal_idx on public.usuario_sucursales (sucursal_id);
