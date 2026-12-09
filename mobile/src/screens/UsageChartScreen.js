import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Screen, Banner, Loading, Segmented, Card, Empty, Muted, colors } from '../components/ui';
import BarChart from '../components/BarChart';
import { useAuth } from '../context/AuthContext';
import { getMyBills } from '../data/api';
import { formatPeso, formatNumber } from '../lib/billing';
import { shortLabel } from '../lib/periods';

const METRICS = {
  kwh: { label: 'kWh', color: colors.electricity, get: (b) => Number(b.electricity?.kwh || 0), fmt: (v) => formatNumber(v, 0) },
  m3: { label: 'm³', color: colors.water, get: (b) => Number(b.water?.m3 || 0), fmt: (v) => formatNumber(v, 1) },
  peso: { label: '₱', color: colors.violet, get: (b) => Number(b.total || 0), fmt: (v) => (v >= 1000 ? `${formatNumber(v / 1000, 1)}k` : formatNumber(v, 0)) },
};

/** Month-to-month bar chart for kWh, m³ or ₱ over the last 6 or 12 cycles. */
export default function UsageChartScreen({ route }) {
  const { profile } = useAuth();
  const meterId = route.params?.meterId || 'main';
  const [bills, setBills] = useState(null);
  const [error, setError] = useState('');
  const [metric, setMetric] = useState('kwh');
  const [count, setCount] = useState(6);

  useFocusEffect(
    useCallback(() => {
      getMyBills(profile).then(setBills).catch((e) => setError(e.message));
    }, [profile]),
  );

  if (error) return <Screen><Banner tone="danger">{error}</Banner></Screen>;
  if (!bills) return <Loading />;

  const series = bills.filter((b) => b.meterId === meterId).slice(0, count).reverse();
  const m = METRICS[metric];
  const data = series.map((b, i) => ({ label: shortLabel(b.periodKey), value: m.get(b), highlight: i === series.length - 1 }));
  const values = data.map((d) => d.value);
  const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  const meterName = meterId === 'main' ? 'Main meter' : series[0]?.roomName || 'Room';

  return (
    <Screen>
      <Segmented options={[{ value: 'kwh', label: 'kWh' }, { value: 'm3', label: 'm³' }, { value: 'peso', label: 'Cost (₱)' }]} value={metric} onChange={setMetric} />
      <Segmented options={[{ value: 6, label: 'Last 6 cycles' }, { value: 12, label: 'Last 12 cycles' }]} value={count} onChange={setCount} />
      {data.length === 0 ? (
        <Empty title="Nothing to chart yet" text="Save at least one bill to see your usage over time." />
      ) : (
        <Card>
          <Muted style={{ marginBottom: 10 }}>{meterName} · {m.label} per cycle</Muted>
          <BarChart data={data} color={m.color} formatValue={m.fmt} />
          <Muted style={{ marginTop: 12 }}>
            Average: {metric === 'peso' ? formatPeso(avg) : `${formatNumber(avg)} ${m.label}`} · Highest: {metric === 'peso' ? formatPeso(Math.max(...values)) : `${formatNumber(Math.max(...values))} ${m.label}`}
          </Muted>
        </Card>
      )}
    </Screen>
  );
}
