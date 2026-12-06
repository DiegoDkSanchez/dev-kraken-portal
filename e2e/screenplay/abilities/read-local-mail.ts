import type { APIRequestContext } from '@playwright/test';
import { MailpitClient } from '../../support/mailpit-client.js';

export class ReadLocalMail {
  readonly client: MailpitClient;
  constructor(request: APIRequestContext, baseURL: string) {
    this.client = new MailpitClient(request, baseURL);
  }
}
