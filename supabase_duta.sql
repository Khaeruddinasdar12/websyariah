-- Pemilihan duta FSHI
create table if not exists public.duta (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  nim text,
  prodi text,
  semester text,
  foto text,
  urut integer,
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.duta_suara (
  id uuid primary key default gen_random_uuid(),
  nim text not null unique,
  duta_id uuid not null references public.duta(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.duta_kunci (
  id integer primary key,
  kunci text not null
);

alter table public.duta enable row level security;
alter table public.duta_suara enable row level security;
alter table public.duta_kunci enable row level security;

drop policy if exists "Public can read active duta" on public.duta;
drop policy if exists "Authenticated can read duta" on public.duta;
drop policy if exists "Authenticated can insert duta" on public.duta;
drop policy if exists "Authenticated can update duta" on public.duta;
drop policy if exists "Authenticated can delete duta" on public.duta;
drop policy if exists "Authenticated can read duta suara" on public.duta_suara;

create policy "Public can read active duta"
on public.duta for select to anon
using (aktif = true);

create policy "Authenticated can read duta"
on public.duta for select to authenticated
using (true);

create policy "Authenticated can insert duta"
on public.duta for insert to authenticated
with check (true);

create policy "Authenticated can update duta"
on public.duta for update to authenticated
using (true) with check (true);

create policy "Authenticated can delete duta"
on public.duta for delete to authenticated
using (true);

create policy "Authenticated can read duta suara"
on public.duta_suara for select to authenticated
using (true);

revoke all on public.duta_kunci from anon, authenticated, public;
grant select on public.duta to anon, authenticated, service_role;
grant insert, update, delete on public.duta to authenticated, service_role;
grant select on public.duta_suara to authenticated, service_role;

create or replace function public.catat_suara_duta(p_nim text, p_duta uuid, p_kunci text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  expected text;
  chosen uuid;
begin
  select kunci into expected from public.duta_kunci where id = 1;
  if expected is null or p_kunci is null or p_kunci is distinct from expected then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  if p_nim is null or length(trim(p_nim)) < 5 then
    return jsonb_build_object('status', 'invalid');
  end if;

  select duta_id into chosen from public.duta_suara where nim = trim(p_nim);
  if chosen is not null then
    return jsonb_build_object('status', 'already', 'duta_id', chosen);
  end if;

  if not exists (select 1 from public.duta where id = p_duta and aktif = true) then
    return jsonb_build_object('status', 'missing');
  end if;

  begin
    insert into public.duta_suara (nim, duta_id) values (trim(p_nim), p_duta);
  exception when unique_violation then
    select duta_id into chosen from public.duta_suara where nim = trim(p_nim);
    return jsonb_build_object('status', 'already', 'duta_id', chosen);
  end;

  return jsonb_build_object('status', 'ok', 'duta_id', p_duta);
end;
$$;

revoke all on function public.catat_suara_duta(text, uuid, text) from public;
grant execute on function public.catat_suara_duta(text, uuid, text) to anon, authenticated, service_role;

create or replace function public.ringkasan_suara_duta()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'total', (select count(*) from public.duta_suara),
    'kandidat', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id,
        'nama', d.nama,
        'foto', d.foto,
        'suara', coalesce(s.jumlah, 0)
      ) order by coalesce(s.jumlah, 0) desc, d.urut nulls last, d.nama)
      from public.duta d
      left join (
        select duta_id, count(*)::int as jumlah
        from public.duta_suara
        group by duta_id
      ) s on s.duta_id = d.id
      where d.aktif = true
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.ringkasan_suara_duta() from public;
grant execute on function public.ringkasan_suara_duta() to anon, authenticated, service_role;

create or replace function public.reset_suara_duta()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'unauthorized';
  end if;
  delete from public.duta_suara where id is not null;
end;
$$;

revoke all on function public.reset_suara_duta() from public, anon;
grant execute on function public.reset_suara_duta() to authenticated, service_role;

notify pgrst, 'reload schema';
