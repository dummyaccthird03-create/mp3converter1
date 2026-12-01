import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from './theme';
import { formatDuration } from './MediaPreview';
import { DownloadHistoryItem } from '../../types';

export function HistoryItem({
  item,
  onDelete,
  onPress,
}: {
  item: DownloadHistoryItem;
  onDelete: (id: string) => void;
  onPress?: (item: DownloadHistoryItem) => void;
}) {
  const MB = (bytes: number) => (bytes / 1024 / 1024).toFixed(2);
  const handleShare = async () => {
    try {
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(item.filePath, { mimeType: 'audio/mpeg', dialogTitle: 'Share MP3' });
      }
    } catch {
      // ignore
    }
  };
  const handleOpen = async () => {
    try {
      await Sharing.shareAsync(item.filePath, { mimeType: 'audio/mpeg' });
    } catch {
      // ignore
    }
  };
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={() => onPress?.(item)}
      activeOpacity={0.7}
    >
      <View style={styles.info} onPress={(e: any) => handleOpen()}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.meta}>
          {item.author}  •  {item.quality}kbps  •  {MB(item.fileSize)} MB  •  {formatDuration(item.duration)}
        </Text>
      </View>
      <TouchableOpacity onPress={(e: any) => { e.stopPropagation(); handleShare(); }} style={styles.shareBtn}>
        <Text style={styles.shareText}>Share</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={(e: any) => { e.stopPropagation(); onDelete(item.id); }} style={styles.deleteBtn}>
        <Text style={styles.deleteText}>Delete</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  info: { flex: 1, marginRight: SPACING.md },
  title: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
  },
  meta: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  actions: { flexDirection: 'row', gap: 8 },
  shareBtn: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 6,
  },
  shareText: {
    color: COLORS.accent,
    fontWeight: '700',
    fontSize: 12,
  },
  deleteBtn: {
    backgroundColor: '#2d1a1a',
    borderWidth: 1,
    borderColor: COLORS.error,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  deleteText: {
    color: COLORS.error,
    fontWeight: '700',
    fontSize: 12,
  },
});
