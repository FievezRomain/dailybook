import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { componentTokens } from '../../../../theme/componentTokens';
import { useResponsiveLayout } from './useResponsiveLayout';

interface AdaptiveContentProps {
  children: ReactNode;
  variant?: 'section' | 'inset';
  wide?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function AdaptiveContent({ children, variant = 'section', wide = true, style }: AdaptiveContentProps) {
  const { canSplit, padding } = useResponsiveLayout();
  const container: ViewStyle = variant === 'inset'
    ? { paddingHorizontal: padding }
    : { width: '100%', maxWidth: wide && canSplit ? undefined : componentTokens.screen.sectionMaxWidth, alignSelf: 'center' };

  return <View style={[container, style]}>{children}</View>;
}
