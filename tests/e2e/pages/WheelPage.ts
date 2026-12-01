import { expect, type Locator, type Page } from '@playwright/test';

/** `/teams/:teamId/wheel`: the members with their checkboxes, the wheel and its pick. */
export class WheelPage {
  readonly heading: Locator;
  readonly members: Locator;
  readonly wheel: Locator;
  readonly spin: Locator;
  readonly result: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1, name: 'Wheel' });
    this.members = page.getByRole('region', { name: 'Members on the wheel' });
    this.wheel = page.getByTestId('spin-wheel');
    this.spin = page.getByRole('button', { name: 'Spin' });
    this.result = page.getByTestId('wheel-picked');
  }

  async goto(teamId: string): Promise<void> {
    await this.page.goto(`/teams/${teamId}/wheel`);
    await expect(this.heading).toBeVisible();
  }

  member(name: string): Locator {
    return this.members.getByRole('checkbox', { name });
  }
}
