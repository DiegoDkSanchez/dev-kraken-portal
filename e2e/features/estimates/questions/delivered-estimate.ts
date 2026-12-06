import type { Actor, Question } from '../../../screenplay/actor.js';
import { ReadLocalMail } from '../../../screenplay/abilities/read-local-mail.js';
import type { MailMessage } from '../../../support/mailpit-client.js';

export class DeliveredEstimate implements Question<MailMessage> {
  constructor(private recipient: string, private project: string) {}
  answeredBy(actor: Actor): Promise<MailMessage> {
    return actor.abilityTo(ReadLocalMail).client.deliveredTo(this.recipient, this.project);
  }
}
