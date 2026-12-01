import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  ScrollView,
  View,
  Text,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  clearHistory,
  deleteHistory,
  getHistory,
  initHistory,
} from '../src/core/storage/history';
import { DownloadHistoryItem } from '../src/types';
import { Button, Card, SectionTitle } from '../src/components/ui';
import { HistoryItem } from '../src/components/ui/HistoryItem';
import { COLORS, SPACING } from '../src/components/ui/theme';

export default function History() {
  const router = useRouter();
  const [items, setItems] = useState<DownloadHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await initHistory();
        const rows = await getHistory();
        if (mounted) setItems(rows);
      } catch {
        if (mounted) setItems([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleDelete = useCallback(async (id: string) => {
    try {
      await deleteHistory(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch {
      Alert.alert('Error', 'Failed to delete item.');
    }
  }, []);

  const handleClear = useCallback(async () => {
    try {
      await clearHistory();
      setItems([]);
    } catch {
      Alert.alert('Error', 'Failed to clear history.');
    }
  }, []);

  const back = () => router.back();

  if (loading) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loading}>Loading history…</Text>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.headerRow} onPress={back}>
        <Text style={styles.backText}>← Back</Text>
      </View>

      <Card style={styles.card}>
        <SectionTitle>Download History</SectionTitle>
        <Text style={styles.count}>
          {items.length} conversion{items.length !== 1 ? 's' : ''}
        </Text>
      </Card>

      {items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No converted files yet.</Text>
          <View style={styles.buttonRow}>
            <Button variant="ghost" onPress={back}>
              Back to Converter
            </Button>
          </View>
        </View>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(item: DownloadHistoryItem) => item.id}
            renderItem={({ item }: { item: DownloadHistoryItem }) => (
              <HistoryItem item={item} onDelete={handleDelete} />
            )}
            contentContainerStyle={{
              paddingHorizontal: SPACING.md,
              paddingBottom: 110,
            }}
          />
        </>
      )}

      {items.length > 0 && (
        <View style={styles.clearBar}>
          <Button variant="ghost" onPress={handleClear} style={styles.clearBtn}>
            Clear History
          </Button>
        </View>
      )}
    </ScrollView>
  );
}

const styles = {
  content: { padding: SPACING.md },
  headerRow: { marginBottom: SPACING.lg },
  backText: { color: COLORS.accent, fontWeight: '700', fontSize: 15 },
  card: { marginBottom: SPACING.lg, width: '100%' },
  count: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },
  loadingContainer: { alignItems: 'center', paddingVertical: SPACING.xl },
  loading: { color: COLORS.textMuted },
  empty: { alignItems: 'center', paddingVertical: SPACING.xl },
  emptyText: { color: COLORS.textMuted },
  buttonRow: { marginTop: SPACING.lg },
  clearBar: { paddingHorizontal: SPACING.md, paddingBottom: 120 },
  clearBtn: { alignSelf: 'flex-start' },
} as const;
