import React, { type ReactNode } from 'react';
import { View } from 'react-native';
import { spacing } from '../../../../theme/scales';
import { useResponsiveLayout } from './useResponsiveLayout';

interface AdaptiveColumnsProps {
  first: ReactNode;
  second: ReactNode;
  variant?: 'panels' | 'metrics';
  testID?: string;
}

export function AdaptiveColumns({ first, second, variant = 'panels', testID }: AdaptiveColumnsProps) {
  const { canSplit, largeText } = useResponsiveLayout();
  const split = variant === 'metrics' ? !largeText : canSplit;
  const gap = split && variant === 'panels' ? spacing.lg : spacing.md;
  const column = split ? { flex: 1, minWidth: 0 } : { width: '100%' as const };

  return (
    <View testID={testID} style={{ flexDirection: split ? 'row' : 'column', alignItems: 'stretch', gap }}>
      <View style={[column, { gap: spacing.md }]}>{first}</View>
      <View style={[column, { gap: spacing.md }]}>{second}</View>
    </View>
  );
}
