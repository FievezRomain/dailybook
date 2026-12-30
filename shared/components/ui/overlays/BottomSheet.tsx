import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
  type BottomSheetBackgroundProps,
} from '@gorhom/bottom-sheet';
import { Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { componentTokens } from '../../../../theme/componentTokens';
import type { Material } from '../../../../theme/materials';
import { radii, spacing, typography } from '../../../../theme/scales';
import { useAppTheme } from '../../../../theme/useAppTheme';
import { useResponsiveLayout } from '../layout/useResponsiveLayout';
import { getBottomSheetCommand, getBottomSheetHeight, getBottomSheetHeightWithSafeArea, getBottomSheetHeightWithinViewport, type BottomSheetSize } from './bottomSheetUtils';
import { FormSheetSurface } from './FormSheetSurface';

export interface VascoBottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: BottomSheetSize;
  material?: Material;
  dismissible?: boolean;
  testID?: string;
  height?: number;
  header?: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  formHandle?: boolean;
  scrollableContent?: boolean;
}

export function VascoBottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'medium',
  material = 'solid',
  dismissible = true,
  testID,
  height,
  header,
  contentContainerStyle,
  formHandle = false,
  scrollableContent = false,
}: VascoBottomSheetProps) {
  const modalRef = useRef<React.ElementRef<typeof BottomSheetModal>>(null);
  const presentedRef = useRef(false);
  const unmountingRef = useRef(false);
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { hasTabletWidth } = useResponsiveLayout();
  const maxSheetWidth = hasTabletWidth ? componentTokens.tablet.sheetMaxWidth : windowWidth;
  const sheetWidth = Math.min(maxSheetWidth, windowWidth - 2 * Math.max(insets.left, insets.right));
  const { colors } = useAppTheme();
  const requestedHeight = height ?? getBottomSheetHeight(size);
  const safeAreaHeight = getBottomSheetHeightWithSafeArea(requestedHeight, insets.bottom, spacing.lg);
  const resolvedHeight = getBottomSheetHeightWithinViewport(safeAreaHeight, windowHeight, insets.top, spacing.md);
  const snapPoints = useMemo(() => [resolvedHeight], [resolvedHeight]);
  const handleAreaHeight = formHandle ? componentTokens.formSheet.handleAreaHeight : componentTokens.bottomSheet.paddingTop + componentTokens.bottomSheet.handle.height;

  useEffect(() => {
    const command = getBottomSheetCommand(open, presentedRef.current);
    if (command === 'present' && modalRef.current) {
      presentedRef.current = true;
      modalRef.current.present();
    } else if (command === 'dismiss' && modalRef.current) {
      modalRef.current.dismiss();
    }
  }, [open]);
  useEffect(() => () => {
    unmountingRef.current = true;
    if (presentedRef.current) modalRef.current?.dismiss();
  }, []);
  const handleDismiss = useCallback(() => {
    presentedRef.current = false;
    if (!unmountingRef.current) onClose();
  }, [onClose]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={1}
        pressBehavior={dismissible ? 'close' : 'none'}
        style={[props.style, { backgroundColor: colors.overlay }]}
      />
    ),
    [colors.overlay, dismissible],
  );

  const renderBackground = useCallback(
    (props: BottomSheetBackgroundProps) => <FormSheetSurface {...props} material={material} />,
    [material],
  );

  const content = (
    <>
      {header ?? <View style={{ gap: spacing.xs }}>
        <Text style={{ color: colors.textPrimary, fontFamily: typography.fonts.semiBold, fontSize: typography.sizes.xl, lineHeight: typography.lineHeights.relaxed }}>
          {title}
        </Text>
        {description ? (
          <Text style={{ color: colors.textSecondary, fontFamily: typography.fonts.regular, fontSize: typography.sizes.control, lineHeight: 20 }}>
            {description}
          </Text>
        ) : null}
      </View>}
      <View style={{ flex: 1 }}>{children}</View>
      {footer}
    </>
  );
  const containerProps = {
    accessible: true,
    accessibilityRole: 'summary' as const,
    accessibilityLabel: title,
    testID,
    style: [
      {
        height: Math.max(0, resolvedHeight - handleAreaHeight),
        gap: spacing.md,
        paddingHorizontal: componentTokens.bottomSheet.paddingX,
        paddingTop: spacing.md,
        paddingBottom: Math.max(spacing.lg, insets.bottom),
      },
      contentContainerStyle,
    ],
  };

  return (
    <BottomSheetModal
      ref={modalRef}
      index={0}
      stackBehavior="replace"
      snapPoints={snapPoints}
      style={sheetWidth < windowWidth ? { width: sheetWidth, alignSelf: 'center' } : undefined}
      enableDynamicSizing={false}
      enablePanDownToClose={dismissible}
      enableDismissOnClose
      onDismiss={handleDismiss}
      backdropComponent={renderBackdrop}
      backgroundComponent={renderBackground}
      handleComponent={() => <SheetHandle prominent={formHandle} />}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      {scrollableContent ? <View {...containerProps}>{content}</View> : <BottomSheetView {...containerProps}>{content}</BottomSheetView>}
    </BottomSheetModal>
  );
}

function SheetHandle({ prominent = false }: { prominent?: boolean }) {
  const { colors } = useAppTheme();
  return (
    <View
      accessibilityElementsHidden
      style={{
        height: prominent ? componentTokens.formSheet.handleAreaHeight : componentTokens.bottomSheet.paddingTop + componentTokens.bottomSheet.handle.height,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1,
      }}
    >
      <View style={{ width: prominent ? componentTokens.formSheet.handleWidth : componentTokens.bottomSheet.handle.width, height: componentTokens.bottomSheet.handle.height, borderRadius: radii.xs, backgroundColor: prominent ? colors.textSecondary : colors.border, opacity: prominent ? 0.45 : 1 }} />
    </View>
  );
}
