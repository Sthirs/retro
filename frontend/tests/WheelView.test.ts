import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ALICE, BOB, me, mockFetch, renderAt, session, team, TEAM_ID } from './helpers';

const CAROL = {
  ...BOB,
  id: '0190a4e0-0000-7000-8000-000000000003',
  username: 'carol',
  email: 'carol@retro.local',
  displayName: 'Carol Verdi',
};

const member = (user: typeof ALICE, role = 'member') => ({
  user: { ...user, pictureVersion: null },
  role,
  joinedAt: '2026-09-01T10:00:00Z',
});

const MEMBERS_PATH = `/api/v1/teams/${TEAM_ID}/members`;

function routes(members = [member(BOB), member(ALICE, 'admin'), member(CAROL)]) {
  return {
    'POST /api/v1/auth/refresh': session(),
    'GET /api/v1/me': me([team({ memberCount: members.length })]),
    [`GET ${MEMBERS_PATH}`]: { status: 200, body: members },
  };
}

const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const w of mounted.splice(0)) w.unmount();
  vi.useRealTimers();
});
async function open() {
  const result = await renderAt(`/teams/${TEAM_ID}/wheel`);
  mounted.push(result.wrapper);
  return result;
}

const checkboxes = (wrapper: VueWrapper) => wrapper.findAll('input[type="checkbox"]');
const spinButton = (wrapper: VueWrapper) =>
  wrapper.findAll('button').find((b) => ['Spin', 'Spinning…'].includes(b.text()))!;
const result = (wrapper: VueWrapper) => wrapper.get('[data-testid="wheel-result"]');
const pickedText = (wrapper: VueWrapper) =>
  wrapper.find('[data-testid="wheel-picked"]').exists()
    ? wrapper.get('[data-testid="wheel-picked"]').text()
    : '';
const wheelLabels = (wrapper: VueWrapper) =>
  wrapper.findAll('[data-testid="spin-wheel"] text').map((n) => n.text());

describe('Wheel', () => {
  it('is in the left menu, between Tasks and Team settings', async () => {
    mockFetch(routes());
    const { wrapper } = await open();
    const links = wrapper.findAll('nav[aria-label="Team"] a');
    expect(links.map((a) => a.text())).toEqual(['Meetings', 'Tasks', 'Wheel', 'Team settings']);
    expect(wrapper.find('nav a[aria-current="page"]').text()).toBe('Wheel');
    expect(wrapper.get('h1').text()).toBe('Wheel');
  });

  it('puts every member on the wheel, sorted by name', async () => {
    mockFetch(routes());
    const { wrapper } = await open();
    const boxes = checkboxes(wrapper);
    expect(boxes).toHaveLength(3);
    expect(boxes.every((b) => (b.element as HTMLInputElement).checked)).toBe(true);
    expect(wrapper.findAll('.member__name').map((n) => n.text())).toEqual([
      'Alice Rossi',
      'Bob Bianchi',
      'Carol Verdi',
    ]);
    expect(wheelLabels(wrapper)).toEqual(['Alice', 'Bob', 'Carol']);
    expect(wrapper.text()).toContain('3 of 3 on the wheel');
  });

  it('leaves unticked members off the wheel and picks among the others', async () => {
    mockFetch(routes());
    const { wrapper } = await open();
    await checkboxes(wrapper)[0]!.setValue(false);
    await checkboxes(wrapper)[2]!.setValue(false);
    expect(wheelLabels(wrapper)).toEqual(['Bob']);
    expect(wrapper.text()).toContain('1 of 3 on the wheel');

    vi.useFakeTimers();
    await spinButton(wrapper).trigger('click');
    expect(spinButton(wrapper).text()).toBe('Spinning…');
    expect(spinButton(wrapper).attributes('disabled')).toBeDefined();
    expect(checkboxes(wrapper).every((b) => b.attributes('disabled') !== undefined)).toBe(true);
    expect(result(wrapper).text()).toBe('');

    vi.runAllTimers();
    await flushPromises();
    expect(pickedText(wrapper)).toBe('Bob Bianchi is picked');
    expect(spinButton(wrapper).text()).toBe('Spin');
    expect(checkboxes(wrapper).some((b) => b.attributes('disabled') !== undefined)).toBe(false);
  });

  it('picks the member the random draw selects', async () => {
    mockFetch(routes());
    const { wrapper } = await open();
    // Every draw is 0.5: of three members, the second (Bob).
    vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
      (array as unknown as Uint32Array)[0] = 2 ** 31;
      return array;
    });
    vi.useFakeTimers();
    await spinButton(wrapper).trigger('click');
    vi.runAllTimers();
    await flushPromises();
    expect(pickedText(wrapper)).toBe('Bob Bianchi is picked');
  });

  it('clears the pick when the members on the wheel change', async () => {
    mockFetch(routes());
    const { wrapper } = await open();
    vi.useFakeTimers();
    await spinButton(wrapper).trigger('click');
    vi.runAllTimers();
    await flushPromises();
    expect(pickedText(wrapper)).toMatch(/is picked$/);
    await checkboxes(wrapper)[1]!.setValue(false);
    expect(result(wrapper).text()).toBe('');
  });

  it('cannot spin with nobody on the wheel', async () => {
    mockFetch(routes());
    const { wrapper } = await open();
    for (const box of checkboxes(wrapper)) await box.setValue(false);
    expect(wrapper.find('[data-testid="spin-wheel"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Tick at least one member to spin the wheel.');
    expect(spinButton(wrapper).attributes('disabled')).toBeDefined();
  });

  it('explains an error loading the members', async () => {
    mockFetch({
      ...routes(),
      [`GET ${MEMBERS_PATH}`]: {
        status: 403,
        body: { type: 'about:blank', title: 'Forbidden', status: 403, code: 'forbidden' },
      },
    });
    const { wrapper } = await open();
    expect(wrapper.text()).toContain("You don't have permission to do that.");
    expect(checkboxes(wrapper)).toHaveLength(0);
  });
});
