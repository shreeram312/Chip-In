import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/offline-banner';
import { WebRefreshButton } from '@/components/web-refresh-button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useManualRefresh } from '@/hooks/use-manual-refresh';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  children: ReactNode;
  /** Pull-to-refresh: reloads the screen's data. Leave out when there is nothing to reload. */
  onReload?: () => Promise<unknown>;
  /** Pinned to the bottom, within thumb reach: the screen's main action. */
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
  // iOS insets scroll content by itself through contentInsetAdjustmentBehavior.
  const ios = process.env.EXPO_OS === 'ios';
  const topInset = headerless && !ios ? insets.top : 0;
  const bottomInset = footer || ios ? 0 : insets.bottom;

  return (
    <View style={{ flex: 1, backgroundColor: theme.canvas }}>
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
      {footer ? <ScreenFooter>{footer}</ScreenFooter> : null}
    </View>
  );
}

/** The bar pinned under a screen's content that holds its main action. */
export function ScreenFooter({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.footer,
        {
          backgroundColor: theme.canvas,
          borderTopColor: theme.hairline,
          paddingBottom: Math.max(insets.bottom, Spacing.lg),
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
