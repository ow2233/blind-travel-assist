/**
 * 通知列表（盲人端/亲友端复用）。
 * - 未读高亮 + 点击标记已读
 * - 下拉刷新 + 进入页面播报最新未读
 * - 通知来源都走 /api/v1/notifications，与角色无关
 */
import { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { listNotifications, markRead } from '@/api/notifications';
import { speak } from '@/services/tts';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { formatTime } from '@/utils/date';
import type { AppNotification } from '@/types/api';

const TYPE_ICON: Record<string, string> = {
  SOS: '🚨',
  TRIP: '🧭',
  AUDIT: '📋',
  COMPLAINT: '📝',
  SYSTEM: '🔔',
};

export function NotificationList() {
  const [list, setList] = useState<AppNotification[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const announced = useRef(0);

  const load = useCallback(async (announceNew = false) => {
    try {
      const page = await listNotifications(1, 30);
      const rows = page.rows;
      setList(rows);
      if (announceNew && rows.length > 0) {
        const newest = rows[0];
        if (!newest.isRead && newest.id > announced.current) {
          announced.current = newest.id;
          speak(`${newest.title}，${newest.content}`);
        }
      }
    } catch {
      // 加载失败保持现状
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(true);
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load(true);
    setRefreshing(false);
  };

  const open = async (n: AppNotification) => {
    speak(`${n.title}，${n.content}`);
    if (!n.isRead) {
      await markRead(n.id);
      setList((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
    }
  };

  return (
    <FlatList
      data={list}
      keyExtractor={(n) => String(n.id)}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>🔕</Text>
          <Text style={styles.emptyText}>暂无通知</Text>
        </View>
      }
      renderItem={({ item }) => (
        <Pressable
          onPress={() => open(item)}
          accessibilityRole="button"
          accessibilityLabel={`${item.title}，${item.isRead ? '已读' : '未读'}`}
          style={[styles.card, !item.isRead && styles.cardUnread]}
        >
          <Text style={styles.icon}>{TYPE_ICON[item.relatedType ?? 'SYSTEM'] ?? '🔔'}</Text>
          <View style={styles.body}>
            <View style={styles.head}>
              <Text style={[styles.title, !item.isRead && styles.titleUnread]} numberOfLines={1}>
                {item.title}
              </Text>
              {!item.isRead && <View style={styles.dot} />}
            </View>
            <Text style={styles.content} numberOfLines={2}>
              {item.content}
            </Text>
            <Text style={styles.time}>{formatTime(item.sentAt)}</Text>
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: Spacing.xl,
    gap: Spacing.sm,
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
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  cardUnread: {
    borderColor: Colors.primary,
    borderLeftWidth: 4,
  },
  icon: {
    fontSize: FontSize.lg,
    marginRight: Spacing.md,
  },
  body: {
    flex: 1,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.text,
    flex: 1,
  },
  titleUnread: {
    fontWeight: '800',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.danger,
    marginLeft: Spacing.sm,
  },
  content: {
    marginTop: Spacing.xs,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    lineHeight: FontSize.md,
  },
  time: {
    marginTop: Spacing.xs,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
});
