// An M+ group's card (#2304): what it says while the group is open, full and
// started, and that nobody waiting or declined shows on it.
import { assertEquals, assertStringIncludes } from 'jsr:@std/assert@1';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { mplusCardDb } from '../../../supabase/functions/discord-bot-webhook/deps.ts';
import { groupCard } from '../../../supabase/functions/discord-bot-webhook/mplus-card.ts';
import type { Group, GroupMember } from '../../../supabase/functions/_shared/mplus-group.ts';

const NOW = new Date('2026-11-01T14:00:00.000Z');
const SITE = 'https://site.test/';
const member = (player_id: number, name: string, className: string, role: string, status = 'member') =>
  ({ player_id, name, className, role, status }) as GroupMember;

export const GROUP: Group = {
  id: 7,
  teamId: 1,
  path: '/g/wga/t/phoenix/calendar/mplus#group-7',
  leader_player_id: 50,
  startsAt: '2026-11-08T01:00:00Z',
  dungeon: 'Temple of Sethraliss',
  key_min: 10,
  key_max: null,
  need_tank: 0,
  need_healer: 1,
  need_dps: 2,
  armor: 'Leather',
  note: 'Vault run',
  // The leader is not first here: the card puts them first.
  members: [
    member(1, 'Katorrí', 'Warlock', 'DPS'),
    member(50, 'Bo', 'Paladin', 'Tank'),
    member(2, 'Waiting', 'Mage', 'DPS', 'requested'),
    member(3, 'Declined', 'Mage', 'DPS', 'declined')
  ]
};
const LINK = {
  type: 2,
  style: 5,
  label: 'Open on Raid Hub',
  url: 'https://site.test/g/wga/t/phoenix/calendar/mplus#group-7'
};
const card = (over: Partial<Group> = {}, now = NOW) => groupCard({ ...GROUP, ...over }, null, now, SITE);

Deno.test('an open group shows the dungeon, when, the note, who is in it and who it needs', () => {
  assertEquals(card(), {
    embeds: [
      {
        color: 0x5b8cff,
        title: 'Temple of Sethraliss, +10',
        description: '<t:1794099600:F> (<t:1794099600:R>)\n"Vault run"',
        fields: [
          { name: 'In the group (2 of 5)', value: 'Bo (Tank, Plate), leader\nKatorrí (DPS, Cloth)' },
          { name: 'Still needs', value: 'A healer and 1 DPS\nLeather preferred' }
        ]
      }
    ],
    components: [
      { type: 1, components: [{ type: 2, style: 1, label: 'Ask to join', custom_id: 'mplus-ask:7' }, LINK] }
    ],
    allowed_mentions: { parse: [], roles: [], users: [] }
  });
});

Deno.test('a full group and a started one say so and have no Ask to join button', () => {
  const five = [50, 1, 2, 3, 4].map((id) => member(id, `P${id}`, 'Mage', 'DPS'));
  const full = card({ members: five });
  const started = card({}, new Date(GROUP.startsAt));
  for (const [c, says] of [
    [full, 'This group is full.'],
    [started, 'This run has started.']
  ] as const) {
    assertStringIncludes(c.embeds[0].description!, says);
    assertEquals(c.embeds[0].fields!.length, 1);
    assertEquals(c.components, [{ type: 1, components: [LINK] }]);
  }
});

Deno.test('a group with no note or needs leaves them out, and a name carries no mention', () => {
  const bare = groupCard(
    { ...GROUP, note: null, armor: null, need_healer: 0, need_dps: 0, members: [member(50, '<@1>', 'Mage', 'DPS')] },
    '300000000000000003',
    NOW,
    undefined
  );
  assertEquals(bare.content, '<@&300000000000000003> @1 started an M+ group.');
  assertEquals(bare.embeds[0].description, '<t:1794099600:F> (<t:1794099600:R>)');
  assertEquals(bare.embeds[0].fields, [{ name: 'In the group (1 of 5)', value: '@1 (DPS, Cloth), leader' }]);
  assertEquals(bare.allowed_mentions, { parse: [], roles: ['300000000000000003'], users: [] });
});

Deno.test('a card marked due while it was being edited stays due', async () => {
  const card = { groupId: 7, channelId: '1', messageId: '2', refreshAt: '2026-11-01T14:00:00.123456+00:00' };
  // How many rows the first update matches: none once something moved refresh_at.
  for (const matched of [1, 0]) {
    const sent: { at: string | null; next: string | null }[] = [];
    const fetch = async (input: string | URL | Request, init?: RequestInit) => {
      const req = new Request(input, init);
      const params = new URL(req.url).searchParams;
      assertEquals([req.method, params.get('group_id')], ['PATCH', 'eq.7']);
      sent.push({ at: params.get('refresh_at'), next: (await req.json()).refresh_at });
      return Response.json(Array(matched).fill({ group_id: 7 }));
    };
    const client = createClient('http://db.test', 'key', {
      global: { fetch },
      auth: { persistSession: false, autoRefreshToken: false }
    });
    await mplusCardDb(() => client).settle(card, GROUP.startsAt);
    assertEquals(sent[0], { at: `eq.${card.refreshAt}`, next: GROUP.startsAt });
    assertEquals(sent.length, matched ? 1 : 2);
    // Due again now, whatever it was moved to.
    if (!matched) assertEquals([sent[1].at, Date.parse(sent[1].next!) <= Date.now()], [null, true]);
  }
});
