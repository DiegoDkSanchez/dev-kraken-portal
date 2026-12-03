import { randomUUID } from 'node:crypto';

export interface ProjectData {
  name: string;
  client: string;
  description: string;
}

export function buildProjectData(overrides: Partial<ProjectData> = {}): ProjectData {
  const id = randomUUID();
  return {
    name: `E2E website ${id}`,
    client: `E2E New Client ${id}`,
    description: 'Created by a Playwright journey.',
    ...overrides,
  };
}
