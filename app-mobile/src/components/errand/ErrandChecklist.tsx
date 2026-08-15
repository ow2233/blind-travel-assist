/**
 * 办事清单：材料勾选 + 大致流程。
 * 志愿者现场可勾；盲人/亲友只读。
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import type { ErrandPrep } from '@/types/api';

interface Props {
  prep: ErrandPrep;
  editable?: boolean;
  onToggle?: (item: string, nextChecked: boolean) => void;
}

export function ErrandChecklist({ prep, editable, onToggle }: Props) {
  const checked = new Set(prep.checkedItems ?? []);
  const items = prep.items ?? [];
  const steps = prep.steps ?? [];
  const done = items.length > 0 ? items.filter((i) => checked.has(i)).length : 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.title}>办事清单{prep.errandType ? ` · ${prep.errandType}` : ''}</Text>
        {items.length > 0 ? (
          <Text style={styles.progress}>
            {done}/{items.length}
          </Text>
        ) : null}
      </View>
      {items.length === 0 ? (
        <Text style={styles.empty}>没有材料条目</Text>
      ) : (
        items.map((item) => {
          const on = checked.has(item);
          return (
            <Pressable
              key={item}
              onPress={editable && onToggle ? () => onToggle(item, !on) : undefined}
              disabled={!editable}
              accessibilityRole={editable ? 'checkbox' : 'text'}
              accessibilityState={{ checked: on, disabled: !editable }}
              accessibilityLabel={`${item}${on ? '，已勾选' : '，未勾选'}`}
              style={styles.row}
            >
              <Text style={[styles.box, on && styles.boxOn]}>{on ? '☑' : '☐'}</Text>
              <Text style={[styles.item, on && styles.itemOn]}>{item}</Text>
            </Pressable>
          );
        })
      )}
      {steps.length > 0 ? (
        <>
          <Text style={styles.stepTitle}>大致流程</Text>
          {steps.map((s, i) => (
            <Text key={`${i}-${s}`} style={styles.step}>
              {i + 1}. {s}
            </Text>
          ))}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  title: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  progress: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.primary,
  },
  empty: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingVertical: Spacing.xs,
  },
  box: {
    fontSize: FontSize.lg,
    color: Colors.textSecondary,
    width: 36,
  },
  boxOn: {
    color: Colors.success,
  },
  item: {
    flex: 1,
    fontSize: FontSize.sm,
    color: Colors.text,
    fontWeight: '600',
  },
  itemOn: {
    color: Colors.textSecondary,
    textDecorationLine: 'line-through',
  },
  stepTitle: {
    marginTop: Spacing.md,
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  step: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    lineHeight: 26,
  },
});
