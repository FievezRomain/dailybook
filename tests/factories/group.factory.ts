let counter = 1;

export function createMockGroup(overrides: Record<string, unknown> = {}) {
  const id = counter++;
  return {
    id,
    name: `Groupe_${id}`,
    description: 'Description du groupe',
    members: [],
    animals: [],
    role: 'admin',
    ...overrides,
  };
}

export function resetGroupCounter() {
  counter = 1;
}
