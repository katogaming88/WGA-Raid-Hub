// What discord-bot-webhook posts (#959): each notice as the bot process posted
// it, and every one naming whom it may ping. The bot holds Mention Everyone
// (Kat, 2026-10-29), so `parse: []` is the only thing keeping an "@everyone"
// typed into a note from pinging the whole server.
import { assertEquals, assertStringIncludes, assertThrows } from 'jsr:@std/assert@1';
import {
  MissingFields,
  QUEUED_ACTIONS,
  buildPost,
  buildReminder
} from '../../../supabase/functions/discord-bot-webhook/posts.ts';

const ROLE = '300000000000000003';
const AT = '2026-11-01T14:00:00.000Z';

// One payload per channel post, with "@everyone" in every free-text field.
export const PAYLOADS: Record<string, Record<string, unknown>> = {
  mplusGroup: {
    groupId: 7,
    path: '/g/wga/t/phoenix/calendar/mplus#group-7',
    leader: '@everyone <@1>',
    startsAt: '2026-11-08T01:00:00Z',
    dungeon: null,
    keyMin: 10,
    keyMax: 12,
    tank: 0,
    healer: 1,
    dps: 2
  },
  signup: {
    charName: '@everyone',
    realm: 'Stormrage',
    className: 'Warlock',
    mainSpec: 'Demonology',
    offSpecs: '@here',
    role: 'DPS',
    notes: '@everyone hi'
  },
  addCharacter: { member: '@everyone', nameRealm: 'Katorrí-Stormrage', classSpec: 'Warlock Demonology DPS' },
  selfreceived: { player: 'Katorrí-Stormrage', item: '@everyone', slot: 'Trinket', source: 'Vault', notes: '@here' },
  bis: { nameRealm: 'Katorrí-Stormrage', bisLink: 'https://example.com/bis', notes: '@everyone' },
  mplus: { nameRealm: 'Katorrí-Stormrage', raiderioUrl: 'https://raider.io/x', notes: '@everyone' },
  rsvp: { charName: '@everyone', raidDate: '2026-11-04', status: 'Late', note: '@here' },
  mainswap: { fromNameRealm: '@everyone', toNameRealm: 'Katalt-Stormrage', spec: 'Demonology Warlock', notes: '@here' },
  leave: {
    event: 'set',
    nameRealm: '@everyone',
    startsOn: '2026-12-03',
    endsOn: null,
    reason: '@here',
    byOfficer: false
  },
  signupsClosed: {
    season: 'Midnight Season 3',
    joined: ['@everyone'],
    swapped: [{ from: 'Katorrí-Stormrage', to: 'Katalt-Stormrage' }],
    archived: ['@here'],
    waiting: [
      { name: 'Dknixy-Area52', reason: 'several_characters' },
      { name: 'Shared-Illidan', reason: 'character_taken' }
    ]
  }
};

const CHANNEL_POSTS = [...QUEUED_ACTIONS];

Deno.test('every queued channel post has a payload here, so the checks below cover all of them', () => {
  assertEquals(CHANNEL_POSTS.sort(), Object.keys(PAYLOADS).sort());
});

Deno.test('every channel post parses no mentions and allows only the team role', () => {
  for (const action of CHANNEL_POSTS) {
    const withRole = buildPost(action, PAYLOADS[action], ROLE, AT);
    const noRole = buildPost(action, PAYLOADS[action], null, AT);
    assertEquals(noRole.allowed_mentions, { parse: [], roles: [], users: [] }, action);
    // A new M+ group is a line of text, not a card (#1889).
    if (action !== 'mplusGroup') assertEquals(noRole.content, undefined, action);
    // addCharacter never pings, even with a role set (officers hear of adds).
    assertEquals(
      withRole.allowed_mentions,
      { parse: [], roles: action === 'addCharacter' ? [] : [ROLE], users: [] },
      action
    );
  }
});

Deno.test('the reminder DM parses no mentions', () => {
  const dm = buildReminder({ discordId: '400000000000000004', checkpoint: '24h', raidDate: '2026-11-04' });
  assertEquals(dm.allowed_mentions, { parse: [], roles: [], users: [] });
});

