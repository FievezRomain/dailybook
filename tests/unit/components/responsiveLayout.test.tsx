/** @jest-environment jsdom */
import React, { useState, type ReactElement, type ReactNode } from 'react';
import { act, fireEvent, render as renderView, renderHook, screen } from '@testing-library/react';
import { AdaptiveColumns } from '../../../shared/components/ui/layout/AdaptiveColumns';
import { AdaptiveContent } from '../../../shared/components/ui/layout/AdaptiveContent';
import { AdaptiveGrid } from '../../../shared/components/ui/layout/AdaptiveGrid';
import { AdaptiveMasonry } from '../../../shared/components/ui/layout/AdaptiveMasonry';
import { RootScreen } from '../../../shared/components/ui/layout/RootScreen';
import { getResponsiveLayout } from '../../../shared/components/ui/layout/responsiveLayout';
import { ResponsiveLayoutProvider, useResponsiveLayout } from '../../../shared/components/ui/layout/useResponsiveLayout';

const render = (element: ReactElement) => renderView(element, { wrapper: ResponsiveLayoutProvider });

const mockDimensions = { width: 390, height: 844, fontScale: 1 };
const mockUseWindowDimensions = jest.fn(() => mockDimensions);
const mockInsets = { left: 0, right: 0, top: 0, bottom: 0 };
const mockOnLayout = new Map<string, (event: { nativeEvent: { layout: { width: number } } }) => void>();

jest.mock('react-native', () => {
  type BoxProps = {
    children?: ReactNode;
    testID?: string;
    style?: object;
    contentContainerStyle?: object;
    onLayout?: (event: { nativeEvent: { layout: { width: number } } }) => void;
  };
  const flatten = (value: object | undefined) => Object.assign({}, ...[value].flat(Infinity).filter(Boolean));
  const Box = ({ children, contentContainerStyle, onLayout, style, testID }: BoxProps) => {
    if (testID && onLayout) mockOnLayout.set(testID, onLayout);
    const { paddingHorizontal, ...css } = flatten(contentContainerStyle ?? style);
    return <div data-testid={testID} style={{ paddingLeft: paddingHorizontal, paddingRight: paddingHorizontal, ...css }}>{children}</div>;
  };
  return {
    View: Box,
    KeyboardAvoidingView: Box,
    ScrollView: (props: BoxProps) => <Box testID="screen-scroll" {...props} />,
    StyleSheet: { flatten },
    useWindowDimensions: () => mockUseWindowDimensions(),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children, testID }: { children?: ReactNode; testID?: string }) => <div data-testid={testID}>{children}</div>,
  useSafeAreaInsets: () => mockInsets,
}));
jest.mock('../../../theme/useAppTheme', () => ({ useAppTheme: () => ({ colors: {} }) }));
jest.mock('../../../theme/useResolvedMaterial', () => ({ useResolvedMaterial: (material: string) => material }));

beforeEach(() => {
  Object.assign(mockDimensions, { width: 390, height: 844, fontScale: 1 });
  Object.assign(mockInsets, { left: 0, right: 0, top: 0, bottom: 0 });
  mockOnLayout.clear();
  mockUseWindowDimensions.mockClear();
});

it.each([
  [320, 640, 'compact', false],
  [360, 800, 'compact', false],
  [390, 844, 'compact', false],
  [430, 932, 'compact', false],
  [512, 900, 'compact', false],
  [599, 900, 'compact', false],
  [600, 960, 'medium', false],
  [735, 960, 'medium', false],
  [736, 479, 'medium', false],
  [736, 480, 'medium', true],
  [768, 1024, 'medium', true],
  [839, 1000, 'medium', true],
  [840, 1000, 'expanded', true],
  [1024, 768, 'expanded', true],
  [1194, 834, 'expanded', true],
  [1200, 800, 'large', true],
  [1280, 800, 'large', true],
  [1366, 1024, 'large', true],
  [1600, 1000, 'extra-large', true],
] as const)('classe la fenêtre %i × %i et décide de l’affichage en colonnes', (width, height, widthClass, canSplit) => {
  expect(getResponsiveLayout(width, height, 1)).toMatchObject({ widthClass, canSplit });
});

it('tient compte des zones sûres, de la fenêtre partagée et du texte à 200 %', () => {
  const { result, rerender } = renderHook(useResponsiveLayout, { wrapper: ResponsiveLayoutProvider });
  Object.assign(mockDimensions, { width: 844, height: 390 });
  Object.assign(mockInsets, { left: 48, right: 48 });
  rerender();
  expect(result.current).toMatchObject({ widthClass: 'medium', canSplit: false, short: true });

  Object.assign(mockDimensions, { width: 512, height: 900 });
  Object.assign(mockInsets, { left: 0, right: 0 });
  rerender();
  expect(result.current).toMatchObject({ widthClass: 'compact', authMaxWidth: 390 });

  Object.assign(mockDimensions, { width: 1024, height: 768, fontScale: 2 });
  rerender();
  expect(result.current).toMatchObject({ widthClass: 'expanded', canSplit: false, largeText: true, authMaxWidth: 520 });
});

