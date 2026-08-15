/**
 * 大按钮：无障碍、大触控目标、高对比。盲人端主要交互都走它。
 */
import { Pressable, StyleSheet, Text, type PressableProps } from 'react-native';
import { Colors, FontSize, Radius, Spacing, TouchTarget } from '@/constants/theme';

export type ButtonVariant = 'primary' | 'sos' | 'outline' | 'ghost';

interface Props extends PressableProps {
  title: string;
  variant?: ButtonVariant;
  /** 大号（首页主操作，字号 34） */
  large?: boolean;
  loading?: boolean;
}

const PALETTE: Record<ButtonVariant, { bg: string; bgPress: string; text: string; border?: string }> = {
  primary: { bg: Colors.primary, bgPress: Colors.primaryPress, text: Colors.textOnPrimary },
  sos: { bg: Colors.sos, bgPress: Colors.sosPress, text: Colors.textOnPrimary },
  outline: { bg: Colors.card, bgPress: Colors.bg, text: Colors.primary, border: Colors.primary },
  ghost: { bg: 'transparent', bgPress: Colors.bg, text: Colors.primary },
};

export function AppButton({ title, variant = 'primary', large, loading, disabled, style, ...rest }: Props) {
  const c = PALETTE[variant];
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={(state) => {
        const { pressed } = state;
        const extra = typeof style === 'function' ? style(state) : style;
        return [
          styles.base,
          large && styles.large,
          { backgroundColor: c.bg, borderColor: c.border, minHeight: large ? TouchTarget.large : TouchTarget.min },
          pressed && !isDisabled && { backgroundColor: c.bgPress },
          isDisabled && styles.disabled,
          extra,
        ];
      }}
      {...rest}
    >
      <Text style={[styles.text, large && styles.textLarge, { color: c.text }]}>
        {loading ? '请稍候…' : title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: {
    borderRadius: Radius.lg,
    paddingVertical: Spacing.lg,
  },
  text: {
    fontSize: FontSize.md,
    fontWeight: '700',
  },
  textLarge: {
    fontSize: FontSize.xl,
  },
  disabled: {
    opacity: 0.5,
  },
});
