import React from 'react';
import { View } from 'react-native';
import { Card, Field, Checkbox, Button, Row, Muted, Tag, UtilityIcon, colors, Text } from './ui';
import {
  parseReading, computeConsumption, estimateUnits, isUnusualUsage, formatNumber,
  formatPeso, utilityCharge, centsToPesos, UNIT,
} from '../lib/billing';

/** Empty form state for one meter. previous is pre-filled from the last bill. */
export function emptyMeter(lastBillUtility) {
  return {
    previous: lastBillUtility && lastBillUtility.current !== undefined ? String(lastBillUtility.current) : '',
    current: '',
    meterReset: false,
    newStart: '0',
    isEstimate: false,
    // After an estimated bill the next actual reading may be lower: that is the correction.
    allowNegative: !!(lastBillUtility && lastBillUtility.isEstimate),
  };
}

/** Converts the text form state into the numbers billing.js expects. */
export function toConsumptionInput(m) {
  return {
    previous: parseReading(m.previous),
    current: parseReading(m.current),
    meterReset: m.meterReset,
    newStart: parseReading(m.newStart) ?? 0,
    isEstimate: m.isEstimate,
    allowNegative: m.allowNegative,
  };
}

/**
 * One meter's reading form: previous, current, meter reset, estimate, and a live
 * preview of consumption and amount.
 */
export default function MeterInput({
  utility, title, value, onChange, previousLocked, history = [], error, rate, fixed = 0, showAmount = true,
}) {
  const unit = UNIT[utility];
  const accent = utility === 'electricity' ? colors.electricity : colors.water;
  const set = (patch) => onChange({ ...value, ...patch });
  const input = toConsumptionInput(value);
  const preview = input.current !== null ? computeConsumption(input) : null;
  const avg = estimateUnits(history);
  const canEstimate = avg !== null && input.previous !== null && !value.meterReset;
  const unusual = preview && preview.units !== undefined && isUnusualUsage(preview.units, history);
  const typedBad = value.current !== '' && input.current === null;

  const estimate = () => {
    const est = Math.round((input.previous + avg) * 100) / 100;
    set({ current: String(est), isEstimate: true });
  };

  return (
    <Card accent={accent}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <Row style={{ flex: 1 }}>
          <UtilityIcon utility={utility} boxed />
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, marginLeft: 10, flex: 1 }}>{title}</Text>
        </Row>
        {value.isEstimate ? <Tag tone="estimate">Estimated</Tag> : null}
      </Row>
      <Row style={{ gap: 10, alignItems: 'flex-start' }}>
        <Field
          style={{ flex: 1 }}
          label={value.meterReset ? 'New meter start' : 'Previous'}
          value={value.meterReset ? value.newStart : value.previous}
          onChangeText={(t) => set(value.meterReset ? { newStart: t } : { previous: t })}
          editable={value.meterReset || !previousLocked}
          keyboardType="decimal-pad"
          placeholder="0"
          hint={!value.meterReset && previousLocked ? 'From last bill' : undefined}
        />
        <Field
          style={{ flex: 1 }}
          label={`Current (${unit})`}
          value={value.current}
          onChangeText={(t) => set({ current: t, isEstimate: false })}
          keyboardType="decimal-pad"
          placeholder="0"
          error={typedBad ? 'Numbers only, up to 2 decimals' : undefined}
        />
      </Row>
      <Checkbox
        label="Meter was reset or replaced"
        value={value.meterReset}
        onChange={(v) => set({ meterReset: v, isEstimate: false })}
      />
      {canEstimate ? (
        <Button
          small
          variant="secondary"
          title={`Estimate (avg ${formatNumber(avg)} ${unit} of last ${Math.min(history.length, 3)})`}
          onPress={estimate}
        />
      ) : null}
      {value.allowNegative && !value.meterReset ? (
        <Muted style={{ marginTop: 6 }}>Last bill was estimated, so this reading also corrects any over- or under-estimate.</Muted>
      ) : null}
      {error ? <Text style={{ color: colors.danger, marginTop: 6 }}>{error}</Text> : null}
      {preview && preview.error && !error ? <Text style={{ color: colors.danger, marginTop: 6 }}>{preview.error}</Text> : null}
      {preview && preview.units !== undefined ? (
        <View style={{ marginTop: 8, padding: 12, backgroundColor: utility === 'electricity' ? colors.electricityLight : colors.waterLight, borderRadius: 12 }}>
          <Text style={{ color: colors.text }}>
            Used: <Text style={{ fontWeight: '700' }}>{formatNumber(preview.units)} {unit}</Text>
            {showAmount && rate !== undefined
              ? `  ·  ${formatPeso(centsToPesos(utilityCharge(preview.units, rate, fixed).amountCents))}`
              : ''}
          </Text>
          {unusual ? (
            <Text style={{ color: colors.warning, marginTop: 4 }}>
              ⚠ This is more than 3× your recent average. Please double-check the reading.
            </Text>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}
