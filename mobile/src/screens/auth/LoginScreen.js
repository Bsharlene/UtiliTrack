import React, { useState } from 'react';
import { View } from 'react-native';
import { Screen, Title, Subtitle, Field, Button, Banner, Brand, Card } from '../../components/ui';
import { logIn } from '../../data/api';
import { authMessage } from './authErrors';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setBusy(true);
    try {
      await logIn(email, password);
      // The navigator switches to the app automatically once signed in.
    } catch (e) {
      setError(authMessage(e));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginVertical: 18 }}><Brand size="md" /></View>
      <Card strong style={{ padding: 20 }}>
        <Title>Welcome back</Title>
        <Subtitle>Log in to see your bills and usage.</Subtitle>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@example.com" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" placeholder="Your password" onSubmitEditing={submit} />
        <Button title="Log in" onPress={submit} loading={busy} />
        <Button title="Forgot password?" variant="ghost" small onPress={() => navigation.navigate('ForgotPassword', { email })} />
      </Card>
      <Button title="No account yet? Sign up" variant="ghost" onPress={() => navigation.replace('SignUp')} />
    </Screen>
  );
}
