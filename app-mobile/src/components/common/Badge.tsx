/**
 * 未读数量角标。
 */
import { StyleSheet, Text, View } from 'react-native';
import { Colors, FontSize } from '@/constants/theme';

export function Badge({ count }: { count: number }) {
  if (!count || count <= 0) return null;
  const display = count > 99 ? '99+' : String(count);
  return (
    <View style={styles.badge} accessibilityLabel={`未读${count}条`}>
      <Text style={styles.text}>{display}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  text: {
    color: Colors.textOnPrimary,
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
});
