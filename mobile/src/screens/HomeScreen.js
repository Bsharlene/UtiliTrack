import React, { useCallback, useEffect, useState } from 'react';
import { View, Pressable, RefreshControl, ScrollView } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Banner, Loading, Card, Row, Tag, Muted, Empty, Background, HeroCard, UtilityIcon, ChangeBadge, Brand, SectionTitle, colors, Text } from '../components/ui';
import NoticeBanner from '../components/NoticeBanner';
import { useAuth } from '../context/AuthContext';
import { watchMyBills, getRooms, getTenantRoom } from '../data/api';
import { formatPeso, formatNumber, compare } from '../lib/billing';
import { periodKeyForDate, periodLabel, cycleRange } from '../lib/periods';

function UtilityCard({ utility, bill, lastBill, previousBill }) {
  const isE = utility === 'electricity';
  const unit = isE ? 'kWh' : 'm³';
  const field = isE ? 'kwh' : 'm3';
  const data = bill?.[utility];
  const last = lastBill?.[utility];
  const prev = previousBill?.[utility];
  return (
    <Card style={{ flex: 1, marginHorizontal: 4, borderColor: isE ? 'rgba(242,189,88,0.45)' : 'rgba(88,169,232,0.40)' }}>
      <Row>
        <UtilityIcon utility={utility} boxed />
        <Text style={{ fontWeight: '600', color: colors.muted, marginLeft: 8, fontSize: 13 }}>{isE ? 'Electricity' : 'Water'}</Text>
      </Row>
      {data ? (
        <>
          <Text style={{ fontSize: 22, fontWeight: '700', color: colors.text, marginTop: 10 }}>{formatNumber(data[field])} <Text style={{ fontSize: 13, color: colors.muted }}>{unit}</Text></Text>
          <Text style={{ fontSize: 14, fontWeight: '600', color: isE ? colors.electricity : colors.water, marginBottom: 4 }}>{formatPeso(data.amount)}</Text>
          {prev ? <ChangeBadge change={compare(Number(prev[field]), Number(data[field]))} unit={unit} /> : null}
        </>
      ) : (
        <>
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.warning, marginTop: 10 }}>Not yet read</Text>
          <Muted>{last && last.current !== undefined ? `Last reading ${formatNumber(last.current)} ${unit}` : 'No readings yet'}</Muted>
        </>
      )}
    </Card>
  );
}

