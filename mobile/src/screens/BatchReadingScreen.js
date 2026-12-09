import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Screen, Button, Banner, Loading, SectionTitle, Muted, Card, KV, Row, UtilityIcon } from '../components/ui';
import PeriodPicker from '../components/PeriodPicker';
import MeterInput, { emptyMeter, toConsumptionInput } from '../components/MeterInput';
import { useAuth } from '../context/AuthContext';
import { getAllBills, getRooms, lastBillBefore, unitsHistory, latestPeriod } from '../data/api';
import { computeBoardingHouseBills, isSubmetered, UTILITIES, SPLIT_METHODS } from '../lib/billing';
import { periodKeyForDate, periodLabel } from '../lib/periods';

const LABEL = { electricity: 'Electricity', water: 'Water' };

/** Landlord: one form for the main meters and every sub-metered room. */
export default function BatchReadingScreen({ route, navigation }) {
  const { profile } = useAuth();
  const today = periodKeyForDate(new Date(), profile.cycleStartDay);
  const [period, setPeriod] = useState(route.params?.periodKey || today);
  const [bills, setBills] = useState(null);
  const [rooms, setRooms] = useState(null);
  const [meters, setMeters] = useState({});
  const [errors, setErrors] = useState({});
  const [loadError, setLoadError] = useState('');

  useFocusEffect(
    useCallback(() => {
      Promise.all([getAllBills(profile.id), getRooms(profile.id)])
        .then(([b, r]) => { setBills(b); setRooms(r); })
        .catch((e) => setLoadError(e.message));
    }, [profile.id]),
  );

  const meterList = rooms
    ? UTILITIES.flatMap((u) => [
      { key: `${u}.main`, utility: u, meterId: 'main', title: `Main ${LABEL[u].toLowerCase()} meter` },
      ...rooms.filter((r) => isSubmetered(r, u)).map((r) => ({ key: `${u}.${r.id}`, utility: u, meterId: r.id, title: `${r.name} · ${LABEL[u].toLowerCase()} sub-meter` })),
    ])
    : [];

  // Refill the form whenever the period changes or data (re)loads.
  // A signature, so coming back from the preview keeps what was typed.
  const dataSig = bills && rooms && 'v:' + bills.map((b) => `${b.id}:${b.updatedAt?.seconds || ''}`).join('|') + '#' + rooms.map((r) => r.id).join('|');
  const [filledFor, setFilledFor] = useState({ sig: null, period: null });
  if (dataSig && (filledFor.sig !== dataSig || filledFor.period !== period)) {
    setFilledFor({ sig: dataSig, period });
    const next = {};
    for (const m of meterList) {
      const last = lastBillBefore(bills, m.meterId, period);
      const state = emptyMeter(last ? last[m.utility] : null);
      const existing = bills.find((b) => b.periodKey === period && b.meterId === m.meterId);
      const ex = existing && existing[m.utility];
      if (ex && ex.current !== undefined) {
        state.current = String(ex.current);
        state.isEstimate = !!ex.isEstimate;
        if (ex.meterReset) Object.assign(state, { meterReset: true, newStart: String(ex.previous) });
      }
      next[m.key] = state;
    }
    setMeters(next);
    setErrors({});
  }

  if (loadError) return <Screen><Banner tone="danger">{loadError}</Banner></Screen>;
  if (!bills || !rooms) return <Loading />;

  const latest = latestPeriod(bills);
  const laterExists = latest && latest > period;
  const existing = bills.some((b) => b.periodKey === period);
  const sharedCount = rooms.filter((r) => r.meterType !== 'submetered').length;

  const preview = () => {
    const readings = { electricity: { rooms: {} }, water: { rooms: {} } };
    for (const m of meterList) {
      const input = toConsumptionInput(meters[m.key] || emptyMeter());
      if (m.meterId === 'main') readings[m.utility].main = input;
      else readings[m.utility].rooms[m.meterId] = input;
    }
    const res = computeBoardingHouseBills({
      readings,
      rooms,
      rates: profile.rates,
      splitMethod: profile.splitMethod || 'equal',
      fixedChargeMode: profile.fixedChargeMode || 'split',
    });
    setErrors(res.errors);
    if (!res.mainBill) return;
    navigation.navigate('BillPreview', { periodKey: period, drafts: [res.mainBill, ...res.roomBills], mode: 'landlord' });
  };

  const rateFor = (u) => (u === 'electricity' ? profile.rates.electricityPerKwh : profile.rates.waterPerCubicM);
  const fixedFor = (u) => (u === 'electricity' ? profile.rates.electricityFixed : profile.rates.waterFixed);

  return (
    <Screen>
      <PeriodPicker value={period} onChange={setPeriod} cycleStartDay={profile.cycleStartDay} />
      {laterExists ? (
        <Banner tone="warning">You already have bills for {periodLabel(latest)}. Only the latest period can be added or edited.</Banner>
      ) : existing ? (
        <Banner>{periodLabel(period)} is already saved. Saving again replaces all of its bills.</Banner>
      ) : null}
      {rooms.length === 0 ? (
        <Banner tone="warning" title="No rooms yet">Add rooms in the Rooms tab. Without rooms, the whole main bill stays with you as unbilled common usage.</Banner>
      ) : (
        <Card>
          <KV label="Active rooms" value={String(rooms.length)} />
          <KV label="Rooms sharing the main meter" value={`${sharedCount} (no reading needed)`} />
          <KV label="Split method" value={SPLIT_METHODS[profile.splitMethod || 'equal']} />
          <KV label="Fixed charges" value={(profile.fixedChargeMode || 'split') === 'split' ? 'Split equally across rooms' : 'Paid by landlord'} />
        </Card>
      )}
      {errors.electricity ? <Banner tone="danger" title="Electricity">{errors.electricity}</Banner> : null}
      {errors.water ? <Banner tone="danger" title="Water">{errors.water}</Banner> : null}
      {UTILITIES.map((u) => (
        <React.Fragment key={u}>
          <Row style={{ marginTop: 10, marginBottom: 8 }}><UtilityIcon utility={u} boxed /><SectionTitle style={{ marginVertical: 0, marginLeft: 10 }}>{u === 'electricity' ? 'Electricity' : 'Water'}</SectionTitle></Row>
          {meterList.filter((m) => m.utility === u).map((m) => {
            const last = lastBillBefore(bills, m.meterId, period);
            const locked = !!(last && last[u] && last[u].current !== undefined);
            return (
              <MeterInput
                key={m.key}
                utility={u}
                title={m.title}
                value={meters[m.key] || emptyMeter()}
                onChange={(v) => setMeters((s) => ({ ...s, [m.key]: v }))}
                previousLocked={locked}
                history={unitsHistory(bills, m.meterId, u, period)}
                error={errors[m.key]}
                rate={rateFor(u)}
                fixed={m.meterId === 'main' ? fixedFor(u) : 0}
              />
            );
          })}
        </React.Fragment>
      ))}
      <Muted style={{ marginBottom: 8 }}>Sub-metered rooms pay their own usage. Common usage (main minus sub-meters) is split among the shared rooms.</Muted>
      <Button title="Preview all bills" onPress={preview} disabled={laterExists} />
    </Screen>
  );
}
