import React from 'react';
import { View } from 'react-native';
import { Card, KV, Row, Tag, HeroCard, UtilityIcon, colors, Text } from './ui';
import { formatPeso, formatNumber, UNIT, UNIT_FIELD } from '../lib/billing';

function UtilityCard({ utility, data }) {
  if (!data) return null;
  const unit = UNIT[utility];
  const units = data[UNIT_FIELD[utility]];
  const accent = utility === 'electricity' ? colors.electricity : colors.water;
  const hasReading = data.current !== undefined;
  return (
    <Card accent={accent}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap' }}>
        <Row>
          <UtilityIcon utility={utility} boxed />
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text, marginLeft: 10 }}>
            {utility === 'electricity' ? 'Electricity' : 'Water'}
          </Text>
        </Row>
        <Row>
          {data.type === 'shared' ? <Tag tone="info">Shared</Tag> : null}
          {data.type === 'submetered' ? <Tag tone="info">Sub-metered</Tag> : null}
          {data.isEstimate ? <Tag tone="estimate">Estimated</Tag> : null}
          {data.meterReset ? <Tag>Meter reset</Tag> : null}
        </Row>
      </Row>
      {hasReading ? (
        <>
          <KV label={data.meterReset ? 'New meter start' : 'Previous reading'} value={`${formatNumber(data.previous)} ${unit}`} />
          <KV label="Current reading" value={`${formatNumber(data.current)} ${unit}`} />
        </>
      ) : null}
      {data.shareOf ? <KV label="Share" value={data.shareOf} /> : null}
      <KV label="Used" value={`${formatNumber(units)} ${unit}`} />
      <KV label={`Rate (per ${unit})`} value={formatPeso(data.rate)} />
      <KV label="Usage cost" value={formatPeso(data.energy)} />
      <KV label="Fixed charge" value={formatPeso(data.fixed)} />
      <KV label="Amount" value={formatPeso(data.amount)} bold />
    </Card>
  );
}

/** Full breakdown of a saved or draft bill. */
export default function BillBreakdown({ bill }) {
  return (
    <>
      <UtilityCard utility="electricity" data={bill.electricity} />
      <UtilityCard utility="water" data={bill.water} />
      <HeroCard>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Text style={{ color: colors.muted, fontSize: 13 }}>Total due</Text>
            <Text style={{ color: colors.text, fontSize: 13 }}>{bill.periodLabel || ''}</Text>
          </View>
          <Text heading style={{ color: colors.primary, fontSize: 28, fontWeight: '700' }}>{formatPeso(bill.total)}</Text>
        </Row>
      </HeroCard>
    </>
  );
}
