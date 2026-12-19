import { afterEach, expect, it, vi } from 'vitest';
import { watchArtMotion } from './art-motion';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function browser(readyState = 'loading') {
  const media = Object.assign(new EventTarget(), { matches: false });
  const connection = Object.assign(new EventTarget(), { saveData: false, effectiveType: '4g' });
  const win = Object.assign(new EventTarget(), {
    requestIdleCallback: vi.fn<(callback: () => void) => number>().mockReturnValue(7),
    cancelIdleCallback: vi.fn(),
  });
  vi.stubGlobal('document', { readyState });
  vi.stubGlobal('window', win);
  vi.stubGlobal('navigator', { connection });
  vi.stubGlobal('matchMedia', () => media);
  return { win, connection, media };
}

it('waits for load then idle and rechecks preferences at idle and on change', () => {
  const { win, connection, media } = browser();
  const update = vi.fn();
  const stop = watchArtMotion(update);
  expect(win.requestIdleCallback).not.toHaveBeenCalled();
  win.dispatchEvent(new Event('load'));
  expect(update).not.toHaveBeenCalled();
  connection.saveData = true;
  win.requestIdleCallback.mock.calls[0][0]();
  expect(update).toHaveBeenLastCalledWith(false);
  connection.saveData = false;
  for (const effectiveType of ['slow-2g', '2g', '3g', '4g']) {
    connection.effectiveType = effectiveType;
    connection.dispatchEvent(new Event('change'));
    expect(update).toHaveBeenLastCalledWith(effectiveType === '4g');
  }
  media.matches = true;
  media.dispatchEvent(new Event('change'));
  expect(update).toHaveBeenLastCalledWith(false);
  stop();
  update.mockClear();
  media.dispatchEvent(new Event('change'));
  connection.dispatchEvent(new Event('change'));
  expect(update).not.toHaveBeenCalled();
});

it('cancels pending load and idle callbacks on unmount', () => {
  const { win } = browser();
  const stop = watchArtMotion(vi.fn());
  stop();
  win.dispatchEvent(new Event('load'));
  expect(win.requestIdleCallback).not.toHaveBeenCalled();
  vi.stubGlobal('document', { readyState: 'complete' });
  const cancel = watchArtMotion(vi.fn());
  cancel();
  expect(win.cancelIdleCallback).toHaveBeenCalledWith(7);
});

it('defers motion after load without idle or connection APIs', () => {
  vi.useFakeTimers();
  browser('complete');
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', {});
  const update = vi.fn();
  const stop = watchArtMotion(update);
  expect(update).not.toHaveBeenCalled();
  vi.runAllTimers();
  expect(update).toHaveBeenCalledWith(true);
  stop();
});
