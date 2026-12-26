import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatAddress, formatPhone, isPhoneDigits, isTaxId, taxIdLabel } from './company.ts';

test('CPF and CNPJ are accepted in their written formats, and named by them', () => {
  assert.ok(isTaxId('30.660.485/0001-00'));
  assert.ok(isTaxId('123.456.789-09'));
  assert.ok(isTaxId('12.ABC.345/01DE-35'), 'alphanumeric CNPJ');
  assert.ok(!isTaxId('30660485000100'), 'digits only');
  assert.ok(!isTaxId('123.456.789-0'));
  assert.equal(taxIdLabel('123.456.789-09'), 'CPF');
  assert.equal(taxIdLabel('30.660.485/0001-00'), 'CNPJ');
});

test('phone numbers are digits with the country code', () => {
  assert.ok(isPhoneDigits('5531983020807'));
  assert.ok(!isPhoneDigits('+55 31 98302-0807'));
  assert.ok(!isPhoneDigits('31983020807'.slice(0, 6)));
});

test('Brazilian numbers are shown with area code and a hyphen; others with + only', () => {
  assert.equal(formatPhone('5531983020807'), '+55 31 98302-0807');
  assert.equal(formatPhone('553133334444'), '+55 31 3333-4444');
  assert.equal(formatPhone('14155550100'), '+14155550100');
});

test('an address skips its empty parts', () => {
  assert.equal(formatAddress({ city: 'Belo Horizonte', state: 'MG' }), 'Belo Horizonte/MG');
  assert.equal(
    formatAddress({ street: 'Rua da Bahia', number: '100', complement: 'sala 2', district: 'Centro', city: 'Belo Horizonte', state: 'MG', postalCode: '30160-010' }),
    'Rua da Bahia, 100, sala 2 · Centro · Belo Horizonte/MG · 30160-010',
  );
  assert.equal(formatAddress({}), '');
});
