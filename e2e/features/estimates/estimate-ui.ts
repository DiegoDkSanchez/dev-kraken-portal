import type { Actor } from '../../screenplay/actor.js';
import { BrowseTheWeb } from '../../screenplay/abilities/browse-the-web.js';

export const estimateRow = (actor: Actor, title: string) =>
  actor.abilityTo(BrowseTheWeb).page.getByRole('row').filter({
    has: actor.abilityTo(BrowseTheWeb).page.getByText(title, { exact: true }),
  });
