import { test as base } from '@playwright/test';
import { Actor } from '../screenplay/actor.js';
import { BrowseTheWeb } from '../screenplay/abilities/browse-the-web.js';
import { ReadLocalMail } from '../screenplay/abilities/read-local-mail.js';
import { assertLocalEnvironment, credentialsFor, mailURL, type Credentials } from '../config/environment.js';

type Fixtures = {
  localEnvironment: void;
  admin: Actor;
  adminCredentials: Credentials;
  actorFor: (name: string) => Promise<Actor>;
};

export const test = base.extend<Fixtures>({
  localEnvironment: [async ({ baseURL }, use) => {
    assertLocalEnvironment(baseURL);
    await use();
  }, { auto: true }],
  adminCredentials: async ({}, use) => { await use(credentialsFor('admin')); },
  admin: async ({ page, request }, use, testInfo) => {
    await use(new Actor('Admin').whoCan(
      new BrowseTheWeb(page, testInfo), new ReadLocalMail(request, mailURL),
    ));
  },
  actorFor: async ({ browser, baseURL }, use, testInfo) => {
    const contexts: Awaited<ReturnType<typeof browser.newContext>>[] = [];
    try {
      await use(async name => {
        // Each additional actor gets its own cookies and authenticated session.
        const context = await browser.newContext({ baseURL });
        contexts.push(context);
        return new Actor(name).whoCan(
          new BrowseTheWeb(await context.newPage(), testInfo),
          new ReadLocalMail(context.request, mailURL),
        );
      });
    } finally {
      await Promise.all(contexts.map(context => context.close()));
    }
  },
});

export { expect } from '@playwright/test';
