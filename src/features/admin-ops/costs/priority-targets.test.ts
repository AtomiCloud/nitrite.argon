import { describe, expect, it } from 'vitest';
import { buildTarget, emptyTargetDraft, parseTarget, targetDraftValid } from './priority-targets';

describe('parseTarget', () => {
  it('parses null/undefined (target unset) to null', () => {
    // Arrange: inputs are inline
    // Act
    const fromNull = parseTarget(null);
    const fromUndefined = parseTarget(undefined);
    // Assert
    expect(fromNull).toBeNull();
    expect(fromUndefined).toBeNull();
  });

  it('parses a wire target into editor state', () => {
    // Arrange: inputs are inline
    // Act
    const draft = parseTarget({
      matchMode: 'All',
      matches: [
        { matchType: 'Role', value: 'vip' },
        { matchType: 'UserId', value: 'U123' },
      ],
    });
    // Assert
    expect(draft).toEqual({
      matchMode: 'All',
      matches: [
        { matchType: 'Role', value: 'vip' },
        { matchType: 'UserId', value: 'U123' },
      ],
    });
  });

  it('coerces unknown modes/types to safe defaults instead of crashing', () => {
    // Arrange: inputs are inline
    // Act
    const d = parseTarget({ matchMode: 'garbage', matches: [{ matchType: 'garbage', value: null }] });
    // Assert
    expect(d).toEqual({ matchMode: 'Any', matches: [{ matchType: 'UserId', value: '' }] });
  });

  it('treats missing matches as an empty list', () => {
    // Arrange: inputs are inline
    // Act
    const draft = parseTarget({ matchMode: 'None', matches: null });
    // Assert
    expect(draft).toEqual({ matchMode: 'None', matches: [] });
  });
});

describe('buildTarget', () => {
  it('builds null (nobody free / legacy access) from a null draft', () => {
    // Arrange: inputs are inline
    // Act
    const built = buildTarget(null);
    // Assert
    expect(built).toBeNull();
  });

  it('lowercases role values and trims everything', () => {
    // Arrange: inputs are inline
    // Act
    const built = buildTarget({
      matchMode: 'Any',
      matches: [
        { matchType: 'Role', value: '  VIP ' },
        { matchType: 'UserId', value: ' U123 ' },
      ],
    });
    // Assert
    expect(built).toEqual({
      matchMode: 'Any',
      matches: [
        { matchType: 'Role', value: 'vip' },
        { matchType: 'UserId', value: 'U123' },
      ],
    });
  });

  it('drops empty matches', () => {
    // Arrange: inputs are inline
    // Act
    const built = buildTarget({
      matchMode: 'Any',
      matches: [
        { matchType: 'Role', value: '   ' },
        { matchType: 'UserId', value: 'U1' },
      ],
    });
    // Assert
    expect(built).toEqual({ matchMode: 'Any', matches: [{ matchType: 'UserId', value: 'U1' }] });
  });
});

describe('round-trip', () => {
  it('build(parse(x)) preserves a normalized wire target', () => {
    // Arrange
    const wire = {
      matchMode: 'All',
      matches: [
        { matchType: 'Role', value: 'staff' },
        { matchType: 'UserId', value: 'U42' },
      ],
    };
    // Act
    const built = buildTarget(parseTarget(wire));
    // Assert
    expect(built).toEqual(wire);
  });

  it('parse(build(d)) preserves a clean draft', () => {
    // Arrange
    const draft = {
      matchMode: 'Any' as const,
      matches: [{ matchType: 'Role' as const, value: 'vip' }],
    };
    // Act
    const parsed = parseTarget(buildTarget(draft));
    // Assert
    expect(parsed).toEqual(draft);
  });
});

describe('targetDraftValid', () => {
  it('accepts null and drafts whose chips all have values', () => {
    // Arrange: inputs are inline
    // Act
    const noDraft = targetDraftValid(null);
    const emptyDraft = targetDraftValid(emptyTargetDraft());
    const valuedChip = targetDraftValid({ matchMode: 'Any', matches: [{ matchType: 'Role', value: 'vip' }] });
    // Assert
    expect(noDraft).toBe(true);
    expect(emptyDraft).toBe(true);
    expect(valuedChip).toBe(true);
  });

  it('rejects drafts with an empty chip value', () => {
    // Arrange: inputs are inline
    // Act
    const valid = targetDraftValid({ matchMode: 'Any', matches: [{ matchType: 'Role', value: ' ' }] });
    // Assert
    expect(valid).toBe(false);
  });
});
