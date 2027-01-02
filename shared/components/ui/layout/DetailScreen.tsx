import React, { type ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { componentTokens } from '../../../../theme/componentTokens';
import { useAppTheme } from '../../../../theme/useAppTheme';
import { Screen } from './Screen';
import { getScreenEdges } from './screenUtils';
import { useResponsiveLayout } from './useResponsiveLayout';

export interface DetailScreenProps {
  header: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  wide?: boolean;
  keyboardAware?: boolean;
  keyboardVerticalOffset?: number;
  contentContainerStyle?: StyleProp<ViewStyle>;
  footerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

export function DetailScreen({ header, children, footer, scroll = true, padded = true, wide = false, keyboardAware = true, keyboardVerticalOffset = 0, contentContainerStyle, footerStyle, testID }: DetailScreenProps) {
  const { colors } = useAppTheme();
  const layout = useResponsiveLayout();
  const frame: ViewStyle = { width: '100%', maxWidth: wide ? layout.wideMaxWidth : componentTokens.screen.contentMaxWidth, alignSelf: 'center' };
  const baseStyle: ViewStyle = { ...frame, paddingHorizontal: padded ? layout.padding : 0, paddingVertical: padded ? componentTokens.screen.contentPaddingY : 0 };

  return (
    <Screen edges={getScreenEdges('detail')} keyboardAvoiding={keyboardAware} keyboardVerticalOffset={keyboardVerticalOffset} testID={testID}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: colors.surface }}>
        <View accessibilityRole="header" style={layout.hasTabletWidth ? frame : undefined}>{header}</View>
      </SafeAreaView>
      {scroll ? (
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" nestedScrollEnabled directionalLockEnabled={false} automaticallyAdjustKeyboardInsets contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[baseStyle, { flexGrow: 1 }, contentContainerStyle]}>
          {children}
        </ScrollView>
      ) : <View style={[baseStyle, { flex: 1 }, contentContainerStyle]}>{children}</View>}
      {footer ? (
        <View accessibilityRole="toolbar" style={[frame, { maxWidth: componentTokens.screen.contentMaxWidth, paddingHorizontal: layout.padding, paddingTop: componentTokens.screen.footerPaddingTop, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface }, footerStyle]}>
          {footer}
        </View>
      ) : null}
    </Screen>
  );
}
