import { Pressable, StyleSheet, Text } from 'react-native';
import { COLORS } from './theme';

export function BottomTab({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.tab, active && styles.tabActive]}>
      <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  tabActive: {
    borderTopWidth: 3,
    borderTopColor: COLORS.accent,
    backgroundColor: '#161616',
  },
  label: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  labelActive: {
    color: COLORS.accent,
  },
});
