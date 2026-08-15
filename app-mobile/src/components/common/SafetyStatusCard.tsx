/**
 * 安全状态卡：行程状态 + SOS 状态 + 最后定位时间 + 行程时长。
 * 盲人端首页 / 亲友端绑定卡片共用，视觉对齐 tripCard（大字号、高对比、无障碍）。
 */
import { StyleSheet, Text, View } from 'react-native';
import dayjs from 'dayjs';
import { Colors, FontSize, Radius, Spacing, TRIP_STATUS_MAP } from '@/constants/theme';
import { formatTime } from '@/utils/date';
import type { Trip } from '@/types/api';

interface Props {
  /** 当前行程（无则显示空闲状态） */
  trip: Trip | null;
  /** 是否处于 SOS 求助中 */
  sosActive?: boolean;
  /** 最后定位时间 */
  lastReportedAt?: string | null;
  /** 是否绘制卡片边框/圆角（内嵌到已有卡片时为 false） */
  bordered?: boolean;
}

/** 行程已进行时长（startTime → 现在/endTime） */
function tripDuration(trip: Trip): string {
  if (!trip.startTime) return '—';
  const end = trip.endTime || new Date().toISOString();
  const start = dayjs(trip.startTime);
  if (!start.isValid()) return '—';
  const mins = dayjs(end).diff(start, 'minute');
  if (mins < 1) return '不足 1 分钟';
  if (mins < 60) return `${mins} 分钟`;
  return `${Math.floor(mins / 60)} 小时 ${mins % 60} 分`;
}

export function SafetyStatusCard({ trip, sosActive = false, lastReportedAt, bordered = true }: Props) {
  const cardStyle = bordered ? styles.card : styles.cardPlain;
  if (!trip) {
    return (
      <View style={cardStyle}>
        <View style={styles.headRow}>
          <View style={[styles.dot, { backgroundColor: Colors.textSecondary }]} />
          <Text style={styles.statusLabel}>当前空闲</Text>
        </View>
        <Text style={styles.dest}>暂无进行中的行程</Text>
      </View>
    );
  }

  const status = TRIP_STATUS_MAP[trip.status] ?? { label: trip.status, color: Colors.textSecondary };

  return (
    <View style={cardStyle}>
      <View style={styles.headRow}>
        <View style={[styles.dot, { backgroundColor: status.color }]} />
        <Text style={[styles.statusLabel, { color: status.color }]}>{status.label}</Text>
        {sosActive && (
          <View style={styles.sosBadge}>
            <Text style={styles.sosBadgeText}>🚨 求助中</Text>
          </View>
        )}
      </View>
      <Text style={styles.dest} numberOfLines={1}>
        去往 {trip.destName}
      </Text>
      <View style={styles.metaRow}>
        <Text style={styles.metaText}>最后定位 {lastReportedAt ? formatTime(lastReportedAt) : '—'}</Text>
        <Text style={styles.metaText}>已进行 {tripDuration(trip)}</Text>
      </View>
      {trip.etaTime && (
        <Text style={styles.etaText}>⏱️ 预计到达 {formatTime(trip.etaTime)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  cardPlain: {
    backgroundColor: Colors.card,
    padding: Spacing.sm,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  statusLabel: {
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  sosBadge: {
    marginLeft: 'auto',
    backgroundColor: Colors.sos,
    borderRadius: 6,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  sosBadgeText: {
    color: Colors.textOnPrimary,
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  dest: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
    marginTop: Spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.sm,
  },
  metaText: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  etaText: {
    marginTop: Spacing.xs,
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.primary,
  },
});
