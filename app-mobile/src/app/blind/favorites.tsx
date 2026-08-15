/**
 * 盲人端「常用目的地」：系统场所库（P0/P1 优先），按类别分组。
 * 点击某个地点 → 带目的地进入语音叫车向导（跳过"说目的地"步骤）。
 */
import { useCallback, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { listPlaces } from '@/api/places';
import { speak } from '@/services/tts';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontSize, Radius, Spacing, PLACE_CATEGORY_MAP } from '@/constants/theme';
import type { Place } from '@/types/api';

interface Section {
  title: string;
  data: Place[];
}

export default function Favorites() {
  const router = useRouter();
  const [sections, setSections] = useState<Section[]>([]);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const places = await listPlaces();
          // 优先展示已启用的高优先级地点，按类别分组
          const sorted = [...places].sort((a, b) => b.priority - a.priority);
          const group: Record<string, Place[]> = {};
          for (const p of sorted) {
            const key = PLACE_CATEGORY_MAP[p.category] ?? p.category;
            (group[key] = group[key] ?? []).push(p);
          }
          setSections(Object.entries(group).map(([title, data]) => ({ title, data })));
        } catch {
          setSections([]);
        }
      })();
    }, [])
  );

  const go = (p: Place) => {
    speak(`去${p.name}`);
    router.push(`/blind/request-voice?place=${encodeURIComponent(p.name)}&placeId=${p.id}`);
  };

  return (
    <SafeScreen>
      <ScreenHeader title="常用目的地" showBack />
      <SectionList
        sections={sections}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={styles.list}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <Text style={styles.sectionHeader}>{section.title}</Text>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>⭐</Text>
            <Text style={styles.emptyText}>常用地点列表为空</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => go(item)}
            accessibilityRole="button"
            accessibilityLabel={`${item.name}，点击发起行程`}
            style={styles.card}
          >
            <View style={styles.cardBody}>
              <Text style={styles.name}>{item.name}</Text>
              {item.address ? <Text style={styles.address} numberOfLines={1}>{item.address}</Text> : null}
            </View>
            <Text style={styles.arrow}>›</Text>
          </Pressable>
        )}
      />
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: Spacing.xl,
  },
  sectionHeader: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  empty: {
    alignItems: 'center',
    marginTop: 80,
  },
  emptyIcon: {
    fontSize: 56,
    marginBottom: Spacing.md,
  },
  emptyText: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  cardBody: {
    flex: 1,
  },
  name: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  address: {
    marginTop: Spacing.xs,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  arrow: {
    fontSize: FontSize.lg,
    color: Colors.textSecondary,
  },
});
