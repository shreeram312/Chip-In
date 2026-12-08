import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/offline-banner';
import { WebRefreshButton } from '@/components/web-refresh-button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
import { useManualRefresh } from '@/hooks/use-manual-refresh';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  children: ReactNode;
  /** Pull-to-refresh: reloads the screen's data. Leave out when there is nothing to reload. */
  onReload?: () => Promise<unknown>;
  /**
   * Pinned to the bottom, within thumb reach: the screen's main action. It
   * rises above the keyboard while the keyboard is open, so it never needs a scroll.
   */
  footer?: ReactNode;
  /** Set on screens that hide the navigation bar, so content clears the status bar. */
  headerless?: boolean;
  /** True when the screen is showing saved data because its last refresh failed. */
  refreshFailed?: boolean;
};

/** The scrolling page every screen sits in: padding, safe areas, keyboard handling. */
export function Screen({
  children,
  onReload,
  footer,
  headerless = false,
  refreshFailed = false,
}: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { refreshing, onRefresh } = useManualRefresh(onReload ?? (() => Promise.resolve()));
  const keyboardHeight = useKeyboardHeight();
  const keyboardOpen = footer !== undefined && keyboardHeight > 0;
  // iOS insets scroll content by itself through contentInsetAdjustmentBehavior.
  const ios = process.env.EXPO_OS === 'ios';
  const topInset = headerless && !ios ? insets.top : 0;
  const bottomInset = footer || ios ? 0 : insets.bottom;

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.canvas,
        // Only screens with a footer make room for the keyboard; on the others the
        // scroll view keeps the focused field in view by itself.
        paddingBottom: keyboardOpen ? keyboardHeight : 0,
      }}>
      <ScrollView
        style={styles.fill}
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingTop: Spacing.lg + topInset, paddingBottom: Spacing.xxl + bottomInset },
        ]}
        refreshControl={
          onReload ? (
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.text} />
          ) : undefined
        }>
        <View style={styles.column}>
          <OfflineBanner refreshFailed={refreshFailed} />
          {onReload ? <WebRefreshButton refreshing={refreshing} onRefresh={onRefresh} /> : null}
          {children}
        </View>
      </ScrollView>
      {footer ? <ScreenFooter keyboardOpen={keyboardOpen}>{footer}</ScreenFooter> : null}
    </View>
  );
}

type FooterProps = {
  children: ReactNode;
  /** While the keyboard is open the footer sits on it, so it needs no room for the gesture bar. */
  keyboardOpen?: boolean;
};

/** The bar pinned under a screen's content that holds its main action. */
export function ScreenFooter({ children, keyboardOpen = false }: FooterProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.footer,
        {
          backgroundColor: theme.canvas,
          borderTopColor: theme.hairline,
          paddingBottom: keyboardOpen ? Spacing.md : Math.max(insets.bottom, Spacing.lg),
        },
      ]}>
      <View style={styles.footerRow}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: Spacing.edge, alignItems: 'center' },
  column: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.xl },
  footer: {
    alignItems: 'center',
    paddingHorizontal: Spacing.edge,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerRow: { flexDirection: 'row', gap: Spacing.md, width: '100%', maxWidth: MaxContentWidth },
});
