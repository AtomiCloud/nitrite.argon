import { describe, expect, it } from 'vitest';
import { formatPhone, normaliseLegalName, normalisePhone, validateProfile } from './profile';

describe('normalisePhone', () => {
  it.each([
    ['91234567', '+6591234567'],
    ['+6591234567', '+6591234567'],
    ['6591234567', '+6591234567'],
    ['+65 9123 4567', '+6591234567'],
    ['9123-4567', '+6591234567'],
    ['81234567', '+6581234567'],
  ])('reads %s as %s', (raw, expected) => {
    // Arrange: the table row is the arrangement
    // Act
    const phone = normalisePhone(raw);
    // Assert
    expect(phone).toBe(expected);
  });

  it.each(['', '61234567', '9123456', '912345678', '+601234567890', 'abcdefgh', '+65 7123 4567'])(
    'refuses %j (not a Singapore mobile)',
    raw => {
      // Arrange: the table row is the arrangement
      // Act
      const phone = normalisePhone(raw);
      // Assert
      expect(phone).toBeNull();
    },
  );
});

describe('normaliseLegalName', () => {
  it('trims and collapses spaces', () => {
    // Arrange + Act
    const name = normaliseLegalName('  Tan   Wei  Ming ');
    // Assert
    expect(name).toBe('Tan Wei Ming');
  });

  it.each(['Tan Wei Ming', "Nur Aini binti O'Brien", 'Lim S/O Ah (Kow)', '陈小明', 'Ng, Mei-Ling'])('allows %s', n => {
    // Arrange: the table row is the arrangement
    // Act
    const name = normaliseLegalName(n);
    // Assert
    expect(name).toBe(n);
  });

  it.each(['', 'A', ' ', 'Tan 123', 'Tan #1', '...', 'x'.repeat(141)])('refuses %j', n => {
    // Arrange: the table row is the arrangement
    // Act
    const name = normaliseLegalName(n);
    // Assert
    expect(name).toBeNull();
  });
});

describe('validateProfile', () => {
  it('returns the normalised profile', () => {
    // Arrange + Act
    const v = validateProfile(' Tan Wei Ming ', '9123 4567');
    // Assert
    expect(v).toEqual({ ok: true, profile: { legalName: 'Tan Wei Ming', phone: '+6591234567' } });
  });

  it('names every field that is wrong', () => {
    // Arrange + Act
    const v = validateProfile('1', '123');
    // Assert
    expect(v).toEqual({ ok: false, errors: { legalName: true, phone: true } });
  });
});

describe('formatPhone', () => {
  it('groups a stored number', () => {
    // Arrange + Act + Assert
    expect(formatPhone('+6591234567')).toBe('+65 9123 4567');
    expect(formatPhone('weird')).toBe('weird');
  });
});
