import React, { type ReactNode } from 'react';
import { View } from 'react-native';
import { spacing } from '../../../../theme/scales';

interface AdaptiveColumnsProps {
  split: boolean;
  first: ReactNode;
  second: ReactNode;
  testID?: string;
}

export function AdaptiveColumns({ split, first, second, testID }: AdaptiveColumnsProps) {
  const column = split ? { flex: 1, minWidth: 0 } : { width: '100%' as const };

  return (
    <View testID={testID} style={{ flexDirection: split ? 'row' : 'column', alignItems: 'stretch', gap: split ? spacing.lg : spacing.md }}>
      <View style={[column, { gap: spacing.md }]}>{first}</View>
      <View style={[column, { gap: spacing.md }]}>{second}</View>
    </View>
  );
}