Deno.test('the ping goes in front of the line the bot used to post', () => {
  assertEquals(buildPost('mplus', PAYLOADS.mplus, ROLE, AT).content, `<@&${ROLE}> New M+ exclusion request received!`);
  assertEquals(
    buildPost('rsvp', PAYLOADS.rsvp, ROLE, AT).content,
    `<@&${ROLE}> @everyone marked themselves Late for 2026-11-04`
  );
  assertEquals(
    buildPost('bis', { ...PAYLOADS.bis, sameLink: true }, ROLE, AT).content,
    `<@&${ROLE}> BiS Source items changed (same link) -- please recheck!`
  );
});

Deno.test('a signup in the daily list shows what the single notice did, plus the backups', () => {
  const message = buildPost(
    'signup',
    {
      signups: [
        {
          ...PAYLOADS.signup,
          charName: 'Katorrí',
          mainSwap: true,
          swapFromNameRealm: 'Old-Stormrage',
          backupTank: false,
          backupHealer: true,
          notes: '',
          submittedAt: AT
        },
        { ...PAYLOADS.signup, charName: 'Katalt', offSpecs: 'y'.repeat(300), notes: 'x'.repeat(500), submittedAt: AT }
      ]
    },
    ROLE,
    AT
  );
  assertEquals(message.content, `<@&${ROLE}> 2 new raid signups received!`);
  const [first, second] = message.embeds[0].fields!;
  assertEquals(message.embeds[0].title, 'New Raid Signups');
  assertEquals(first.name, 'Katorrí-Stormrage');
  assertEquals(
    first.value,
    [
      'Warlock — Demonology (DPS)',
      'Off Specs: @here',
      'Backup: Heal',
      'Discord: *(not provided)*',
      'Main Swap: Yes, from Old-Stormrage',
      'Submitted: <t:1793541600:f>',
      'Notes: *(none)*'
    ].join('\n')
  );
  assertEquals(second.value.length, 250);
  // A long typed value is cut on its own, so the lines after it survive.
  assertStringIncludes(second.value, 'Main Swap: No');
  assertStringIncludes(second.value, 'Notes: x');
});

Deno.test('a signup row queued one at a time still posts', () => {
  const message = buildPost('signup', PAYLOADS.signup, null, AT);
  assertEquals(message.embeds[0].title, 'New Raid Signup');
  assertEquals(message.embeds[0].fields?.length, 1);
});

Deno.test('a field longer than Discord allows is cut, not refused', () => {
  const embed = buildPost('bis', { ...PAYLOADS.bis, notes: 'x'.repeat(5000) }, null, AT).embeds[0];
  assertEquals(embed.fields?.find((f) => f.name === 'Notes')?.value.length, 1024);
});

Deno.test('an M+ request with no Raider.io link still posts, saying so', () => {
  const embed = buildPost('mplus', { nameRealm: 'Katorrí-Stormrage', raiderioUrl: null }, null, AT).embeds[0];
  assertEquals(embed.fields[2], { name: 'Raider.io / Profile', value: '*(none)*' });
});

Deno.test('a main swap request names both characters, the spec and the note', () => {
  const message = buildPost(
    'mainswap',
    { fromNameRealm: 'Katorrí-Stormrage', toNameRealm: 'Katalt-Stormrage', spec: 'Demonology Warlock', notes: null },
    ROLE,
    AT
  );
  assertEquals(message.content, `<@&${ROLE}> New main swap request received!`);
  assertEquals(
    message.embeds[0].fields?.map((f) => [f.name, f.value]),
    [
      ['Raider', 'Katorrí-Stormrage'],
      ['Swapping To', 'Katalt-Stormrage, Demonology Warlock'],
      ['Submitted At', '<t:1793541600:f>'],
      ['Notes', '*(none)*']
    ]
  );
});

