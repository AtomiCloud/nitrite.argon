'use client';
import { AlertTriangle, Loader2, Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import type { AnnounceFeeReq, FeeChangeRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage } from '@/lib/api/problem';
import { FEE_TYPES, type FeeType } from './fee';
import { useDescribeFee } from './use-describe';

/** Radix Select forbids an empty item value: this stands for "default event". */
const DEFAULT_EVENT = '__default';

/** Pure: request body for an announcement (empty reasoning/event are omitted). */
export function announceBody(type: FeeType, eventId: string, reasoning: string): AnnounceFeeReq {
  const r = reasoning.trim();
  return {
    type,
    changeId: eventId && eventId !== DEFAULT_EVENT ? eventId : undefined,
    reasoning: r === '' ? undefined : r,
  };
}

/** Fee announcement email: test send to one user, or broadcast behind a destructive confirm. */
export function AnnouncementCard({ queues }: { queues: Record<FeeType, FeeChangeRes[]> }) {
  const t = useTranslations('fees');
  const tp = useTranslations('adminOps.fees');
  const ta = useTranslations('actions');
  const f = useFormat();
  const describe = useDescribeFee();
  const uid = useId();
  const [type, setType] = useState<FeeType>('Withdrawal');
  // default = next upcoming / live fee (zinc's behaviour when changeId is omitted)
  const [event, setEvent] = useState(DEFAULT_EVENT);
  const [reasoning, setReasoning] = useState('');
  const [userId, setUserId] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [broadcasting, setBroadcasting] = useState(false);

  const queue = queues[type];
  // an event that left the queue (became effective / cancelled) falls back to default
  const eventValue = event === DEFAULT_EVENT || queue.some(c => c.id === event) ? event : DEFAULT_EVENT;
  const label = (c: FeeChangeRes) => t('queue.line', { desc: describe(c), date: f.dateTime(c.effectiveAt) });

  async function sendTest() {
    setSending(true);
    const r = await callApi(
      () => browserApi().vAnnouncementFeeCreate2(userId.trim(), '1.0', announceBody(type, eventValue, reasoning)),
      t('announcement.sendError'),
    );
    setSending(false);
    if (r.ok) toast.info(t('announcement.sendSuccess', { email: r.data.email ?? r.data.userId ?? userId.trim() }));
    else toast.error(problemMessage(r.problem));
  }

  async function broadcast() {
    setBroadcasting(true);
    const r = await callApi(
      () => browserApi().vAnnouncementFeeCreate('1.0', announceBody(type, eventValue, reasoning)),
      t('announcement.broadcastError'),
    );
    setBroadcasting(false);
    if (r.ok) {
      toast.info(t('announcement.broadcastSuccess', { sent: r.data.sent, failed: r.data.failed }));
      setConfirmOpen(false);
    } else toast.error(problemMessage(r.problem));
  }

  return (
    <Card data-testid="announcement-card">
      <CardHeader>
        <CardTitle className="text-lg">{t('announcement.title')}</CardTitle>
        <CardDescription>{t('announcement.description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="grid gap-4 md:grid-cols-[14rem_1fr]">
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${uid}type`}>{t('announcement.typeLabel')}</Label>
            <Select
              value={type}
              onValueChange={v => {
                setType(v as FeeType);
                setEvent(DEFAULT_EVENT); // the queued events belong to the previous type
              }}
            >
              <SelectTrigger
                id={`${uid}type`}
                className="h-11 w-full data-[size=default]:h-11 md:h-9 md:data-[size=default]:h-9"
                data-testid="announce-type"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FEE_TYPES.map(x => (
                  <SelectItem key={x} value={x}>
                    {t(`types.${x}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${uid}event`}>{t('announcement.eventLabel')}</Label>
            <Select value={eventValue} onValueChange={setEvent}>
              <SelectTrigger
                id={`${uid}event`}
                className="h-11 w-full data-[size=default]:h-11 md:h-9 md:data-[size=default]:h-9"
                data-testid="announce-event"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={DEFAULT_EVENT}>{t('announcement.eventDefault')}</SelectItem>
                {queue.map(c => (
                  <SelectItem key={c.id} value={c.id}>
                    {label(c)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${uid}reasoning`}>{t('announcement.reasoningLabel')}</Label>
          <textarea
            id={`${uid}reasoning`}
            data-testid="announce-reasoning"
            value={reasoning}
            onChange={e => setReasoning(e.target.value)}
            placeholder={t('announcement.reasoningPlaceholder')}
            rows={4}
            className="border-input placeholder:text-muted-foreground dark:bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 min-h-24 w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:ring-[3px] md:text-sm"
          />
          <p className="text-muted-foreground text-sm">{t('announcement.reasoningHint')}</p>
        </div>
        <div className="grid gap-4 border-t pt-5 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${uid}user`}>{tp('userIdLabel')}</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id={`${uid}user`}
                data-testid="announce-user-id"
                className="h-11 md:h-9"
                placeholder={t('announcement.userIdPlaceholder')}
                value={userId}
                onChange={e => setUserId(e.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
              <Button
                variant="outline"
                className="h-11 md:h-9"
                disabled={sending || userId.trim() === ''}
                onClick={sendTest}
                data-testid="announce-send-test"
              >
                {sending ? (
                  <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <Mail aria-hidden="true" />
                )}
                {t('announcement.sendTest')}
              </Button>
            </div>
            <p className="text-muted-foreground text-sm">{tp('testSendHint')}</p>
          </div>
          <div className="flex flex-col gap-2 md:items-start">
            <span className="text-sm font-medium" aria-hidden="true">
              &nbsp;
            </span>
            <Button
              variant="destructive"
              className="h-11 md:h-9"
              onClick={() => setConfirmOpen(true)}
              data-testid="announce-broadcast"
            >
              {t('announcement.broadcast')}
            </Button>
            <p className="text-muted-foreground text-sm">{tp('broadcastHint')}</p>
          </div>
        </div>
      </CardContent>
      <Dialog open={confirmOpen} onOpenChange={o => (broadcasting ? undefined : setConfirmOpen(o))}>
        <DialogContent data-testid="announce-broadcast-dialog">
          <DialogHeader>
            <DialogTitle>{t('announcement.broadcastTitle')}</DialogTitle>
            <DialogDescription className="sr-only">{t('announcement.broadcastWarning')}</DialogDescription>
          </DialogHeader>
          <Alert variant="destructive">
            <AlertTriangle aria-hidden="true" />
            <AlertTitle>{t('announcement.broadcastWarningTitle')}</AlertTitle>
            <AlertDescription>{t('announcement.broadcastWarning')}</AlertDescription>
          </Alert>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              variant="outline"
              className="h-11 md:h-9"
              onClick={() => setConfirmOpen(false)}
              disabled={broadcasting}
            >
              {ta('cancel')}
            </Button>
            <Button
              variant="destructive"
              className="h-11 md:h-9"
              onClick={broadcast}
              disabled={broadcasting}
              data-testid="announce-broadcast-confirm"
            >
              {broadcasting ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
              {t('announcement.broadcastConfirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
