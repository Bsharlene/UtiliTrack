import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Screen, Card, Button, Banner, Muted, Loading, Title, Field, Row, Tag, SectionTitle, colors, Text } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { getRooms, createJoinCode, getJoinCodeInfo, JOIN_CODE_DAYS } from '../data/api';
import { normalizeJoinCode, isValidNewJoinCode } from '../lib/periods';

function formatDate(ts) {
  if (!ts?.toDate) return '';
  return ts.toDate().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function InviteTenantScreen({ route }) {
  const { profile } = useAuth();
  const { roomId } = route.params;
  const [room, setRoom] = useState(null);
  const [codeInfo, setCodeInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [custom, setCustom] = useState('');
  const [customError, setCustomError] = useState('');

  const load = useCallback(async () => {
    const list = await getRooms(profile.id, { activeOnly: false });
    const r = list.find((x) => x.id === roomId) || null;
    setRoom(r);
    setCodeInfo(r?.joinCode ? await getJoinCodeInfo(r.joinCode).catch(() => null) : null);
  }, [profile.id, roomId]);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  if (!room) return error ? <Screen><Banner tone="danger">{error}</Banner></Screen> : <Loading />;

  const expired = !!(codeInfo?.expiresAt?.toMillis && codeInfo.expiresAt.toMillis() < Date.now());
  const codeUsable = !!(room.joinCode && codeInfo && !expired && !room.tenantUid);

  const make = async (customCode) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { code, expiresAt } = await createJoinCode(profile.id, room, profile.name, customCode);
      setNotice(room.joinCode ? `New code ${code} is active. The old code no longer works.` : `Code ${code} is ready to share.`);
      setRoom({ ...room, joinCode: code });
      setCodeInfo({ expiresAt, roomName: room.name });
      setCustom('');
    } catch (e) {
      if (customCode) setCustomError(e.message); else setError(e.message);
    }
    setBusy(false);
  };

  const regenerate = () => {
    if (!room.joinCode) return make();
    return Alert.alert('Generate a new code?', 'The current code will stop working immediately. Tenants who already joined stay linked.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Generate', onPress: () => make() },
    ]);
  };

  const applyCustom = () => {
    const code = normalizeJoinCode(custom);
    if (!isValidNewJoinCode(code)) return setCustomError('Use exactly 4 letters or numbers, for example 4821 or RM12.');
    setCustomError('');
    return make(code);
  };

  const copy = async () => {
    await Clipboard.setStringAsync(room.joinCode);
    setNotice(`Code ${room.joinCode} copied.`);
  };

  const share = () => Share.share({
    message:
      `You're invited to ${room.name} on UtiliTrack (landlord: ${profile.name}).\n\n`
      + '1. Install UtiliTrack and sign up as "Tenant".\n'
      + `2. On the "Join your room" screen, enter this code: ${room.joinCode}\n\n`
      + (codeInfo?.expiresAt ? `The code works until ${formatDate(codeInfo.expiresAt)}.` : ''),
  });

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Title style={{ flex: 1 }}>{room.name}</Title>
        {room.tenantUid ? <Tag tone="paid">Tenant joined</Tag> : null}
      </Row>
      <Muted style={{ marginBottom: 12 }}>
        Your tenant signs up in UtiliTrack as “Tenant”, then types this code on the “Join your room” screen. They can then see this room’s bills, read only.
      </Muted>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="success">{notice}</Banner> : null}
      {room.tenantUid ? (
        <Banner tone="info">{room.tenantName || 'A tenant'} is linked to this room. A code cannot be used to join a room that already has a tenant.</Banner>
      ) : null}

      <Card strong style={{ alignItems: 'center', paddingVertical: 26 }}>
        {room.joinCode ? (
          <>
            <Muted>Join code</Muted>
            <Text selectable style={{ fontSize: 46, fontWeight: '800', letterSpacing: 10, color: colors.primary, marginTop: 6 }}>{room.joinCode}</Text>
            {!codeInfo ? <Tag tone="unpaid">No longer valid</Tag> : expired ? <Tag tone="unpaid">Expired</Tag> : null}
            {codeInfo?.expiresAt && !expired ? <Muted style={{ fontSize: 12, marginTop: 4 }}>Works until {formatDate(codeInfo.expiresAt)}</Muted> : null}
          </>
        ) : (
          <Muted>No join code yet.</Muted>
        )}
      </Card>

      {room.joinCode ? (
        <Row style={{ gap: 10 }}>
          <Button title="Copy code" icon="copy-outline" variant="secondary" onPress={copy} style={{ flex: 1 }} disabled={!codeUsable} />
          <Button title="Share code" icon="share-social-outline" variant="secondary" onPress={share} style={{ flex: 1 }} disabled={!codeUsable} />
        </Row>
      ) : null}
      <Button
        icon="refresh-outline"
        title={room.joinCode ? 'Generate a new code' : 'Generate join code'}
        onPress={regenerate}
        loading={busy}
      />

      <SectionTitle>Or choose your own code</SectionTitle>
      <Card>
        <Field
          label="Your code (4 letters or numbers)"
          value={custom}
          onChangeText={(t) => { setCustom(normalizeJoinCode(t).slice(0, 4)); setCustomError(''); }}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={4}
          placeholder="e.g. 4821 or RM12"
          error={customError}
          returnKeyType="done"
          onSubmitEditing={applyCustom}
        />
        <Button title="Use this code" variant="secondary" onPress={applyCustom} loading={busy} disabled={custom.length !== 4} small />
        <View style={{ height: 4 }} />
        <Muted style={{ fontSize: 12 }}>
          Each code is unique across UtiliTrack. A code works for {JOIN_CODE_DAYS} days and only until a tenant joins. Making a new code turns the old one off.
        </Muted>
      </Card>
    </Screen>
  );
}