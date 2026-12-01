import { Image, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from './theme';

export function formatDuration(seconds: number): string {
  if (!seconds || seconds < 0) return '--:--';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function MediaPreview({
  metadata,
  style,
}: {
  metadata: { thumbnail: string | null; title: string; author: string; duration: number };
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.container, style]}>
      {metadata.thumbnail ? (
        <Image
          source={{ uri: metadata.thumbnail }}
          style={styles.thumbnail}
          resizeMode="cover"
        />
      ) : (
        <View style={styles.placeholder} />
      )}
      <View style={styles.body}>
        <Text style={styles.title}>{metadata.title}</Text>
        <Text style={styles.author}>{metadata.author}</Text>
        <Text style={styles.meta}>{formatDuration(metadata.duration)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: SPACING.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    padding: SPACING.sm,
    alignItems: 'center',
  },
  thumbnail: {
    width: 92,
    height: 92,
    borderRadius: RADIUS.md,
  },
  placeholder: {
    width: 92,
    height: 92,
    borderRadius: RADIUS.md,
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: 4,
  },
  title: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
  },
  author: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  meta: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
  },
});
