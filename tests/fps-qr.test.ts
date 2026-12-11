import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fpsPayload } from '../utils/fps-qr';

describe('FPS QR payload', () => {
  it('matches the tested phone-proxy payloads', () => {
    assert.equal(
      fpsPayload(100),
      '00020101021226330012hk.com.hkicl0313+852-69482874520400005303344540115802HK5902NA6002HK6304ED6D',
    );
    assert.equal(
      fpsPayload(3900),
      '00020101021226330012hk.com.hkicl0313+852-694828745204000053033445402395802HK5902NA6002HK630479E9',
    );
    assert.equal(
      fpsPayload(7800),
      '00020101021226330012hk.com.hkicl0313+852-694828745204000053033445402785802HK5902NA6002HK6304C0EE',
    );
  });

  it('includes the amount and leaves out the clearing code and bill number', () => {
    const payload = fpsPayload(9800);
    assert.match(payload, /0313\+852-69482874/);
    assert.match(payload, /540298/);
    assert.equal(payload.includes('0103024'), false);
    assert.equal(payload.includes('62'), false);
    assert.equal(payload.slice(-8, -4), '6304');
  });

  it('writes cents with two decimals and whole dollars without them', () => {
    assert.match(fpsPayload(3950), /540539\.50/);
    assert.match(fpsPayload(3900), /540239/);
    assert.equal(fpsPayload(3900).includes('39.00'), false);
  });
});
