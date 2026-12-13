import { describe, expect, it } from 'vitest';
import {
  fromZincDateString,
  minPassportExpiry,
  toZincDateString,
  validatePassenger,
  type PassengerMessages,
} from './schema';

const m: PassengerMessages = {
  fullNameMin: 'nameMin',
  fullNameMax: 'nameMax',
  fullNameRegex: 'nameRegex',
  passportNumberRegex: 'ppRegex',
  passportNumberMin: 'ppMin',
  passportNumberMax: 'ppMax',
  passportExpiryMin: 'expiryMin',
  gender: 'gender',
};
const travel = new Date(2027, 2, 10); // 10 Mar 2027
const valid = {
  fullName: "Tan Ah-Kow O'Neil",
  gender: 'M',
  passportNumber: 'K1234567A',
  passportExpiry: new Date(2027, 8, 10),
};

describe('validatePassenger', () => {
  it('accepts argon-valid input', () => {
    expect(validatePassenger(valid, travel, m)).toEqual({ ok: true, value: valid });
  });
  it('enforces the name charset', () => {
    const r = validatePassenger({ ...valid, fullName: 'Tan 陈' }, travel, m);
    expect(r).toEqual({ ok: false, errors: { fullName: 'nameRegex' } });
  });
  it('requires a name', () => {
    const r = validatePassenger({ ...valid, fullName: '' }, travel, m);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.fullName).toBe('nameMin');
  });
  it('limits passport numbers to 1-20 alphanumerics', () => {
    expect(validatePassenger({ ...valid, passportNumber: 'K123-45' }, travel, m)).toEqual({
      ok: false,
      errors: { passportNumber: 'ppRegex' },
    });
    expect(validatePassenger({ ...valid, passportNumber: 'A'.repeat(21) }, travel, m)).toEqual({
      ok: false,
      errors: { passportNumber: 'ppMax' },
    });
  });
  it('needs gender M or F', () => {
    expect(validatePassenger({ ...valid, gender: '' }, travel, m)).toEqual({ ok: false, errors: { gender: 'gender' } });
  });
  it('needs the passport valid 6 months after travel (boundary inclusive)', () => {
    expect(validatePassenger({ ...valid, passportExpiry: new Date(2027, 8, 9) }, travel, m)).toEqual({
      ok: false,
      errors: { passportExpiry: 'expiryMin' },
    });
    expect(validatePassenger({ ...valid, passportExpiry: minPassportExpiry(travel) }, travel, m).ok).toBe(true);
  });
  it('treats a missing expiry as the expiry error', () => {
    expect(validatePassenger({ ...valid, passportExpiry: null }, travel, m)).toEqual({
      ok: false,
      errors: { passportExpiry: 'expiryMin' },
    });
  });
});

describe('zinc date strings', () => {
  it('round-trips dd-MM-yyyy', () => {
    expect(toZincDateString(new Date(2030, 0, 5))).toBe('05-01-2030');
    expect(fromZincDateString('05-01-2030')?.getTime()).toBe(new Date(2030, 0, 5).getTime());
    expect(fromZincDateString('')).toBeNull();
  });
});
