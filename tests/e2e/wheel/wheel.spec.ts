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
    await expect(
      page.getByText(
        'Pick a random team member, for example to present before the meeting starts.',
      ),
    ).toBeVisible();

    // Everyone starts on the wheel; the signed-in user is marked.
    for (const user of [ADA, INES, DINO]) await expect(wheel.member(user.name)).toBeChecked();
    await expect(wheel.row(ADA.name)).toContainText(`${ADA.name} (you)`);
    await expect(wheel.count).toHaveText('3 of 3');
    await expect(wheel.wheel).toHaveAccessibleName('Wheel with 3 team members');
    await expect(wheel.hint).toHaveText(
      'Press Spin to pick someone at random from the 3 people on the wheel.',
    );

    // With Ada and Dino absent, only Ines can be picked.
    await wheel.member(ADA.name).uncheck();
    await wheel.member(DINO.name).uncheck();
    await expect(wheel.row(ADA.name)).toContainText('Absent');
    await expect(wheel.row(DINO.name)).toContainText('Absent');
    await expect(wheel.row(INES.name)).not.toContainText('Absent');
    await expect(wheel.count).toHaveText('1 of 3');
    await expect(wheel.hint).toHaveText(
      'Press Spin to pick someone at random from the 1 person on the wheel.',
    );

    // The spin animates for a few seconds, with Spin and the checkboxes disabled.
    await wheel.spin.click();
    await expect(wheel.spin).toBeDisabled();
    await expect(wheel.member(INES.name)).toBeDisabled();
    await expect(wheel.result).toContainText("Today's pick", { timeout: 10_000 });
    await expect(wheel.picked).toHaveText(INES.name);
    await expect(wheel.hint).toHaveCount(0);
    await expect(wheel.spin).toBeEnabled();

    // Spin again turns the wheel once more, and hands the keyboard focus to Spin.
    await wheel.spinAgain.focus();
    await page.keyboard.press('Enter');
    await expect(wheel.spin).toBeDisabled();
    await expect(wheel.spin).toBeFocused();
    await expect(wheel.picked).toHaveText(INES.name, { timeout: 10_000 });

    // Back to everyone: the pick clears, and the next one is one of the three.
    await wheel.member(ADA.name).check();
    await wheel.member(DINO.name).check();
    await expect(wheel.picked).toHaveCount(0);
    await expect(wheel.count).toHaveText('3 of 3');
    await wheel.spin.click();
    await expect(wheel.picked).toHaveText(new RegExp(`^(${ADA.name}|${INES.name}|${DINO.name})$`), {
      timeout: 10_000,
    });
  });

  test('stops at once with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await signIn(page);
    const wheel = new WheelPage(page);
    await wheel.goto(teamId);
    for (const user of [ADA, INES]) await wheel.member(user.name).uncheck();
    await wheel.spin.click();
    await expect(wheel.picked).toHaveText(DINO.name, { timeout: 1_000 });
  });

  test('cannot spin with everyone absent', async ({ page }) => {
    await signIn(page);
    const wheel = new WheelPage(page);
    await wheel.goto(teamId);
    for (const user of [ADA, INES, DINO]) await wheel.member(user.name).uncheck();
    await expect(wheel.count).toHaveText('0 of 3');
    await expect(wheel.wheel).toHaveAccessibleName('Wheel with 0 team members');
    await expect(wheel.wheel.locator('text')).toHaveCount(0);
    await expect(wheel.hint).toHaveText('Tick at least one member to spin the wheel.');
    await expect(wheel.spin).toBeDisabled();
  });

  test("fits a phone's width after a spin", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);
    const wheel = new WheelPage(page);
    await wheel.goto(teamId);
    await wheel.spin.click();
    await expect(wheel.picked).toBeVisible({ timeout: 1_000 });
    // The turned wheel never widens the page.
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.clientWidth - document.documentElement.scrollWidth,
        ),
      )
      .toBe(0);
  });
});
