import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizePhone } from './phone.ts';

test('common ways to write a mobile number give the same 11 digits', () => {
  for (const input of ['11900000001', '(11) 90000-0001', '11 90000 0001', '+55 (11) 90000-0001', '5511900000001', ' 11.90000.0001 ']) {
    assert.equal(normalizePhone(input), '11900000001', input);
  }
});

test('DDD 55 is not taken for the country code', () => {
  assert.equal(normalizePhone('55 90000-0001'), '55900000001');
  assert.equal(normalizePhone('+55 55 90000-0001'), '55900000001');
});

test('incomplete numbers, landlines and impossible DDDs are not accepted', () => {
  for (const input of ['', '90000-0001', '1190000000', '119000000012', '1130000001', '11300000001', '10900000001', '+1 11900000001']) {
    assert.equal(normalizePhone(input), null, input);
  }
});
