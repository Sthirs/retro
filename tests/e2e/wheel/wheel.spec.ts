import { expect, test, type Page } from '@playwright/test';

import { createTeam, deleteTeam, joinTeam } from '../api';
import { watchCsp } from '../csp';
import { PASSWORD, USERS } from '../fixtures';
import { AppShell } from '../pages/AppShell';
import { SignInPage } from '../pages/SignInPage';
import { WheelPage } from '../pages/WheelPage';

const TEAM = 'Wheel E2E';
const ADA = USERS.ada;
const INES = USERS.ines;
const DINO = USERS.dino;

// This spec owns the ada, ines and dino accounts, so it never races the other specs.
test.describe.configure({ mode: 'serial' });

async function signIn(page: Page): Promise<AppShell> {
  const signInPage = new SignInPage(page);
  await signInPage.goto();
  await signInPage.signIn(ADA.username, PASSWORD);
  const shell = new AppShell(page);
  await expect(shell.currentUser).toHaveText(ADA.name);
  return shell;
}

test.describe('member wheel', () => {
  let teamId: string;
  let cspViolations: string[];

  test.beforeEach(async ({ page }) => {
    teamId = await createTeam(ADA.username, TEAM);
    await joinTeam(ADA.username, teamId, INES.username);
    await joinTeam(ADA.username, teamId, DINO.username);
    cspViolations = await watchCsp(page);
  });

  test.afterEach(async () => {
    await deleteTeam(ADA.username, teamId);
    expect(cspViolations).toEqual([]);
  });

  test('picks a present member at random', async ({ page }) => {
    const shell = await signIn(page);
    const wheel = new WheelPage(page);
    await page.goto(`/teams/${teamId}/meetings`);
    await shell.openSection('Wheel');
    await expect(wheel.heading).toBeVisible();

    // Everyone starts on the wheel.
    for (const user of [ADA, INES, DINO]) await expect(wheel.member(user.name)).toBeChecked();
    await expect(wheel.members).toContainText('3 of 3 on the wheel');

    // With Ada and Dino absent, only Ines can be picked; the spin animates for a few seconds.
    await wheel.member(ADA.name).uncheck();
    await wheel.member(DINO.name).uncheck();
    await expect(wheel.members).toContainText('1 of 3 on the wheel');
    await wheel.spin.click();
    await expect(page.getByRole('button', { name: 'Spinning…' })).toBeDisabled();
    await expect(wheel.result).toHaveText(`${INES.name} is picked`, { timeout: 10_000 });

    // Back to everyone: the pick clears, and the next one is one of the three.
    await wheel.member(ADA.name).check();
    await wheel.member(DINO.name).check();
    await expect(wheel.result).toHaveCount(0);
    await wheel.spin.click();
    await expect(wheel.result).toHaveText(
      new RegExp(`^(${ADA.name}|${INES.name}|${DINO.name}) is picked$`),
      { timeout: 10_000 },
    );
  });

  test('stops at once with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await signIn(page);
    const wheel = new WheelPage(page);
    await wheel.goto(teamId);
    for (const box of [ADA, INES]) await wheel.member(box.name).uncheck();
    await wheel.spin.click();
    await expect(wheel.result).toHaveText(`${DINO.name} is picked`, { timeout: 1_000 });
  });

  test('cannot spin with everyone absent', async ({ page }) => {
    await signIn(page);
    const wheel = new WheelPage(page);
    await wheel.goto(teamId);
    for (const user of [ADA, INES, DINO]) await wheel.member(user.name).uncheck();
    await expect(wheel.wheel).toHaveCount(0);
    await expect(page.getByText('Tick at least one member to spin the wheel.')).toBeVisible();
    await expect(wheel.spin).toBeDisabled();
  });
});
