import React, { useCallback, useEffect, useState } from 'react';
import { View, Share } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Screen, Banner, Loading, Card, KV, SectionTitle, ChangeBadge, Empty, Button, Row, Tag, Muted, colors, UtilityIcon, Text } from '../components/ui';
import PeriodPicker from '../components/PeriodPicker';
import { useAuth } from '../context/AuthContext';
import { getMyBills, saveSummary, latestPeriod } from '../data/api';
import { buildSummary, formatPeso, formatNumber, formatPct } from '../lib/billing';
import { periodLabel } from '../lib/periods';

function Stat({ utility, label, value, change, unit, money }) {
  return (
    <Card style={{ flex: 1, marginHorizontal: 4, borderColor: utility === 'electricity' ? 'rgba(255,201,77,0.25)' : 'rgba(79,184,255,0.25)' }}>
      <Row><UtilityIcon utility={utility} boxed /><Muted style={{ marginLeft: 8, fontSize: 13 }}>{label}</Muted></Row>
      <Text style={{ fontSize: 22, fontWeight: '700', color: colors.text, marginVertical: 8 }}>{value}</Text>
      <ChangeBadge change={change} unit={unit} money={money} formatMoney={formatPeso} />
    </Card>
  );
}

/** Billing cycle summary with comparison to the previous cycle. */
export default function SummaryScreen() {
  const { profile } = useAuth();
  const [bills, setBills] = useState(null);
  const [error, setError] = useState('');
  const [pickedPeriod, setPeriod] = useState(null);
  const isOwner = profile.role !== 'tenant';
  const meterId = profile.role === 'tenant' ? profile.roomId : 'main';

  useFocusEffect(
    useCallback(() => {
      getMyBills(profile).then(setBills).catch((e) => setError(e.message));
    }, [profile]),
  );

  const meterBills = bills ? bills.filter((b) => b.meterId === meterId) : [];
  const latest = latestPeriod(meterBills);
  const period = pickedPeriod || latest; // defaults to the latest complete cycle

  const bill = meterBills.find((b) => b.periodKey === period) || null;
  const previousBill = bill ? meterBills.find((b) => b.periodKey < period) || null : null;
  const summary = bill
    ? buildSummary({
      bill,
      previousBill,
      roomBills: profile.role === 'landlord' ? bills.filter((b) => b.kind === 'room' && b.periodKey === period) : [],
      previousRoomBills: profile.role === 'landlord' && previousBill ? bills.filter((b) => b.kind === 'room' && b.periodKey === previousBill.periodKey) : [],
    })
    : null;

  // Keep a copy of the summary in Firestore (users/{uid}/summaries/{periodKey}).
  useEffect(() => {
    if (summary && isOwner) saveSummary(profile.id, period, summary).catch(() => {});
  }, [bill?.id, previousBill?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <Screen><Banner tone="danger">{error}</Banner></Screen>;
  if (!bills) return <Loading />;
  if (!latest) {
    return (
      <Screen>
        <Empty
          title="No completed cycle yet"
          text={isOwner ? 'A summary is generated once every meter for a period has a reading and the bill is saved.' : 'Your landlord has not saved a bill for your room yet.'}
        />
      </Screen>
    );
  }

  const share = () => {
    const c = summary.change;
    const lines = [
      `UtiliTrack summary · ${periodLabel(period)}`,
      `Electricity: ${formatNumber(summary.kwh)} kWh, ${formatPeso(summary.electricityCost)} ${formatPct(c.kwh.pct)}`,
      `Water: ${formatNumber(summary.m3)} m³, ${formatPeso(summary.waterCost)} ${formatPct(c.m3.pct)}`,
      `Total due: ${formatPeso(summary.grandTotal)}`,
    ];
    if (summary.roomBreakdown.length) {
      lines.push('', 'Rooms:');
      summary.roomBreakdown.forEach((r) => lines.push(`${r.roomName}: ${formatPeso(r.total)}`));
    }
    Share.share({ message: lines.join('\n') });
  };

  return (
    <Screen>
      <PeriodPicker value={period} onChange={setPeriod} cycleStartDay={profile.cycleStartDay} max={latest} />
      {!summary ? (
        <Empty title={`No bill for ${periodLabel(period)}`} text="Pick another period, or enter readings for this one." />
      ) : (
        <>
          {summary.isEstimate ? <Banner tone="warning">This cycle includes estimated readings.</Banner> : null}
          {!previousBill ? <Banner>No previous cycle to compare. Comparisons appear from your second cycle.</Banner> : (
            <Muted style={{ marginBottom: 8 }}>Compared with {periodLabel(previousBill.periodKey)}</Muted>
          )}
          <Row style={{ marginHorizontal: -4 }}>
            <Stat utility="electricity" label="Electricity used" value={`${formatNumber(summary.kwh)} kWh`} change={summary.change.kwh} unit="kWh" />
            <Stat utility="water" label="Water used" value={`${formatNumber(summary.m3)} m³`} change={summary.change.m3} unit="m³" />
          </Row>
          <SectionTitle>Cost breakdown</SectionTitle>
          <Card>
            <KV label="Electricity" value={formatPeso(summary.electricityCost)} />
            <View style={{ alignItems: 'flex-end', marginBottom: 6 }}><ChangeBadge change={summary.change.electricityCost} money formatMoney={formatPeso} /></View>
            <KV label="Water" value={formatPeso(summary.waterCost)} />
            <View style={{ alignItems: 'flex-end', marginBottom: 6 }}><ChangeBadge change={summary.change.waterCost} money formatMoney={formatPeso} /></View>
            <KV label="Fixed charges (included above)" value={formatPeso(summary.fixedTotal)} />
            <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
              <KV label="Grand total" value={formatPeso(summary.grandTotal)} bold />
              <View style={{ alignItems: 'flex-end' }}><ChangeBadge change={summary.change.grandTotal} money formatMoney={formatPeso} /></View>
            </View>
          </Card>
          {summary.roomBreakdown.length ? (
            <>
              <SectionTitle>Per room</SectionTitle>
              <Card>
                {summary.roomBreakdown.map((r) => (
                  <View key={r.roomId} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Text style={{ fontWeight: '700', color: colors.text }}>{r.roomName}</Text>
                      <Text style={{ fontWeight: '700', color: colors.text }}>{formatPeso(r.total)}</Text>
                    </Row>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Muted>{formatNumber(r.kwh)} kWh · {formatNumber(r.m3)} m³</Muted>
                      {r.change.pct === null ? <Tag>New</Tag> : <ChangeBadge change={r.change} money formatMoney={formatPeso} />}
                    </Row>
                  </View>
                ))}
                {summary.unbilledCommon ? (
                  <Muted style={{ marginTop: 8 }}>
                    Unbilled common usage: {formatNumber(summary.unbilledCommon.kwh || 0)} kWh ({formatPeso(summary.unbilledCommon.electricityAmount || 0)}),{' '}
                    {formatNumber(summary.unbilledCommon.m3 || 0)} m³ ({formatPeso(summary.unbilledCommon.waterAmount || 0)})
                  </Muted>
                ) : null}
              </Card>
            </>
          ) : null}
          <Button title="Share summary" icon="share-outline" variant="secondary" onPress={share} />
        </>
      )}
    </Screen>
  );
}
