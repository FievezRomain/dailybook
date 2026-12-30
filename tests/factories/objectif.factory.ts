import type { Objectif } from '../../models/Objectif';

let counter = 1;

export function createMockObjectif(overrides: Partial<Objectif> = {}): Objectif {
  const id = counter++;
  return {
    id,
    title: `Objectif_${id}`,
    datedebut: new Date('2025-01-01'),
    datefin: new Date('2025-12-31'),
    status: 'in_progress',
    temporalityobjectif: 'Mensuel',
    animaux: [1],
    sousetapes: [
      { id: 1, etape: 'Étape 1', state: true, order: 1 },
      { id: 2, etape: 'Étape 2', state: false, order: 2 },
    ],
    ...overrides,
  };
}

export function resetObjectifCounter() {
  counter = 1;
}
