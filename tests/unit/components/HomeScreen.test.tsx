/** @jest-environment jsdom */
import React, { type ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ObjectiveStatus } from '../../../models/Objectif';
import { HomeScreen } from '../../../features/home/HomeScreen';

const mockObjectives = jest.fn();
const mockHomeEvents = jest.fn((_from: string, _to: string) => ({ data: [] }));

jest.mock('react-native', () => ({
  AppState: { addEventListener: () => ({ remove: jest.fn() }) },
  Pressable: () => null,
  RefreshControl: () => null,
  Text: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
  View: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
jest.mock('../../../hooks/queries/useAnimalsQuery', () => ({ useAnimalsQuery: () => ({ data: [{ id: 1 }] }) }));
jest.mock('../../../hooks/queries/useEventsQuery', () => ({
  useHomeEventsQuery: (from: string, to: string) => mockHomeEvents(from, to),
  useEventMutations: () => ({ patch: {} }),
}));
jest.mock('../../../hooks/queries/useNotificationsQuery', () => ({ useNotificationsQuery: () => ({ data: [] }) }));
jest.mock('../../../hooks/queries/useObjectifsQuery', () => ({ useObjectifsQuery: () => ({ data: mockObjectives() }) }));
jest.mock('../../../stores/useAuthStore', () => ({ useAuthStore: () => undefined }));
jest.mock('../../../theme/useAppTheme', () => ({ useAppTheme: () => ({ colors: {} }) }));
jest.mock('../../../shared/components/ui', () => ({
  AdaptiveColumns: ({ first, second }: { first: ReactNode; second: ReactNode }) => <>{first}{second}</>,
  AdaptiveGrid: ({ children }: { children: ReactNode }) => <>{children}</>,
  BottomBar: () => null,
  FloatingActionButton: () => null,
  GlobalCreateMenu: () => null,
  ObjectiveCard: ({ title, onPress }: { title: string; onPress: () => void }) => <button onClick={onPress}>{title}</button>,
  RootScreen: ({ children }: { children: ReactNode }) => <main>{children}</main>,
  SectionEmptyMessage: ({ title }: { title: string }) => <p>{title}</p>,
  TopBar: () => null,
  useResponsiveLayout: () => ({ canSplit: false }),
}));

function objective(id: number, title: string, datefin: string | null, states: Array<string | boolean>, status: ObjectiveStatus = 'in_progress') {
  return {
    id,
    title,
    datedebut: '2026-12-01',
    datefin,
    status,
    animaux: [],
    sousetapes: states.map((state, index) => ({ id: index + 1, etape: 'Étape', state, order: index + 1 })),
  };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 30, 12));
});

afterEach(() => {
  jest.useRealTimers();
});

it('affiche seulement les objectifs en cours sur l’accueil, échéance du jour incluse', () => {
  mockObjectives.mockReturnValue([
    objective(1, 'Aujourd’hui', '2026-12-30T00:00:00+01:00', [true, false]),
    objective(2, 'Demain', '2026-12-31', [false]),
    objective(3, 'Terminé', '2026-12-31', [true, '  DONE '], 'completed'),
    objective(4, 'Expiré', '2026-12-29', [false], 'expired'),
    objective(5, 'Sans échéance', null, [false]),
    objective(7, 'Sans étape', '2026-12-31', [], 'no_steps'),
  ]);
  const onObjective = jest.fn();
  render(<HomeScreen onObjective={onObjective} />);

  expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Aujourd’hui', 'Demain', 'Sans échéance']);
  expect(mockHomeEvents).toHaveBeenLastCalledWith('2026-12-30', '2027-01-06');
  fireEvent.click(screen.getByRole('button', { name: 'Aujourd’hui' }));
  expect(onObjective).toHaveBeenCalledWith(1);
});

it('retire de l’accueil un objectif après validation de sa dernière étape', () => {
  mockObjectives.mockReturnValue([objective(1, 'Une étape restante', '2026-12-30', [true, false])]);
  const { rerender } = render(<HomeScreen />);
  expect(screen.getByRole('button', { name: 'Une étape restante' })).toBeDefined();

  mockObjectives.mockReturnValue([objective(1, 'Une étape restante', '2026-12-30', [true, true], 'completed')]);
  rerender(<HomeScreen />);

  expect(screen.queryByRole('button', { name: 'Une étape restante' })).toBeNull();
  expect(screen.getByText('Aucun objectif en cours')).toBeDefined();
});
