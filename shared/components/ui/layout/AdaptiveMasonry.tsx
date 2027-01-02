import { Children, type ReactNode } from 'react';
import { View } from 'react-native';
import { componentTokens } from '../../../../theme/componentTokens';
import { spacing } from '../../../../theme/scales';
import { useResponsiveLayout } from './useResponsiveLayout';

export function AdaptiveMasonry({ children, testID }: { children: ReactNode; testID?: string }) {
  const { canSplit, galleryColumns } = useResponsiveLayout();
  const items = Children.toArray(children);

  return (
    <View testID={testID} style={{
      width: '100%',
      maxWidth: canSplit ? undefined : componentTokens.screen.galleryMaxWidth,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
    }}>
      {Array.from({ length: galleryColumns }, (_, column) => (
        <View key={column} style={{ flex: 1, gap: spacing.md, paddingTop: column === 1 ? spacing.lg : 0 }}>
          {items.filter((_, index) => index % galleryColumns === column)}
        </View>
      ))}
    </View>
  );
}
