export interface Credentials { email: string; password: string }
export type Role = 'admin' | 'developer' | 'client';

export const portalURL = process.env.E2E_BASE_URL || 'http://localhost:4200';
export const mailURL = process.env.E2E_MAILPIT_URL || 'http://localhost:8025';

export function credentialsFor(role: Role): Credentials {
  const defaults = { admin: 'admin@kraken.local', developer: 'alex@kraken.local', client: 'client@kraken.local' };
  return {
    email: process.env[`E2E_${role.toUpperCase()}_EMAIL`] || defaults[role],
    password: process.env[`E2E_${role.toUpperCase()}_PASSWORD`] || 'Local-demo-password-123',
  };
}

export function assertLocalEnvironment(baseURL: string | undefined): void {
  for (const url of [baseURL, mailURL]) {
    if (!url || !['localhost', '127.0.0.1', 'web', 'mail'].includes(new URL(url).hostname)) {
      throw new Error(`E2E tests require local sandbox services; received ${url}`);
    }
  }
}
