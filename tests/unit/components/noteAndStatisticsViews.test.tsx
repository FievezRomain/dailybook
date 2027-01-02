/** @jest-environment jsdom */
import { createRef, type CSSProperties, type ReactNode } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MarkdownNoteText } from '../../../features/notes/components/MarkdownNoteText';
import { RichNoteEditor, type RichNoteEditorHandle } from '../../../features/notes/components/RichNoteEditor';
import { StatisticTile } from '../../../features/statistics/components/StatisticTile';
import { StatisticsOverview } from '../../../features/statistics/components/StatisticsOverview';
import { useStatisticsQuery } from '../../../hooks/queries/useStatisticsQuery';

const mockInject = jest.fn();
const mockLoad = jest.fn();

jest.mock('react-native', () => ({
  View: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children, accessibilityRole, style }: { children: ReactNode; accessibilityRole?: string; style?: CSSProperties }) => <span role={accessibilityRole} style={style}>{children}</span>,
  Pressable: ({ children, accessibilityLabel, disabled, onPress, style }: { children: ReactNode; accessibilityLabel: string; disabled?: boolean; onPress: () => void; style?: (state: { pressed: boolean }) => unknown }) => <button aria-label={accessibilityLabel} disabled={disabled} onMouseDown={() => style?.({ pressed: true })} onMouseUp={() => style?.({ pressed: false })} onClick={onPress}>{children}</button>,
}));
jest.mock('react-native-webview', () => {
  const { forwardRef, useImperativeHandle } = jest.requireActual('react') as typeof import('react');
  return { WebView: forwardRef(function TestWebView({ onMessage, onLoadEnd, onShouldStartLoadWithRequest }: {
    onMessage: (event: { nativeEvent: { data: string } }) => void; onLoadEnd: () => void; onShouldStartLoadWithRequest: (value: { url: string }) => boolean;
  }, ref) {
    useImperativeHandle(ref, () => ({ injectJavaScript: mockInject }));
    return <><button onClick={onLoadEnd}>Éditeur prêt</button><input aria-label="Message de l’éditeur" onChange={(event) => onMessage({ nativeEvent: { data: event.currentTarget.value } })} /><input aria-label="Navigation de l’éditeur" onChange={(event) => mockLoad(onShouldStartLoadWithRequest({ url: event.currentTarget.value }))} /></>;
  }) };
});
jest.mock('../../../theme/useAppTheme', () => ({ useAppTheme: () => ({ colors: {} }) }));
jest.mock('../../../hooks/queries/useStatisticsQuery');
jest.mock('../../../shared/components/ui', () => ({
  ...jest.requireActual('../../utils/formControls'),
  Card: ({ accessibilityLabel, children, onPress }: { accessibilityLabel: string; children: ReactNode; onPress?: () => void }) => onPress ? <button aria-label={accessibilityLabel} onClick={onPress}>{children}</button> : <section aria-label={accessibilityLabel}>{children}</section>,
  Icon: () => <span aria-hidden="true">›</span>,
  EmptyState: ({ title }: { title: string }) => <p>{title}</p>,
  ErrorState: ({ message, onRetry }: { message: string; onRetry: () => void }) => <><p role="alert">{message}</p><button onClick={onRetry}>Réessayer</button></>,
  PeriodRangeNavigator: ({ label }: { label: string }) => <span>{label}</span>,
  Skeleton: () => <span role="status">Chargement</span>,
}));

beforeEach(() => jest.clearAllMocks());

it('restitue les titres, listes et libellés des liens dans une note', () => {
  const markdown = '# Carnet\n### Semaine\n- **Repos** après _effort_\n2. [Vétérinaire](https://example.test)\nFin';
  const { container } = render(<MarkdownNoteText value={markdown} />);

  expect(container.textContent).toBe('Carnet\nSemaine\n• Repos après effort\n2. Vétérinaire\nFin');
  expect(screen.getByText('effort').style.fontStyle).toBe('italic');
});

