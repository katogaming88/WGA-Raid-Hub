-- #1452: link the Sync app to a Raid Hub account from a page on the site, and
-- unlink it from the profile (Kat, 2026-10-04: the way Viserio does it).
--
-- The Sync app opens /sync/link with its device name, its system, a
-- challenge and the local port it listens on. The officer approves there, the
-- page makes a one-time code bound to the challenge and the account, and the
-- browser hands it to the Sync app on 127.0.0.1. The Sync app trades the code
-- and the secret behind the challenge for a device key (the challenge is the
-- base64url SHA-256 of the secret, as in OAuth's PKCE). Only hashes of codes
-- and keys are stored. Every Sync call sends the key; the sync Edge Function
-- asks sync_device_access() whose it is and which teams it may act for, from
-- the account's roles at that moment, so a demoted officer loses access on
-- their next call with nothing to revoke.
--
-- 1. sync_link_codes and sync_devices: no client role reads or writes them.
-- 2. create_sync_link_code(): the signed-in account approves a link.
-- 3. redeem_sync_link_code(): the code and secret become a device key. For the
--    service role (the sync Edge Function) only.
-- 4. sync_device_access(): a key's person and teams. Service role only.
-- 5. my_sync_devices() and unlink_sync_device(): the profile's Linked devices.

-- 1.
create table public.sync_link_codes (
  code_hash bytea primary key,
  person_id integer not null references public.people (id) on delete cascade,
  challenge text not null check (challenge ~ '^[A-Za-z0-9_-]{43}$'),
  device_name text not null check (char_length(device_name) between 1 and 64),
  device_system text not null check (char_length(device_system) between 1 and 32),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

comment on table public.sync_link_codes is
  'One-time codes from the Sync app''s link page (#1452): a hash of the code, the account that approved it, and the PKCE-style challenge it is bound to. Expire in 5 minutes and work once. Only the database''s own functions touch it.';

create table public.sync_devices (
  id bigint generated always as identity primary key,
  person_id integer not null references public.people (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 64),
  system text not null check (char_length(system) between 1 and 32),
  key_hash bytea not null unique,
  linked_at timestamptz not null default now(),
  last_used_at timestamptz,
  unlinked_at timestamptz
);

comment on table public.sync_devices is
  'Linked Sync apps (#1452): whose account each acts for, a hash of its device key, when it was linked and last used, and when it was unlinked. An unlinked device''s key is refused. Read through my_sync_devices(); only the database''s own functions write it.';

create index sync_devices_person_idx on public.sync_devices (person_id);

alter table public.sync_link_codes enable row level security;
alter table public.sync_devices enable row level security;

revoke all on table public.sync_link_codes from public, anon, authenticated, service_role;
revoke all on table public.sync_devices from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.sync_link_codes to service_role;
grant select, insert, update, delete on table public.sync_devices to service_role;

-- 2.
create function public.create_sync_link_code(p_challenge text, p_device_name text, p_device_system text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_person integer := my_person_id();
  v_code text;
begin
  if v_person is null then
    raise exception 'Sign in to link the Sync app.';
  end if;
  if p_challenge is null or p_challenge !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'The Sync app sent a link request this page cannot read. Start the link again from the Sync app.';
  end if;
  if coalesce(btrim(p_device_name), '') = '' or coalesce(btrim(p_device_system), '') = '' then
    raise exception 'The Sync app did not say which computer it is on. Start the link again from the Sync app.';
  end if;
  -- Old codes are only kept long enough to refuse a second use.
  delete from sync_link_codes where expires_at < now() - interval '1 day';
  -- 244 random bits from two v4 uuids; no extension needed.
  v_code := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into sync_link_codes (code_hash, person_id, challenge, device_name, device_system, expires_at)
  values (sha256(convert_to(v_code, 'UTF8')), v_person, p_challenge,
          left(btrim(p_device_name), 64), left(btrim(p_device_system), 32), now() + interval '5 minutes');
  return v_code;
end;
$$;

revoke all on function public.create_sync_link_code(text, text, text) from public;
revoke execute on function public.create_sync_link_code(text, text, text) from anon;
grant execute on function public.create_sync_link_code(text, text, text) to authenticated;

-- 3.
-- Returns {"key": ...}, or {"error": "expired" | "wrong_secret"}. It returns
-- rather than raises, so the code is marked used even when the secret is wrong
-- (a raise would undo that), and a code cannot be guessed at.
create function public.redeem_sync_link_code(p_code text, p_verifier text)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_row sync_link_codes;
  v_key text;
begin
  update sync_link_codes
     set used_at = now()
   where code_hash = sha256(convert_to(coalesce(p_code, ''), 'UTF8'))
     and used_at is null
  returning * into v_row;
  if v_row.code_hash is null or v_row.expires_at <= now() then
    return jsonb_build_object('error', 'expired');
  end if;
  if p_verifier is null
     or rtrim(translate(encode(sha256(convert_to(p_verifier, 'UTF8')), 'base64'), '+/', '-_'), '=') <> v_row.challenge then
    return jsonb_build_object('error', 'wrong_secret');
  end if;
  v_key := 'wgas_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into sync_devices (person_id, name, system, key_hash)
  values (v_row.person_id, v_row.device_name, v_row.device_system, sha256(convert_to(v_key, 'UTF8')));
  -- Old codes are only kept long enough to refuse a second use.
  delete from sync_link_codes where expires_at < now() - interval '1 day';
  return jsonb_build_object('key', v_key);
end;
$$;

revoke all on function public.redeem_sync_link_code(text, text) from public;
revoke execute on function public.redeem_sync_link_code(text, text) from anon, authenticated;
grant execute on function public.redeem_sync_link_code(text, text) to service_role;

-- 4.
create function public.sync_device_access(p_key text)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_device sync_devices;
begin
  update sync_devices
     set last_used_at = now()
   where key_hash = sha256(convert_to(coalesce(p_key, ''), 'UTF8'))
     and unlinked_at is null
  returning * into v_device;
  if v_device.id is null then
    return null;
  end if;
  -- The teams it may act for are read now, from the account's current ranks:
  -- manage_loot, the loot council (Kat, 2026-12-01, #1440).
  return jsonb_build_object(
    'device_id', v_device.id,
    'person_id', v_device.person_id,
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) order by t.name)
        from teams t
       where t.archived_at is null
         and t.id in (
           select m.team_id from team_members m
            where m.person_id = v_device.person_id and m.archived_at is null
              and (m.rank = 'owner'
                   or exists (select 1 from team_rank_permissions p
                               where p.team_id = m.team_id and p.rank = m.rank
                                 and p.permission = 'manage_loot')))
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.sync_device_access(text) from public;
revoke execute on function public.sync_device_access(text) from anon, authenticated;
grant execute on function public.sync_device_access(text) to service_role;

-- 5.
create function public.my_sync_devices()
returns table (id bigint, name text, system text, linked_at timestamptz, last_used_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select d.id, d.name, d.system, d.linked_at, d.last_used_at
    from sync_devices d
   where d.person_id = my_person_id() and d.unlinked_at is null
   order by d.linked_at desc;
$$;

revoke all on function public.my_sync_devices() from public;
revoke execute on function public.my_sync_devices() from anon;
grant execute on function public.my_sync_devices() to authenticated;

create function public.unlink_sync_device(p_device_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update sync_devices
     set unlinked_at = now()
   where id = p_device_id and person_id = my_person_id() and unlinked_at is null;
  if not found then
    raise exception 'That device is not linked to your account.';
  end if;
end;
$$;

revoke all on function public.unlink_sync_device(bigint) from public;
revoke execute on function public.unlink_sync_device(bigint) from anon;
grant execute on function public.unlink_sync_device(bigint) to authenticated;
