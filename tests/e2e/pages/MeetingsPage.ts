import { expect, type Locator, type Page } from '@playwright/test';

/** `/teams/:teamId/meetings`: active meetings as cards, ended ones as rows. */
export class MeetingsPage {
  readonly heading: Locator;
  readonly addMeeting: Locator;
  readonly active: Locator;
  readonly ended: Locator;
  /** "Start a new meeting?", opened by Add meeting. */
  readonly startDialog: Locator;
  /** The hint team admins see over the ended meetings. */
  readonly deleteHint: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1, name: 'Meetings' });
    this.addMeeting = page.getByRole('main').getByRole('button', { name: 'Add meeting' });
    this.active = page.getByRole('region', { name: 'Active' });
    this.ended = page.getByRole('region', { name: 'Ended' });
    this.startDialog = page.getByRole('dialog', { name: 'Start a new meeting?' });
    this.deleteHint = this.ended.getByText('Admins can delete ended meetings');
  }

  async goto(teamId: string): Promise<void> {
    await this.page.goto(`/teams/${teamId}/meetings`);
    await expect(this.heading).toBeVisible();
  }

  /** Add meeting, confirmed: the caller lands in the new meeting's room. */
  async startMeeting(): Promise<void> {
    await this.addMeeting.click();
    await this.startDialog.getByRole('button', { name: 'Start meeting' }).click();
  }

  /** The participants shown online on a card (the avatars' presence dots). */
  onlineDots(card: Locator): Locator {
    return card.locator('.presence__dot--online');
  }

  /** An active meeting's card, by title. */
  card(title: string): Locator {
    return this.active.getByRole('article').filter({
      has: this.page.getByRole('heading', { name: title, exact: true }),
    });
  }

  /** An ended meeting's row, by title. */
  endedRow(title: string): Locator {
    return this.ended.getByRole('listitem').filter({
      has: this.page.getByRole('link', { name: new RegExp(`^${title}\\b`) }),
    });
  }

  /** An ended meeting's delete button (team admins only). */
  deleteButton(title: string): Locator {
    return this.ended.getByRole('button', { name: `Delete ${title}`, exact: true });
  }

  deleteDialog(title: string): Locator {
    return this.page.getByRole('dialog', { name: `Delete ${title}?` });
  }

  /** Deletes an ended meeting through its confirmation dialog. */
  async deleteMeeting(title: string): Promise<void> {
    await this.deleteButton(title).click();
    const dialog = this.deleteDialog(title);
    await dialog.getByRole('button', { name: 'Delete meeting' }).click();
    await expect(dialog).toBeHidden();
  }
}
