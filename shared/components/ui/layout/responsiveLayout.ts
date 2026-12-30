import { componentTokens } from '../../../../theme/componentTokens';

export function getResponsiveLayout(width: number, height: number, fontScale: number) {
  const { screen, tablet } = componentTokens;
  const hasTabletWidth = width >= tablet.minWidth;
  const widthClass = width < tablet.minWidth ? 'compact'
    : width < tablet.expandedMinWidth ? 'medium'
    : width < tablet.largeMinWidth ? 'expanded'
    : width < tablet.extraLargeMinWidth ? 'large'
    : 'extra-large';
  const largeText = fontScale > tablet.splitMaxFontScale;

  return {
    hasTabletWidth,
    widthClass,
    largeText,
    canSplit: width >= tablet.splitMinWidth && height >= tablet.splitMinHeight && !largeText,
    short: height < tablet.shortHeight,
    padding: hasTabletWidth ? tablet.contentPaddingX : screen.contentPaddingX,
    wideMaxWidth: hasTabletWidth ? tablet.contentMaxWidth : screen.contentMaxWidth,
    authMaxWidth: hasTabletWidth ? tablet.authMaxWidth : screen.authMaxWidth,
  };
}
