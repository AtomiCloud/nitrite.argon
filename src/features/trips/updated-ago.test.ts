import { describe, expect, it } from 'vitest';
import { updatedAgo } from './updated-ago';

describe('updatedAgo', () => {
  it('says "now" for the first few seconds', () => {
    // arrange + act
    const text = updatedAgo(2, 'en');
    // assert
    expect(text).toBe('now');
  });

  it('counts seconds under a minute', () => {
    expect(updatedAgo(12, 'en')).toBe('12 seconds ago');
  });

  it('counts minutes under an hour', () => {
    expect(updatedAgo(185, 'en')).toBe('3 minutes ago');
  });

  it('counts hours after that', () => {
    expect(updatedAgo(7300, 'en')).toBe('2 hours ago');
  });

  it('never goes negative when the clock steps back', () => {
    expect(updatedAgo(-4, 'en')).toBe('now');
  });

  it('follows the locale', () => {
    expect(updatedAgo(12, 'zh')).toContain('12');
    expect(updatedAgo(12, 'zh')).not.toBe(updatedAgo(12, 'en'));
  });
});
