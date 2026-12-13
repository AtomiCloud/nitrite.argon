'use client';
import { useState, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isBeforeHistoryGate } from './history-gate-note';
const key = 'historyGateNote.dismissed';
const subscribe = (listener: () => void) => {
  window.addEventListener('history-note-dismiss', listener);
  return () => window.removeEventListener('history-note-dismiss', listener);
};
function snapshot() {
  try {
    return sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}
export function HistoryNote({ from }: { from: string }) {
  const t = useTranslations('historyGate');
  const [localDismissed, setLocalDismissed] = useState(false);
  const dismissed = useSyncExternalStore(subscribe, snapshot, () => false);
  const [, month, year] = from.split('-').map(Number);
  if (dismissed || localDismissed || !isBeforeHistoryGate({ month, year })) return null;
  return (
    <div role="note" className="bg-info-soft text-info-soft-foreground flex items-center gap-3 rounded-xl p-3 text-sm">
      <p className="flex-1">{t('note')}</p>
      <Button
        variant="ghost"
        className="size-11 shrink-0"
        aria-label={t('dismiss')}
        onClick={() => {
          setLocalDismissed(true);
          try {
            sessionStorage.setItem(key, '1');
          } catch {}
          window.dispatchEvent(new Event('history-note-dismiss'));
        }}
      >
        <X />
      </Button>
    </div>
  );
}
