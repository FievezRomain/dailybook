/** @jest-environment jsdom */
import React, { useState, type ReactNode } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { AdaptiveColumns } from '../../../shared/components/ui/layout/AdaptiveColumns';
import { AdaptiveGrid } from '../../../shared/components/ui/layout/AdaptiveGrid';
import { RootScreen } from '../../../shared/components/ui/layout/RootScreen';
import { getResponsiveLayout } from '../../../shared/components/ui/layout/responsiveLayout';
import { useResponsiveLayout } from '../../../shared/components/ui/layout/useResponsiveLayout';

const mockDimensions = { width: 390, height: 844, fontScale: 1 };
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
    return <div data-testid={testID} style={flatten(contentContainerStyle ?? style)}>{children}</div>;
  };
  return {
    View: Box,
    KeyboardAvoidingView: Box,
    ScrollView: (props: BoxProps) => <Box testID="screen-scroll" {...props} />,
    StyleSheet: { flatten },
    useWindowDimensions: () => mockDimensions,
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
});

it.each([
  [320, 640, 'compact', false],
  [390, 844, 'compact', false],
  [599, 900, 'compact', false],
  [600, 960, 'medium', false],
  [768, 1024, 'medium', true],
  [839, 1000, 'medium', true],
  [840, 1000, 'expanded', true],
  [1024, 768, 'expanded', true],
  [1200, 800, 'large', true],
  [1600, 1000, 'extra-large', true],
] as const)('classe la fenêtre %i × %i et décide de l’affichage en colonnes', (width, height, widthClass, canSplit) => {
  expect(getResponsiveLayout(width, height, 1)).toMatchObject({ widthClass, canSplit });
});

it('tient compte des zones sûres, de la fenêtre partagée et du texte à 200 %', () => {
  const { result, rerender } = renderHook(useResponsiveLayout);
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
  const columns = (split: boolean) => <AdaptiveColumns split={split} testID="columns" first={<Draft />} second={<div>Historique</div>} />;
  const { rerender } = render(columns(true));
  expect(screen.getByTestId('columns').style.flexDirection).toBe('row');
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Rappel vétérinaire' } });
  rerender(columns(false));
  expect(screen.getByTestId('columns').style.flexDirection).toBe('column');
  expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('Rappel vétérinaire');
  expect(screen.getByTestId('columns').lastElementChild?.textContent).toBe('Historique');
});

it('recalcule la largeur des cartes sur une fenêtre redimensionnée', () => {
  const grid = (columns: number) => <AdaptiveGrid columns={columns} testID="grid"><span>Premier</span><span>Second</span></AdaptiveGrid>;
  const { rerender } = render(grid(2));
  act(() => mockOnLayout.get('grid')?.({ nativeEvent: { layout: { width: 721 } } }));
  expect(screen.getByText('Premier').parentElement?.style.width).toBe('352px');
  rerender(grid(1));
  expect(screen.getByText('Premier').parentElement?.style.width).toBe('100%');
  expect(screen.getByText('Second')).toBeDefined();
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
  expect(screen.getByTestId('screen-scroll').style.paddingBottom).toBe('20px');
  expect(screen.getByText('Dernier élément')).toBeDefined();
});
