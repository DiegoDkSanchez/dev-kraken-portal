import { expect } from '@playwright/test';
import type { Actor, Task } from '../../../screenplay/actor.js';
import { BrowseTheWeb } from '../../../screenplay/abilities/browse-the-web.js';
import type { ProjectData } from '../project-data.js';

export class CreateClientProject implements Task {
  readonly description = 'creates a project for a new client';
  constructor(private details: ProjectData) {}
  async performAs(actor: Actor) {
    const { page } = actor.abilityTo(BrowseTheWeb);
    await page.getByRole('main').getByRole('button', { name: /New project/ }).click();
    await page.getByLabel('Project name', { exact: true }).fill(this.details.name);
    await page.getByLabel('Client', { exact: true }).fill(this.details.client);
    await page.getByLabel('Description', { exact: true }).fill(this.details.description);
    await page.getByRole('button', { name: 'Create project', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'New project', exact: true })).toBeHidden();
    await expect(page.locator('#project-select option:checked')).toHaveText(this.details.name);
  }
}