Deno.test('leave says who set it, the dates and why; an end says only who and why (#1860)', () => {
  const base = { nameRealm: 'Katorrí-Stormrage', startsOn: '2026-12-03', reason: 'Surgery' };
  const set = buildPost('leave', { ...base, event: 'set', endsOn: '2026-12-20', byOfficer: false }, ROLE, AT);
  assertEquals(set.content, `<@&${ROLE}> Katorrí-Stormrage set Extended Leave.`);
  assertEquals(
    set.embeds[0].fields?.map((f) => [f.name, f.value]),
    [
      ['Raider', 'Katorrí-Stormrage'],
      ['Away', 'Dec 3 to Dec 20'],
      ['Why', 'Surgery'],
      ['Submitted At', '<t:1793541600:f>']
    ]
  );
  const open = buildPost('leave', { ...base, event: 'changed', endsOn: null, byOfficer: true }, null, AT);
  assertEquals(open.content, undefined);
  assertEquals(open.embeds[0].description, 'An officer changed Extended Leave for Katorrí-Stormrage.');
  assertEquals(open.embeds[0].fields?.[1], { name: 'Away', value: 'From Dec 3, no end date yet' });
  const ended = buildPost('leave', { ...base, event: 'ended', endsOn: null, byOfficer: false }, null, AT);
  assertEquals(ended.embeds[0].description, 'Katorrí-Stormrage ended their Extended Leave.');
  assertEquals(ended.embeds[0].title, 'Leave Ended');
});

Deno.test('signups closing by themselves lists who joined, swapped, left and waits (#1613)', () => {
  const message = buildPost('signupsClosed', PAYLOADS.signupsClosed, ROLE, AT);
  assertEquals(message.content, `<@&${ROLE}> 2 signups need an officer.`);
  const [embed] = message.embeds;
  assertEquals(embed.title, 'Midnight Season 3 Signups Closed');
  assertEquals(embed.description, 'The season started, so signups closed by themselves.');
  assertEquals(
    embed.fields?.map((f) => [f.name, f.value]),
    [
      [
        'Needs an officer (2)',
        'Dknixy-Area52: has more than one character on the roster\nShared-Illidan: another signup uses the same character'
      ],
      ['Joined the roster (1)', '@everyone'],
      ['Changed character (1)', 'Katorrí-Stormrage → Katalt-Stormrage'],
      ['Archived, did not sign up (1)', '@here']
    ]
  );
});

Deno.test('signups closing with nobody waiting pings no one and leaves out empty lists (#1613)', () => {
  const message = buildPost('signupsClosed', { season: 'Midnight Season 3', archived: [] }, ROLE, AT);
  assertEquals(message.content, undefined);
  assertEquals(message.allowed_mentions.roles, []);
  assertEquals(message.embeds[0].fields, []);
  assertStringIncludes(message.embeds[0].description!, 'Nobody joined or left the roster.');
});

Deno.test('a long list of names says how many are left off, and cuts no name (#1613)', () => {
  const archived = Array.from({ length: 100 }, (_, i) => `Longcharname${i}-AeriePeak`);
  const { value, name } = buildPost('signupsClosed', { season: 'S', archived }, null, AT).embeds[0].fields![0];
  assertEquals(name, 'Archived, did not sign up (100)');
  assertEquals(value.length <= 1024, true);
  const lines = value.split('\n');
  const left = Number(/^and (\d+) more$/.exec(lines.pop()!)![1]);
  assertEquals(lines, archived.slice(0, 100 - left));
});

Deno.test('a post missing what it needs is refused', () => {
  assertThrows(() => buildPost('signupsClosed', { joined: [] }, null, AT), MissingFields);
  assertThrows(() => buildPost('leave', { nameRealm: 'Katorrí-Stormrage' }, null, AT), MissingFields);
  assertThrows(() => buildPost('rsvp', { charName: 'Katorrí-Stormrage' }, null, AT), MissingFields);
  assertThrows(() => buildPost('mplus', { raiderioUrl: 'https://raider.io/x' }, null, AT), MissingFields);
  assertThrows(() => buildPost('mainswap', { fromNameRealm: 'Katorrí-Stormrage' }, null, AT), MissingFields);
  assertThrows(() => buildReminder({ checkpoint: '2h' }), MissingFields);
});