export default function HomeScreen({ navigation }) {
  const { profile } = useAuth();
  const [bills, setBills] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [myRoom, setMyRoom] = useState(null);
  const period = periodKeyForDate(new Date(), profile.cycleStartDay);

  // Bills are live: a landlord marking a bill paid shows up here without reopening the app.
  useEffect(
    () => watchMyBills(profile, (b) => { setBills(b); setError(''); }, (e) => setError(e.message)),
    [profile.id, profile.role, profile.landlordUid, profile.roomId], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const load = useCallback(async () => {
    try {
      if (profile.role === 'landlord') setRooms(await getRooms(profile.id));
      if (profile.role === 'tenant') setMyRoom(await getTenantRoom(profile).catch(() => null));
    } catch (e) {
      setError(e.message);
    }
  }, [profile]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (!bills && !error) return <Loading />;
  const list = bills || [];

  let body;
  if (profile.role === 'tenant') {
    const latest = list[0];
    body = (
      <>
        {latest ? (
          <Pressable onPress={() => navigation.navigate('BillDetails', { billId: latest.id })}>
            <HeroCard>
              <Text style={{ color: colors.muted }}>Latest bill · {latest.periodLabel}</Text>
              <Text heading style={{ color: colors.primary, fontSize: 36, fontWeight: '700', marginVertical: 6 }}>{formatPeso(latest.total)}</Text>
              <Row>
                <Tag tone={latest.status === 'paid' ? 'paid' : 'unpaid'}>{latest.status === 'paid' ? 'Paid' : 'Unpaid'}</Tag>
                {latest.isEstimate ? <Tag tone="estimate">Estimated</Tag> : null}
              </Row>
              <Row style={{ marginTop: 12, gap: 14 }}>
                <Row><UtilityIcon utility="electricity" size={15} /><Text style={{ marginLeft: 4 }}>{formatNumber(latest.electricity?.kwh)} kWh</Text></Row>
                <Row><UtilityIcon utility="water" size={15} /><Text style={{ marginLeft: 4 }}>{formatNumber(latest.water?.m3)} m³</Text></Row>
              </Row>
              <Muted style={{ marginTop: 6, fontSize: 12 }}>Tap for the full breakdown</Muted>
            </HeroCard>
          </Pressable>
        ) : (
          <Empty title="No bills yet" text="Your landlord has not saved a bill for your room yet." />
        )}
        <SectionTitle>My room</SectionTitle>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', fontSize: 16 }}>{profile.roomName || myRoom?.name || 'Your room'}</Text>
              <Muted style={{ fontSize: 12 }}>Landlord: {profile.landlordName || '—'}</Muted>
            </View>
            <Tag tone="info">{myRoom?.meterType === 'submetered' ? 'Sub-metered' : 'Shares main meter'}</Tag>
          </Row>
          {myRoom ? (
            <Muted style={{ fontSize: 12, marginTop: 6 }}>
              {Number(myRoom.occupants || 0)} occupant{Number(myRoom.occupants) === 1 ? '' : 's'}
              {myRoom.meterType === 'submetered'
                ? ` · own ${[myRoom.hasElectricSubmeter && 'electricity', myRoom.hasWaterSubmeter && 'water'].filter(Boolean).join(' and ') || ''} meter`
                : ''}
            </Muted>
          ) : null}
        </Card>
      </>
    );
  } else if (profile.role === 'landlord') {
    const main = list.find((b) => b.periodKey === period && b.meterId === 'main');
    const lastMain = list.find((b) => b.meterId === 'main');
    const prevMain = list.find((b) => b.meterId === 'main' && b.periodKey < period);
    const roomBills = list.filter((b) => b.periodKey === period && b.kind === 'room');
    const billedToRooms = roomBills.reduce((a, b) => a + Number(b.total || 0), 0);
    body = (
      <>
        {main ? (
          <Pressable onPress={() => navigation.navigate('BillDetails', { billId: main.id })}>
            <HeroCard>
              <Text style={{ color: colors.muted }}>Property bill (main meters)</Text>
              <Text heading style={{ color: colors.primary, fontSize: 32, fontWeight: '700', marginVertical: 4 }}>{formatPeso(main.total)}</Text>
              <Row style={{ justifyContent: 'space-between' }}>
                <Muted>Billed to rooms {formatPeso(billedToRooms)}</Muted>
                <Tag tone={main.status === 'paid' ? 'paid' : 'unpaid'}>{main.status === 'paid' ? 'Paid' : 'Unpaid'}</Tag>
              </Row>
            </HeroCard>
          </Pressable>
        ) : null}
        <Row style={{ marginHorizontal: -4 }}>
          <UtilityCard utility="electricity" bill={main} lastBill={lastMain} previousBill={prevMain} />
          <UtilityCard utility="water" bill={main} lastBill={lastMain} previousBill={prevMain} />
        </Row>
        <Button icon="create-outline" title={main ? 'Edit this period’s readings' : 'Enter readings for all meters'} onPress={() => navigation.navigate('Read')} />
        <SectionTitle>Rooms this period</SectionTitle>
        {rooms.length === 0 ? (
          <Empty icon="bed-outline" title="No rooms yet" text="Add your boarding house rooms to split the bill." action={<Button small title="Add a room" onPress={() => navigation.navigate('RoomForm')} />} />
        ) : (
          rooms.map((r) => {
            const rb = roomBills.find((b) => b.roomId === r.id);
            return (
              <Pressable key={r.id} onPress={() => rb && navigation.navigate('BillDetails', { billId: rb.id })} accessibilityRole="button">
                <Card style={{ paddingVertical: 14 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Row style={{ flex: 1 }}>
                      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: colors.violetLight, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                        <Text style={{ color: colors.violet, fontWeight: '700' }}>{(r.name || '?').replace(/room\s*/i, '').slice(0, 2).toUpperCase()}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: '600', color: colors.text }}>{r.name}</Text>
                        <Muted style={{ fontSize: 12 }}>{r.tenantName || 'No tenant name'} · {r.meterType === 'submetered' ? 'Sub-metered' : 'Shares main meter'}</Muted>
                        {rb ? (
                          <Row style={{ gap: 10, marginTop: 2 }}>
                            <Row><UtilityIcon utility="electricity" size={12} /><Text style={{ fontSize: 12, marginLeft: 3 }}>{formatNumber(rb.electricity?.kwh)} kWh</Text></Row>
                            <Row><UtilityIcon utility="water" size={12} /><Text style={{ fontSize: 12, marginLeft: 3 }}>{formatNumber(rb.water?.m3)} m³</Text></Row>
                          </Row>
                        ) : null}
                      </View>
                    </Row>
                    {rb ? (
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ fontWeight: '700', color: colors.text, marginBottom: 4 }}>{formatPeso(rb.total)}</Text>
                        <Tag tone={rb.status === 'paid' ? 'paid' : 'unpaid'}>{rb.status === 'paid' ? 'Paid' : 'Unpaid'}</Tag>
                      </View>
                    ) : (
                      <Tag>Not read</Tag>
                    )}
                  </Row>
                </Card>
              </Pressable>
            );
          })
        )}
      </>
    );
  } else {
    const bill = list.find((b) => b.periodKey === period && b.meterId === 'main');
    const lastBill = list.find((b) => b.meterId === 'main');
    const prevBill = list.find((b) => b.meterId === 'main' && b.periodKey < period);
    const recent = list.filter((b) => b.meterId === 'main').slice(0, 3);
    body = (
      <>
        {bill ? (
          <Pressable onPress={() => navigation.navigate('BillDetails', { billId: bill.id })}>
            <HeroCard>
              <Text style={{ color: colors.muted }}>Total due this period</Text>
              <Text heading style={{ color: colors.primary, fontSize: 34, fontWeight: '700', marginVertical: 4 }}>{formatPeso(bill.total)}</Text>
              <Row style={{ justifyContent: 'space-between' }}>
                <Muted style={{ fontSize: 12 }}>Tap to see the full bill</Muted>
                <Tag tone={bill.status === 'paid' ? 'paid' : 'unpaid'}>{bill.status === 'paid' ? 'Paid' : 'Unpaid'}</Tag>
              </Row>
            </HeroCard>
          </Pressable>
        ) : null}
        <Row style={{ marginHorizontal: -4 }}>
          <UtilityCard utility="electricity" bill={bill} lastBill={lastBill} previousBill={prevBill} />
          <UtilityCard utility="water" bill={bill} lastBill={lastBill} previousBill={prevBill} />
        </Row>
        <Button icon="create-outline" title={bill ? 'Edit this period’s reading' : 'New reading'} onPress={() => navigation.navigate('Read')} />
        {recent.length ? (
          <>
            <SectionTitle>Recent bills</SectionTitle>
            <Card style={{ paddingVertical: 6 }}>
              {recent.map((b, i) => (
                <Pressable key={b.id} onPress={() => navigation.navigate('BillDetails', { billId: b.id })} accessibilityRole="button">
                  <Row style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                    <View>
                      <Text style={{ fontWeight: '600' }}>{b.periodLabel}</Text>
                      <Muted style={{ fontSize: 12 }}>{formatNumber(b.electricity?.kwh)} kWh · {formatNumber(b.water?.m3)} m³</Muted>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontWeight: '700' }}>{formatPeso(b.total)}</Text>
                      <Tag tone={b.status === 'paid' ? 'paid' : 'unpaid'}>{b.status === 'paid' ? 'Paid' : 'Unpaid'}</Tag>
                    </View>
                  </Row>
                </Pressable>
              ))}
            </Card>
          </>
        ) : null}
      </>
    );
  }

  return (
    <Background>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingTop: 12, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primary]} />}
        >
          <Row style={{ justifyContent: 'space-between', marginBottom: 14 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, color: colors.muted }}>Hello, {profile.name?.split(' ')[0]}</Text>
              <Text heading style={{ fontSize: 28, fontWeight: '700', color: colors.text, letterSpacing: -0.4 }}>{periodLabel(period)}</Text>
              {profile.role !== 'tenant'
                ? <Muted style={{ fontSize: 12 }}>Billing cycle {cycleRange(period, profile.cycleStartDay)}</Muted>
                : <Muted style={{ fontSize: 12 }}>{profile.roomName} · {profile.landlordName}</Muted>}
            </View>
            <Brand size="sm" layout="row" logoOnly />
          </Row>
          <NoticeBanner role={profile.role} />
          {error ? <Banner tone="danger">{error}</Banner> : null}
          {body}
        </ScrollView>
      </SafeAreaView>
    </Background>
  );
}