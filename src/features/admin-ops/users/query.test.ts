import { describe, expect, it } from 'vitest';
import { filtersToQuery } from './query';

describe('filtersToQuery', () => {
  it('omits empty filters', () => {
    expect(filtersToQuery({ username: '', userId: '', email: '' })).toBe('');
    expect(filtersToQuery({ username: 'al', userId: '', email: '' })).toBe('?username=al');
  });

  it('keeps all three in a stable order and encodes values', () => {
    expect(filtersToQuery({ username: 'a b', userId: 'u1', email: 'x@y.z' })).toBe(
      '?username=a+b&userId=u1&email=x%40y.z',
    );
  });
});
