import * as Sharing from 'expo-sharing';

export async function shareOutput(filePath: string, title?: string): Promise<void> {
  try {
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(filePath, {
        mimeType: 'audio/mpeg',
        dialogTitle: title || 'Share MP3',
      });
    }
  } catch {
    // ignore
  }
}