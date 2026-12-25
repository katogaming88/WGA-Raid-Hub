// The bot's slash commands (#998, #961), registered once for the whole
// application by scripts/discord/register-commands.ts, not per server: a
// server that adds the bot gets them with nothing re-run.
//
// Grouped by who uses them. Discord decides who sees a command per top-level
// command, so /officer defaults to Manage Server and /raider to everyone. A
// server admin can open /officer to more roles; the function still checks
// Raid Hub permissions on every command, so that widens nothing.

import { BOE_NOTE_MAX, BOE_RANKS, BOE_TRACKS } from './boe.ts';
import { SIM_LINK_MAX } from './sim.ts';
import { RECEIVED_NOTE_MAX, RECEIVED_SOURCES, RECEIVED_TRACKS } from './received.ts';

// Manage Server, so only a server's officers see /officer by default.
const MANAGE_GUILD = String(1 << 5);
// Server channels only: a DM has no server to read teams from.
const GUILD_ONLY = [0];
const SUB_COMMAND = 1;
const SUB_COMMAND_GROUP = 2;

// Optional: a server with one team needs no answer. The choices are the
// teams whose Discord server is this one, read as it is typed.
const TEAM = {
  type: 3,
  name: 'team',
  description: 'Which team, when this server has more than one',
  required: false,
  autocomplete: true
};

const sub = (name: string, description: string) => ({ type: SUB_COMMAND, name, description, options: [TEAM] });

export const COMMANDS = [
  {
    name: 'help',
    description: 'What the Raid Hub bot does in this server',
    contexts: GUILD_ONLY
  },
  {
    name: 'raider',
    description: 'Your own Raid Hub setup',
    contexts: GUILD_ONLY,
    options: [
      sub('me', 'Your wishlist, sims, season signup and items received'),
      sub('schedule', 'Your next raid nights and your RSVP for each'),
      sub('leave', 'Set, change or end your leave'),
      // A droptimizer sim (#1891), checked and saved as the site does.
      {
        type: SUB_COMMAND,
        name: 'sim',
        description: 'Add a Raidbots droptimizer or QE Live upgrade report',
        options: [
          {
            type: 3,
            name: 'link',
            description: "The finished report's address",
            required: true,
            max_length: SIM_LINK_MAX
          },
          TEAM
        ]
      },
      // Mark Received (#1744). The item box is answered as it is typed.
      {
        type: SUB_COMMAND,
        name: 'received',
        description: 'Mark an item you got outside a guild raid as received',
        options: [
          {
            type: 3,
            name: 'item',
            description: 'Your wishlist items, or type to search every item this season',
            required: true,
            autocomplete: true
          },
          {
            type: 3,
            name: 'from',
            description: 'How you got it',
            required: true,
            choices: RECEIVED_SOURCES.map((s) => ({ name: s, value: s }))
          },
          { type: 3, name: 'track', description: 'Its difficulty', required: true, choices: RECEIVED_TRACKS },
          {
            type: 3,
            name: 'note',
            description: 'Optional; say where it came from if you picked Other',
            required: false,
            max_length: RECEIVED_NOTE_MAX
          },
          TEAM
        ]
      }
    ]
  },
  // For everyone, like /raider: anyone on a team can find a BoE (#1745).
  {
    name: 'boe',
    description: 'BoE finds for the guild',
    contexts: GUILD_ONLY,
    options: [
      {
        type: SUB_COMMAND,
        name: 'found',
        description: 'Report a BoE you found, before you put it in the guild bank',
        options: [
          {
            type: 3,
            name: 'item',
            description: "Pick it from this season's BoEs",
            required: true,
            autocomplete: true
          },
          {
            type: 3,
            name: 'track',
            description: 'Its track',
            required: true,
            choices: BOE_TRACKS.map((t) => ({ name: t, value: t }))
          },
          {
            type: 3,
            name: 'rank',
            description: 'Its upgrade rank',
            required: true,
            choices: BOE_RANKS.map((r) => ({ name: r, value: r }))
          },
          {
            type: 3,
            name: 'character',
            description: 'Which of your characters found it; your character on the team when left out',
            required: false,
            autocomplete: true
          },
          {
            type: 3,
            name: 'donate',
            description: 'Give your cut to the guild; no when left out',
            required: false,
            choices: [
              { name: 'Yes, give my cut to the guild', value: 'yes' },
              { name: 'No', value: 'no' }
            ]
          },
          {
            type: 3,
            name: 'note',
            description: 'Anything the BoE managers should know',
            required: false,
            max_length: BOE_NOTE_MAX
          },
          TEAM
        ]
      }
    ]
  },
  {
    name: 'officer',
    description: 'Officer tools for your team',
    default_member_permissions: MANAGE_GUILD,
    contexts: GUILD_ONLY,
    options: [
      sub('nudge-missing', 'DM raiders missing a wishlist or a real BiS pick on it'),
      sub('missing-signups', "Who hasn't signed up for the coming season, with a button to DM them a reminder"),
      sub('invite', "Post the team's invite link in this channel"),
      // /officer post lineup (#1709): a group, so later posts sit beside it.
      {
        type: SUB_COMMAND_GROUP,
        name: 'post',
        description: 'Post something to its channel now',
        options: [
          {
            type: SUB_COMMAND,
            name: 'lineup',
            description: "Post a raid night's boss lineup to the lineup channel now",
            options: [
              {
                type: 3,
                name: 'date',
                description: 'The raid night, as YYYY-MM-DD; the next one when left out',
                required: false
              },
              TEAM
            ]
          }
        ]
      }
    ]
  }
];
