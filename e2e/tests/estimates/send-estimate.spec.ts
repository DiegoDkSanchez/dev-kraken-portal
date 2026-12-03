import { test, expect } from '../../fixtures/test.js';
import { LogIn } from '../../features/auth/tasks/log-in.js';
import { CreateClientProject } from '../../features/projects/tasks/create-client-project.js';
import { buildProjectData } from '../../features/projects/project-data.js';
import { buildEstimateData } from '../../features/estimates/estimate-data.js';
import { CreateEstimate } from '../../features/estimates/tasks/create-estimate.js';
import { SendEstimate } from '../../features/estimates/tasks/send-estimate.js';
import { DeliveredEstimate } from '../../features/estimates/questions/delivered-estimate.js';
import { TakeScreenshot } from '../../screenplay/tasks/take-screenshot.js';

test('admin logs in, creates an estimate for a new client, and sends its PDF', async ({ admin, adminCredentials, baseURL }, testInfo) => {
  const project = buildProjectData();
  const details = buildEstimateData({ project, quantity: 10, rate: 150 });

  await admin.attemptsTo(
    new LogIn(adminCredentials),
    new TakeScreenshot('01-logged-in'),
    new CreateClientProject(project),
    new TakeScreenshot('02-new-client-project'),
    new CreateEstimate(details),
    new TakeScreenshot('03-draft-estimate'),
    new SendEstimate(details.title),
    new TakeScreenshot('04-sent-estimate'),
  );

  await test.step('Verify the client receives the estimate and PDF in Mailpit', async () => {
    const message = await admin.asks(new DeliveredEstimate(details.email, project.name));
    expect(message.To.map(to => to.Address)).toContain(details.email);
    expect(message.Subject).toContain(project.name);
    expect(message.Text).toContain(project.client);
    expect(message.Text).toContain(details.title);
    expect(message.Text).toContain('$1,500.00');
    expect(message.Text).toContain(`${baseURL}/#approve=`);
    expect(message.Attachments).toEqual(expect.arrayContaining([
      expect.objectContaining({ FileName: expect.stringMatching(/^EST-\d+\.pdf$/), ContentType: 'application/pdf' }),
    ]));
    expect(message.Attachments[0].Size).toBeGreaterThan(0);
    await testInfo.attach('delivered-estimate-email', {
      body: JSON.stringify(message, null, 2), contentType: 'application/json',
    });
  });
});
