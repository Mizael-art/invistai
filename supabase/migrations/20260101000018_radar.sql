-- =====================================================================
-- TRADEON Radar — app de desktop (Windows) exclusivo para assinantes PRO/MAX ("VIP").
--  * app_releases: versões publicadas (metadados). Qualquer usuário logado vê as PUBLICADAS
--    (para mostrar versão/tamanho/SHA-256 na página); só administradores publicam (função abaixo).
--  * app_downloads: registro de downloads (cada usuário insere/lê só os próprios).
--  * Arquivo binário no Storage, bucket PRIVADO "apps". Só quem tem plano PRO/MAX consegue gerar
--    a URL assinada (política de SELECT em storage.objects) — a página e a API repetem a checagem.
--  * Login do app de desktop: feito pela API do site (/api/radar/session), sem service_role.
-- =====================================================================

create table if not exists public.app_releases (
  id uuid primary key default gen_random_uuid(),
  app text not null default 'radar' check (app in ('radar')),
  version text not null check (version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  platform text not null default 'windows' check (platform in ('windows')),
  storage_path text not null check (storage_path ~ '^radar/[A-Za-z0-9._\-/]{1,200}$' and storage_path !~ '\.\.'),
  size_bytes bigint check (size_bytes is null or size_bytes > 0),
  sha256 text check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  notes text check (char_length(notes) <= 4000),
  published boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (app, platform, version)
);
create index if not exists app_releases_latest_idx on public.app_releases (app, platform, created_at desc) where published;
alter table public.app_releases enable row level security;
create policy "app_releases_select_published" on public.app_releases for select to authenticated
  using (published or public.am_admin());
revoke all on public.app_releases from anon, authenticated;
grant select on public.app_releases to authenticated;

create table if not exists public.app_downloads (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  release_id uuid not null references public.app_releases(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists app_downloads_user_idx on public.app_downloads (user_id, created_at desc);
alter table public.app_downloads enable row level security;
create policy "app_downloads_select_own" on public.app_downloads for select to authenticated using (user_id = auth.uid());
create policy "app_downloads_insert_own_vip" on public.app_downloads for insert to authenticated
  with check (user_id = auth.uid() and public.my_plan() in ('pro','max'));
revoke all on public.app_downloads from anon, authenticated;
grant select, insert on public.app_downloads to authenticated;

-- Publicação (somente administradores). O arquivo deve ter sido enviado antes para apps/<storage_path>.
create or replace function public.admin_publish_release(p_version text, p_storage_path text, p_size bigint default null,
  p_sha256 text default null, p_notes text default null, p_publish boolean default true) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin(); rid uuid;
begin
  insert into public.app_releases (app, version, platform, storage_path, size_bytes, sha256, notes, published, created_by)
  values ('radar', p_version, 'windows', p_storage_path, p_size, lower(p_sha256), p_notes, p_publish, uid)
  on conflict (app, platform, version) do update set storage_path = excluded.storage_path, size_bytes = excluded.size_bytes,
    sha256 = excluded.sha256, notes = excluded.notes, published = excluded.published
  returning id into rid;
  return rid;
end $$;
revoke execute on function public.admin_publish_release(text, text, bigint, text, text, boolean) from public, anon;
grant execute on function public.admin_publish_release(text, text, bigint, text, text, boolean) to authenticated;

-- Storage: bucket privado + leitura só para PRO/MAX (o Supabase cria o esquema storage; fora dele, pula).
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'objects') then
    insert into storage.buckets (id, name, public) values ('apps', 'apps', false) on conflict (id) do nothing;
    drop policy if exists "apps_read_vip" on storage.objects;
    create policy "apps_read_vip" on storage.objects for select to authenticated
      using (bucket_id = 'apps' and public.my_plan() in ('pro','max'));
  end if;
end $$;
