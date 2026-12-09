import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, View, ScrollView } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Screen, Button, Banner, Loading, Segmented, Card, Row, Tag, Empty, Muted, colors, Text } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { watchMyBills, getRooms } from '../data/api';
import { formatPeso, formatNumber } from '../lib/billing';

function Chip({ label, active, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, marginRight: 6,
        backgroundColor: active ? colors.primary : colors.card, borderWidth: 1, borderColor: active ? colors.primary : colors.border, minHeight: 34, justifyContent: 'center',
      }}
    >
      <Text style={{ color: active ? colors.onPrimary : colors.text, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

export default function HistoryScreen({ navigation }) {
  const { profile } = useAuth();
  const [bills, setBills] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [error, setError] = useState('');
  const [year, setYear] = useState('all');
  const [utility, setUtility] = useState('all');
  const [meter, setMeter] = useState('main');

  // Live bill list, so payment status changes appear immediately.
  useEffect(
    () => watchMyBills(profile, (b) => { setBills(b); setError(''); }, (e) => setError(e.message)),
    [profile.id, profile.role, profile.landlordUid, profile.roomId], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useFocusEffect(
    useCallback(() => {
      if (profile.role === 'landlord') getRooms(profile.id, { activeOnly: false }).then(setRooms).catch(() => {});
    }, [profile]),
  );

  if (error) return <Screen><Banner tone="danger">{error}</Banner></Screen>;
  if (!bills) return <Loading />;

  const years = [...new Set(bills.map((b) => b.periodKey.slice(0, 4)))].sort().reverse();
  const isLandlord = profile.role === 'landlord';
  const list = bills.filter((b) => {
    if (year !== 'all' && !b.periodKey.startsWith(year)) return false;
    if (isLandlord) {
      if (meter === 'main' && b.meterId !== 'main') return false;
      if (meter === 'rooms' && b.kind !== 'room') return false;
      if (meter !== 'main' && meter !== 'rooms' && b.meterId !== meter) return false;
    }
    return true;
  });
  const chartMeter = profile.role === 'tenant' ? profile.roomId : isLandlord && meter !== 'rooms' ? meter : 'main';

  const amountFor = (b) => {
    if (utility === 'electricity') return b.electricity?.amount;
    if (utility === 'water') return b.water?.amount;
    return b.total;
  };

  return (
    <Screen>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
        <Chip label="All years" active={year === 'all'} onPress={() => setYear('all')} />
        {years.map((y) => <Chip key={y} label={y} active={year === y} onPress={() => setYear(y)} />)}
      </ScrollView>
      {isLandlord ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
          <Chip label="Main meter" active={meter === 'main'} onPress={() => setMeter('main')} />
          <Chip label="All rooms" active={meter === 'rooms'} onPress={() => setMeter('rooms')} />
          {rooms.map((r) => <Chip key={r.id} label={r.name} active={meter === r.id} onPress={() => setMeter(r.id)} />)}
        </ScrollView>
      ) : null}
      <Segmented
        options={[{ value: 'all', label: 'All' }, { value: 'electricity', label: 'Electricity' }, { value: 'water', label: 'Water' }]}
        value={utility}
        onChange={setUtility}
      />
      {bills.length ? (
        <Button icon="bar-chart-outline" title="View usage chart" variant="secondary" small onPress={() => navigation.navigate('UsageChart', { meterId: chartMeter })} style={{ marginBottom: 10 }} />
      ) : null}
      {list.length === 0 ? (
        <Empty
          title="No bills yet"
          text={profile.role === 'tenant' ? 'Your landlord has not saved a bill for your room yet.' : 'Saved bills appear here, newest first.'}
          action={profile.role !== 'tenant' ? <Button title="Enter a reading" onPress={() => navigation.navigate('Read')} small /> : null}
        />
      ) : (
        list.map((b) => (
          <Pressable key={b.id} onPress={() => navigation.navigate('BillDetails', { billId: b.id })}>
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                    {b.periodLabel}{b.kind === 'room' && isLandlord ? ` · ${b.roomName}` : ''}
                  </Text>
                  <Muted>
                    {utility !== 'water' ? `${formatNumber(b.electricity?.kwh)} kWh` : ''}
                    {utility === 'all' ? '  ·  ' : ''}
                    {utility !== 'electricity' ? `${formatNumber(b.water?.m3)} m³` : ''}
                  </Muted>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>{formatPeso(amountFor(b))}</Text>
                  <Row style={{ marginTop: 4 }}>
                    {b.isEstimate ? <Tag tone="estimate">Est.</Tag> : null}
                    <Tag tone={b.status === 'paid' ? 'paid' : 'unpaid'}>{b.status === 'paid' ? 'Paid' : 'Unpaid'}</Tag>
                  </Row>
                </View>
              </Row>
            </Card>
          </Pressable>
        ))
      )}
    </Screen>
  );
}