import React, { Children, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { spacing } from '../../../../theme/scales';
import { useResponsiveLayout } from './useResponsiveLayout';

export function AdaptiveGrid({ children, testID }: { children: ReactNode; testID?: string }) {
  const { gridColumns: columns } = useResponsiveLayout();
  const [width, setWidth] = useState(0);
  const gap = spacing.md;
  const columnWidth = columns > 1 && width > gap * (columns - 1) ? Math.floor((width - gap * (columns - 1)) / columns) : '100%';

  return (
    <View testID={testID} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap }}>
      {Children.map(children, (child) => child == null ? null : <View style={{ width: columnWidth, minWidth: 0 }}>{child}</View>)}
    </View>
  );
}
