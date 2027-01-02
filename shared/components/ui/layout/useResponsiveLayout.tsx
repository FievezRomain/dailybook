import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getResponsiveLayout } from './responsiveLayout';

const ResponsiveLayoutContext = createContext<ReturnType<typeof getResponsiveLayout> | null>(null);

export function ResponsiveLayoutProvider({ children }: { children: ReactNode }) {
  const { width, height, fontScale } = useWindowDimensions();
  const { left, right, top, bottom } = useSafeAreaInsets();

  const availableWidth = width - left - right;
  const availableHeight = height - top - bottom;
  const layout = useMemo(
    () => getResponsiveLayout(availableWidth, availableHeight, fontScale),
    [availableWidth, availableHeight, fontScale],
  );
  return <ResponsiveLayoutContext.Provider value={layout}>{children}</ResponsiveLayoutContext.Provider>;
}

export function useResponsiveLayout() {
  const layout = useContext(ResponsiveLayoutContext);
  if (!layout) {
    throw new Error('ResponsiveLayoutProvider is required by Vasco layout components.');
  }
  return layout;
}