Deno.test("an officer's RSVP change names them; a raider's own looks as before (#2056)", () => {
  const own = buildPost('rsvp', { charName: 'Dknixy-Area52', raidDate: '2026-12-10', status: 'Absent' }, null, AT);
  assertEquals(own.embeds[0].description, undefined);
  assertEquals(own.embeds[0].fields?.[2], { name: 'Status', value: 'Absent' });
  const base = { charName: 'Dknixy-Area52', raidDate: '2026-12-10', status: 'Absent', setBy: 'Katorri' };
  const set = buildPost('rsvp', { ...base, note: 'family emergency' }, ROLE, AT);
  assertEquals(set.content, `<@&${ROLE}> Katorri set Dknixy-Area52 to Absent for 2026-12-10`);
  assertEquals(set.embeds[0].description, 'Katorri set Dknixy-Area52 to Absent for 2026-12-10');
  assertEquals(set.embeds[0].fields?.[3], { name: 'Note', value: 'family emergency' });
  const cleared = buildPost('rsvp', { ...base, cleared: true, optional: false }, null, AT);
  assertEquals(cleared.content, undefined);
  assertEquals(
    cleared.embeds[0].description,
    "Katorri cleared Dknixy-Area52's Absent for 2026-12-10 (back to Present)"
  );
  assertEquals(cleared.embeds[0].fields?.[2], { name: 'Status', value: 'Cleared (was Absent)' });
  const optional = buildPost('rsvp', { ...base, status: 'Attending', cleared: true, optional: true }, null, AT);
  assertEquals(
    optional.embeds[0].description,
    "Katorri cleared Dknixy-Area52's Attending for 2026-12-10 (back to no answer)"
  );
  const bench = buildPost('rsvp', { ...base, cleared: true, optional: false, bench: true }, null, AT);
  assertEquals(bench.embeds[0].description, "Katorri cleared Dknixy-Area52's Absent for 2026-12-10 (back to Bench)");
});

Deno.test('a new M+ group is one line with when, the keys, who it needs and a link (#1889)', () => {
  const line = (over: Record<string, unknown>, site?: string) =>
    buildPost('mplusGroup', { ...PAYLOADS.mplusGroup, leader: 'Katorrí-Stormrage', ...over }, null, AT, site);
  const message = line({}, 'https://site.test/');
  assertEquals(
    message.content,
    '**Katorrí-Stormrage** started an M+ group for <t:1794099600:F> (+10 to +12) and needs a healer and 2 DPS. [Ask to join](<https://site.test/g/wga/t/phoenix/calendar/mplus#group-7>)'
  );
  assertEquals([message.embeds, message.flags], [[], 4]);
  assertEquals(
    line({ dungeon: 'Voidscar Arena', keyMax: null, healer: 0, dps: 0 }, 'https://site.test').content,
    '**Katorrí-Stormrage** started an M+ group for <t:1794099600:F> (Voidscar Arena, +10). [See the group](<https://site.test/g/wga/t/phoenix/calendar/mplus#group-7>)'
  );
  // A name can't carry a mention of its own.
  assertEquals(buildPost('mplusGroup', PAYLOADS.mplusGroup, null, AT).content?.includes('<@'), false);
});

Deno.test('a raider clearing their own answer says what they cleared and where it leaves them (#1922)', () => {
  const base = { charName: 'Glizzygary-Dalaran', raidDate: '2026-11-26', status: 'Absent', note: null, cleared: true };
  const post = buildPost('rsvp', { ...base, optional: false, bench: false }, null, AT);
  assertEquals(post.embeds[0].description, 'Glizzygary-Dalaran cleared their Absent for 2026-11-26 (back to Present)');
  assertEquals(post.embeds[0].fields?.[2], { name: 'Status', value: 'Cleared (was Absent)' });
  const optional = buildPost('rsvp', { ...base, optional: true }, null, AT);
  assertEquals(
    optional.embeds[0].description,
    'Glizzygary-Dalaran cleared their Absent for 2026-11-26 (back to no answer)'
  );
});
