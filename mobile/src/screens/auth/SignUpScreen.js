import React, { useState } from 'react';
import { View } from 'react-native';
import { Screen, Title, Subtitle, Field, Button, Banner, Segmented, Muted, Brand, Card, colors, Text } from '../../components/ui';
import { signUp } from '../../data/api';
import { authMessage } from './authErrors';

const ROLES = [
  { value: 'household', label: 'Household' },
  { value: 'landlord', label: 'Landlord' },
  { value: 'tenant', label: "I'm a tenant" },
];

const ROLE_HELP = {
  household: 'One electricity meter and one water meter for your home.',
  landlord: 'A boarding house with a main meter and rooms that are sub-metered or share the main bill.',
  tenant: "View your room's bills. You will need the 6-character join code from your landlord.",
};

export default function SignUpScreen({ navigation }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', role: 'household' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Enter your name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = 'Enter a valid email.';
    if (form.password.length < 6) e.password = 'At least 6 characters.';
    if (form.confirm !== form.password) e.confirm = 'Passwords do not match.';
    setErrors(e);
    setError('');
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await signUp(form);
    } catch (err) {
      setError(authMessage(err));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginVertical: 12 }}><Brand size="sm" /></View>
      <Card strong style={{ padding: 20 }}>
      <Title>Create your account</Title>
      <Subtitle>Choose the account type that fits you.</Subtitle>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Text style={{ fontWeight: '600', marginBottom: 7, fontSize: 13, color: colors.muted }}>Account type</Text>
      <Segmented options={ROLES} value={form.role} onChange={set('role')} style={{ marginBottom: 4 }} />
      <Muted style={{ marginBottom: 14 }}>{ROLE_HELP[form.role]}</Muted>
      <Field label="Full name" value={form.name} onChangeText={set('name')} error={errors.name} placeholder="Juan Dela Cruz" />
      <Field label="Email" value={form.email} onChangeText={set('email')} error={errors.email} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" />
      <Field label="Password" value={form.password} onChangeText={set('password')} error={errors.password} secureTextEntry placeholder="At least 6 characters" />
      <Field label="Confirm password" value={form.confirm} onChangeText={set('confirm')} error={errors.confirm} secureTextEntry />
      <Button title="Sign up" onPress={submit} loading={busy} />
      </Card>
      <Button title="Already have an account? Log in" variant="ghost" onPress={() => navigation.replace('Login')} />
    </Screen>
  );
}
