import type { Page, TestInfo } from '@playwright/test';

export class BrowseTheWeb {
  constructor(readonly page: Page, readonly testInfo: TestInfo) {}
}
