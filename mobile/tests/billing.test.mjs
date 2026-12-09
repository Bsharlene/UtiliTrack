// Run with: npm test   (uses Node's built-in test runner, no extra packages)
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHouseholdBill,
  computeBoardingHouseBills,
  checkBoardingHouseTotals,
  computeConsumption,
  splitUtility,
  compare,
  estimateUnits,
  formatPeso,
  buildSummary,
  allocate,
  isUnusualUsage,
} from '../src/lib/billing.js';
import { periodLabel, shiftPeriod, periodKeyForDate } from '../src/lib/periods.js';

const rates = { electricityPerKwh: 11.5, electricityFixed: 40, waterPerCubicM: 35, waterFixed: 0 };

test('household worked example returns ₱3,430.00', () => {
  const { bill, errors } = computeHouseholdBill({
    electricity: { previous: 12450, current: 12690 },
    water: { previous: 845, current: 863 },
    rates,
  });
  assert.deepEqual(errors, {});
  assert.equal(bill.electricity.kwh, 240);
  assert.equal(bill.electricity.amount, 2800);
  assert.equal(bill.water.m3, 18);
  assert.equal(bill.water.amount, 630);
  assert.equal(bill.total, 3430);
  assert.equal(formatPeso(bill.total), '₱3,430.00');
});

test('boarding house worked example returns ₱6,940.00 with matching room totals', () => {
  const rooms = [
    { id: 'A', name: 'Room A', occupants: 1, meterType: 'submetered', hasElectricSubmeter: true },
    { id: 'B', name: 'Room B', occupants: 1, meterType: 'submetered', hasElectricSubmeter: true },
    { id: 'C', name: 'Room C', occupants: 2, meterType: 'shared' },
    { id: 'D', name: 'Room D', occupants: 3, meterType: 'shared' },
  ];
  const { mainBill, roomBills, errors } = computeBoardingHouseBills({
    rooms,
    rates: { ...rates, waterPerCubicM: 0, waterFixed: 0 },
    splitMethod: 'equal',
    fixedChargeMode: 'split',
    readings: {
      electricity: {
        main: { previous: 1000, current: 1600 },
        rooms: { A: { previous: 0, current: 150 }, B: { previous: 0, current: 130 } },
      },
      water: { main: { previous: 0, current: 0 }, rooms: {} },
    },
  });
  assert.deepEqual(errors, {});
  assert.equal(mainBill.electricity.amount, 6940);
  const byId = Object.fromEntries(roomBills.map((b) => [b.roomId, b]));
  assert.equal(byId.A.electricity.amount, 1735);
  assert.equal(byId.B.electricity.amount, 1505);
  assert.equal(byId.C.electricity.amount, 1850);
  assert.equal(byId.D.electricity.amount, 1850);
  assert.equal(byId.C.electricity.kwh, 160);
  const check = checkBoardingHouseTotals(mainBill, roomBills);
  assert.equal(check.roomsTotal, 6940);
  assert.equal(check.balanced, true);
});

test('per-occupant and custom splits always balance to the centavo', () => {
  const rooms = [
    { id: 'x', name: 'X', submetered: false, occupants: 1, customPercent: 33.33 },
    { id: 'y', name: 'Y', submetered: false, occupants: 1, customPercent: 33.33 },
    { id: 'z', name: 'Z', submetered: false, occupants: 1, customPercent: 33.34 },
  ];
  for (const splitMethod of ['occupant', 'custom', 'equal']) {
    const s = splitUtility({ mainUnits: 100.01, rate: 11.37, fixed: 40, rooms, splitMethod });
    const sum = s.rooms.reduce((a, r) => a + r.amountCents, 0);
    assert.equal(sum, s.mainCents, splitMethod);
  }
});

test('custom percentages must total 100%', () => {
  const s = splitUtility({
    mainUnits: 100, rate: 10, rooms: [
      { id: 'x', submetered: false, customPercent: 50 },
      { id: 'y', submetered: false, customPercent: 40 },
    ], splitMethod: 'custom',
  });
  assert.match(s.error, /100%/);
});

test('sub-meters larger than the main meter block saving', () => {
  const s = splitUtility({ mainUnits: 100, rate: 10, rooms: [{ id: 'a', submetered: true, units: 120 }] });
  assert.match(s.error, /recheck/);
});

test('no shared rooms leaves unbilled common usage with the landlord', () => {
  const s = splitUtility({ mainUnits: 300, rate: 10, fixed: 0, rooms: [{ id: 'a', submetered: true, units: 200 }] });
  assert.equal(s.unbilledUnits, 100);
  assert.equal(s.unbilledCents, 100000);
});

test('current reading below previous is rejected unless meter reset is ticked', () => {
  assert.ok(computeConsumption({ previous: 500, current: 400 }).error);
  assert.equal(computeConsumption({ previous: 500, current: 40, meterReset: true, newStart: 0 }).units, 40);
});

test('first cycle shows no comparison; later cycles show % change', () => {
  assert.equal(compare(null, 240).pct, null);
  assert.equal(compare(0, 240).pct, null);
  const c = compare(220, 240);
  assert.equal(c.diff, 20);
  assert.equal(c.pct, 9.1);
  assert.equal(c.direction, 'up');
});

test('summary compares with the previous cycle', () => {
  const prev = { periodKey: '2026-11', electricity: { kwh: 220, amount: 2570, fixed: 40 }, water: { m3: 18, amount: 630, fixed: 0 }, total: 3200 };
  const now = { periodKey: '2026-12', electricity: { kwh: 240, amount: 2800, fixed: 40 }, water: { m3: 18, amount: 630, fixed: 0 }, total: 3430 };
  const s = buildSummary({ bill: now, previousBill: prev });
  assert.equal(s.change.kwh.pct, 9.1);
  assert.equal(s.change.m3.direction, 'same');
  assert.equal(s.fixedTotal, 40);
});

test('estimates average the last 3 bills, and floating point is safe', () => {
  assert.equal(estimateUnits([240, 220, 230, 999]), 230);
  assert.equal(estimateUnits([]), null);
  assert.equal(isUnusualUsage(800, [240, 220, 230]), true);
  assert.deepEqual(allocate(100, [1, 1, 1]), [33, 33, 34]);
  // 0.1 + 0.2 style trap
  const { bill } = computeHouseholdBill({
    electricity: { previous: 0.1, current: 0.3 },
    water: { previous: 0, current: 0 },
    rates: { electricityPerKwh: 13.7999, waterPerCubicM: 0 },
  });
  assert.equal(bill.electricity.amount, 2.76);
});

test('period helpers', () => {
  assert.equal(periodLabel('2026-12'), 'December 2026');
  assert.equal(shiftPeriod('2026-01', -1), '2025-12');
  assert.equal(periodKeyForDate(new Date(2026, 11, 10), 15), '2026-11');
  assert.equal(periodKeyForDate(new Date(2026, 0, 3), 15), '2025-12');
});
