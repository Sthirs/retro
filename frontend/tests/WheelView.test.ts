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
const button = (wrapper: VueWrapper, text: string) =>
  wrapper.findAll('button').find((b) => b.text() === text);
const spinButton = (wrapper: VueWrapper) => button(wrapper, 'Spin')!;
const hint = (wrapper: VueWrapper) =>
  wrapper.find('[data-testid="wheel-hint"]').exists()
    ? wrapper.get('[data-testid="wheel-hint"]').text()
    : '';
const count = (wrapper: VueWrapper) => wrapper.get('[data-testid="wheel-count"]').text();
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
    expect(wrapper.get('aside h2').text()).toBe('On the wheel');
    expect(wrapper.findAll('.member__name').map((n) => n.text())).toEqual([
      'Alice Rossi (you)',
      'Bob Bianchi',
      'Carol Verdi',
    ]);
    expect(wheelLabels(wrapper)).toEqual(['Alice', 'Bob', 'Carol']);
    expect(wrapper.get('[data-testid="spin-wheel"]').attributes('aria-label')).toBe(
      'Wheel with 3 team members',
    );
    expect(count(wrapper)).toBe('3 of 3');
    expect(hint(wrapper)).toBe(
      'Press Spin to pick someone at random from the 3 people on the wheel.',
    );
    expect(wrapper.text()).not.toContain('Nothing is saved or shared');
  });

  it('marks unticked members as absent', async () => {
    mockFetch(routes());
    const { wrapper } = await open();
    expect(wrapper.text()).not.toContain('Absent');
    await checkboxes(wrapper)[1]!.setValue(false);
    const rows = wrapper.findAll('.member');
    expect(rows[1]!.text()).toContain('Absent');
    expect(rows[1]!.classes()).toContain('member--absent');
    expect(rows[0]!.text()).not.toContain('Absent');
    await checkboxes(wrapper)[1]!.setValue(true);
    expect(wrapper.text()).not.toContain('Absent');
  });

  it('leaves unticked members off the wheel and picks among the others', async () => {
    mockFetch(routes());
    const { wrapper } = await open();
    await checkboxes(wrapper)[0]!.setValue(false);
    await checkboxes(wrapper)[2]!.setValue(false);
    expect(wheelLabels(wrapper)).toEqual(['Bob']);
    expect(count(wrapper)).toBe('1 of 3');
    expect(hint(wrapper)).toBe(
      'Press Spin to pick someone at random from the 1 person on the wheel.',
    );

    vi.useFakeTimers();
    await spinButton(wrapper).trigger('click');
    expect(spinButton(wrapper).attributes('aria-disabled')).toBe('true');
    expect(checkboxes(wrapper).every((b) => b.attributes('disabled') !== undefined)).toBe(true);
    expect(result(wrapper).text()).toBe('');

    vi.runAllTimers();
    await flushPromises();
    expect(pickedText(wrapper)).toBe('Bob Bianchi');
    expect(result(wrapper).text()).toContain("Today's pick");
    expect(hint(wrapper)).toBe('');
    expect(spinButton(wrapper).attributes('disabled')).toBeUndefined();
    expect(spinButton(wrapper).attributes('aria-disabled')).toBeUndefined();
    expect(checkboxes(wrapper).some((b) => b.attributes('disabled') !== undefined)).toBe(false);
  });

  it('picks the member the random draw selects', async () => {
    mockFetch(routes());
    const { wrapper } = await open();
    // Every draw is 4: of three members, 4 % 3 picks the second (Bob).
    vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
      (array as unknown as Uint32Array)[0] = 4;
      return array;
    });
    vi.useFakeTimers();
    await spinButton(wrapper).trigger('click');
    vi.runAllTimers();
    await flushPromises();
    expect(pickedText(wrapper)).toBe('Bob Bianchi');
  });

  it('spins again from the pick', async () => {
    mockFetch(routes());
    const { wrapper } = await open();
    vi.useFakeTimers();
    await spinButton(wrapper).trigger('click');
    vi.runAllTimers();
    await flushPromises();
    const first = wrapper.get('[data-testid="spin-wheel"]').element.parentElement!.style.transform;
    const again = button(wrapper, 'Spin again')!;
    (again.element as HTMLButtonElement).focus();
    await again.trigger('click');
    expect(pickedText(wrapper)).toBe('');
    expect(spinButton(wrapper).attributes('aria-disabled')).toBe('true');
    // Spin again is gone: the keyboard focus moves to Spin instead of the page.
    expect(document.activeElement).toBe(spinButton(wrapper).element);
    const second = wrapper.get('[data-testid="spin-wheel"]').element.parentElement!.style.transform;
    expect(second).not.toBe(first);
    // Spin does nothing while the wheel turns.
    await spinButton(wrapper).trigger('click');
    expect(wrapper.get('[data-testid="spin-wheel"]').element.parentElement!.style.transform).toBe(
      second,
    );
    vi.runAllTimers();
    await flushPromises();
    expect(pickedText(wrapper)).toMatch(/^(Alice Rossi|Bob Bianchi|Carol Verdi)$/);
  });

  it('clears the pick when the members on the wheel change', async () => {
    mockFetch(routes());
    const { wrapper } = await open();
    vi.useFakeTimers();
    await spinButton(wrapper).trigger('click');
    vi.runAllTimers();
    await flushPromises();
    expect(pickedText(wrapper)).not.toBe('');
    await checkboxes(wrapper)[1]!.setValue(false);
    expect(result(wrapper).text()).toBe('');
  });

  it('tells apart members who share a first name', async () => {
    const ALBERTO = {
      ...CAROL,
      id: '0190a4e0-0000-7000-8000-000000000004',
      displayName: 'Bob Verdi',
    };
    mockFetch(routes([member(BOB), member(ALICE, 'admin'), member(ALBERTO)]));
    const { wrapper } = await open();
    expect(wheelLabels(wrapper)).toEqual(['Alice', 'Bob B.', 'Bob V.']);
    // With one Bob left on the wheel, his first name is enough.
    await checkboxes(wrapper)[2]!.setValue(false);
    expect(wheelLabels(wrapper)).toEqual(['Alice', 'Bob']);
  });

  it('cannot spin with nobody on the wheel', async () => {
    mockFetch(routes());
    const { wrapper } = await open();
    for (const box of checkboxes(wrapper)) await box.setValue(false);
    expect(wrapper.find('[data-testid="spin-wheel"]').exists()).toBe(true);
    expect(wheelLabels(wrapper)).toEqual([]);
    expect(count(wrapper)).toBe('0 of 3');
    expect(hint(wrapper)).toBe('Tick at least one member to spin the wheel.');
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
