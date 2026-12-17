import { describe, expect, it, vi } from 'vitest';
import { copyText } from './clipboard';

/** A just-enough `document` for the textarea fallback. */
function fakeDoc(execResult: boolean | 'throws', active: { focus: ReturnType<typeof vi.fn> } | null = null) {
  const area = {
    value: '',
    style: {} as Record<string, string>,
    setAttribute: vi.fn(),
    select: vi.fn(),
    remove: vi.fn(),
  };
  const doc = {
    activeElement: active,
    body: { appendChild: vi.fn() },
    createElement: vi.fn(() => area),
    execCommand: vi.fn(() => {
      if (execResult === 'throws') throw new Error('nope');
      return execResult;
    }),
  };
  return { doc: doc as unknown as Document, area, exec: doc.execCommand };
}

describe('copyText', () => {
  it('writes through the async Clipboard API and reports success', async () => {
    // Arrange
    const writeText = vi.fn().mockResolvedValue(undefined);
    // Act
    const ok = await copyText('KTM-1', { clipboard: { writeText } }, undefined);
    // Assert
    expect(ok).toBe(true);
    expect(writeText).toHaveBeenCalledWith('KTM-1');
  });

  it('falls back to a hidden textarea when the Clipboard API rejects', async () => {
    // Arrange
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    const { doc, area, exec } = fakeDoc(true);
    // Act
    const ok = await copyText('KTM-2', { clipboard: { writeText } }, doc);
    // Assert
    expect(ok).toBe(true);
    expect(area.value).toBe('KTM-2');
    expect(exec).toHaveBeenCalledWith('copy');
    expect(area.remove).toHaveBeenCalled();
  });

  it('falls back when there is no Clipboard API at all', async () => {
    // Arrange
    const { doc, exec } = fakeDoc(true);
    // Act
    const ok = await copyText('x', {}, doc);
    // Assert
    expect(ok).toBe(true);
    expect(exec).toHaveBeenCalledTimes(1);
  });

  it('reports failure when the fallback is refused, and still cleans up', async () => {
    // Arrange
    const { doc, area } = fakeDoc(false);
    // Act
    const ok = await copyText('x', {}, doc);
    // Assert
    expect(ok).toBe(false);
    expect(area.remove).toHaveBeenCalled();
  });

  it('reports failure when execCommand throws', async () => {
    // Arrange
    const { doc, area } = fakeDoc('throws');
    // Act
    const ok = await copyText('x', undefined, doc);
    // Assert
    expect(ok).toBe(false);
    expect(area.remove).toHaveBeenCalled();
  });

  it('reports failure when there is neither a clipboard nor a document (server, old WebView)', async () => {
    // Arrange / Act
    const ok = await copyText('x', undefined, undefined);
    // Assert
    expect(ok).toBe(false);
  });

  it('puts keyboard focus back where it was after the textarea fallback (success and failure)', async () => {
    // Arrange
    class FakeEl {
      focus = vi.fn();
    }
    for (const result of [true, false] as const) {
      const button = new FakeEl();
      const { doc } = fakeDoc(result, button);
      // Act
      await copyText('x', {}, doc);
      // Assert
      expect(button.focus).toHaveBeenCalledWith({ preventScroll: true });
    }
  });
});
