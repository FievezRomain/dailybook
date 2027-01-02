import React, { cloneElement, isValidElement, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type RefreshControlProps, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { componentTokens } from '../../../../theme/componentTokens';
import type { Material } from '../../../../theme/materials';
import { spacing } from '../../../../theme/scales';
import { useAppTheme } from '../../../../theme/useAppTheme';
import { useResolvedMaterial } from '../../../../theme/useResolvedMaterial';
import { Screen } from './Screen';
import { getScreenEdges } from './screenUtils';
import { useResponsiveLayout } from './useResponsiveLayout';

export interface RootScreenProps {
  header: ReactNode;
  bottomBar: ReactNode;
  children: ReactNode;
  floatingAction?: ReactNode;
  scroll?: boolean;
  keyboardAware?: boolean;
  padded?: boolean;
  wide?: boolean;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  onScrollOffsetChange?: (offsetY: number) => void;
  contentContainerStyle?: StyleProp<ViewStyle>;
  testID?: string;
  material?: Material;
}

export function RootScreen({ header, bottomBar, children, floatingAction, scroll = true, keyboardAware = false, padded = true, wide = false, refreshControl, onScrollOffsetChange, contentContainerStyle, testID, material }: RootScreenProps) {
  const { colors } = useAppTheme();
  const [scrolled, setScrolled] = useState(false);
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();
  const inheritedMaterial = isValidElement<{ material?: Material }>(header) ? header.props.material : undefined;
  const resolvedMaterial = useResolvedMaterial(material ?? inheritedMaterial ?? 'solid');
  const barBackgroundColor = resolvedMaterial === 'glass' ? colors.glassBackground : colors.surface;
  const frame: ViewStyle = { width: '100%', maxWidth: wide ? layout.wideMaxWidth : componentTokens.screen.contentMaxWidth, alignSelf: 'center' };
  const baseStyle: ViewStyle = { ...frame, paddingHorizontal: padded ? layout.padding : 0, paddingVertical: padded ? componentTokens.screen.contentPaddingY : 0 };
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => { const offsetY = event.nativeEvent.contentOffset.y; const next = offsetY > 0; setScrolled((current) => current === next ? current : next); onScrollOffsetChange?.(offsetY); };
  const renderedHeader = isValidElement<{ scrolled?: boolean }>(header) ? cloneElement(header, { scrolled }) : header;
  const floatingBarSpace = bottomBar ? componentTokens.navigation.bottomBarHeight + componentTokens.navigation.bottomBarMargin * 2 + insets.bottom : insets.bottom;
  const floatingActionSpace = floatingAction ? componentTokens.button.height.large + componentTokens.navigation.bottomBarMargin : 0;
  const requestedPadding = StyleSheet.flatten(contentContainerStyle)?.paddingBottom;
  const paddingBottom = Math.max(typeof requestedPadding === 'number' ? requestedPadding : 0, floatingBarSpace + floatingActionSpace);

  return (
    <Screen edges={getScreenEdges('root')} testID={testID}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: barBackgroundColor }}>
        <View accessibilityRole="header" style={layout.hasTabletWidth ? frame : undefined}>{renderedHeader}</View>
      </SafeAreaView>
      {scroll || layout.short || layout.largeText ? (
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode={keyboardAware ? 'interactive' : 'on-drag'} automaticallyAdjustKeyboardInsets={keyboardAware} nestedScrollEnabled directionalLockEnabled={false} refreshControl={refreshControl} onScroll={handleScroll} scrollEventThrottle={16} contentInsetAdjustmentBehavior="never" contentContainerStyle={[baseStyle, contentContainerStyle, { flex: undefined, flexGrow: 1, paddingBottom }]}>
          {children}
        </ScrollView>
      ) : <View style={[baseStyle, { flex: 1 }, contentContainerStyle, { paddingBottom }]}>{children}</View>}
      {floatingAction ? (
        <View pointerEvents="box-none" style={[frame, { position: 'absolute', alignItems: 'flex-end', paddingHorizontal: spacing.lg, bottom: floatingBarSpace + componentTokens.navigation.bottomBarMargin }]}>
          {floatingAction}
        </View>
      ) : null}
      {bottomBar ? <View pointerEvents="box-none" style={{ position: 'absolute', left: componentTokens.navigation.bottomBarMargin, right: componentTokens.navigation.bottomBarMargin, bottom: insets.bottom + componentTokens.navigation.bottomBarMargin }}>
        <View accessibilityRole="tablist">{bottomBar}</View>
      </View> : null}
    </Screen>
  );
}
