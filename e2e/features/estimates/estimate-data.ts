import { randomUUID } from 'node:crypto';
import type { ProjectData } from '../projects/project-data.js';

export interface EstimateData {
  project: Pick<ProjectData, 'name' | 'client'>;
  email: string;
  title: string;
  description: string;
  quantity: number;
  rate: number;
  notes: string;
}

export function buildEstimateData(
  input: Pick<EstimateData, 'project'> & Partial<Omit<EstimateData, 'project'>>,
): EstimateData {
  const id = randomUUID();
  return {
    email: `estimate-${id}@example.test`,
    title: `Website delivery ${id}`,
    description: 'Website design and implementation',
    quantity: 10,
    rate: 150,
    notes: 'Delivery within two weeks.',
    ...input,
  };
}
