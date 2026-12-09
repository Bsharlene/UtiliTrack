import React, { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { Screen, Title, Subtitle, Button, Banner, Loading, Row, Tag, Segmented, Card, Muted, Text, colors } from '../components/ui';
import BillBreakdown from '../components/BillBreakdown';
import { LandlordExtras } from './BillPreviewScreen';
import { useAuth } from '../context/AuthContext';
import { watchMyBills, setBillStatus, deletePeriod, latestPeriod } from '../data/api';

function formatDate(ts) {
  if (!ts?.toDate) return '';
  const d = ts.toDate();
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function BillDetailsScreen({ route, navigation }) {
  const { profile } = useAuth();
  const { billId, justSaved } = route.params;
  const [bills, setBills] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusSaving, setStatusSaving] = useState(null); // 'paid' | 'unpaid' while saving
  const [statusMsg, setStatusMsg] = useState(null); // { tone, text }
  const isOwner = profile.role !== 'tenant';

  // Live: the screen updates as soon as the Firestore bill changes, for landlord and tenant.
  useEffect(
    () => watchMyBills(profile, (list) => { setBills(list); setError(''); }, (e) => setError(e.message)),
    [profile.id, profile.role, profile.landlordUid, profile.roomId], // eslint-disable-line react-hooks/exhaustive-deps
  );

  if (error) return <Screen><Banner tone="danger">{error}</Banner></Screen>;
  if (!bills) return <Loading />;
  const bill = bills.find((b) => b.id === billId);
  if (!bill) return <Screen><Banner tone="warning">This bill no longer exists.</Banner></Screen>;

  const isLatest = latestPeriod(bills) === bill.periodKey;
  const roomBills = bill.kind === 'main' ? bills.filter((b) => b.periodKey === bill.periodKey && b.kind === 'room') : [];

  // Waits for Firestore to confirm, so the landlord only sees PAID once it is really saved.
  const toggleStatus = async (status) => {
    if (status === (bill.status || 'unpaid') || statusSaving) return;
    setStatusSaving(status);
    setStatusMsg(null);
    try {
      await setBillStatus(profile.id, bill.id, status);
      setStatusMsg({
        tone: 'success',
        text: status === 'paid'
          ? (bill.kind === 'room' ? 'Marked as paid. The tenant sees this right away.' : 'Marked as paid.')
          : 'Marked as unpaid.',
      });
    } catch (e) {
      setStatusMsg({
        tone: 'danger',
        text: e.code === 'permission-denied' ? 'You do not have permission to change this bill.' : `Could not save: ${e.message}`,
      });
    }
    setStatusSaving(null);
  };
  const shownStatus = statusSaving || bill.status || 'unpaid';

  const edit = () => {
    navigation.navigate(profile.role === 'landlord' ? 'BatchReading' : 'NewReading', { periodKey: bill.periodKey });
  };

  const remove = () => {
    Alert.alert(
      `Delete ${bill.periodLabel}?`,
      profile.role === 'landlord' ? 'This deletes the main bill and every room bill for this period.' : 'This deletes the bill and its readings.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await deletePeriod(profile.id, bill.periodKey);
              navigation.goBack();
            } catch (e) {
              setError(e.message);
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  return (
    <Screen>
      {justSaved ? <Banner tone="success">Bill saved.</Banner> : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <Title>{bill.periodLabel}</Title>
        <Row>
          {bill.isEstimate ? <Tag tone="estimate">Estimated</Tag> : null}
          <Tag tone={bill.status === 'paid' ? 'paid' : 'unpaid'}>{bill.status === 'paid' ? 'Paid' : 'Unpaid'}</Tag>
        </Row>
      </Row>
      <Subtitle>
        {bill.kind === 'room' ? `${bill.roomName}${bill.tenantName ? ' · ' + bill.tenantName : ''}` : bill.kind === 'main' ? 'Main meter' : 'Household'}
        {bill.createdAt ? ` · saved ${formatDate(bill.createdAt)}` : ''}
      </Subtitle>
      <BillBreakdown bill={bill} />
      {bill.kind === 'main' ? <LandlordExtras mainBill={bill} roomBills={roomBills} /> : null}
      {isOwner ? (
        <Card>
          <Muted style={{ marginBottom: 6 }}>
            {bill.kind === 'room' ? `Payment status for ${bill.tenantName || bill.roomName}` : 'Payment status'}
            {statusSaving ? ' · saving…' : ''}
          </Muted>
          <Segmented
            options={[{ value: 'unpaid', label: 'Unpaid' }, { value: 'paid', label: 'Paid' }]}
            value={shownStatus}
            onChange={toggleStatus}
            style={{ marginBottom: 0 }}
          />
          {bill.status === 'paid' && bill.paidAt ? <Muted style={{ marginTop: 6, fontSize: 12 }}>Paid on {formatDate(bill.paidAt)}</Muted> : null}
          {bill.kind === 'main' ? (
            <Muted style={{ marginTop: 6, fontSize: 12 }}>
              This is the property’s main-meter bill. To mark a tenant as paid, open that room’s bill from Home or History.
            </Muted>
          ) : null}
        </Card>
      ) : (
        <Card>
          <Muted>Payment status</Muted>
          <Text style={{ fontWeight: '700', fontSize: 16, color: bill.status === 'paid' ? colors.success : colors.warning, marginTop: 2 }}>
            {bill.status === 'paid' ? `Paid${bill.paidAt ? ' on ' + formatDate(bill.paidAt) : ''}` : 'Not paid yet'}
          </Text>
          <Muted style={{ fontSize: 12, marginTop: 4 }}>Your landlord updates this when they receive your payment.</Muted>
        </Card>
      )}
      {statusMsg ? <Banner tone={statusMsg.tone}>{statusMsg.text}</Banner> : null}
      {isOwner && isLatest && bill.kind !== 'room' ? (
        <>
          <Button title="Edit readings" variant="secondary" onPress={edit} />
          <Button title="Delete this period" variant="danger" onPress={remove} loading={busy} />
        </>
      ) : null}
      {isOwner && !isLatest ? <Muted>Older bills are locked so your history stays consistent. Only the latest period can be edited or deleted.</Muted> : null}
    </Screen>
  );
}