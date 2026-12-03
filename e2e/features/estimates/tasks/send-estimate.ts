import { expect } from '@playwright/test';
import type { Actor, Task } from '../../../screenplay/actor.js';
import { estimateRow } from '../estimate-ui.js';

export class SendEstimate implements Task {
  readonly description = 'sends the estimate to the new client';
  constructor(private title: string) {}
  async performAs(actor: Actor) {
    const row = estimateRow(actor, this.title);
    await row.getByRole('button', { name: 'Send ↗', exact: true }).click();
    await expect(row.getByText('Sent', { exact: true })).toBeVisible();
    await expect(row.getByRole('button', { name: 'Resend ↗', exact: true })).toBeVisible();
  }
}
