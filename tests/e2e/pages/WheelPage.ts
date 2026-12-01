import { expect, type Locator, type Page } from '@playwright/test';

/**
 * `/teams/:teamId/wheel`: the wheel with Spin in its centre, the hint or the pick
 * below it, and the "On the wheel" list of members with their checkboxes.
 */
export class WheelPage {
  readonly heading: Locator;
  readonly list: Locator;
  readonly count: Locator;
  readonly wheel: Locator;
  readonly spin: Locator;
  readonly spinAgain: Locator;
  readonly hint: Locator;
  readonly result: Locator;
  readonly picked: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1, name: 'Wheel' });
    this.list = page.getByRole('complementary', { name: 'On the wheel' });
    this.count = page.getByTestId('wheel-count');
    this.wheel = page.getByTestId('spin-wheel');
    this.spin = page.getByRole('button', { name: 'Spin', exact: true });
    this.spinAgain = page.getByRole('button', { name: 'Spin again' });
    this.hint = page.getByTestId('wheel-hint');
    this.result = page.getByRole('status').filter({ hasText: "Today's pick" });
    this.picked = page.getByTestId('wheel-picked');
  }

  async goto(teamId: string): Promise<void> {
    await this.page.goto(`/teams/${teamId}/wheel`);
    await expect(this.heading).toBeVisible();
  }

  member(name: string): Locator {
    return this.list.getByRole('checkbox', { name });
  }

  /** A member's row in the list. */
  row(name: string): Locator {
    return this.list.getByRole('listitem').filter({ hasText: name });
  }
}
