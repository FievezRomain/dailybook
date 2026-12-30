import type { ReactNode } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { ImageBackground, Keyboard, KeyboardAvoidingView, Platform, ScrollView, TouchableWithoutFeedback, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../../shared/components/ui/layout/useResponsiveLayout';
import { spacing } from '../../../theme/scales';
import { useAppTheme } from '../../../theme/useAppTheme';

export function AuthScreen({ children, scroll = true, centered = false, contentStyle, testID }: { children: ReactNode; scroll?: boolean; centered?: boolean; contentStyle?: StyleProp<ViewStyle>; testID?: string }) {
  const { colors, isDark } = useAppTheme();
  const layout = useResponsiveLayout();
  const body = <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}><View style={[{ flexGrow: 1, width: '100%', maxWidth: layout.authMaxWidth, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingTop: layout.short ? spacing.md : spacing.xl, paddingBottom: spacing.lg, alignItems: centered ? 'center' : 'stretch' }, contentStyle]}>{children}</View></TouchableWithoutFeedback>;
  const overlayColors: readonly [string, string] = isDark
    ? [colors.overlay, colors.overlay]
    : [colors.onImageStrong, colors.onImageMuted];
  return <ImageBackground source={require('../../../assets/wallpaper_login.png')} resizeMode="cover" style={{ flex: 1 }}><LinearGradient colors={overlayColors} style={{ flex: 1 }}><SafeAreaView style={{ flex: 1 }}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>{scroll || layout.short || layout.largeText ? <ScrollView testID={testID} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>{body}</ScrollView> : <View testID={testID} style={{ flex: 1 }}>{body}</View>}</KeyboardAvoidingView></SafeAreaView></LinearGradient></ImageBackground>;
}
