import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { useTheme } from '@/hooks/use-theme';

/** The app's mark: a suitcase on the accent colour. */
export function BrandMark({ size = 64 }: { size?: number }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.mark,
        { width: size, height: size, borderRadius: size * 0.32, backgroundColor: theme.accent },
      ]}>
      <Icon name="trip" size={size * 0.5} color={theme.onAccent} />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' },
});
