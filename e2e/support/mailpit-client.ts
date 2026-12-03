import { expect, type APIRequestContext } from '@playwright/test';

export interface MailMessage {
  ID: string;
  Subject: string;
  To: { Address: string }[];
  Text: string;
  Attachments: { FileName: string; ContentType: string; Size: number }[];
}

export class MailpitClient {
  constructor(private request: APIRequestContext, private baseURL: string) {}

  async deliveredTo(recipient: string, subject: string): Promise<MailMessage> {
    let messageId: string | undefined;
    await expect.poll(async () => {
      const response = await this.request.get(`${this.baseURL}/api/v1/search`, {
        params: { query: `to:${recipient}` },
      });
      expect(response.ok(), 'Mailpit search must succeed').toBeTruthy();
      const body = await response.json();
      const message = body.messages.find((item: MailMessage) =>
        item.To.some(to => to.Address === recipient) && item.Subject.includes(subject));
      messageId = message?.ID;
      return Boolean(messageId);
    }, { message: `Email delivered to ${recipient}`, timeout: 15_000 }).toBe(true);
    const response = await this.request.get(`${this.baseURL}/api/v1/message/${messageId}`);
    expect(response.ok(), 'Mailpit message must be readable').toBeTruthy();
    return response.json();
  }
}
