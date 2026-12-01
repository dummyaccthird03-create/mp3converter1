import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { COLORS, RADIUS } from './theme';

export function ProgressBar({
  percent,
  label,
  style,
}: {
  percent: number;
  label?: string;
  style?: ViewStyle;
}) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <View style={[styles.container, style]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${p}%` }]} />
      </View>
      <Text style={styles.text}>{p}%</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  label: {
    color: '#a3a3a3',
    fontSize: 12,
    fontWeight: '600',
  },
  track: {
    backgroundColor: '#1f1f1f',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.full,
    height: 8,
    overflow: 'hidden',
  },
  fill: {
    backgroundColor: COLORS.accent,
    height: 8,
    borderRadius: RADIUS.full,
  },
  text: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
    alignSelf: 'flex-end',
    marginTop: 2,
  },
});
