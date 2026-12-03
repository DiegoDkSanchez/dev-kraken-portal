import { test } from '@playwright/test';
import { BrowseTheWeb } from './abilities/browse-the-web.js';
import { ReadLocalMail } from './abilities/read-local-mail.js';

type Ability = BrowseTheWeb | ReadLocalMail;
type AbilityType<T extends Ability> = (new (...args: any[]) => T);
export interface Task {
  readonly description: string;
  performAs(actor: Actor): Promise<void>;
}
export interface Question<T> {
  answeredBy(actor: Actor): Promise<T>;
}

export class Actor {
  private readonly abilities = new Map<Function, Ability>();
  constructor(readonly name: string) {}
  whoCan(...abilities: Ability[]): this {
    for (const ability of abilities) this.abilities.set(ability.constructor, ability);
    return this;
  }
  abilityTo<T extends Ability>(type: AbilityType<T>): T {
    const ability = this.abilities.get(type);
    if (!ability) throw new Error(`${this.name} needs the ${type.name} ability`);
    return ability as T;
  }
  async attemptsTo(...tasks: Task[]): Promise<void> {
    for (const task of tasks) {
      await test.step(`${this.name} ${task.description}`, () => task.performAs(this));
    }
  }
  asks<T>(question: Question<T>): Promise<T> {
    return question.answeredBy(this);
  }
}
