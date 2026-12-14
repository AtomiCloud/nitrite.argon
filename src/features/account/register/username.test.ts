import { describe, expect, it } from 'vitest';
import { USERNAME_MAX, usernameErrors } from './username';

describe('usernameErrors', () => {
  it.each(['a', 'ab', 'a1', 'tan-ah-kow', 'a-b-c', 'x9', 'snatcher-seal-2'])('accepts %s', name => {
    // Arrange: the table row is the arrangement
    // Act
    const errors = usernameErrors(name);
    // Assert
    expect(errors).toEqual([]);
  });

  it('rejects the empty name with every rule that sees it', () => {
    // Arrange: inputs are inline
    // Act
    const errors = usernameErrors('');
    // Assert
    expect(errors).toEqual(['minLength', 'charset', 'startEnd']);
  });

  it('rejects uppercase and symbols with the charset rule', () => {
    // Arrange: inputs are inline
    // Act
    const upper = usernameErrors('Tan');
    const underscore = usernameErrors('tan_ah');
    const space = usernameErrors('tan ah');
    const dot = usernameErrors('tan.ah');
    // Assert
    expect(upper).toContain('charset');
    expect(underscore).toContain('charset');
    expect(space).toContain('charset');
    expect(dot).toContain('charset');
  });

  it('requires a leading letter', () => {
    // Arrange: inputs are inline
    // Act
    const leadingDigit = usernameErrors('1abc');
    const leadingDash = usernameErrors('-abc');
    // Assert
    expect(leadingDigit).toEqual(['startEnd']);
    expect(leadingDash).toEqual(['startEnd']);
  });

  it('forbids trailing and doubled dashes', () => {
    // Arrange: inputs are inline
    // Act
    const trailing = usernameErrors('abc-');
    const doubled = usernameErrors('a--b');
    // Assert
    expect(trailing).toEqual(['startEnd']);
    expect(doubled).toEqual(['startEnd']);
  });

  it('caps the length at 256', () => {
    // Arrange
    const atMax = 'a'.repeat(USERNAME_MAX);
    const overMax = 'a'.repeat(USERNAME_MAX + 1);
    // Act
    const atMaxErrors = usernameErrors(atMax);
    const overMaxErrors = usernameErrors(overMax);
    // Assert
    expect(atMaxErrors).toEqual([]);
    expect(overMaxErrors).toEqual(['maxLength']);
  });

  it('puts the first-shown error in argon order', () => {
    // Arrange: inputs are inline
    // Act
    const errors = usernameErrors('ABC-');
    // Assert
    expect(errors[0]).toBe('charset');
  });
});
