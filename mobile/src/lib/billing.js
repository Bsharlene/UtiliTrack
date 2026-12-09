// UtiliTrack billing math.
// All money is computed in whole centavos and all readings in hundredths of a
// unit, so there are no floating point surprises such as ₱2,759.9999.
// This file has no React or Firebase imports, so it can be unit tested with Node.

export const UTILITIES = ['electricity', 'water'];
export const UNIT = { electricity: 'kWh', water: 'm³' };
export const UNIT_FIELD = { electricity: 'kwh', water: 'm3' };

// ---------- number helpers ----------

export const toHundredths = (n) => Math.round(Number(n) * 100);
export const toCents = (pesos) => Math.round(Number(pesos || 0) * 100);
export const centsToPesos = (cents) => Math.round(cents) / 100;
export const round1 = (n) => Math.round(n * 10) / 10;
export const round2 = (n) => Math.round(n * 100) / 100;

function groupThousands(intString) {
  return intString.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 2800 -> "₱2,800.00", -12.5 -> "-₱12.50" */
export function formatPeso(pesos) {
  const cents = Math.round(Number(pesos || 0) * 100);
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const whole = groupThousands(String(Math.floor(abs / 100)));
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}₱${whole}.${frac}`;
}

/** 12450 -> "12,450", 18.5 -> "18.5" */
export function formatNumber(n, maxDecimals = 2) {
  const value = round2(Number(n || 0));
  const sign = value < 0 ? '-' : '';
  const [whole, frac] = Math.abs(value).toFixed(maxDecimals).split('.');
  const trimmed = (frac || '').replace(/0+$/, '');
  return `${sign}${groupThousands(whole)}${trimmed ? '.' + trimmed : ''}`;
}

export function formatUnits(n, utility) {
  return `${formatNumber(n)} ${UNIT[utility]}`;
}

/**
 * Parses a meter reading typed by the user. Accepts up to 2 decimals.
 * Returns a number, or null when the text is empty or invalid.
 */
export function parseReading(text) {
  if (text === null || text === undefined) return null;
  const s = String(text).trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Number(s);
}

/** Parses a rate or fixed charge (pesos, up to 4 decimals for rates). */
export function parseMoney(text, maxDecimals = 4) {
  if (text === null || text === undefined || String(text).trim() === '') return null;
  const s = String(text).trim().replace(/,/g, '');
  const re = new RegExp(`^\\d+(\\.\\d{1,${maxDecimals}})?$`);
  if (!re.test(s)) return null;
  return Number(s);
}

// ---------- consumption ----------

/**
 * Consumption = current - previous (or current - newStart after a meter reset).
 * allowNegative is used right after an estimated bill: a negative result is a
 * correction for units that were over-estimated last cycle.
 * Returns { units } or { error }.
 */
export function computeConsumption({
  previous,
  current,
  meterReset = false,
  newStart = 0,
  allowNegative = false,
}) {
  const cur = Number(current);
  if (current === null || current === undefined || current === '' || Number.isNaN(cur)) {
    return { error: 'Enter the current reading.' };
  }
  if (meterReset) {
    const start = Number(newStart || 0);
    if (Number.isNaN(start)) return { error: 'Enter the new meter starting reading.' };
    if (cur < start) {
      return { error: 'Current reading cannot be lower than the new meter starting reading.' };
    }
    return { units: (toHundredths(cur) - toHundredths(start)) / 100 };
  }
  const prev = Number(previous);
  if (previous === null || previous === undefined || previous === '' || Number.isNaN(prev)) {
    return { error: 'Enter the previous reading.' };
  }
  if (cur < prev && !allowNegative) {
    return {
      error: `Current reading must be greater than or equal to the previous reading (${formatNumber(prev)}). Tick "Meter was reset or replaced" if the meter changed.`,
    };
  }
  return { units: (toHundredths(cur) - toHundredths(prev)) / 100 };
}

/** Energy cost in centavos for a number of units at a flat rate. */
export function energyCents(units, rate) {
  return Math.round(toHundredths(units) * Number(rate || 0));
}

/** Cost for one utility: units x rate + fixed charge. */
export function utilityCharge(units, rate, fixed = 0) {
  const e = energyCents(units, rate);
  const f = toCents(fixed);
  return { energyCents: e, fixedCents: f, amountCents: e + f };
}

/**
 * Average consumption of the last 3 bills (fewer if fewer exist).
 * pastUnits is newest first. Returns null when there is no history.
 */
export function estimateUnits(pastUnits) {
  const list = (pastUnits || []).filter((u) => typeof u === 'number' && !Number.isNaN(u)).slice(0, 3);
  if (list.length === 0) return null;
  const sum = list.reduce((a, b) => a + toHundredths(b), 0);
  return Math.round(sum / list.length) / 100;
}

/** True when usage is more than 3x the recent average (warning only). */
export function isUnusualUsage(units, pastUnits) {
  const avg = estimateUnits(pastUnits);
  return avg !== null && avg > 0 && units > avg * 3;
}

// ---------- household bill ----------

/**
 * rates: { electricityPerKwh, waterPerCubicM, electricityFixed, waterFixed }
 * electricity / water: { previous, current, meterReset, newStart, isEstimate, allowNegative }
 * Returns { errors, bill } where bill is null if any utility has an error.
 */
export function computeHouseholdBill({ electricity, water, rates }) {
  const errors = {};
  const out = {};
  let totalCents = 0;
  const inputs = { electricity, water };
  for (const utility of UTILITIES) {
    const input = inputs[utility];
    const res = computeConsumption(input);
    if (res.error) {
      errors[utility] = res.error;
      continue;
    }
    const rate = utility === 'electricity' ? rates.electricityPerKwh : rates.waterPerCubicM;
    const fixed = utility === 'electricity' ? rates.electricityFixed : rates.waterFixed;
    const c = utilityCharge(res.units, rate, fixed);
    totalCents += c.amountCents;
    out[utility] = {
      previous: input.meterReset ? Number(input.newStart || 0) : Number(input.previous),
      current: Number(input.current),
      [UNIT_FIELD[utility]]: res.units,
      rate: Number(rate || 0),
      energy: centsToPesos(c.energyCents),
      fixed: centsToPesos(c.fixedCents),
      amount: centsToPesos(c.amountCents),
      isEstimate: !!input.isEstimate,
      meterReset: !!input.meterReset,
    };
  }
  if (Object.keys(errors).length) return { errors, bill: null };
  return {
    errors,
    bill: {
      meterId: 'main',
      roomId: null,
      kind: 'household',
      electricity: out.electricity,
      water: out.water,
      total: centsToPesos(totalCents),
      isEstimate: out.electricity.isEstimate || out.water.isEstimate,
    },
  };
}

// ---------- boarding house split ----------

/**
 * Splits an integer total by weights. Each share is rounded and the leftover
 * goes to the last item, so the shares always add up to the total exactly.
 */
export function allocate(total, weights) {
  const W = weights.reduce((a, b) => a + b, 0);
  if (weights.length === 0) return [];
  if (W === 0) return weights.map((_, i) => (i === weights.length - 1 ? total : 0));
  const shares = [];
  let used = 0;
  weights.forEach((w, i) => {
    if (i === weights.length - 1) {
      shares.push(total - used);
    } else {
      const s = Math.round((total * w) / W);
      shares.push(s);
      used += s;
    }
  });
  return shares;
}

export const SPLIT_METHODS = {
  equal: 'Equal per room',
  occupant: 'Per occupant',
  custom: 'Custom percentage',
};

/** Whether a room has its own sub-meter for this utility. */
export function isSubmetered(room, utility) {
  if (room.meterType !== 'submetered') return false;
  return utility === 'electricity' ? !!room.hasElectricSubmeter : !!room.hasWaterSubmeter;
}

/**
 * Splits one utility's main bill across rooms.
 * rooms: [{ id, name, occupants, customPercent, submetered, units }]
 *   (units only for submetered rooms)
 * fixedChargeMode: 'split' (equal across all active rooms) or 'landlord'.
 */
export function splitUtility({ mainUnits, rate, fixed = 0, rooms, splitMethod = 'equal', fixedChargeMode = 'split' }) {
  const mainH = toHundredths(mainUnits);
  const sub = rooms.filter((r) => r.submetered);
  const shared = rooms.filter((r) => !r.submetered);
  const sumSubH = sub.reduce((a, r) => a + toHundredths(r.units || 0), 0);
  if (sumSubH > mainH) {
    return {
      error: `Sub-meter usage (${formatNumber(sumSubH / 100)}) is larger than the main meter usage (${formatNumber(mainH / 100)}). Please recheck the readings.`,
    };
  }

  let weights = [];
  if (shared.length) {
    if (splitMethod === 'occupant') {
      weights = shared.map((r) => Math.max(0, Number(r.occupants || 0)));
      if (weights.reduce((a, b) => a + b, 0) === 0) {
        return { error: 'Shared rooms need at least one occupant for the per-occupant split.' };
      }
    } else if (splitMethod === 'custom') {
      weights = shared.map((r) => toHundredths(r.customPercent || 0));
      const total = weights.reduce((a, b) => a + b, 0);
      if (total !== 10000) {
        return { error: `Custom percentages of shared rooms must add up to 100% (now ${formatNumber(total / 100)}%).` };
      }
    } else {
      weights = shared.map(() => 1);
    }
  }

  const mainEnergy = Math.round(mainH * Number(rate || 0));
  const mainFixed = toCents(fixed);
  const result = new Map();

  let subEnergyTotal = 0;
  sub.forEach((r) => {
    const units = toHundredths(r.units || 0) / 100;
    const e = energyCents(units, rate);
    subEnergyTotal += e;
    result.set(r.id, { id: r.id, name: r.name, type: 'submetered', units, energyCents: e, fixedCents: 0 });
  });

  const commonH = mainH - sumSubH;
  const commonEnergy = mainEnergy - subEnergyTotal;
  let unbilledH = 0;
  let unbilledCents = 0;
  if (shared.length) {
    const unitShares = allocate(commonH, weights);
    const centShares = allocate(commonEnergy, weights);
    shared.forEach((r, i) => {
      result.set(r.id, {
        id: r.id,
        name: r.name,
        type: 'shared',
        units: unitShares[i] / 100,
        energyCents: centShares[i],
        fixedCents: 0,
        weight: weights[i],
      });
    });
  } else {
    unbilledH = commonH;
    unbilledCents = commonEnergy;
  }

  let landlordFixedCents = 0;
  if (fixedChargeMode === 'split' && rooms.length) {
    const fixedShares = allocate(mainFixed, rooms.map(() => 1));
    rooms.forEach((r, i) => {
      result.get(r.id).fixedCents = fixedShares[i];
    });
  } else {
    landlordFixedCents = mainFixed;
  }

  const roomResults = rooms.map((r) => {
    const x = result.get(r.id);
    return { ...x, amountCents: x.energyCents + x.fixedCents };
  });

  return {
    mainUnits: mainH / 100,
    mainEnergyCents: mainEnergy,
    mainFixedCents: mainFixed,
    mainCents: mainEnergy + mainFixed,
    commonUnits: commonH / 100,
    rooms: roomResults,
    unbilledUnits: unbilledH / 100,
    unbilledCents,
    landlordFixedCents,
  };
}

/**
 * Builds every bill for one boarding house period.
 * readings: {
 *   electricity: { main: consumptionInput, rooms: { [roomId]: consumptionInput } },
 *   water:       { main: consumptionInput, rooms: { [roomId]: consumptionInput } },
 * }
 * rooms: active room documents ({ id, name, occupants, meterType, hasElectricSubmeter,
 *        hasWaterSubmeter, customPercent })
 * Returns { errors, mainBill, roomBills } (bills null on error). errors keys look like
 * "electricity.main", "water.<roomId>" or "electricity" (split errors).
 */
export function computeBoardingHouseBills({ readings, rooms, rates, splitMethod = 'equal', fixedChargeMode = 'split' }) {
  const errors = {};
  const consumption = { electricity: {}, water: {} };

  for (const utility of UTILITIES) {
    const main = computeConsumption(readings[utility].main);
    if (main.error) errors[`${utility}.main`] = main.error;
    else consumption[utility].main = main.units;
    for (const room of rooms) {
      if (!isSubmetered(room, utility)) continue;
      const input = (readings[utility].rooms || {})[room.id] || {};
      const res = computeConsumption(input);
      if (res.error) errors[`${utility}.${room.id}`] = res.error;
      else consumption[utility][room.id] = res.units;
    }
  }
  if (Object.keys(errors).length) return { errors, mainBill: null, roomBills: null };

  const splits = {};
  for (const utility of UTILITIES) {
    const rate = utility === 'electricity' ? rates.electricityPerKwh : rates.waterPerCubicM;
    const fixed = utility === 'electricity' ? rates.electricityFixed : rates.waterFixed;
    const split = splitUtility({
      mainUnits: consumption[utility].main,
      rate,
      fixed,
      splitMethod,
      fixedChargeMode,
      rooms: rooms.map((r) => ({
        id: r.id,
        name: r.name,
        occupants: r.occupants,
        customPercent: r.customPercent,
        submetered: isSubmetered(r, utility),
        units: consumption[utility][r.id],
      })),
    });
    if (split.error) errors[utility] = split.error;
    splits[utility] = { ...split, rate: Number(rate || 0), fixed: Number(fixed || 0) };
  }
  if (Object.keys(errors).length) return { errors, mainBill: null, roomBills: null };

  const meterInfo = (utility, input) => ({
    previous: input.meterReset ? Number(input.newStart || 0) : Number(input.previous),
    current: Number(input.current),
    isEstimate: !!input.isEstimate,
    meterReset: !!input.meterReset,
  });

  const mainBill = {
    meterId: 'main',
    roomId: null,
    kind: 'main',
    splitMethod,
    fixedChargeMode,
    isEstimate: false,
    unbilledCommon: {},
    landlordFixed: {},
  };
  let mainTotal = 0;
  for (const utility of UTILITIES) {
    const s = splits[utility];
    const input = readings[utility].main;
    mainBill[utility] = {
      ...meterInfo(utility, input),
      [UNIT_FIELD[utility]]: s.mainUnits,
      rate: s.rate,
      energy: centsToPesos(s.mainEnergyCents),
      fixed: centsToPesos(s.mainFixedCents),
      amount: centsToPesos(s.mainCents),
    };
    mainBill.isEstimate = mainBill.isEstimate || !!input.isEstimate;
    mainBill.unbilledCommon[UNIT_FIELD[utility]] = s.unbilledUnits;
    mainBill.unbilledCommon[`${utility}Amount`] = centsToPesos(s.unbilledCents);
    mainBill.landlordFixed[utility] = centsToPesos(s.landlordFixedCents);
    mainTotal += s.mainCents;
  }
  mainBill.total = centsToPesos(mainTotal);

  const roomBills = rooms.map((room, idx) => {
    const bill = {
      meterId: room.id,
      roomId: room.id,
      roomName: room.name,
      tenantName: room.tenantName || '',
      kind: 'room',
      splitMethod,
      isEstimate: false,
    };
    let totalCents = 0;
    for (const utility of UTILITIES) {
      const s = splits[utility];
      const r = s.rooms[idx];
      const entry = {
        type: r.type,
        [UNIT_FIELD[utility]]: r.units,
        rate: s.rate,
        energy: centsToPesos(r.energyCents),
        fixed: centsToPesos(r.fixedCents),
        amount: centsToPesos(r.amountCents),
      };
      if (r.type === 'submetered') {
        const input = readings[utility].rooms[room.id];
        Object.assign(entry, meterInfo(utility, input));
        bill.isEstimate = bill.isEstimate || !!input.isEstimate;
      } else {
        entry.shareOf = `${SPLIT_METHODS[splitMethod]} of ${formatNumber(s.commonUnits)} ${UNIT[utility]} common usage`;
      }
      bill[utility] = entry;
      totalCents += r.amountCents;
    }
    bill.total = centsToPesos(totalCents);
    return bill;
  });

  return { errors, mainBill, roomBills };
}

/** Checks that room bills + unbilled common + landlord-kept fixed equal the main bill. */
export function checkBoardingHouseTotals(mainBill, roomBills) {
  const roomsCents = roomBills.reduce((a, b) => a + toCents(b.total), 0);
  const unbilled = toCents(mainBill.unbilledCommon?.electricityAmount) + toCents(mainBill.unbilledCommon?.waterAmount);
  const kept = toCents(mainBill.landlordFixed?.electricity) + toCents(mainBill.landlordFixed?.water);
  return {
    roomsTotal: centsToPesos(roomsCents),
    unbilled: centsToPesos(unbilled),
    landlordKept: centsToPesos(kept),
    balanced: roomsCents + unbilled + kept === toCents(mainBill.total),
  };
}

// ---------- cycle comparison and summary ----------

/** { diff, pct (null when no previous or previous is 0), direction } */
export function compare(previous, current) {
  if (previous === null || previous === undefined) {
    return { diff: null, pct: null, direction: 'none' };
  }
  const diff = round2(Number(current || 0) - Number(previous));
  const pct = Number(previous) === 0 ? null : round1((diff / Number(previous)) * 100);
  const direction = diff > 0 ? 'up' : diff < 0 ? 'down' : 'same';
  return { diff, pct, direction };
}

export function formatPct(pct) {
  if (pct === null || pct === undefined) return '';
  return `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`;
}

/** Numbers that the cycle summary shows for one bill (household, main, or room bill). */
export function billTotals(bill) {
  if (!bill) return null;
  const e = bill.electricity || {};
  const w = bill.water || {};
  return {
    kwh: Number(e.kwh || 0),
    m3: Number(w.m3 || 0),
    electricityCost: Number(e.amount || 0),
    waterCost: Number(w.amount || 0),
    fixedTotal: round2(Number(e.fixed || 0) + Number(w.fixed || 0)),
    grandTotal: Number(bill.total || 0),
  };
}

/**
 * Builds the billing cycle summary for a period.
 * bill: this period's main (or household, or tenant room) bill.
 * previousBill: the same meter's bill for the previous cycle, or null.
 * roomBills / previousRoomBills: landlord only.
 */
export function buildSummary({ bill, previousBill = null, roomBills = [], previousRoomBills = [] }) {
  const now = billTotals(bill);
  const before = billTotals(previousBill);
  const change = {};
  for (const key of ['kwh', 'm3', 'electricityCost', 'waterCost', 'grandTotal']) {
    change[key] = compare(before ? before[key] : null, now[key]);
  }
  const prevByRoom = new Map(previousRoomBills.map((b) => [b.roomId, b]));
  const roomBreakdown = roomBills.map((rb) => {
    const p = prevByRoom.get(rb.roomId);
    return {
      roomId: rb.roomId,
      roomName: rb.roomName,
      kwh: Number(rb.electricity?.kwh || 0),
      m3: Number(rb.water?.m3 || 0),
      total: Number(rb.total || 0),
      change: compare(p ? Number(p.total) : null, Number(rb.total || 0)),
    };
  });
  return {
    periodKey: bill.periodKey,
    periodLabel: bill.periodLabel,
    ...now,
    previousPeriodKey: previousBill ? previousBill.periodKey : null,
    change,
    roomBreakdown,
    unbilledCommon: bill.unbilledCommon || null,
    isEstimate: !!bill.isEstimate,
  };
}
