import React, { useState } from 'react';
import { View } from 'react-native';
import { Screen, Title, Subtitle, Button, Banner, Card, KV, SectionTitle, Row, Tag, colors, Text } from '../components/ui';
import BillBreakdown from '../components/BillBreakdown';
import { useAuth } from '../context/AuthContext';
import { saveBills, getAllBills, deletePeriod, billId } from '../data/api';
import { checkBoardingHouseTotals, formatPeso, formatNumber, SPLIT_METHODS } from '../lib/billing';
import { periodLabel } from '../lib/periods';

export function RoomTable({ roomBills }) {
  return (
    <Card>
      <Row style={{ borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 6, marginBottom: 4 }}>
        <Text style={[th, { flex: 2, textAlign: 'left' }]}>Room</Text>
        <Text style={th}>kWh</Text>
        <Text style={th}>m³</Text>
        <Text style={[th, { flex: 1.6 }]}>Amount</Text>
      </Row>
      {[...roomBills].sort((a, b) => String(a.roomName).localeCompare(String(b.roomName), undefined, { numeric: true })).map((b) => (
        <Row key={b.roomId} style={{ paddingVertical: 6 }}>
          <View style={{ flex: 2 }}>
            <Text style={{ fontWeight: '600', color: colors.text }}>{b.roomName}</Text>
            <Text style={{ fontSize: 11, color: colors.muted }}>
              {b.electricity.type === 'shared' && b.water.type === 'shared' ? 'Shared' : b.electricity.type === 'submetered' && b.water.type === 'submetered' ? 'Sub-metered' : 'Mixed'}
              {b.tenantName ? ` · ${b.tenantName}` : ''}
            </Text>
          </View>
          <Text style={td}>{formatNumber(b.electricity.kwh)}</Text>
          <Text style={td}>{formatNumber(b.water.m3)}</Text>
          <Text style={[td, { flex: 1.6, fontWeight: '700' }]}>{formatPeso(b.total)}</Text>
        </Row>
      ))}
    </Card>
  );
}

const th = { flex: 1, fontSize: 12, fontWeight: '700', color: colors.muted, textAlign: 'right' };
const td = { flex: 1, fontSize: 13, color: colors.text, textAlign: 'right' };

export function LandlordExtras({ mainBill, roomBills }) {
  const check = checkBoardingHouseTotals(mainBill, roomBills);
  const u = mainBill.unbilledCommon || {};
  return (
    <>
      <SectionTitle>Room shares · {SPLIT_METHODS[mainBill.splitMethod || 'equal']}</SectionTitle>
      {roomBills.length ? <RoomTable roomBills={roomBills} /> : <Banner tone="warning">No rooms, so the whole bill is unbilled common usage.</Banner>}
      <Card>
        <KV label="Room bills total" value={formatPeso(check.roomsTotal)} />
        <KV label={`Unbilled common usage (${formatNumber(u.kwh || 0)} kWh, ${formatNumber(u.m3 || 0)} m³)`} value={formatPeso(check.unbilled)} />
        <KV label="Fixed charges kept by landlord" value={formatPeso(check.landlordKept)} />
        <KV label="Main bill" value={formatPeso(mainBill.total)} bold />
        <Text style={{ marginTop: 6, color: check.balanced ? colors.success : colors.danger, fontWeight: '600' }}>
          {check.balanced ? '✓ Room totals match the main bill.' : '✗ Totals do not match. Please recheck the readings.'}
        </Text>
      </Card>
    </>
  );
}

export default function BillPreviewScreen({ route, navigation }) {
  const { periodKey, drafts, mode } = route.params;
  const { profile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const main = drafts[0];
  const roomBills = drafts.slice(1);

   const save = async () => {
    setBusy(true);
    setError('');
    try {
      const all = await getAllBills(profile.id);
      const existingStatus = {};
      const existingPaidAt = {};
      all.filter((b) => b.periodKey === periodKey).forEach((b) => {
        existingStatus[b.id] = b.status;
        if (b.paidAt) existingPaidAt[b.id] = b.paidAt;
      });
      if (Object.keys(existingStatus).length) await deletePeriod(profile.id, periodKey);
      await saveBills(profile.id, periodKey, drafts, existingStatus, existingPaidAt);
      navigation.popToTop();
      navigation.navigate('BillDetails', { billId: billId(periodKey, 'main'), justSaved: true });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Title>{periodLabel(periodKey)}</Title>
        {main.isEstimate ? <Tag tone="estimate">Estimated</Tag> : null}
      </Row>
      <Subtitle>{mode === 'landlord' ? 'Main meter bill and each room’s share.' : 'Check the numbers, then save.'}</Subtitle>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <BillBreakdown bill={main} />
      {mode === 'landlord' ? <LandlordExtras mainBill={main} roomBills={roomBills} /> : null}
      <Button title={mode === 'landlord' ? `Save ${drafts.length} bills` : 'Save bill'} onPress={save} loading={busy} />
      <Button title="Edit readings" variant="secondary" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
