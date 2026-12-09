import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, Text } from './ui';
import { periodLabel, shiftPeriod, cycleRange } from '../lib/periods';

/** ‹ December 2026 › month stepper. */
export default function PeriodPicker({ value, onChange, cycleStartDay = 1, max }) {
  const canNext = !max || value < max;
  return (
    <View style={s.wrap}>
      <Pressable onPress={() => onChange(shiftPeriod(value, -1))} style={s.arrow} hitSlop={8} accessibilityRole="button" accessibilityLabel="Previous period">
        <Ionicons name="chevron-back" size={22} color={colors.primary} />
      </Pressable>
      <View style={{ alignItems: 'center', flex: 1 }}>
        <Text style={s.label}>{periodLabel(value)}</Text>
        <Text style={s.range}>{cycleRange(value, cycleStartDay)}</Text>
      </View>
      <Pressable onPress={() => canNext && onChange(shiftPeriod(value, 1))} style={[s.arrow, !canNext && { opacity: 0.3 }]} hitSlop={8} accessibilityRole="button" accessibilityLabel="Next period">
        <Ionicons name="chevron-forward" size={22} color={colors.primary} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 16,
    borderWidth: 1, borderColor: colors.border, paddingVertical: 10, marginBottom: 14,
  },
  arrow: { paddingHorizontal: 16, paddingVertical: 8, marginHorizontal: 6, borderRadius: 10, backgroundColor: colors.primaryLight },
  label: { fontSize: 17, fontWeight: '700', color: colors.text },
  range: { fontSize: 12, color: colors.muted },
});
