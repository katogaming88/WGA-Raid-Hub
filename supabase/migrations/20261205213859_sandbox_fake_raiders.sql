-- #2029: the Sandbox team gets 20 fake raiders, so its pages aren't empty.
--
-- The Sandbox (slug 'sandbox', the guild test's team, #1347) had 4 people on
-- it, so loot priority, the lineup grid and the roster looked nearly empty to
-- testers and to the video tour (#1697). Kat asked for 20 fake players and
-- picked a migration over adding Members by hand, since a hand-added Member
-- has no character and shows on none of those pages (2026-12-05). It is the
-- one exception to #1347's "filled through the site".
--
-- Each is an unclaimed character, as Immolation's unclaimed ones are, with a
-- spec: 2 tanks, 4 healers, 7 melee, 7 ranged. The realm 'Sandbox' is made
-- up, so no name can match a real character and nobody's real gear is
-- pulled in; Blizzard answers 404 for each, which the gear read skips. They
-- joined on Season MID2's first day, so the Roster's "joined recently"
-- checks don't list all 20. Nothing is added where there is no Sandbox team
-- (the local seed, CI), and a second run adds nothing: on conflict with no
-- target covers both unique keys, name_realm and name_realm_key.

insert into public.players (team_id, name_realm, class_spec_id, join_date)
select t.id, v.name_realm, cs.id, date '2026-08-11'
  from public.teams t
 cross join (values
   ('Ironvow-Sandbox', 'Warrior', 'Protection'),
   ('Mossbrew-Sandbox', 'Monk', 'Brewmaster'),
   ('Dawnmend-Sandbox', 'Paladin', 'Holy'),
   ('Tidewhisper-Sandbox', 'Shaman', 'Restoration'),
   ('Glimmerleaf-Sandbox', 'Druid', 'Restoration'),
   ('Verdantwing-Sandbox', 'Evoker', 'Preservation'),
   ('Ashblade-Sandbox', 'Warrior', 'Fury'),
   ('Rimefang-Sandbox', 'Death Knight', 'Frost'),
   ('Quietstep-Sandbox', 'Rogue', 'Subtlety'),
   ('Stormfist-Sandbox', 'Monk', 'Windwalker'),
   ('Brightoath-Sandbox', 'Paladin', 'Retribution'),
   ('Felscar-Sandbox', 'Demon Hunter', 'Havoc'),
   ('Thornclaw-Sandbox', 'Druid', 'Feral'),
   ('Emberwick-Sandbox', 'Mage', 'Fire'),
   ('Hollowsong-Sandbox', 'Warlock', 'Affliction'),
   ('Farshot-Sandbox', 'Hunter', 'Marksmanship'),
   ('Duskveil-Sandbox', 'Priest', 'Shadow'),
   ('Skyrend-Sandbox', 'Shaman', 'Elemental'),
   ('Starfall-Sandbox', 'Druid', 'Balance'),
   ('Cinderscale-Sandbox', 'Evoker', 'Devastation')
 ) as v(name_realm, class, spec)
  join public.classes_specs cs on cs.class = v.class and cs.spec = v.spec
 where t.slug = 'sandbox'
on conflict do nothing;
