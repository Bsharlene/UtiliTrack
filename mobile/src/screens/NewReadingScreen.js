import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Screen, Button, Banner, Loading, Muted } from '../components/ui';
import PeriodPicker from '../components/PeriodPicker';
import MeterInput, { emptyMeter, toConsumptionInput } from '../components/MeterInput';
import { useAuth } from '../context/AuthContext';
import { getAllBills, lastBillBefore, unitsHistory, latestPeriod } from '../data/api';
import { computeHouseholdBill } from '../lib/billing';
import { periodKeyForDate, periodLabel } from '../lib/periods';

/** Household: enter both meters for a period, then preview the bill. */
export default function NewReadingScreen({ route, navigation }) {
  const { profile } = useAuth();
  const today = periodKeyForDate(new Date(), profile.cycleStartDay);
  const [period, setPeriod] = useState(route.params?.periodKey || today);
  const [bills, setBills] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [electricity, setElectricity] = useState(emptyMeter());
  const [water, setWater] = useState(emptyMeter());
  const [errors, setErrors] = useState({});

  useFocusEffect(
    useCallback(() => {
      getAllBills(profile.id).then(setBills).catch((e) => setLoadError(e.message));
    }, [profile.id]),
  );

  const lastBill = bills ? lastBillBefore(bills, 'main', period) : null;
  const existing = bills ? bills.find((b) => b.periodKey === period && b.meterId === 'main') : null;
  const latest = bills ? latestPeriod(bills) : null;
  const laterExists = latest && latest > period;

  // Refill the form whenever the period changes or bills (re)load.
  // A signature, so coming back from the preview keeps what was typed.
  const dataSig = bills && 'v:' + bills.map((b) => `${b.id}:${b.updatedAt?.seconds || ''}`).join('|');
  const [filledFor, setFilledFor] = useState({ sig: null, period: null });
  if (dataSig && (filledFor.sig !== dataSig || filledFor.period !== period)) {
    setFilledFor({ sig: dataSig, period });
    const e = emptyMeter(lastBill?.electricity);
    const w = emptyMeter(lastBill?.water);
    if (existing) {
      e.current = String(existing.electricity.current);
      w.current = String(existing.water.current);
      if (existing.electricity.meterReset) Object.assign(e, { meterReset: true, newStart: String(existing.electricity.previous) });
      if (existing.water.meterReset) Object.assign(w, { meterReset: true, newStart: String(existing.water.previous) });
      e.isEstimate = !!existing.electricity.isEstimate;
      w.isEstimate = !!existing.water.isEstimate;
    }
    setElectricity(e);
    setWater(w);
    setErrors({});
  }

  if (loadError) return <Screen><Banner tone="danger">{loadError}</Banner></Screen>;
  if (!bills) return <Loading />;

  const preview = () => {
    const res = computeHouseholdBill({
      electricity: toConsumptionInput(electricity),
      water: toConsumptionInput(water),
      rates: profile.rates,
    });
    setErrors(res.errors);
    if (!res.bill) return;
    navigation.navigate('BillPreview', { periodKey: period, drafts: [res.bill], mode: 'household' });
  };

  return (
    <Screen>
      <PeriodPicker value={period} onChange={setPeriod} cycleStartDay={profile.cycleStartDay} />
      {laterExists ? (
        <Banner tone="warning">
          You already have a bill for {periodLabel(latest)}. Only the latest period can be added or edited, so older bills stay consistent.
        </Banner>
      ) : existing ? (
        <Banner>You already saved {periodLabel(period)}. Saving again replaces that bill.</Banner>
      ) : null}
      {!lastBill ? <Muted style={{ marginBottom: 8 }}>This is your first bill, so type both the previous and current readings.</Muted> : null}
      <MeterInput
        utility="electricity"
        title="Electricity"
        value={electricity}
        onChange={setElectricity}
        previousLocked={!!lastBill}
        history={unitsHistory(bills, 'main', 'electricity', period)}
        error={errors.electricity}
        rate={profile.rates.electricityPerKwh}
        fixed={profile.rates.electricityFixed}
      />
      <MeterInput
        utility="water"
        title="Water"
        value={water}
        onChange={setWater}
        previousLocked={!!lastBill}
        history={unitsHistory(bills, 'main', 'water', period)}
        error={errors.water}
        rate={profile.rates.waterPerCubicM}
        fixed={profile.rates.waterFixed}
      />
      <Button title="Preview bill" onPress={preview} disabled={laterExists} />
    </Screen>
  );
}
