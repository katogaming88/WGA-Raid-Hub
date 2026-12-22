-- #2231 part 3: rare items, built first by Build every order on the Priority
-- page so they get the spread of first spots before the rest.
--
-- Rare is a scarce item with a special effect (Kat, 2026-12-19). The boss is
-- not the signal; an Equip or Use effect is, once tier tokens are left out,
-- and on a ring or neck so is an extra socket: every ring and neck gets one
-- socket, and Wowhead shows only the extra (Kat, 2026-12-22). Trinkets nearly
-- all have an effect, so officers tag those by hand. So:
--
--   1. items.has_effect and items.has_socket: an Equip or Use line, and a
--      socket, on Wowhead's tooltip (scripts/fetch-item-effects.js). A raid's
--      own "Damage taken from Deadly Venom ..." line, on most of Season 2's
--      rings and necks, is the raid's mechanic and does not count. Null is not
--      read yet. Filled below for Midnight Season 2's and Season 3's raid
--      weapons, armor, rings and necks: 23 of 302 have an effect, among them
--      every example in the issue (Kor'golar, Echoes of Midnight, Val'denar,
--      Shattered Graft of the Host, Venomkeeper's Horrific Cowl), and 1 a
--      socket. The app suggests an item with an effect as rare, and a ring
--      or neck with a socket.
--   2. team_rare_items: an officer's call on an item for a team and season,
--      either way: rare = true tags it (a trinket, say), rare = false turns a
--      suggestion down. No row leaves the suggestion standing. Officers who
--      view or manage loot read it; officers who manage loot write it through
--      set_rare_item(), which stamps who and when and writes the audit log
--      (CodeRabbit on PR #2268).
--
-- No existing row is changed except has_effect and has_socket, which are new.

alter table public.items add column has_effect boolean;
alter table public.items add column has_socket boolean;

comment on column public.items.has_effect is
  'Whether a raid weapon, armor piece, ring or neck has an Equip or Use effect on its Wowhead tooltip (#2231), not counting a raid''s own damage-taken line, read by scripts/fetch-item-effects.js. Null when not read: trinkets and tier tokens are never read, and other items until a season''s catalog is. The Priority page suggests an item with one as rare.';

comment on column public.items.has_socket is
  'Whether the item''s Wowhead tooltip shows a socket (#2231), read with has_effect. On a ring or neck that is the extra socket a rare one drops with, and the Priority page suggests it as rare.';

create table public.team_rare_items (
  team_id integer not null references public.teams(id) on delete cascade,
  season text not null references public.seasons(code),
  item_id integer not null references public.items(id) on delete cascade,
  rare boolean not null,
  set_by integer references public.people(id) on delete set null,
  set_at timestamp with time zone not null default now(),
  primary key (team_id, season, item_id)
);

comment on table public.team_rare_items is
  'An officer''s call on whether an item is rare for a team and season (#2231): rare items are built first by Build every order. rare = true tags it, rare = false turns down the suggestion from items.has_effect; no row leaves the suggestion standing. Written from the Priority page by officers who manage loot.';
comment on column public.team_rare_items.set_by is
  'The person who made the call, set by set_rare_item().';
comment on column public.team_rare_items.set_at is
  'When the call was made, set by set_rare_item().';

alter table public.team_rare_items owner to postgres;
alter table public.team_rare_items enable row level security;

create policy "Claude readers read team_rare_items" on public.team_rare_items
  for select to claude_readers using (true);
-- Either loot permission reads, as the app's loot pages count either one, so
-- an officer who manages loot sees the tags they set.
create policy "Officers read team_rare_items" on public.team_rare_items for select
  using (((team_id = any ((select my_permission_team_ids('view_loot'::text))::integer[]))
          or (team_id = any ((select my_permission_team_ids('manage_loot'::text))::integer[]))
          or (select is_site_admin())));

-- Read only for signed-in callers: every write goes through set_rare_item().
revoke all on table public.team_rare_items from public, anon, authenticated, service_role;
grant select on table public.team_rare_items to authenticated;
grant select, insert, update, delete on table public.team_rare_items to service_role;

-- An officer's call on one item: true tags it rare, false turns the
-- suggestion down, null clears the call so the suggestion stands again. A
-- clear with nothing to clear changes nothing and logs nothing.
create function public.set_rare_item(p_team_id integer, p_season text, p_item_id integer, p_rare boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item_name text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not (public.has_team_permission(p_team_id, 'manage_loot') or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  if not exists (select 1 from public.teams where id = p_team_id) then
    raise exception 'That team is not in the team list. Reload the page.';
  end if;
  select name into v_item_name from public.items where id = p_item_id;
  if not found then
    raise exception 'That item is not in the item list. Reload the page.';
  end if;
  if not exists (select 1 from public.seasons where code = p_season) then
    raise exception 'That season is not in the season list. Reload the page.';
  end if;

  if p_rare is null then
    delete from public.team_rare_items
     where team_id = p_team_id and season = p_season and item_id = p_item_id;
    if not found then
      return;
    end if;
  else
    insert into public.team_rare_items (team_id, season, item_id, rare, set_by, set_at)
    values (p_team_id, p_season, p_item_id, p_rare, public.my_person_id(), now())
    on conflict (team_id, season, item_id) do update
      set rare = excluded.rare, set_by = excluded.set_by, set_at = excluded.set_at;
  end if;

  perform public.write_audit_log(
    p_team_id,
    'Rare Item Set',
    'items',
    p_item_id,
    jsonb_build_object('item', v_item_name, 'season', p_season, 'rare', p_rare)
  );
end $$;

revoke all on function public.set_rare_item(integer, text, integer, boolean) from public, anon;
grant execute on function public.set_rare_item(integer, text, integer, boolean) to authenticated;

-- has_effect and has_socket for Season 2's and Season 3's raid weapons, armor,
-- rings and necks, from scripts/fetch-item-effects.js on 2026-12-22 (live
-- tooltip, PTR for the items the live site does not have yet).
update public.items i
   set has_effect = v.has_effect, has_socket = v.has_socket
  from (values
  (268196, false, false),
  (268197, false, false),
  (268198, false, false),
  (268199, false, false),
  (268200, false, false),
  (268201, false, false),
  (268202, true, false),
  (268203, false, false),
  (268204, false, false),
  (268205, false, false),
  (268206, false, false),
  (268207, true, false),
  (268208, false, false),
  (268209, true, false),
  (268210, false, false),
  (268211, false, false),
  (268213, true, false),
  (268214, false, false),
  (268215, true, false),
  (268216, false, false),
  (268217, false, false),
  (268218, false, false),
  (268219, false, false),
  (268220, false, false),
  (268221, false, false),
  (268222, false, false),
  (268223, false, false),
  (268224, false, false),
  (268225, false, false),
  (268226, false, false),
  (268227, false, false),
  (268228, false, false),
  (268229, false, false),
  (268230, false, false),
  (268231, false, false),
  (268232, false, false),
  (268233, false, false),
  (268234, false, false),
  (268235, false, false),
  (268236, false, false),
  (268237, false, false),
  (268238, false, false),
  (268239, false, false),
  (268240, false, false),
  (268241, false, false),
  (268242, false, false),
  (268243, false, false),
  (268244, false, false),
  (268245, false, false),
  (268246, false, false),
  (268247, false, false),
  (268248, false, false),
  (268249, false, false),
  (268250, false, false),
  (268251, false, false),
  (268252, false, false),
  (268253, false, false),
  (268254, false, false),
  (268255, false, false),
  (268256, false, false),
  (268257, false, false),
  (268258, false, false),
  (268259, false, false),
  (268260, false, false),
  (268261, false, false),
  (268262, false, false),
  (268263, false, false),
  (268264, false, false),
  (268265, true, true),
  (268266, false, false),
  (270930, false, false),
  (271092, true, false),
  (271093, true, false),
  (271434, false, false),
  (271435, false, false),
  (271436, false, false),
  (271438, false, false),
  (271440, false, false),
  (271441, false, false),
  (271444, false, false),
  (271445, false, false),
  (271454, false, false),
  (271455, false, false),
  (271456, false, false),
  (271457, false, false),
  (271459, false, false),
  (271463, false, false),
  (271464, false, false),
  (271465, false, false),
  (271466, false, false),
  (271468, false, false),
  (271472, false, false),
  (271473, false, false),
  (271474, false, false),
  (271475, false, false),
  (271477, false, false),
  (271481, false, false),
  (271482, false, false),
  (271483, false, false),
  (271484, false, false),
  (271486, false, false),
  (271490, false, false),
  (271491, false, false),
  (271492, false, false),
  (271493, false, false),
  (271495, false, false),
  (271499, false, false),
  (271500, false, false),
  (271501, false, false),
  (271502, false, false),
  (271504, false, false),
  (271508, false, false),
  (271509, false, false),
  (271510, false, false),
  (271511, false, false),
  (271513, false, false),
  (271517, false, false),
  (271518, false, false),
  (271519, false, false),
  (271520, false, false),
  (271522, false, false),
  (271526, false, false),
  (271527, false, false),
  (271528, false, false),
  (271529, false, false),
  (271531, false, false),
  (271535, false, false),
  (271536, false, false),
  (271537, false, false),
  (271538, false, false),
  (271540, false, false),
  (271544, false, false),
  (271545, false, false),
  (271546, false, false),
  (271547, false, false),
  (271549, false, false),
  (271553, false, false),
  (271554, false, false),
  (271555, false, false),
  (271556, false, false),
  (271558, false, false),
  (271562, false, false),
  (271563, false, false),
  (271564, false, false),
  (271565, false, false),
  (271567, false, false),
  (271638, false, false),
  (271874, true, false),
  (271875, true, false),
  (271876, true, false),
  (271878, true, false),
  (280799, true, false),
  (281029, true, false),
  (281056, true, false),
  (281235, true, false),
  (281236, true, false),
  (281238, true, false),
  (281239, true, false),
  (281755, false, false),
  (281756, false, false),
  (281757, false, false),
  (281758, false, false),
  (281760, false, false),
  (281764, false, false),
  (281765, false, false),
  (281766, false, false),
  (281767, false, false),
  (281769, false, false),
  (281773, false, false),
  (281774, false, false),
  (281775, false, false),
  (281776, false, false),
  (281778, false, false),
  (281782, false, false),
  (281783, false, false),
  (281784, false, false),
  (281785, false, false),
  (281787, false, false),
  (281791, false, false),
  (281792, false, false),
  (281793, false, false),
  (281794, false, false),
  (281796, false, false),
  (281800, false, false),
  (281801, false, false),
  (281802, false, false),
  (281803, false, false),
  (281805, false, false),
  (281809, false, false),
  (281810, false, false),
  (281811, false, false),
  (281812, false, false),
  (281814, false, false),
  (281818, false, false),
  (281819, false, false),
  (281820, false, false),
  (281821, false, false),
  (281823, false, false),
  (281827, false, false),
  (281828, false, false),
  (281829, false, false),
  (281830, false, false),
  (281832, false, false),
  (281836, false, false),
  (281837, false, false),
  (281838, false, false),
  (281839, false, false),
  (281841, false, false),
  (281845, false, false),
  (281846, false, false),
  (281847, false, false),
  (281848, false, false),
  (281850, false, false),
  (281854, false, false),
  (281855, false, false),
  (281856, false, false),
  (281857, false, false),
  (281859, false, false),
  (281863, false, false),
  (281864, false, false),
  (281865, false, false),
  (281866, false, false),
  (281868, false, false),
  (282432, false, false),
  (282433, false, false),
  (282434, false, false),
  (282435, false, false),
  (282436, false, false),
  (282438, false, false),
  (282439, false, false),
  (282440, false, false),
  (282442, false, false),
  (282445, false, false),
  (282446, false, false),
  (282449, false, false),
  (282450, false, false),
  (282451, false, false),
  (282452, false, false),
  (282453, false, false),
  (282454, false, false),
  (282455, false, false),
  (282456, false, false),
  (282458, false, false),
  (282459, false, false),
  (282463, false, false),
  (282465, false, false),
  (282466, false, false),
  (282467, false, false),
  (282468, false, false),
  (282469, false, false),
  (282470, false, false),
  (282471, false, false),
  (282472, false, false),
  (282473, false, false),
  (282474, false, false),
  (282477, false, false),
  (282482, false, false),
  (282483, false, false),
  (282484, false, false),
  (282486, false, false),
  (282487, false, false),
  (282488, false, false),
  (282489, false, false),
  (282491, false, false),
  (282493, false, false),
  (282494, false, false),
  (282495, false, false),
  (282497, false, false),
  (282498, false, false),
  (282499, false, false),
  (282500, false, false),
  (282501, false, false),
  (282502, false, false),
  (282503, false, false),
  (282504, false, false),
  (282520, false, false),
  (282521, false, false),
  (282522, false, false),
  (282523, false, false),
  (282524, false, false),
  (282525, false, false),
  (282526, false, false),
  (282527, false, false),
  (282528, false, false),
  (282529, false, false),
  (282530, false, false),
  (282531, false, false),
  (282532, false, false),
  (282533, false, false),
  (282534, false, false),
  (282537, false, false),
  (282538, false, false),
  (282539, false, false),
  (282540, false, false),
  (282541, false, false),
  (282542, true, false),
  (282543, false, false),
  (282544, false, false),
  (284458, true, false),
  (284590, true, false),
  (289783, false, false),
  (290267, true, false)
  ) as v (wow_item_id, has_effect, has_socket)
 where i.wow_item_id = v.wow_item_id;
