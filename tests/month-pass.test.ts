import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_PRICING_RULES, snapshotFromRules } from '../types/pricing';
import { evaluateCharge } from '../utils/charge';
import { hkDateStartUnix } from '../utils/hk-time';
import { evaluateMonthPass } from '../utils/month-pass';

const pricing = snapshotFromRules(DEFAULT_PRICING_RULES);
const at = (isoDate: string, hour: number, minute = 0) => hkDateStartUnix(isoDate) + hour * 3600 + minute * 60;

describe('month pass', () => {
  it('is still valid on its end date', () => {
    const outcome = evaluateMonthPass({
      monthPass: { enabled: true, type: 'hotdesk_5', endDate: '2026-12-11' },
      checkInAt: at('2026-12-11', 18),
      visitDatesThisWeek: [],
    });
    assert.equal(outcome.skip, true);
    assert.equal(outcome.expired, false);
  });

  it('charges after the end date', () => {
    const outcome = evaluateMonthPass({
      monthPass: { enabled: true, type: 'hotdesk_5', endDate: '2026-12-11' },
      checkInAt: at('2026-12-14', 10),
      visitDatesThisWeek: [],
    });
    assert.equal(outcome.skip, false);
    assert.equal(outcome.expired, true);
    assert.match(outcome.reason ?? '', /ended on 2026-12-11/);
  });

  it('judges a visit that crosses midnight by the Hong Kong check-in day', () => {
    const checkedInAt = at('2026-12-11', 23);
    const checkedOutAt = at('2026-12-12', 10);
    const charge = evaluateCharge({
      checkedInAt,
      checkedOutAt,
      pricing,
      monthPass: { enabled: true, type: 'hotdesk_5', endDate: '2026-12-31' },
      visitDatesThisWeek: [],
      manualSkip: null,
    });
    assert.equal(charge.monthPass.weekend, false);
    assert.equal(charge.monthPass.checkInDate, '2026-12-11');
    assert.equal(charge.chargeSkipped, true);
    assert.equal(charge.passApplied, 'month_pass_skip');
    assert.equal(charge.amountDueCents, 0);
    assert.equal(charge.suggestedAmountCents, 9800);
  });

  it('charges Saturday and Sunday even on a 5-day pass', () => {
    for (const date of ['2026-12-12', '2026-12-13']) {
      const outcome = evaluateMonthPass({
        monthPass: { enabled: true, type: 'hotdesk_5', endDate: '2026-12-31' },
        checkInAt: at(date, 11),
        visitDatesThisWeek: [],
      });
      assert.equal(outcome.weekend, true);
      assert.equal(outcome.skip, false);
      assert.match(outcome.reason ?? '', /Saturday or Sunday/);
    }
  });

  it('counts distinct check-in days from Monday to Sunday', () => {
    const covered = evaluateMonthPass({
      monthPass: { enabled: true, type: 'hotdesk_3', endDate: '2026-12-31' },
      checkInAt: at('2026-12-09', 9),
      visitDatesThisWeek: ['2026-12-07', '2026-12-07', '2026-12-08'],
    });
    assert.equal(covered.weekVisitDays, 3);
    assert.equal(covered.skip, true);

    const fourth = evaluateMonthPass({
      monthPass: { enabled: true, type: 'hotdesk_3', endDate: '2026-12-31' },
      checkInAt: at('2026-12-10', 9),
      visitDatesThisWeek: ['2026-12-07', '2026-12-08', '2026-12-09'],
    });
    assert.equal(fourth.weekVisitDays, 4);
    assert.equal(fourth.skip, false);
    assert.match(fourth.reason ?? '', /day 4/);
  });

  it('counts a weekend visit toward the 3-day week', () => {
    const outcome = evaluateMonthPass({
      monthPass: { enabled: true, type: 'hotdesk_3', endDate: '2026-12-31' },
      checkInAt: at('2026-12-09', 9),
      visitDatesThisWeek: ['2026-12-07', '2026-12-08', '2026-12-12'],
    });
    assert.equal(outcome.weekVisitDays, 4);
    assert.equal(outcome.skip, false);
  });

  it('ignores a disabled pass', () => {
    const outcome = evaluateMonthPass({
      monthPass: { enabled: false, type: 'hotdesk_5', endDate: '2026-12-31' },
      checkInAt: at('2026-12-11', 10),
      visitDatesThisWeek: [],
    });
    assert.equal(outcome.skip, false);
    assert.equal(outcome.reason, null);
  });
});
