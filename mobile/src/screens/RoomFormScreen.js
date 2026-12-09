import React, { useEffect, useState } from 'react';
import { Screen, Field, Button, Segmented, Checkbox, Card, Banner, Muted, Loading, Text } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { getRooms, saveRoom } from '../data/api';

const EMPTY = { name: '', tenantName: '', occupants: '1', meterType: 'shared', hasElectricSubmeter: true, hasWaterSubmeter: false, customPercent: '0', active: true };

export default function RoomFormScreen({ route, navigation }) {
  const { profile } = useAuth();
  const roomId = route.params?.roomId;
  const [form, setForm] = useState(roomId ? null : EMPTY);
  const [room, setRoom] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    navigation.setOptions({ title: roomId ? 'Edit room' : 'Add room' });
    if (!roomId) return;
    getRooms(profile.id, { activeOnly: false }).then((list) => {
      const r = list.find((x) => x.id === roomId);
      if (!r) return setError('Room not found.');
      setRoom(r);
      setForm({
        ...EMPTY, ...r,
        occupants: String(r.occupants ?? 0),
        customPercent: String(r.customPercent ?? 0),
      });
    });
  }, [roomId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <Screen><Banner tone="danger">{error}</Banner></Screen>;
  if (!form) return <Loading />;

  const save = async (patch = {}) => {
    const data = { ...form, ...patch };
    const e = {};
    if (!data.name.trim()) e.name = 'Enter a room name, for example Room 1';
    const occ = Number(data.occupants);
    if (!Number.isInteger(occ) || occ < 0) e.occupants = 'A whole number';
    const pct = Number(data.customPercent || 0);
    if (Number.isNaN(pct) || pct < 0 || pct > 100) e.customPercent = 'From 0 to 100';
    if (data.meterType === 'submetered' && !data.hasElectricSubmeter && !data.hasWaterSubmeter) {
      e.meterType = 'Tick at least one sub-meter, or choose “Shares main meter”.';
    }
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await saveRoom(profile.id, roomId, data);
      navigation.goBack();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Field label="Room name" value={form.name} onChangeText={set('name')} error={errors.name} placeholder="Room 1" />
      <Field label="Tenant name (optional)" value={form.tenantName} onChangeText={set('tenantName')} placeholder="Maria Santos" />
      <Field label="Number of occupants" value={form.occupants} onChangeText={set('occupants')} keyboardType="number-pad" error={errors.occupants} hint="Used by the per-occupant split." />
      <Text style={{ fontWeight: '600', marginBottom: 6 }}>Meter</Text>
      <Segmented
        options={[{ value: 'submetered', label: 'Sub-metered' }, { value: 'shared', label: 'Shares main meter' }]}
        value={form.meterType}
        onChange={set('meterType')}
      />
      {form.meterType === 'submetered' ? (
        <Card>
          <Muted>Which utilities have their own sub-meter in this room? A utility without a sub-meter is shared from the main meter.</Muted>
          <Checkbox label="Electricity sub-meter" value={form.hasElectricSubmeter} onChange={set('hasElectricSubmeter')} />
          <Checkbox label="Water sub-meter" value={form.hasWaterSubmeter} onChange={set('hasWaterSubmeter')} />
        </Card>
      ) : null}
      {errors.meterType ? <Banner tone="danger">{errors.meterType}</Banner> : null}
      {profile.splitMethod === 'custom' ? (
        <Field label="Custom share of common usage (%)" value={form.customPercent} onChangeText={set('customPercent')} keyboardType="decimal-pad" error={errors.customPercent} hint="All shared rooms must add up to 100%." />
      ) : null}
      <Button title="Save room" onPress={() => save()} loading={busy} />
      {room ? (
        <>
          <Button title="Invite tenant (join code)" variant="secondary" onPress={() => navigation.navigate('InviteTenant', { roomId })} />
          <Button
            title={room.active === false ? 'Restore room' : 'Archive room'}
            variant={room.active === false ? 'secondary' : 'danger'}
            onPress={() => save({ active: room.active === false })}
          />
          <Muted>Archived rooms are left out of new bills. Their old bills stay in history.</Muted>
        </>
      ) : null}
    </Screen>
  );
}
