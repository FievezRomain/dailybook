import React, { type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, type ModalProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing } from '../../../../theme/scales';
import { useAppTheme } from '../../../../theme/useAppTheme';

const orientations: ModalProps['supportedOrientations'] = ['portrait', 'portrait-upside-down', 'landscape-left', 'landscape-right'];

export function VascoModal({ children, transparent, ...props }: ModalProps) {
  const { colors } = useAppTheme();

  return (
    <Modal {...props} transparent={transparent} supportedOrientations={orientations}>
      {transparent ? (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.overlay }}>{children}</SafeAreaView>
      ) : children}
    </Modal>
  );
}

export function CenteredOverlay({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
      <Pressable onPress={onClose} style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg }}>
        {children}
      </Pressable>
    </ScrollView>
  );
}
