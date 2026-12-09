import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, Text } from './ui';

/**
 * Simple bar chart built from Views, so it runs in Expo Go with no extra packages.
 * data: [{ label, value }] oldest first.
 */
export default function BarChart({ data, color = colors.primary, formatValue = (v) => String(v), height = 180 }) {
  const max = Math.max(...data.map((d) => d.value), 0);
  return (
    <View>
      <View style={[s.chart, { height }]}>
        {data.map((d, i) => {
          const h = max > 0 ? Math.max((d.value / max) * (height - 34), d.value > 0 ? 3 : 0) : 0;
          return (
            <View key={i} style={s.col}>
              <Text style={s.value} numberOfLines={1}>{formatValue(d.value)}</Text>
              <View style={[s.bar, { height: h, backgroundColor: color, opacity: d.highlight ? 1 : 0.55 }]} />
            </View>
          );
        })}
      </View>
      <View style={s.labels}>
        {data.map((d, i) => (
          <Text key={i} style={s.label} numberOfLines={1}>{d.label}</Text>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  chart: { flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: colors.border },
  col: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', marginHorizontal: 2 },
  bar: { width: '62%', borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  value: { fontSize: 9, color: colors.muted, marginBottom: 2 },
  labels: { flexDirection: 'row', marginTop: 4 },
  label: { flex: 1, textAlign: 'center', fontSize: 10, color: colors.muted },
});
