import React from 'react';
import { View } from 'react-native';
import { Screen, Button, Brand, Card, Row, UtilityIcon, Icon, colors, Text } from '../../components/ui';

function Feature({ icon, children }) {
  return (
    <Row style={{ marginBottom: 12 }}>
      {icon}
      <Text style={{ color: colors.text, marginLeft: 12, flex: 1 }}>{children}</Text>
    </Row>
  );
}

export default function WelcomeScreen({ navigation }) {
  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ minHeight: 640, justifyContent: 'center' }}>
        <View style={{ alignItems: 'center', marginBottom: 28 }}>
          <Brand size="lg" />
        </View>
        <Text style={{ fontSize: 15, color: colors.muted, textAlign: 'center', marginBottom: 24, lineHeight: 22 }}>
          Electricity and water utility billing, calculated from your meter readings and tracked every cycle.
        </Text>
        <Card>
          <Feature icon={<UtilityIcon utility="electricity" boxed />}>Accurate electricity bills from your kWh readings</Feature>
          <Feature icon={<UtilityIcon utility="water" boxed />}>Water usage in cubic meters, billed the same way</Feature>
          <Feature icon={<View style={{ width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.violetLight }}><Icon name="stats-chart" size={17} color={colors.violet} /></View>}>
            History, charts and cycle-to-cycle comparisons
          </Feature>
        </Card>
        <Button title="Log in" icon="log-in-outline" onPress={() => navigation.navigate('Login')} style={{ marginTop: 8 }} />
        <Button title="Create an account" variant="secondary" onPress={() => navigation.navigate('SignUp')} />
      </View>
    </Screen>
  );
}
