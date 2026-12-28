import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { asMember } from '../test/fakeSupabase';
import { SUPPORT_DISCORD_URL, SYNC_DOWNLOAD_URL } from '../config';
import { GUIDES, guidesFor, QUESTIONS, SETUP, SETUP_ALSO, TOPICS, WEEK, guideById, isOfficerJob } from './guide';

// The Help page (#1526, #1666): one page for everyone, officer jobs behind a
// checkbox, guides in a side panel at their own address.

describe('the Help page', () => {
  it('has every section, and the support Discord opening in a new tab', async () => {
    renderApp('/help');
    expect(await screen.findByRole('heading', { level: 1, name: 'Help' })).toBeInTheDocument();
    const main = within(screen.getByRole('main'));
    for (const name of [
      'Bringing your guild here',
      'Your raid week',
      'Video tours',
      'How Loot priority works',
      `All ${GUIDES.length} guides`,
      'Common questions'
    ]) {
      expect(main.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
    const link = main.getByRole('link', { name: /Join the support Discord/ });
    expect(link).toHaveAttribute('href', SUPPORT_DISCORD_URL);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('plays each video tour in place, and asks nothing of YouTube before that (#2135)', async () => {
    renderApp('/help');
    const section = (await screen.findByRole('heading', { level: 2, name: 'Video tours' })).closest('section')!;
    // Signed out here, so both tours show to anyone.
    const officer = within(section).getByRole('button', { name: /^Play the officer tour/ });
    expect(within(section).getByRole('button', { name: /^Play the raider tour/ })).toBeInTheDocument();
    expect(section.querySelector('iframe')).toBeNull();
    expect(section.innerHTML).not.toMatch(/youtu|ytimg/);

    await userEvent.click(officer);
    const player = within(section).getByTitle('Officer tour video');
    expect(player).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/9qGY6YoYH2o?autoplay=1&rel=0');
    expect(player).toHaveFocus();
    expect(section.querySelectorAll('iframe')).toHaveLength(1);
  });

  it('has a Raid Hub Sync section with the download and the install steps (#2116)', async () => {
    renderApp('/help');
    await screen.findByRole('heading', { level: 1, name: 'Help' });
    const section = (await screen.findByRole('heading', { level: 2, name: 'Raid Hub Sync' })).closest('section')!;
    expect(section).toHaveAttribute('id', 'raid-hub-sync');
    expect(within(section).getByRole('link', { name: 'Download Sync' })).toHaveAttribute('href', SYNC_DOWNLOAD_URL);
    expect(within(section).getByText('Run anyway')).toBeInTheDocument();
    expect(within(section).getByText('Link to Raid Hub')).toBeInTheDocument();
  });

  it('leads with the raid week, before anything else on the page', async () => {
    renderApp('/help');
    const main = within(await screen.findByRole('main'));
    await main.findByRole('heading', { level: 1, name: 'Help' });
    expect(main.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent('Your raid week');
  });

  it('runs setup before loot, and ends on Still stuck then every guide, like a footer', async () => {
    renderApp('/help');
    const main = within(await screen.findByRole('main'));
    await main.findByRole('heading', { level: 1, name: 'Help' });
    expect(main.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Your raid week',
      'Video tours',
      'Discord commands',
      'Bringing your guild here',
      'How Loot priority works',
      'Raid Hub Sync',
      'Common questions',
      'Still stuck, or something looks wrong?',
      `All ${GUIDES.length} guides`
    ]);
  });

  it('lists every guide under its topic, officer guides marked in plain text', async () => {
    renderApp('/help');
    await screen.findByRole('heading', { level: 1, name: 'Help' });
    const index = screen.getByRole('heading', { level: 2, name: `All ${GUIDES.length} guides` }).closest('section')!;
    for (const topic of TOPICS) {
      const column = within(within(index).getByRole('heading', { level: 3, name: topic.title }).parentElement!);
      for (const guide of GUIDES.filter((g) => g.topic === topic.id)) {
        const link = column.getByRole('link', { name: guide.title });
        expect(link).toHaveAttribute('href', `/help/${guide.id}`);
        expect(link.parentElement!.textContent?.includes('Officers')).toBe(guide.officers === true);
      }
    }
  });

  it('shows every officer job in the raid week under an Officers label, with no toggle', async () => {
    renderApp('/help');
    await screen.findByRole('heading', { level: 1, name: 'Help' });
    const week = within(screen.getByRole('heading', { level: 2, name: 'Your raid week' }).closest('section')!);
    expect(week.getByRole('link', { name: 'Say if you’re coming' })).toHaveAttribute('href', '/help/rsvp');
    expect(week.getAllByRole('heading', { level: 4, name: 'Officers' }).length).toBeGreaterThan(0);
    for (const job of WEEK.flatMap((part) => part.jobs).filter(isOfficerJob)) {
      expect(week.getByRole('link', { name: guideById(job).title })).toHaveAttribute('href', `/help/${job}`);
    }
    expect(week.queryByText('guide coming')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('has each guild setup step name the guide it opens', async () => {
    renderApp('/help');
    await screen.findByRole('heading', { level: 1, name: 'Help' });
    const band = within(
      screen.getByRole('heading', { level: 2, name: 'Bringing your guild here' }).closest('section')!
    );
    for (const step of SETUP) {
      // A step's title can match its guide's, so take the first (the title).
      const item = within(band.getAllByText(step.title)[0]!.closest('li')!);
      expect(item.getByRole('link', { name: guideById(step.guide).title })).toHaveAttribute(
        'href',
        `/help/${step.guide}`
      );
    }
    for (const id of SETUP_ALSO) {
      expect(band.getByRole('link', { name: guideById(id).title })).toHaveAttribute('href', `/help/${id}`);
    }
  });

  it('never links off to the pages themselves', async () => {
    renderApp('/help');
    await screen.findByRole('heading', { level: 1, name: 'Help' });
    for (const link of within(screen.getByRole('main')).getAllByRole('link')) {
      const href = link.getAttribute('href') ?? '';
      expect(href === SUPPORT_DISCORD_URL || href === SYNC_DOWNLOAD_URL || href.startsWith('/help')).toBe(true);
    }
  });

  it('answers each common question in place', async () => {
    renderApp('/help');
    await screen.findByRole('heading', { level: 1, name: 'Help' });
    for (const item of QUESTIONS) expect(screen.getByText(item.q).closest('details')).toBeInTheDocument();
  });

  it('opens a guide at its own address, with its quick answer, a way there and its steps', async () => {
    const user = userEvent.setup();
    renderApp('/help/wishlist');
    const panel = within(await screen.findByRole('dialog', { name: 'Set your wishlist' }));
    expect(panel.getByText(/Mark one item BiS for each gear slot/)).toBeInTheDocument();
    expect(panel.getByRole('link', { name: /Take me there/ })).toHaveAttribute('href', '/g/wga/t/phoenix/me/wishlist');
    expect(panel.getAllByRole('listitem')).toHaveLength(GUIDES.find((g) => g.id === 'wishlist')!.steps.length);
    // Full view: the guide as the page, no panel, so the sidebar still works.
    await user.click(panel.getByRole('button', { name: 'Full view' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Set your wishlist' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Side view' }));
    expect(await screen.findByRole('dialog', { name: 'Set your wishlist' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('has a picture on disk for every guide that shows one (npm run help:shots)', () => {
    for (const guide of GUIDES.filter((g) => g.popup)) {
      expect(existsSync(join(process.cwd(), 'public', 'help-shots', `${guide.id}-popup.png`)), guide.id).toBe(true);
    }
    for (const guide of GUIDES.filter((g) => g.menu)) {
      expect(existsSync(join(process.cwd(), 'public', 'help-shots', `menu-${guide.menu}.png`)), guide.id).toBe(true);
    }
    for (const guide of GUIDES.filter((g) => g.picture)) {
      expect(existsSync(join(process.cwd(), 'public', 'help-shots', `${guide.id}.png`)), guide.id).toBe(true);
    }
  });

  it('has a guide for every bot command, each Discord picture on disk under a real step (#2295)', async () => {
    // Loaded by a path the type check doesn't follow: the functions are typed by Deno's rules, not the app's.
    const file = join(process.cwd(), '..', 'supabase', 'functions', 'discord-interactions', 'commands.ts');
    type Command = { name: string; type?: number; options?: Command[] };
    const { COMMANDS } = (await import(/* @vite-ignore */ file)) as { COMMANDS: Command[] };
    const discord = GUIDES.filter((g) => g.topic === 'discord');
    // The commands in supabase/functions/discord-interactions/commands.ts; /help is in the basics guide.
    const commands = COMMANDS.flatMap((c) =>
      (c.options ?? []).flatMap((o) =>
        o.type === 2 ? o.options!.map((s) => `${c.name} ${o.name} ${s.name}`) : [`${c.name} ${o.name}`]
      )
    );
    for (const command of commands) {
      expect(
        discord.some((g) => g.title.startsWith(`/${command}:`)),
        command
      ).toBe(true);
    }
    for (const guide of discord) {
      for (const shot of guide.shots ?? []) {
        expect(shot.step, guide.id).toBeLessThanOrEqual(guide.steps.length);
        expect(existsSync(join(process.cwd(), 'public', 'help-shots', `${shot.file}.png`)), shot.file).toBe(true);
      }
    }
  });

  it('sends an unknown guide back to Help', async () => {
    renderApp('/help/no-such-guide');
    expect(await screen.findByRole('heading', { level: 1, name: 'Help' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('is reachable from the sidebar on any page, beside the support link', async () => {
    renderApp('/g/wga/t/phoenix/streams');
    const site = await screen.findByRole('complementary');
    expect(within(site).getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/help');
    expect(within(site).getByRole('link', { name: /Support Discord/ })).toHaveAttribute('href', SUPPORT_DISCORD_URL);
  });

  it('opens the page\u2019s own guide beside it from the sidebar (#1972)', async () => {
    renderApp('/g/wga/t/phoenix/roster', asMember());
    const site = await screen.findByRole('complementary');
    expect(within(site).getByRole('link', { name: 'Help' })).toHaveAttribute(
      'href',
      '/g/wga/t/phoenix/roster?help=claim'
    );
    await userEvent.click(within(site).getByRole('link', { name: 'Help' }));
    const panel = await screen.findByRole('dialog');
    expect(within(panel).getByRole('heading', { name: guideById('claim').title })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Roster' })).toBeInTheDocument();
  });

  it('lists a page\u2019s guides when it has several (#1972)', async () => {
    renderApp('/g/wga/t/phoenix/calendar?help=pick', asMember());
    const panel = await screen.findByRole('dialog');
    expect(within(panel).getAllByRole('link').length).toBeGreaterThanOrEqual(2);
  });
});

describe('guidesFor (#1972)', () => {
  const base = { team: '/g/wga/t/phoenix', guild: '/g/wga' };

  it('finds every guide of a page, and the nearest page above a tab', () => {
    expect(guidesFor('/g/wga/t/phoenix/calendar', base).map((g) => g.id)).toHaveLength(3);
    const profile = guidesFor('/g/wga/t/phoenix/me/loot', base).map((g) => g.id);
    expect(profile.length).toBeGreaterThan(0);
  });

  it('lets the longest match win and finds nothing for a page with no guide', () => {
    expect(guidesFor('/g/wga/settings/members', base).map((g) => g.id)).toEqual(['guild-members']);
    expect(guidesFor('/g/wga/t/phoenix/streams', base)).toEqual([]);
  });
});
