import { useSyncExternalStore } from 'react';
import { ScrollView, View, Text, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { conversionManager } from '../src/core/conversion/manager';
import { shareOutput } from '../src/core/storage/share';
import { Button, Card, ProgressBar, SectionTitle } from '../src/components/ui';
import { COLORS, SPACING, TYPOGRAPHY } from '../src/components/ui/theme';

const MB = (bytes: number) => (bytes / 1024 / 1024).toFixed(2);

export default function Convert() {
  const router = useRouter();
  const job = useSyncExternalStore(
    (onChange) => {
      const unsub = conversionManager.subscribe(onChange);
      return unsub;
    },
    () => conversionManager.getJobs()[0] || null,
    () => null,
  );

  const handleBack = () => router.back();
  const handleRetry = () => {
    if (!job) return;
    conversionManager.convert(job.sourceUrl, { quality: job.quality });
  };
  const handleShare = async () => {
    if (!job?.outputPath) return;
    await shareOutput(job.outputPath, job.title);
  };
  const handleOpen = async () => {
    if (!job?.outputPath) return;
    await shareOutput(job.outputPath, job.title);
  };

  const stageLabel = (status: string) => {
    switch (status) {
      case 'downloading':
        return 'Downloading media…';
      case 'converting':
        return 'Converting to MP3…';
      case 'completed':
        return 'Conversion complete';
      case 'failed':
        return 'Conversion failed';
      default:
        return 'Preparing…';
    }
  };

  if (!job) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No active conversion.</Text>
          <Button variant="ghost" onPress={handleBack}>
            Back
          </Button>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <TouchableOpacity style={styles.headerRow} onPress={handleBack}>
        <Text style={styles.backText}>← Back</Text>
      </TouchableOpacity>

      <Card style={styles.card}>
        <Text style={styles.jobTitle}>{job.title}</Text>
        <Text style={styles.jobMeta}>
          {job.source.toUpperCase()}  •  {job.quality}kbps
        </Text>
      </Card>

      <Card style={styles.card}>
        <SectionTitle>Progress</SectionTitle>
        <ProgressBar percent={job.progress} label={stageLabel(job.status)} />
        {job.error && <Text style={styles.error}>{job.error}</Text>}
      </Card>

      {job.status === 'completed' && job.outputPath && (
        <Card style={styles.card}>
          <SectionTitle>Result</SectionTitle>
          <Text style={styles.resultText}>
            Saved locally ({MB(job.outputSize ?? 0)} MB)
          </Text>
          <View style={styles.buttonRow}>
            <Button variant="ghost" onPress={handleShare}>
              Share
            </Button>
            <Button variant="outline" onPress={handleOpen}>
              Open
            </Button>
          </View>
        </Card>
      )}

      {job.status === 'failed' && (
        <View style={styles.buttonRow}>
          <Button variant="outline" onPress={handleRetry}>Retry</Button>
        </View>
      )}
    </ScrollView>
  );
}

const styles = {
  content: { padding: SPACING.md, paddingBottom: 110 },
  headerRow: { marginBottom: SPACING.lg },
  backText: { color: COLORS.accent, fontWeight: '700', fontSize: 15 },
  card: { marginBottom: SPACING.lg, width: '100%' },
  jobTitle: { color: COLORS.text, ...TYPOGRAPHY.h2 },
  jobMeta: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },
  resultText: { color: COLORS.text, fontSize: 15, marginTop: 4 },
  buttonRow: { marginTop: SPACING.md, flexDirection: 'row', gap: SPACING.sm },
  error: { color: COLORS.error, fontSize: 13, marginTop: SPACING.sm },
  empty: { alignItems: 'center', paddingVertical: SPACING.xl },
  emptyText: { color: COLORS.textMuted },
} as const;
