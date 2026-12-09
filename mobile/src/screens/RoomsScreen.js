import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Screen, Button, Card, Row, Tag, Muted, Empty, Segmented, SectionTitle, Banner, Loading, colors, Text } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { watchRooms, updateMyProfile } from '../data/api';
import { SPLIT_METHODS, formatNumber } from '../lib/billing';

export default function RoomsScreen({ navigation }) {
  const { profile } = useAuth();
  const [rooms, setRooms] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const splitMethod = profile.splitMethod || 'equal';
  const fixedMode = profile.fixedChargeMode || 'split';

  useEffect(() => watchRooms(profile.id, setRooms), [profile.id]);
  if (!rooms) return <Loading />;

  const active = rooms.filter((r) => r.active !== false);
  const archived = rooms.filter((r) => r.active === false);
  const shared = active.filter((r) => r.meterType !== 'submetered');
  const customTotal = shared.reduce((a, r) => a + Number(r.customPercent || 0), 0);

  const renderRoom = (r) => (
    <Pressable key={r.id} onPress={() => navigation.navigate('RoomForm', { roomId: r.id })}>
      <Card style={r.active === false ? { opacity: 0.6 } : null}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{r.name}</Text>
            <Muted>{r.tenantName || 'No tenant name'} · {r.occupants || 0} occupant{Number(r.occupants) === 1 ? '' : 's'}</Muted>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Tag tone="info">{r.meterType === 'submetered' ? 'Sub-metered' : 'Shares main'}</Tag>
            {r.meterType === 'submetered' ? (
              <Muted style={{ fontSize: 12, marginTop: 4 }}>
                {[r.hasElectricSubmeter && 'Electricity', r.hasWaterSubmeter && 'Water'].filter(Boolean).join(' + ') || 'No sub-meters ticked'}
              </Muted>
            ) : splitMethod === 'custom' ? (
              <Muted style={{ fontSize: 12, marginTop: 4 }}>{formatNumber(r.customPercent || 0)}%</Muted>
            ) : null}
            {r.tenantUid || r.joinCode ? <Muted style={{ fontSize: 12 }}>Code {r.joinCode}</Muted> : null}
          </View>
        </Row>
      </Card>
    </Pressable>
  );

  return (
    <Screen>
      <SectionTitle style={{ marginTop: 0 }}>How shared rooms split common usage</SectionTitle>
      <Segmented
        options={Object.entries(SPLIT_METHODS).map(([value, label]) => ({ value, label }))}
        value={splitMethod}
        onChange={(v) => updateMyProfile(profile.id, { splitMethod: v })}
      />
      {splitMethod === 'custom' && shared.length ? (
        <Banner tone={Math.abs(customTotal - 100) < 0.001 ? 'success' : 'warning'}>
          Shared rooms’ percentages add up to {formatNumber(customTotal)}%. They must total 100%.
        </Banner>
      ) : null}
      <SectionTitle>Fixed charges</SectionTitle>
      <Segmented
        options={[{ value: 'split', label: 'Split across rooms' }, { value: 'landlord', label: 'Landlord pays' }]}
        value={fixedMode}
        onChange={(v) => updateMyProfile(profile.id, { fixedChargeMode: v })}
      />
      <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
        <SectionTitle>Rooms ({active.length})</SectionTitle>
        <Button small title="+ Add room" onPress={() => navigation.navigate('RoomForm')} />
      </Row>
      {active.length === 0 ? (
        <Empty title="No rooms yet" text="Add each room. Choose “Sub-metered” if it has its own meter, or “Shares main meter” to split common usage." />
      ) : (
        active.map(renderRoom)
      )}
      {archived.length ? (
        <>
          <Button variant="ghost" small title={showArchived ? 'Hide archived rooms' : `Show archived rooms (${archived.length})`} onPress={() => setShowArchived(!showArchived)} />
          {showArchived ? archived.map(renderRoom) : null}
        </>
      ) : null}
    </Screen>
  );
}
