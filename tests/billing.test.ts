import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_PRICING_RULES, snapshotFromRules } from '../types/pricing';
import { durationFromRange, quoteStay } from '../utils/billing';
import { evaluateCharge } from '../utils/charge';
import { hkDateStartUnix } from '../utils/hk-time';

const pricing = snapshotFromRules(DEFAULT_PRICING_RULES);

const quoteMinutes = (minutes: number) => quoteStay(minutes, pricing);

describe('hour and day pass billing', () => {
  it('charges the minimum hour for an empty stay', () => {
    assert.deepEqual(
      { hours: quoteMinutes(0).billableHours, amount: quoteMinutes(0).amountCents, pass: quoteMinutes(0).passApplied },
      { hours: 1, amount: 3900, pass: 'hour' },
    );
  });

  it('drops seconds under a full minute', () => {
    const under = durationFromRange(0, 75 * 60 + 59);
    const exact = durationFromRange(0, 76 * 60);
    assert.equal(under.durationMinutes, 75);
    assert.equal(quoteStay(under.durationMinutes, pricing).amountCents, 3900);
    assert.equal(exact.durationMinutes, 76);
    assert.equal(quoteStay(exact.durationMinutes, pricing).amountCents, 7800);
  });

  const cases: [string, number, number, number, 'hour' | 'day'][] = [
    ['1 minute', 1, 1, 3900, 'hour'],
    ['15 minutes', 15, 1, 3900, 'hour'],
    ['16 minutes', 16, 1, 3900, 'hour'],
    ['1 hour', 60, 1, 3900, 'hour'],
    ['1 hour 15 minutes', 75, 1, 3900, 'hour'],
    ['1 hour 16 minutes', 76, 2, 7800, 'hour'],
    ['2 hours', 120, 2, 7800, 'hour'],
    ['2 hours 15 minutes', 135, 2, 7800, 'hour'],
    ['2 hours 16 minutes', 136, 3, 9800, 'day'],
    ['5 hours', 300, 5, 9800, 'day'],
    ['12 hours overnight', 720, 12, 9800, 'day'],
    ['48 hours', 2880, 48, 9800, 'day'],
  ];

  for (const [label, minutes, hours, amount, pass] of cases) {
    it(`${label} is ${hours} billable hours and HK$${amount / 100}`, () => {
      const quote = quoteMinutes(minutes);
      assert.equal(quote.billableHours, hours);
      assert.equal(quote.amountCents, amount);
      assert.equal(quote.passApplied, pass);
    });
  }

  it('keeps the hourly total when it does not exceed the day pass', () => {
    const quote = quoteStay(136, {
      ...pricing,
      switchToDayPassWhenCheaper: false,
    });
    assert.equal(quote.billableHours, 3);
    assert.equal(quote.amountCents, 11700);
    assert.equal(quote.passApplied, 'hour');
  });

  it('switches to a day pass from the prices in force, not a fixed clock time', () => {
    const quote = quoteStay(76, {
      ...pricing,
      hourPassPriceCents: 6000,
      dayPassPriceCents: 9800,
    });
    assert.equal(quote.amountCents, 9800);
    assert.equal(quote.passApplied, 'day');
  });
});

describe('checkout charge', () => {
  it('caps an overnight stay at one day pass', () => {
    const checkedInAt = hkDateStartUnix('2026-12-11') + 22 * 60 * 60;
    const checkedOutAt = hkDateStartUnix('2026-12-12') + 10 * 60 * 60;
    const charge = evaluateCharge({
      checkedInAt,
      checkedOutAt,
      pricing,
      monthPass: null,
      visitDatesThisWeek: [],
      manualSkip: null,
    });
    assert.equal(charge.durationMinutes, 12 * 60);
    assert.equal(charge.suggestedAmountCents, 9800);
    assert.equal(charge.amountDueCents, 9800);
    assert.equal(charge.passApplied, 'day');
    assert.equal(charge.pricingSnapshot.pricingVersion, 1);
    assert.equal(charge.pricingSnapshot.hourPassPriceCents, 3900);
  });

  it('uses a manual skip remark and keeps the usual amount as the suggestion', () => {
    const charge = evaluateCharge({
      checkedInAt: 0,
      checkedOutAt: 76 * 60,
      pricing,
      monthPass: null,
      visitDatesThisWeek: [],
      manualSkip: { enabled: true, remark: 'Guest was helping set up.' },
    });
    assert.equal(charge.chargeSkipped, true);
    assert.equal(charge.amountDueCents, 0);
    assert.equal(charge.suggestedAmountCents, 7800);
    assert.equal(charge.passApplied, 'manual_skip');
    assert.equal(charge.reason, 'Guest was helping set up.');
  });
});
