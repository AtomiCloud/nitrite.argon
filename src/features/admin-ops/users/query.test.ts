import { describe, expect, it } from 'vitest';
import { filtersToQuery } from './query';

describe('filtersToQuery', () => {
  it('omits empty filters', () => {
    // Arrange: inputs are inline
    // Act
    const allEmpty = filtersToQuery({ username: '', userId: '', email: '' });
    const byUsername = filtersToQuery({ username: 'al', userId: '', email: '' });
    // Assert
    expect(allEmpty).toBe('');
    expect(byUsername).toBe('?username=al');
  });

  it('keeps all three in a stable order and encodes values', () => {
    // Arrange: inputs are inline
    // Act
    const query = filtersToQuery({ username: 'a b', userId: 'u1', email: 'x@y.z' });
    // Assert
    expect(query).toBe('?username=a+b&userId=u1&email=x%40y.z');
  });
});
