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
  const canSplit = width >= tablet.splitMinWidth && height >= tablet.splitMinHeight && !largeText;

  return {
    hasTabletWidth,
    widthClass,
    largeText,
    canSplit,
    gridColumns: canSplit ? 2 : 1,
    galleryColumns: largeText ? 1 : canSplit && width >= tablet.expandedMinWidth ? 3 : 2,
    short: height < tablet.shortHeight,
    padding: hasTabletWidth ? tablet.contentPaddingX : screen.contentPaddingX,
    wideMaxWidth: canSplit ? tablet.contentMaxWidth : screen.contentMaxWidth,
    authMaxWidth: hasTabletWidth ? tablet.authMaxWidth : screen.authMaxWidth,
  };
}
