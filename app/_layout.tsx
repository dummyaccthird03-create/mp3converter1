import { Slot, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, View } from 'react-native';
import { COLORS, SPACING } from '../src/components/ui/theme';
import { BottomTab } from '../src/components/ui/BottomTab';

const TABS = [
  { href: '/', label: 'Converter' },
  { href: '/history', label: 'History' },
];

export default function RootLayout() {
  const pathname = usePathname();
  const router = useRouter();
  const active = (href: string) => pathname === href || pathname.startsWith(href === '/' ? '/' : href);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.body}>
        <Slot />
      </View>
      <View style={styles.tabBar}>
        {TABS.map((tab) => (
          <BottomTab
            key={tab.href}
            label={tab.label}
            active={active(tab.href)}
            onPress={() => router.push(tab.href)}
          />
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background },
  body: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingBottom: SPACING.sm,
  },
} as const;