it('replie les deux sections sans perdre la saisie ni modifier l’ordre de lecture', () => {
  function Draft() {
    const [value, setValue] = useState('');
    return <input aria-label="Brouillon" value={value} onChange={(event) => setValue(event.target.value)} />;
  }
  Object.assign(mockDimensions, { width: 1024, height: 768 });
  const columns = () => <AdaptiveColumns testID="columns" first={<Draft />} second={<div>Historique</div>} />;
  const { rerender } = render(columns());
  expect(screen.getByTestId('columns').style.flexDirection).toBe('row');
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Rappel vétérinaire' } });
  Object.assign(mockDimensions, { width: 512, height: 900 });
  rerender(columns());
  expect(screen.getByTestId('columns').style.flexDirection).toBe('column');
  expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('Rappel vétérinaire');
  expect(screen.getByTestId('columns').lastElementChild?.textContent).toBe('Historique');
});

it('recalcule la largeur des cartes sur une fenêtre redimensionnée', () => {
  Object.assign(mockDimensions, { width: 768, height: 1024 });
  const grid = () => <AdaptiveGrid testID="grid"><span>Premier</span><span>Second</span></AdaptiveGrid>;
  const { rerender } = render(grid());
  act(() => mockOnLayout.get('grid')?.({ nativeEvent: { layout: { width: 721 } } }));
  expect(screen.getByText('Premier').parentElement?.style.width).toBe('352px');
  Object.assign(mockDimensions, { fontScale: 2 });
  rerender(grid());
  expect(screen.getByText('Premier').parentElement?.style.width).toBe('100%');
  expect(screen.getByText('Second')).toBeDefined();
});

it('adapte la galerie automatiquement sur les fenêtres moyennes, étendues et en texte agrandi', () => {
  const gallery = () => <AdaptiveMasonry testID="gallery"><span>Un</span><span>Deux</span><span>Trois</span></AdaptiveMasonry>;
  const { rerender } = render(gallery());
  expect(screen.getByTestId('gallery').children).toHaveLength(2);
  expect(screen.getByTestId('gallery').style.maxWidth).toBe('420px');
  expect(screen.getByTestId('gallery').style.alignSelf).toBe('center');

  Object.assign(mockDimensions, { width: 768, height: 1024 });
  rerender(gallery());
  expect(screen.getByTestId('gallery').children).toHaveLength(2);
  expect(screen.getByTestId('gallery').style.maxWidth).toBe('');

  Object.assign(mockDimensions, { width: 1024, height: 768 });
  rerender(gallery());
  expect(screen.getByTestId('gallery').children).toHaveLength(3);

  Object.assign(mockDimensions, { fontScale: 2 });
  rerender(gallery());
  expect(screen.getByTestId('gallery').children).toHaveLength(1);
  expect(screen.getByTestId('gallery').textContent).toBe('UnDeuxTrois');
});

it('garde les mesures côte à côte sur téléphone et les empile pour le texte agrandi', () => {
  const measures = () => <AdaptiveColumns variant="metrics" testID="measures" first={<span>Poids</span>} second={<span>Taille</span>} />;
  const { rerender } = render(measures());
  expect(screen.getByTestId('measures').style.flexDirection).toBe('row');

  Object.assign(mockDimensions, { fontScale: 2 });
  rerender(measures());
  expect(screen.getByTestId('measures').style.flexDirection).toBe('column');
});

it('partage la largeur de lecture et les marges dans les sections de contenu', () => {
  const content = () => <><AdaptiveContent><span>Objectifs</span></AdaptiveContent><AdaptiveContent variant="inset"><span>Graphique</span></AdaptiveContent></>;
  const { rerender } = render(content());
  expect(screen.getByText('Objectifs').parentElement?.style.maxWidth).toBe('452px');
  expect(screen.getByText('Objectifs').parentElement?.style.alignSelf).toBe('center');
  expect(screen.getByText('Graphique').parentElement?.style.paddingLeft).toBe('16px');
  expect(mockUseWindowDimensions).toHaveBeenCalledTimes(1);

  Object.assign(mockDimensions, { width: 1024, height: 768 });
  rerender(content());
  expect(screen.getByText('Objectifs').parentElement?.style.maxWidth).toBe('');
  expect(screen.getByText('Graphique').parentElement?.style.paddingLeft).toBe('24px');
  expect(mockUseWindowDimensions).toHaveBeenCalledTimes(2);
});

it('garde le dernier élément au-dessus de la navigation et permet le défilement en paysage court', () => {
  Object.assign(mockDimensions, { width: 1024, height: 768 });
  Object.assign(mockInsets, { bottom: 20 });
  const Header = ({ scrolled }: { scrolled?: boolean }) => <div data-scrolled={scrolled}>Accueil</div>;
  const root = (scroll: boolean, bottomBar: ReactNode) => <RootScreen scroll={scroll} wide header={<Header />} bottomBar={bottomBar} contentContainerStyle={{ paddingBottom: 8 }}><span>Dernier élément</span></RootScreen>;
  const { rerender } = render(root(true, <span>Navigation</span>));
  expect(screen.getByTestId('screen-scroll').style.maxWidth).toBe('1040px');
  expect(screen.getByTestId('screen-scroll').style.paddingBottom).toBe('124px');

  Object.assign(mockDimensions, { width: 844, height: 390 });
  rerender(root(false, null));
  expect(screen.getByTestId('screen-scroll').style.maxWidth).toBe('720px');
  expect(screen.getByTestId('screen-scroll').style.paddingBottom).toBe('20px');
  expect(screen.getByText('Dernier élément')).toBeDefined();
});
