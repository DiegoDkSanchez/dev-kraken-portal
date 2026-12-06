import { test, expect } from '../../fixtures/test.js';
import { LogIn } from '../../features/auth/tasks/log-in.js';
import { CreateClientProject } from '../../features/projects/tasks/create-client-project.js';
import { buildProjectData } from '../../features/projects/project-data.js';
import { buildEstimateData } from '../../features/estimates/estimate-data.js';
import { CreateEstimate } from '../../features/estimates/tasks/create-estimate.js';
import { estimateRow } from '../../features/estimates/estimate-ui.js';

test('admin cancels, retries a failed deletion, and permanently deletes an estimate', async ({ admin, adminCredentials, page }) => {
  const project = buildProjectData();
  const details = buildEstimateData({ project, quantity: 1, rate: 50 });
  await admin.attemptsTo(new LogIn(adminCredentials), new CreateClientProject(project), new CreateEstimate(details));
  const row = estimateRow(admin, details.title);
  const dialog = page.getByRole('dialog', { name: 'Delete estimate', exact: true });
  await row.getByRole('button', { name: 'Delete estimate' }).click();
  await expect(dialog).toContainText(details.title);
  await expect(dialog).toContainText('This cannot be undone.');
  await page.screenshot({ path: `${test.info().outputDir}/confirmation-desktop.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(dialog).toBeInViewport();
  await page.screenshot({ path: `${test.info().outputDir}/confirmation-mobile.png` });
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toBeVisible();
  await page.reload();
  await page.getByRole('navigation').getByRole('button', { name: /Estimates/ }).click();
  await expect(row).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await row.getByRole('button', { name: 'Delete estimate' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await row.getByRole('button', { name: 'Delete estimate' }).click();
  await page.route('**/api/estimates/*', async route => {
    if (route.request().method() === 'DELETE') {
      await route.fulfill({ status: 503, json: { error: 'Temporarily unavailable. Try again.' } });
    } else await route.continue();
  });
  await dialog.getByRole('button', { name: 'Delete estimate', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Temporarily unavailable');
  await expect(row).toBeVisible();
  await page.unroute('**/api/estimates/*');
  await dialog.getByRole('button', { name: 'Delete estimate', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toHaveCount(0);
  await page.reload();
  await page.getByRole('navigation').getByRole('button', { name: /Estimates/ }).click();
  await expect(row).toHaveCount(0);
});
