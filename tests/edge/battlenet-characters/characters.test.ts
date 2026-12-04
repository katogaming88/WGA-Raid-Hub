// battlenet-characters' pure half: reading Blizzard's answers and choosing
// what a raider is shown and what may be saved.
import { assertEquals } from 'jsr:@std/assert@1';
import {
  MAX_LEVEL,
  atMaxLevel,
  battlenetAccountIdOf,
  charactersOf,
  detailOf,
  foreverCharactersOf,
  pickedFrom,
  summaryPath
} from '../../../supabase/functions/_shared/battlenet.ts';

// The shape /profile/user/wow answers with, trimmed to the fields read.
export const PROFILE = {
  wow_accounts: [
    {
      id: 1,
      characters: [
        {
          id: 101,
          name: 'Grihz',
          realm: { name: 'Illidan', slug: 'illidan' },
          playable_class: { name: 'Shaman' },
          level: 90
        },
        {
          id: 102,
          name: 'Lowbie',
          realm: { name: 'Area 52', slug: 'area-52' },
          playable_class: { name: 'Mage' },
          level: 12
        }
      ]
    },
    {
      id: 2,
      characters: [
        {
          id: 201,
          name: 'Ëlune',
          realm: { name: "Kel'Thuzad", slug: 'kelthuzad' },
          playable_class: { name: 'Priest' },
          level: 90
        },
        { id: 202, realm: { name: 'Illidan', slug: 'illidan' }, level: 90 }
      ]
    }
  ]
};

Deno.test('the account id is the userinfo sub, falling back to the numeric id', () => {
  assertEquals(battlenetAccountIdOf({ sub: '123', id: 123, battletag: 'Kat#1' }), '123');
  assertEquals(battlenetAccountIdOf({ id: 456 }), '456');
  assertEquals(battlenetAccountIdOf({}), null);
  assertEquals(battlenetAccountIdOf(null), null);
});

Deno.test('reads every character on every WoW account, dropping entries with no name', () => {
  assertEquals(charactersOf(PROFILE), [
    { blizzard_id: 101, name: 'Grihz', realm: 'Illidan', realm_slug: 'illidan', class_name: 'Shaman', level: 90 },
    { blizzard_id: 102, name: 'Lowbie', realm: 'Area 52', realm_slug: 'area-52', class_name: 'Mage', level: 12 },
    { blizzard_id: 201, name: 'Ëlune', realm: "Kel'Thuzad", realm_slug: 'kelthuzad', class_name: 'Priest', level: 90 }
  ]);
  assertEquals(charactersOf({}), []);
  assertEquals(charactersOf(null), []);
});

Deno.test('only max-level characters are shown', () => {
  assertEquals(MAX_LEVEL, 90);
  assertEquals(
    atMaxLevel(charactersOf(PROFILE)).map((c) => c.blizzard_id),
    [101, 201]
  );
});

Deno.test('spec and item level come from the summary, and a locked profile gives nulls', () => {
  assertEquals(detailOf({ active_spec: { name: 'Restoration' }, equipped_item_level: 704 }), {
    spec_name: 'Restoration',
    item_level: 704
  });
  assertEquals(detailOf(null), { spec_name: null, item_level: null });
});

Deno.test('a pick keeps only ids the raider was shown; no save field means no save', () => {
  const shown = atMaxLevel(charactersOf(PROFILE)).map((c) => ({ ...c, spec_name: null, item_level: null }));
  assertEquals(
    pickedFrom(shown, [201, 102, 999, '101']).map((c) => c.blizzard_id),
    [201]
  );
  assertEquals(pickedFrom(shown, []), []);
  assertEquals(pickedFrom(shown, 'nonsense'), []);
  assertEquals(pickedFrom(shown, undefined), null);
});

Deno.test('the summary path lower-cases and encodes the name', () => {
  assertEquals(
    summaryPath({
      blizzard_id: 201,
      name: 'Ëlune',
      realm: "Kel'Thuzad",
      realm_slug: 'kelthuzad',
      class_name: null,
      level: 90
    }),
    '/profile/wow/character/kelthuzad/%C3%ABlune'
  );
});

// The Forever list (#2000), as profile-forever-us answered for a real account on
// 2026-12-03: no realm, a surname and a ruleset. Two characters share a first
// name, and the id 101 is also a retail character's in PROFILE above.
export const FOREVER_PROFILE = {
  wow_accounts: [
    {
      id: 9,
      characters: [
        {
          id: 101,
          name: 'Katorri',
          surname: 'Lothian',
          ruleset: { id: 2, name: 'Normal' },
          playable_class: { name: 'Warlock' },
          level: 1
        },
        { id: 301, name: 'Katorri', surname: 'Vale', ruleset: { id: 3, name: 'PvP' }, level: 24 },
        { id: 302, name: 'Nosurname', level: 10 },
        { id: 303, name: 'Retailish', realm: { name: 'Illidan', slug: 'illidan' }, level: 60 }
      ]
    }
  ]
};

Deno.test('reads Forever characters by surname and ruleset, dropping entries with no surname', () => {
  assertEquals(foreverCharactersOf(FOREVER_PROFILE), [
    {
      game: 'forever',
      blizzard_id: 101,
      name: 'Katorri',
      surname: 'Lothian',
      ruleset: 'Normal',
      class_name: 'Warlock',
      level: 1
    },
    { game: 'forever', blizzard_id: 301, name: 'Katorri', surname: 'Vale', ruleset: 'PvP', class_name: null, level: 24 }
  ]);
  assertEquals(foreverCharactersOf(null), []);
  assertEquals(foreverCharactersOf(PROFILE), []);
});
