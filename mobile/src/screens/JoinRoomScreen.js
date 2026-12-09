import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { Screen, Title, Subtitle, Field, Button, Banner, Brand, Card, Muted, colors, Text } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { joinRoom, logOut } from '../data/api';
import { normalizeJoinCode, isValidJoinCodeInput } from '../lib/periods';

export default function JoinRoomScreen() {
  const { profile } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    const clean = normalizeJoinCode(code);
    if (!isValidJoinCodeInput(clean)) return setError('Enter the 4-character code from your landlord.');
    setBusy(true);
    try {
      const { roomName, landlordName } = await joinRoom(profile.id, clean);
      // The profile listener moves the tenant into the app; this confirms where they joined.
      Alert.alert('You’re in!', `You joined ${roomName || 'your room'}${landlordName ? ` (landlord: ${landlordName})` : ''}. Your room’s bills now appear on Home.`);
    } catch (e) {
      setError(e.code === 'permission-denied' ? 'That join code is not valid any more. Ask your landlord for a new one.' : e.message);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginVertical: 16 }}><Brand size="sm" /></View>
      <Card strong style={{ padding: 20 }}>
        <Title>Hi {profile.name?.split(' ')[0]}!</Title>
        <Subtitle>Type the 4-character join code your landlord sent you. It links your account to your room so you can see its bills.</Subtitle>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <Field
          label="Join code"
          value={code}
          onChangeText={(t) => setCode(normalizeJoinCode(t).slice(0, 6))}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={6}
          placeholder="e.g. K7QM"
          returnKeyType="go"
          onSubmitEditing={submit}
          style={{ marginBottom: 8 }}
          hint="Letters and numbers only. Capitals are added for you."
        />
        <Button title="Join room" icon="enter-outline" onPress={submit} loading={busy} />
      </Card>
      <Card>
        <Text style={{ fontWeight: '700', marginBottom: 4, color: colors.text }}>Where do I get the code?</Text>
        <Muted>Ask your landlord. In their UtiliTrack app they open Rooms, pick your room, then tap Invite tenant to copy or share the code with you.</Muted>
      </Card>
      <Button title="Log out" variant="ghost" onPress={logOut} />
    </Screen>
  );
}