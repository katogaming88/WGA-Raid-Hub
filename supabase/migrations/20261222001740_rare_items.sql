-- #2231 part 3: rare items, built first by Build every order on the Priority
-- page so they get the spread of first spots before the rest.
--
-- Rare is a scarce item with a special effect (Kat, 2026-12-19). The boss is
-- not the signal; a weapon or armor piece with an Equip or Use effect is, once
-- tier tokens are left out. Trinkets, rings and necks nearly all have an
-- effect, so officers tag those by hand. So:
--
--   1. items.has_effect: whether a raid weapon or armor piece has an Equip or
--      Use line on Wowhead's tooltip (scripts/fetch-item-effects.js). Null is
--      not read yet. Filled below for Midnight Season 2's and Season 3's raids;
--      21 of 287 pieces have one, among them every example in the issue
--      (Kor'golar, Echoes of Midnight, Val'denar, Shattered Graft of the Host,
--      Venomkeeper's Horrific Cowl). The app suggests these as rare.
--   2. team_rare_items: an officer's call on an item for a team and season,
--      either way: rare = true tags it (a trinket, say), rare = false turns a
--      suggestion down. No row leaves the suggestion standing. Officers who
--      manage loot write it; officers who view loot read it.
--
-- No existing row is changed except has_effect, which is new.

alter table public.items add column has_effect boolean;

comment on column public.items.has_effect is
  'Whether a raid weapon or armor piece has an Equip or Use effect on its Wowhead tooltip (#2231), read by scripts/fetch-item-effects.js. Null when not read: trinkets, rings, necks and tier tokens are never read, and other items until a season''s catalog is. The Priority page suggests a piece with one as rare.';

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
  'The person who made the call, set by the trigger.';
comment on column public.team_rare_items.set_at is
  'When the call was made, set by the trigger.';

alter table public.team_rare_items owner to postgres;
alter table public.team_rare_items enable row level security;

-- Who made the call and when, whatever the client sends.
create function public.team_rare_items_stamp()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.set_by := public.my_person_id();
  new.set_at := now();
  return new;
end $$;

revoke all on function public.team_rare_items_stamp() from public, anon;

create trigger trg_team_rare_items_stamp
  before insert or update on public.team_rare_items
  for each row execute function public.team_rare_items_stamp();

create policy "Claude readers read team_rare_items" on public.team_rare_items
  for select to claude_readers using (true);
create policy "Officers read team_rare_items" on public.team_rare_items for select
  using (((team_id = any ((select my_permission_team_ids('view_loot'::text))::integer[])) or (select is_site_admin())));
create policy "Officers add team_rare_items" on public.team_rare_items for insert
  with check (((team_id = any ((select my_permission_team_ids('manage_loot'::text))::integer[])) or (select is_site_admin())));
create policy "Officers change team_rare_items" on public.team_rare_items for update
  using (((team_id = any ((select my_permission_team_ids('manage_loot'::text))::integer[])) or (select is_site_admin())))
  with check (((team_id = any ((select my_permission_team_ids('manage_loot'::text))::integer[])) or (select is_site_admin())));
create policy "Officers remove team_rare_items" on public.team_rare_items for delete
  using (((team_id = any ((select my_permission_team_ids('manage_loot'::text))::integer[])) or (select is_site_admin())));

revoke all on table public.team_rare_items from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.team_rare_items to authenticated;
grant select, insert, update, delete on table public.team_rare_items to service_role;

-- has_effect for Season 2's and Season 3's raid weapons and armor, from
-- scripts/fetch-item-effects.js on 2026-12-22 (live tooltip, PTR for the
-- items the live site does not have yet).
update public.items i
   set has_effect = v.has_effect
  from (values
  (268196, false),
  (268197, false),
  (268198, false),
  (268199, false),
  (268200, false),
  (268201, false),
  (268202, true),
  (268203, false),
  (268204, false),
  (268205, false),
  (268206, false),
  (268207, true),
  (268208, false),
  (268209, true),
  (268210, false),
  (268211, false),
  (268213, true),
  (268214, false),
  (268215, true),
  (268216, false),
  (268217, false),
  (268218, false),
  (268219, false),
  (268220, false),
  (268221, false),
  (268222, false),
  (268223, false),
  (268224, false),
  (268225, false),
  (268226, false),
  (268227, false),
  (268228, false),
  (268229, false),
  (268230, false),
  (268231, false),
  (268232, false),
  (268233, false),
  (268234, false),
  (268235, false),
  (268236, false),
  (268237, false),
  (268238, false),
  (268239, false),
  (268240, false),
  (268241, false),
  (268242, false),
  (268243, false),
  (268244, false),
  (268245, false),
  (268246, false),
  (268247, false),
  (268248, false),
  (268253, false),
  (268254, false),
  (268255, false),
  (268256, false),
  (268257, false),
  (268258, false),
  (268259, false),
  (268260, false),
  (268261, false),
  (268262, false),
  (268263, false),
  (268264, false),
  (270930, false),
  (271092, true),
  (271093, true),
  (271434, false),
  (271435, false),
  (271436, false),
  (271438, false),
  (271440, false),
  (271441, false),
  (271444, false),
  (271445, false),
  (271454, false),
  (271455, false),
  (271456, false),
  (271457, false),
  (271459, false),
  (271463, false),
  (271464, false),
  (271465, false),
  (271466, false),
  (271468, false),
  (271472, false),
  (271473, false),
  (271474, false),
  (271475, false),
  (271477, false),
  (271481, false),
  (271482, false),
  (271483, false),
  (271484, false),
  (271486, false),
  (271490, false),
  (271491, false),
  (271492, false),
  (271493, false),
  (271495, false),
  (271499, false),
  (271500, false),
  (271501, false),
  (271502, false),
  (271504, false),
  (271508, false),
  (271509, false),
  (271510, false),
  (271511, false),
  (271513, false),
  (271517, false),
  (271518, false),
  (271519, false),
  (271520, false),
  (271522, false),
  (271526, false),
  (271527, false),
  (271528, false),
  (271529, false),
  (271531, false),
  (271535, false),
  (271536, false),
  (271537, false),
  (271538, false),
  (271540, false),
  (271544, false),
  (271545, false),
  (271546, false),
  (271547, false),
  (271549, false),
  (271553, false),
  (271554, false),
  (271555, false),
  (271556, false),
  (271558, false),
  (271562, false),
  (271563, false),
  (271564, false),
  (271565, false),
  (271567, false),
  (271874, true),
  (271875, true),
  (271876, true),
  (271878, true),
  (280799, true),
  (281056, true),
  (281235, true),
  (281236, true),
  (281238, true),
  (281239, true),
  (281755, false),
  (281756, false),
  (281757, false),
  (281758, false),
  (281760, false),
  (281764, false),
  (281765, false),
  (281766, false),
  (281767, false),
  (281769, false),
  (281773, false),
  (281774, false),
  (281775, false),
  (281776, false),
  (281778, false),
  (281782, false),
  (281783, false),
  (281784, false),
  (281785, false),
  (281787, false),
  (281791, false),
  (281792, false),
  (281793, false),
  (281794, false),
  (281796, false),
  (281800, false),
  (281801, false),
  (281802, false),
  (281803, false),
  (281805, false),
  (281809, false),
  (281810, false),
  (281811, false),
  (281812, false),
  (281814, false),
  (281818, false),
  (281819, false),
  (281820, false),
  (281821, false),
  (281823, false),
  (281827, false),
  (281828, false),
  (281829, false),
  (281830, false),
  (281832, false),
  (281836, false),
  (281837, false),
  (281838, false),
  (281839, false),
  (281841, false),
  (281845, false),
  (281846, false),
  (281847, false),
  (281848, false),
  (281850, false),
  (281854, false),
  (281855, false),
  (281856, false),
  (281857, false),
  (281859, false),
  (281863, false),
  (281864, false),
  (281865, false),
  (281866, false),
  (281868, false),
  (282432, false),
  (282433, false),
  (282434, false),
  (282435, false),
  (282436, false),
  (282438, false),
  (282439, false),
  (282440, false),
  (282442, false),
  (282445, false),
  (282446, false),
  (282449, false),
  (282450, false),
  (282451, false),
  (282452, false),
  (282453, false),
  (282454, false),
  (282455, false),
  (282456, false),
  (282458, false),
  (282459, false),
  (282463, false),
  (282465, false),
  (282466, false),
  (282467, false),
  (282468, false),
  (282469, false),
  (282470, false),
  (282471, false),
  (282472, false),
  (282473, false),
  (282474, false),
  (282477, false),
  (282482, false),
  (282483, false),
  (282484, false),
  (282486, false),
  (282487, false),
  (282488, false),
  (282489, false),
  (282491, false),
  (282493, false),
  (282494, false),
  (282495, false),
  (282503, false),
  (282504, false),
  (282520, false),
  (282521, false),
  (282522, false),
  (282523, false),
  (282524, false),
  (282525, false),
  (282526, false),
  (282527, false),
  (282528, false),
  (282529, false),
  (282530, false),
  (282531, false),
  (282532, false),
  (282533, false),
  (282534, false),
  (282537, false),
  (282538, false),
  (282539, false),
  (282540, false),
  (282541, false),
  (282542, true),
  (282543, false),
  (282544, false),
  (284458, true),
  (284590, true),
  (290267, true)
  ) as v (wow_item_id, has_effect)
 where i.wow_item_id = v.wow_item_id;
