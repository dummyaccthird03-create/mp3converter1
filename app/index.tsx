import { useState, useCallback } from 'react';
import { Keyboard, ScrollView, View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { conversionManager } from '../src/core/conversion/manager';
import { getSourceForUrl } from '../src/core/sources';
import { ConversionOptions, Mp3Quality } from '../src/types';
import { Button, Card, Input, QualitySelector, SectionTitle } from '../src/components/ui';
import { MediaPreview } from '../src/components/ui/MediaPreview';
import { COLORS, SPACING } from '../src/components/ui/theme';

export default function Home() {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [metadata, setMetadata] = useState<any>(null);
  const [quality, setQuality] = useState<Mp3Quality>(192);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = useCallback(async () => {
    Keyboard.dismiss();
    setError(null);
    const source = getSourceForUrl(url);
    if (!source) {
      setError('Unsupported URL. Paste a YouTube link or a direct media URL.');
      return;
    }
    setAnalyzing(true);
    try {
      const m = await conversionManager.analyze(url);
      setMetadata(m);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  }, [url]);

  const handleConvert = useCallback(() => {
    if (!metadata) return;
    const options: ConversionOptions = { quality };
    conversionManager.convert(metadata.sourceUrl, options);
    router.push('/convert');
  }, [metadata, quality, router]);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <Text style={styles.title}>MP3 Converter</Text>
        <Text style={styles.subtitle}>Convert media to MP3 locally</Text>
      </View>

      <Card style={styles.card}>
        <SectionTitle>Source URL</SectionTitle>
        <Input
          value={url}
          onChangeText={setUrl}
          placeholder="https://www.youtube.com/watch?v=..."
          autoCapitalize="none"
          spellCheck={false}
          returnKeyType="done"
          onSubmitEditing={handleAnalyze}
        />
        <View style={styles.buttonRow}>
          <Button variant="primary" onPress={handleAnalyze} disabled={analyzing}>
            {analyzing ? 'Analyzing...' : 'Analyze'}
          </Button>
        </View>
        {error && <Text style={styles.error}>{error}</Text>}
      </Card>

      {metadata && (
        <Card style={styles.card}>
          <SectionTitle>Preview</SectionTitle>
          <MediaPreview metadata={metadata} />
          <View style={styles.qualitySection}>
            <SectionTitle>MP3 Quality</SectionTitle>
            <QualitySelector value={quality} onChange={setQuality} />
          </View>
          <View style={styles.buttonRow}>
            <Button variant="primary" onPress={handleConvert}>
              Convert to MP3
            </Button>
          </View>
        </Card>
      )}

      {!metadata && !error && (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Paste a media URL to get started.</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = {
  content: { padding: SPACING.md, paddingBottom: 110 },
  header: { marginBottom: SPACING.lg },
  title: { color: COLORS.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: COLORS.textSecondary, marginTop: 4 },
  card: { marginBottom: SPACING.lg, width: '100%' },
  buttonRow: { marginTop: SPACING.md },
  error: { color: COLORS.error, fontSize: 13, marginTop: SPACING.sm },
  qualitySection: { marginTop: SPACING.lg },
  empty: { alignItems: 'center', paddingVertical: SPACING.xl },
  emptyText: { color: COLORS.textMuted },
} as const;
