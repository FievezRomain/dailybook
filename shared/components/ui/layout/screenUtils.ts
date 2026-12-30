import type { Edge } from 'react-native-safe-area-context';

export type ScreenKind = 'base' | 'root' | 'detail';
const screenEdges: Record<ScreenKind, readonly Edge[]> = {
  base: ['top', 'bottom', 'left', 'right'],
  root: ['left', 'right'],
  detail: ['left', 'right', 'bottom'],
};

export function getScreenEdges(kind: ScreenKind): readonly Edge[] {
  return screenEdges[kind];
}
export function getKeyboardAvoidingBehavior(platform: string): 'padding' | 'height' {
  return platform === 'ios' ? 'padding' : 'height';
}