it('initialise l’éditeur, transmet ses commandes et respecte le mode lecture seule', () => {
  const onChange = jest.fn();
  const ref = createRef<RichNoteEditorHandle>();
  const { rerender } = render(<RichNoteEditor ref={ref} value="Avant" onChange={onChange} />);
  rerender(<RichNoteEditor ref={ref} value="Brouillon" onChange={onChange} />);
  expect(mockInject).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Éditeur prêt'));
  expect(mockInject).toHaveBeenLastCalledWith('window.editor.setMarkdown("Brouillon");true;');
  const bold = screen.getByRole('button', { name: 'Gras' });
  fireEvent.mouseDown(bold);
  fireEvent.mouseUp(bold);
  fireEvent.click(bold);
  expect(mockInject).toHaveBeenLastCalledWith('window.editor.command("bold",null);true;');
  fireEvent.click(screen.getByRole('button', { name: 'Titre' }));
  expect(mockInject).toHaveBeenLastCalledWith('window.editor.command("formatBlock","h2");true;');
  act(() => ref.current?.flush());
  expect(mockInject).toHaveBeenLastCalledWith('emit();true;');

  const field = screen.getByLabelText('Message de l’éditeur');
  fireEvent.change(field, { target: { value: '{' } });
  fireEvent.change(field, { target: { value: '{"type":"change","markdown":42}' } });
  fireEvent.change(field, { target: { value: '{"type":"ready"}' } });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: '{"type":"change","markdown":"**Soin**"}' } });
  expect(onChange).toHaveBeenCalledWith('**Soin**');
  fireEvent.change(screen.getByLabelText('Navigation de l’éditeur'), { target: { value: 'about:blank' } });
  fireEvent.change(screen.getByLabelText('Navigation de l’éditeur'), { target: { value: 'https://example.test' } });
  expect(mockLoad.mock.calls).toEqual([[true], [false]]);

  rerender(<RichNoteEditor ref={ref} value="Nouvelle version" onChange={onChange} disabled errorMessage="Note trop longue" />);
  expect(mockInject).toHaveBeenCalledWith('window.editor.setMarkdown("Nouvelle version");true;');
  expect(mockInject).toHaveBeenLastCalledWith("document.getElementById('editor').contentEditable='false';true;");
  expect(screen.getByRole('alert').textContent).toBe('Note trop longue');
  expect((screen.getByRole('button', { name: 'Gras' }) as HTMLButtonElement).disabled).toBe(true);
});

const setupOverview = (animalIds: number[], hasSharedAnimal = false) => ({
  animalIds, hasSharedAnimal, period: 'month' as const, periodAnchor: new Date(2026, 3, 5), periodLabel: 'Avril 2026', periodNextDisabled: false,
  onPeriodChange: jest.fn(), onPreviousPeriod: jest.fn(), onNextPeriod: jest.fn(), onOpenDetail: jest.fn(),
});

const mockStatistics = jest.mocked(useStatisticsQuery);
const emptyResult = { data: undefined, isLoading: false, isError: false, refetch: jest.fn() };
const statResult = (overrides = {}) => ({ ...emptyResult, ...overrides }) as unknown as ReturnType<typeof useStatisticsQuery>;

it('montre le chargement, l’erreur et relance les requêtes applicables à la sélection', () => {
  mockStatistics.mockReturnValue(statResult());
  const props = setupOverview([5, 6], true);
  const { rerender } = render(<StatisticsOverview {...props} animalIds={[]} />);
  expect(screen.getByText('Aucun animal à analyser')).toBeDefined();
  mockStatistics.mockImplementation((name) => statResult({ isLoading: name === 'balades' }));
  rerender(<StatisticsOverview {...props} />);
  expect(screen.getAllByRole('status')).toHaveLength(4);
  expect(screen.getAllByRole('alert').map((item) => item.textContent).join(' ')).toContain('Sélectionnez un seul animal');
  const refetch = jest.fn().mockResolvedValue(undefined);
  mockStatistics.mockImplementation((name) => statResult({ isError: name === 'balades', refetch }));
  rerender(<StatisticsOverview {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
  expect(refetch).toHaveBeenCalledTimes(4);
  expect(mockStatistics).toHaveBeenCalledWith('poids', expect.anything(), false);
});

it('affiche les mesures d’un seul animal, les synthèses et les liens vers leurs détails', () => {
  const props = setupOverview([5]);
  const history = { id: 2, idanimal: 5, date: '2026-04-04', value: 12, unity: 'kg' };
  mockStatistics.mockImplementation((name) => statResult({ data: ['poids', 'tailles', 'alimentations'].includes(name)
    ? { history: [{ ...history, unity: name === 'alimentations' ? 'g' : undefined }] }
    : { statistic: [{ count: 2, value: 30 }], total: 30 } }));
  const { rerender } = render(<StatisticsOverview {...props} />);
  const cases = [['Poids', 'poids'], ['Taille', 'taille'], ['Alimentation', 'alimentation'], ['Balades', 'balades'], ['Dépenses', 'depenses'], ['Entraînements', 'entrainements'], ['Concours', 'concours']];
  for (const [label, type] of cases) {
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${label},`) }));
    expect(props.onOpenDetail).toHaveBeenLastCalledWith(type);
  }
  expect(within(screen.getByRole('button', { name: /^Alimentation,/ })).getByText('12 g')).toBeDefined();
  expect(mockStatistics).toHaveBeenCalledWith('poids', expect.anything(), true);
  mockStatistics.mockReturnValue(statResult());
  rerender(<StatisticsOverview {...props} />);
  expect(screen.getByText('Aucune mesure')).toBeDefined();
  expect(screen.getAllByText('—')).toHaveLength(3);
});

it('garde une vignette sans action lisible et ne lui donne pas le rôle de bouton', () => {
  render(<StatisticTile label="Poids" value="—" supporting="Aucune mesure" accent="green" />);
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByLabelText('Poids, —, Aucune mesure')).toBeDefined();
});
