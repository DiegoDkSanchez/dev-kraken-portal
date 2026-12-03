import { expect } from '@playwright/test';
import type { Actor, Task } from '../../../screenplay/actor.js';
import { BrowseTheWeb } from '../../../screenplay/abilities/browse-the-web.js';
import type { Credentials } from '../../../config/environment.js';

export class LogIn implements Task {
  readonly description = 'logs in';
  constructor(private credentials: Credentials) {}
  async performAs(actor: Actor) {
    const { page } = actor.abilityTo(BrowseTheWeb);
    await page.goto('/');
    await page.getByLabel('Email', { exact: true }).fill(this.credentials.email);
    await page.getByLabel('Password', { exact: true }).fill(this.credentials.password);
    await page.getByRole('button', { name: 'Sign in →', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible();
  }
}
