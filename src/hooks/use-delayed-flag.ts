'use client';
import { useEffect, useState } from 'react';
import { startDelayed } from '@/lib/loading';

/** `flag`, but only once it has been true for the loader delay (~100ms): fast operations never flash a loader. */
export function useDelayedFlag(flag: boolean): boolean {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!flag) return;
    const cancel = startDelayed(() => setArmed(true));
    return () => {
      cancel();
      setArmed(false);
    };
  }, [flag]);
  return flag && armed;
}
