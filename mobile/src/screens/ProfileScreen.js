import React from 'react';
import { View } from 'react-native';
import { Screen, Card, KV, Button, Title, Subtitle, Row, Tag, SectionTitle, colors, Text } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { logOut } from '../data/api';
import { formatPeso, SPLIT_METHODS } from '../lib/billing';

const ROLE_LABEL = { household: 'Household', landlord: 'Landlord (boarding house)', tenant: 'Tenant' };

export default function ProfileScreen({ navigation }) {
  const { profile } = useAuth();
  const r = profile.rates || {};
  const isOwner = profile.role !== 'tenant';
  return (
    <Screen>
      <Row style={{ marginBottom: 18, marginTop: 4 }}>
        <View style={{ width: 60, height: 60, borderRadius: 20, backgroundColor: colors.primaryLight, borderWidth: 1, borderColor: 'rgba(64,220,192,0.4)', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
          <Text heading style={{ fontSize: 22, fontWeight: '700', color: colors.primary }}>
            {(profile.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Title style={{ marginBottom: 0, fontSize: 22 }}>{profile.name}</Title>
          <Subtitle style={{ marginBottom: 4 }}>{profile.email}</Subtitle>
          <Row style={{ marginLeft: -6 }}><Tag tone="info">{ROLE_LABEL[profile.role]}</Tag></Row>
        </View>
      </Row>
      <SectionTitle>Account</SectionTitle>
      <Card>
        <KV label="Account type" value={ROLE_LABEL[profile.role]} />
        {isOwner ? <KV label="Cycle start day" value={`Day ${profile.cycleStartDay || 1} of the month`} /> : null}
        {profile.role === 'landlord' ? <KV label="Split method" value={SPLIT_METHODS[profile.splitMethod || 'equal']} /> : null}
        {profile.role === 'tenant' ? (
          <>
            <KV label="Room" value={profile.roomName || '—'} />
            <KV label="Landlord" value={profile.landlordName || '—'} />
          </>
        ) : null}
      </Card>
      {isOwner ? <SectionTitle>Rates and charges</SectionTitle> : null}
      {isOwner ? (
        <Card>
          <KV label="Electricity rate" value={`${formatPeso(r.electricityPerKwh)} / kWh`} />
          <KV label="Electricity fixed charge" value={formatPeso(r.electricityFixed)} />
          <KV label="Water rate" value={`${formatPeso(r.waterPerCubicM)} / m³`} />
          <KV label="Water fixed charge" value={formatPeso(r.waterFixed)} />
          <Button title="Edit rates and cycle day" icon="options-outline" variant="secondary" onPress={() => navigation.navigate('Rates')} small style={{ marginTop: 8 }} />
        </Card>
      ) : null}
      <Button title="Log out" icon="log-out-outline" variant="danger" onPress={logOut} />
    </Screen>
  );
}
