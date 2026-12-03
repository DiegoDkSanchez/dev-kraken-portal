import type { Actor, Task } from '../actor.js';
import { BrowseTheWeb } from '../abilities/browse-the-web.js';

export class TakeScreenshot implements Task {
  readonly description: string;
  constructor(private name: string) { this.description = `captures ${name}`; }
  async performAs(actor: Actor) {
    const { page, testInfo } = actor.abilityTo(BrowseTheWeb);
    const file = testInfo.outputPath(`${this.name}.png`);
    await page.screenshot({ path: file, fullPage: true });
    await testInfo.attach(this.name, { path: file, contentType: 'image/png' });
  }
}
