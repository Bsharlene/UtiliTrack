import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Screen, Title, Subtitle, Field, Button, Banner, Card, SectionTitle, Row, Muted, UtilityIcon } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { getDefaultRates, updateMyProfile } from '../data/api';
import { parseMoney } from '../lib/billing';

const str = (n) => (n === undefined || n === null ? '' : String(n));

/** First-run rates setup and the Rates screen from Profile. */
export default function RatesScreen({ route, navigation }) {
  const firstRun = !!route.params?.firstRun;
  const { profile } = useAuth();
  const r = profile.rates || {};
  const [form, setForm] = useState({
    electricityPerKwh: str(r.electricityPerKwh),
    electricityFixed: str(r.electricityFixed ?? 0),
    waterPerCubicM: str(r.waterPerCubicM),
    waterFixed: str(r.waterFixed ?? 0),
    cycleStartDay: str(profile.cycleStartDay || 1),
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const resetDefaults = async () => {
    const d = await getDefaultRates();
    setForm((f) => ({
      ...f,
      electricityPerKwh: str(d.electricityPerKwh),
      electricityFixed: str(d.electricityFixed),
      waterPerCubicM: str(d.waterPerCubicM),
      waterFixed: str(d.waterFixed),
    }));
    setMsg('Default rates loaded. Tap Save to keep them.');
  };

  const save = async () => {
    const e = {};
    const parsed = {};
    for (const k of ['electricityPerKwh', 'waterPerCubicM']) {
      parsed[k] = parseMoney(form[k]);
      if (parsed[k] === null) e[k] = 'Enter a rate, for example 11.50';
    }
    for (const k of ['electricityFixed', 'waterFixed']) {
      parsed[k] = form[k].trim() === '' ? 0 : parseMoney(form[k], 2);
      if (parsed[k] === null) e[k] = 'Enter an amount, or 0';
    }
    const day = Number(form.cycleStartDay);
    if (!Number.isInteger(day) || day < 1 || day > 28) e.cycleStartDay = 'A day from 1 to 28';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await updateMyProfile(profile.id, { rates: parsed, cycleStartDay: day, ...(firstRun ? { setupDone: true } : {}) });
      if (!firstRun) {
        Alert.alert('Saved', 'New bills will use these rates. Saved bills keep the rates they were made with.');
        navigation.goBack();
      }
    } catch (err) {
      setMsg(err.message);
      setBusy(false);
    }
  };

  return (
    <Screen>
      {firstRun ? (
        <>
          <Title>Your rates</Title>
          <Subtitle>
            We filled in the default rates. Change them to match your latest electricity and water bills.
            {profile.role === 'landlord' ? ' You will add your rooms next, from the Rooms tab.' : ''}
          </Subtitle>
        </>
      ) : null}
      {msg ? <Banner>{msg}</Banner> : null}
      <Card>
        <Row style={{ marginBottom: 10 }}><UtilityIcon utility="electricity" boxed /><SectionTitle style={{ marginVertical: 0, marginLeft: 10 }}>Electricity</SectionTitle></Row>
        <Row style={{ gap: 10 }}>
          <Field style={{ flex: 1 }} label="Rate (₱ per kWh)" value={form.electricityPerKwh} onChangeText={set('electricityPerKwh')} keyboardType="decimal-pad" error={errors.electricityPerKwh} />
          <Field style={{ flex: 1 }} label="Fixed charge (₱)" value={form.electricityFixed} onChangeText={set('electricityFixed')} keyboardType="decimal-pad" error={errors.electricityFixed} hint="Per cycle, optional" />
        </Row>
      </Card>
      <Card>
        <Row style={{ marginBottom: 10 }}><UtilityIcon utility="water" boxed /><SectionTitle style={{ marginVertical: 0, marginLeft: 10 }}>Water</SectionTitle></Row>
        <Row style={{ gap: 10 }}>
          <Field style={{ flex: 1 }} label="Rate (₱ per m³)" value={form.waterPerCubicM} onChangeText={set('waterPerCubicM')} keyboardType="decimal-pad" error={errors.waterPerCubicM} />
          <Field style={{ flex: 1 }} label="Fixed charge (₱)" value={form.waterFixed} onChangeText={set('waterFixed')} keyboardType="decimal-pad" error={errors.waterFixed} hint="Per cycle, optional" />
        </Row>
      </Card>
      <Card>
        <Field label="Billing cycle start day" value={form.cycleStartDay} onChangeText={set('cycleStartDay')} keyboardType="number-pad" error={errors.cycleStartDay} hint="The day of the month your meter is usually read (1 to 28)." />
      </Card>
      <Muted style={{ marginBottom: 8 }}>The rates in effect are copied into every bill when you save it, so changing them later never changes old bills.</Muted>
      <Button title={firstRun ? 'Save and continue' : 'Save rates'} onPress={save} loading={busy} />
      <Button title="Reset to default rates" variant="secondary" onPress={resetDefaults} />
    </Screen>
  );
}
