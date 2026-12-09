import React, { useState } from 'react';
import { View } from 'react-native';
import { Screen, Title, Subtitle, Field, Button, Banner, Brand, Card } from '../../components/ui';
import { resetPassword } from '../../data/api';
import { authMessage } from './authErrors';

export default function ForgotPasswordScreen({ route, navigation }) {
  const [email, setEmail] = useState(route.params?.email || '');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim()) return setMsg({ tone: 'danger', text: 'Enter your email.' });
    setBusy(true);
    try {
      await resetPassword(email);
      setMsg({ tone: 'success', text: 'If an account exists for this email, a reset link is on its way. Check your inbox and spam folder.' });
    } catch (e) {
      setMsg({ tone: 'danger', text: authMessage(e) });
    }
    setBusy(false);
  };

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginVertical: 18 }}><Brand size="sm" /></View>
      <Card strong style={{ padding: 20 }}>
      <Title>Forgot your password?</Title>
      <Subtitle>We will email you a link to set a new one.</Subtitle>
      {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <Button title="Send reset link" onPress={submit} loading={busy} />
      </Card>
      <Button title="Back to log in" variant="ghost" onPress={() => navigation.navigate('Login')} />
    </Screen>
  );
}
