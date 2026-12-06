import { expect } from '@playwright/test';
import type { Actor, Task } from '../../../screenplay/actor.js';
import { BrowseTheWeb } from '../../../screenplay/abilities/browse-the-web.js';
import type { EstimateData } from '../estimate-data.js';
import { estimateRow } from '../estimate-ui.js';

export class CreateEstimate implements Task {
  readonly description = 'creates an itemized estimate';
  constructor(private details: EstimateData) {}
  async performAs(actor: Actor) {
    const { page } = actor.abilityTo(BrowseTheWeb);
    const d = this.details;
    await page.getByRole('navigation').getByRole('button', { name: /Estimates/ }).click();
    await page.getByRole('button', { name: /New estimate/ }).click();
    await page.getByRole('combobox', { name: 'Project', exact: true }).selectOption({ label: `${d.project.name} · ${d.project.client}` });
    await page.getByLabel('Title', { exact: true }).fill(d.title);
    await page.getByLabel('Client email', { exact: true }).fill(d.email);
    await page.getByRole('combobox', { name: 'Currency', exact: true }).selectOption('USD');
    await page.getByRole('textbox', { name: 'Initial payment item 1 description', exact: true }).fill(d.description);
    await page.getByLabel('Initial payment item 1 quantity', { exact: true }).fill(String(d.quantity));
    await page.getByLabel('Initial payment item 1 rate', { exact: true }).fill(String(d.rate));
    await page.getByLabel('Notes', { exact: true }).fill(d.notes);
    await page.getByRole('button', { name: 'Create estimate', exact: true }).click();
    await expect(estimateRow(actor, d.title).getByText('Draft', { exact: true })).toBeVisible();
    await expect(estimateRow(actor, d.title)).toContainText(new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(d.quantity * d.rate));
  }
}
