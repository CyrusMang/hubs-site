import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hkDateString, hkWeekRange, isIsoDate, isWeekendHk } from '../utils/hk-time';
import { centsToDollarInput, formatHkd, parseDollarToCents } from '../utils/money';
import { formatReceiptNumber } from '../utils/receipt';

describe('Hong Kong dates', () => {
  it('uses the Hong Kong calendar even when the instant is the previous UTC day', () => {
    const fridayEvening = Math.floor(Date.parse('2026-12-11T23:30:00+08:00') / 1000);
    assert.equal(hkDateString(fridayEvening), '2026-12-11');
    assert.equal(isWeekendHk(fridayEvening), false);
    const saturdayAfterMidnight = Math.floor(Date.parse('2026-12-12T00:30:00+08:00') / 1000);
    assert.equal(hkDateString(saturdayAfterMidnight), '2026-12-12');
    assert.equal(isWeekendHk(saturdayAfterMidnight), true);
  });

  it('starts the week on Monday and ends on Sunday', () => {
    const friday = Math.floor(Date.parse('2026-12-11T12:00:00+08:00') / 1000);
    const week = hkWeekRange(friday);
    assert.equal(week.monday, '2026-12-07');
    assert.equal(week.sunday, '2026-12-13');
    assert.equal(week.end - week.start, 7 * 86400);
  });

  it('rejects calendar dates that do not exist', () => {
    assert.equal(isIsoDate('2026-02-31'), false);
    assert.equal(isIsoDate('2026-12-11'), true);
  });
});

describe('money and receipt numbers', () => {
  it('formats and parses Hong Kong dollars as cents', () => {
    assert.equal(formatHkd(3900), 'HK$39');
    assert.equal(formatHkd(158800), 'HK$1,588');
    assert.equal(formatHkd(3950), 'HK$39.50');
    assert.equal(parseDollarToCents('39'), 3900);
    assert.equal(parseDollarToCents('39.5'), 3950);
    assert.equal(parseDollarToCents('39.50'), 3950);
    assert.equal(centsToDollarInput(3950), '39.50');
    assert.equal(parseDollarToCents('39.999'), null);
  });

  it('pads the receipt sequence', () => {
    assert.equal(formatReceiptNumber(2026, 123), 'HUBS-2026-000123');
  });
});
