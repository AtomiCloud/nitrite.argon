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
    // Arrange: `valid`, `travel` and `m` are the shared fixtures above
    // Act
    const r = validatePassenger(valid, travel, m);
    // Assert
    expect(r).toEqual({ ok: true, value: valid });
  });
  it('enforces the name charset', () => {
    // Arrange: inputs are inline
    // Act
    const r = validatePassenger({ ...valid, fullName: 'Tan 陈' }, travel, m);
    // Assert
    expect(r).toEqual({ ok: false, errors: { fullName: 'nameRegex' } });
  });
  it('requires a name', () => {
    // Arrange: inputs are inline
    // Act
    const r = validatePassenger({ ...valid, fullName: '' }, travel, m);
    // Assert
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.fullName).toBe('nameMin');
  });
  it('limits passport numbers to 1-20 alphanumerics', () => {
    // Arrange: inputs are inline
    // Act
    const withSymbol = validatePassenger({ ...valid, passportNumber: 'K123-45' }, travel, m);
    const tooLong = validatePassenger({ ...valid, passportNumber: 'A'.repeat(21) }, travel, m);
    // Assert
    expect(withSymbol).toEqual({ ok: false, errors: { passportNumber: 'ppRegex' } });
    expect(tooLong).toEqual({ ok: false, errors: { passportNumber: 'ppMax' } });
  });
  it('needs gender M or F', () => {
    // Arrange: inputs are inline
    // Act
    const r = validatePassenger({ ...valid, gender: '' }, travel, m);
    // Assert
    expect(r).toEqual({ ok: false, errors: { gender: 'gender' } });
  });
  it('needs the passport valid 6 months after travel (boundary inclusive)', () => {
    // Arrange: inputs are inline
    // Act
    const dayShort = validatePassenger({ ...valid, passportExpiry: new Date(2027, 8, 9) }, travel, m);
    const atBoundary = validatePassenger({ ...valid, passportExpiry: minPassportExpiry(travel) }, travel, m);
    // Assert
    expect(dayShort).toEqual({ ok: false, errors: { passportExpiry: 'expiryMin' } });
    expect(atBoundary.ok).toBe(true);
  });
  it('treats a missing expiry as the expiry error', () => {
    // Arrange: inputs are inline
    // Act
    const r = validatePassenger({ ...valid, passportExpiry: null }, travel, m);
    // Assert
    expect(r).toEqual({ ok: false, errors: { passportExpiry: 'expiryMin' } });
  });
});

describe('zinc date strings', () => {
  it('round-trips dd-MM-yyyy', () => {
    // Arrange: inputs are inline
    // Act
    const wire = toZincDateString(new Date(2030, 0, 5));
    const parsed = fromZincDateString('05-01-2030');
    const fromBlank = fromZincDateString('');
    // Assert
    expect(wire).toBe('05-01-2030');
    expect(parsed?.getTime()).toBe(new Date(2030, 0, 5).getTime());
    expect(fromBlank).toBeNull();
  });
});
