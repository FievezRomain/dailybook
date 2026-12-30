import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getResponsiveLayout } from './responsiveLayout';

export function useResponsiveLayout() {
  const { width, height, fontScale } = useWindowDimensions();
  const { left, right, top, bottom } = useSafeAreaInsets();

  return getResponsiveLayout(width - left - right, height - top - bottom, fontScale);
}
