import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { COLORS, MP3_QUALITIES, QUALITY_LABELS, RADIUS, SPACING } from './theme';
import { Mp3Quality } from '../../types';

export function QualityChip({
  quality,
  selected,
  onSelect,
  style,
}: {
  quality: Mp3Quality;
  selected: boolean;
  onSelect: (q: Mp3Quality) => void;
  style?: ViewStyle;
}) {
  const label = QUALITY_LABELS[quality];
  return (
    <Pressable
      onPress={() => onSelect(quality)}
      style={[
        styles.chip,
        selected && styles.chipSelected,
        style,
      ]}
    >
      <Text style={[{ color: selected ? '#ffffff' : COLORS.textSecondary, fontWeight: '700' }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function QualitySelector({
  value,
  onChange,
}: {
  value: Mp3Quality;
  onChange: (q: Mp3Quality) => void;
}) {
  return (
    <View style={styles.row}>
      {MP3_QUALITIES.map((q) => (
        <QualityChip key={q} quality={q} selected={q === value} onSelect={onChange} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
});
