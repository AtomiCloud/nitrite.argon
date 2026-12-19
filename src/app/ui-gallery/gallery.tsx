'use client';

import { CalendarDate } from '@internationalized/date';
import { Bold, Plus, Trash2 } from 'lucide-react';
import { useLocale } from 'next-intl';
import * as React from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { StatusBadge, type Tone } from '@/components/data/status-badge';
import { Badge } from '@/components/ui/badge';
import { BrandLoader, LoaderBlock } from '@/components/brand/brand-loader';
import { LoadingSeal } from '@/components/brand/loading-seal';
import { PendingLink } from '@/components/shell/pending-link';
import { Button, buttonVariants } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CopyButton } from '@/components/ui/copy-button';
import { DatePicker, DateRangePicker } from '@/components/ui/date-picker';
import { FieldError, fieldErrorProps } from '@/components/ui/field-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Toggle } from '@/components/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { DayRange } from '@/lib/time/date-picker';

const VARIANTS = ['default', 'catch', 'destructive', 'outline', 'secondary', 'ghost', 'link'] as const;
const TONES: Tone[] = ['success', 'warning', 'danger', 'info', 'neutral', 'primary'];

/**
 * The gallery's own copy: the examples that exist to check translated text (labels, errors, the copy button's
 * name, the segmented control) follow the page language (cookie `locale`: en, ms, zh). The English strings are
 * what the e2e suite looks for.
 */
const COPY = {
  en: {
    title: 'UI gallery',
    buttons: 'Buttons',
    fields: 'Fields',
    copy: 'Copy',
    segments: 'Segmented controls and tabs',
    badges: 'Badges',
    states: 'Button states',
    save: 'Save',
    saving: 'Saving…',
    reset: 'Reset',
    fullName: 'Full name',
    passport: 'Passport number',
    invalid: 'Invalid',
    invalidError: 'Enter your name as on the passport',
    disabled: 'Disabled',
    locked: 'locked',
    select: 'Select',
    date: 'Date',
    pickDate: 'Pick a date',
    range: 'Date range',
    pickRange: 'Pick a range',
    savePassenger: 'Save this passenger',
    notChecked: 'Not checked',
    disabledBox: 'Disabled',
    invalidBox: 'Must be accepted',
    ticketNo: 'Ticket no.',
    copyName: 'Copy ticket number',
    gender: 'Gender',
    language: 'Language',
    tabAll: 'All',
    tabPending: 'Pending',
    tabDone: 'Done',
    panelAll: 'Every booking.',
    panelPending: 'Bookings waiting for a seat.',
    panelDone: 'Completed bookings.',
    bold: 'Bold',
    options: ['Wallet top-up', 'Booking', 'Refund'],
  },
  ms: {
    title: 'Galeri UI',
    buttons: 'Butang',
    fields: 'Medan',
    copy: 'Salin',
    segments: 'Kawalan segmen dan tab',
    badges: 'Lencana',
    states: 'Keadaan butang',
    save: 'Simpan',
    saving: 'Menyimpan…',
    reset: 'Set semula',
    fullName: 'Nama penuh',
    passport: 'Nombor pasport',
    invalid: 'Tidak sah',
    invalidError: 'Masukkan nama seperti dalam pasport',
    disabled: 'Dilumpuhkan',
    locked: 'dikunci',
    select: 'Pilih',
    date: 'Tarikh',
    pickDate: 'Pilih tarikh',
    range: 'Julat tarikh',
    pickRange: 'Pilih julat',
    savePassenger: 'Simpan penumpang ini',
    notChecked: 'Tidak ditanda',
    disabledBox: 'Dilumpuhkan',
    invalidBox: 'Mesti diterima',
    ticketNo: 'No. tiket',
    copyName: 'Salin nombor tiket',
    gender: 'Jantina',
    language: 'Bahasa',
    tabAll: 'Semua',
    tabPending: 'Menunggu',
    tabDone: 'Selesai',
    panelAll: 'Semua tempahan.',
    panelPending: 'Tempahan yang menunggu tempat duduk.',
    panelDone: 'Tempahan yang selesai.',
    bold: 'Tebal',
    options: ['Tambah nilai dompet', 'Tempahan', 'Bayaran balik'],
  },
  zh: {
    title: '界面组件库',
    buttons: '按钮',
    fields: '输入框',
    copy: '复制',
    segments: '分段控件和标签页',
    badges: '徽章',
    states: '按钮状态',
    save: '保存',
    saving: '保存中…',
    reset: '重置',
    fullName: '全名',
    passport: '护照号码',
    invalid: '无效',
    invalidError: '请输入与护照一致的姓名',
    disabled: '已禁用',
    locked: '已锁定',
    select: '选择',
    date: '日期',
    pickDate: '选择日期',
    range: '日期范围',
    pickRange: '选择范围',
    savePassenger: '保存此乘客',
    notChecked: '未勾选',
    disabledBox: '已禁用',
    invalidBox: '必须接受',
    ticketNo: '车票号',
    copyName: '复制车票号',
    gender: '性别',
    language: '语言',
    tabAll: '全部',
    tabPending: '待处理',
    tabDone: '已完成',
    panelAll: '所有预订。',
    panelPending: '等待座位的预订。',
    panelDone: '已完成的预订。',
    bold: '加粗',
    options: ['钱包充值', '预订', '退款'],
  },
} as const;
type Copy = (typeof COPY)[keyof typeof COPY];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} data-testid={id} className="surface flex flex-col gap-4 p-4 md:p-6">
      <h2 className="text-xl font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

/** A button that goes busy on click ("Save" → "Saving…"), to show its width and its neighbours hold still. */
function LoadDemo({ c }: { c: Copy }) {
  const [busy, setBusy] = React.useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button data-testid="g-load" loading={busy} loadingLabel={c.saving} onClick={() => setBusy(true)}>
        {c.save}
      </Button>
      <Button variant="ghost" size="sm" data-testid="g-load-reset" onClick={() => setBusy(false)}>
        {c.reset}
      </Button>
    </div>
  );
}

/** A save that takes `ms`: busy words on the press, and at least ~400ms once shown (a quick one never blinks). */
function TimedSave({ ms, label, testId }: { ms: number; label: string; testId: string }) {
  const [busy, setBusy] = React.useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      data-testid={testId}
      loading={busy}
      loadingLabel="Saving…"
      onClick={() => {
        setBusy(true);
        window.setTimeout(() => setBusy(false), ms);
      }}
    >
      {label}
    </Button>
  );
}

/** A page placeholder as a route shows one: the skeleton with the seal (keyed, so React swaps it out whole). */
function DemoPlaceholder({ testId }: { testId: string }) {
  return (
    <div key={testId} className="flex h-64 flex-col gap-3" data-testid={testId}>
      <Skeleton className="h-8 w-48 rounded-lg" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <LoadingSeal className="top-4" />
    </div>
  );
}

/**
 * A section that loads for `ms` behind a page placeholder, then swaps to its content the way React swaps a route's
 * loading fallback: shows the page-loader debounce and its minimum (src/lib/route-hold.ts). With `nestedMs` the
 * content first arrives with its own nested placeholder (a Suspense fallback of the same navigation) for that long.
 */
function PlaceholderDemo({
  ms,
  nestedMs,
  overlayMs,
  testId,
}: {
  ms: number;
  nestedMs?: number;
  /** the loaded content opens a full-screen layer of its own (a portal into <body>, like the card-saving screen) */
  overlayMs?: number;
  testId: string;
}) {
  const [phase, setPhase] = React.useState<'idle' | 'loading' | 'nested' | 'done'>('idle');
  const [overlay, setOverlay] = React.useState(false);
  return (
    <div className="flex flex-col gap-3">
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        data-testid={testId}
        onClick={() => {
          setPhase('loading');
          const done = ms + (nestedMs ?? 0);
          if (nestedMs) window.setTimeout(() => setPhase('nested'), ms);
          window.setTimeout(() => setPhase('done'), done);
          if (overlayMs) {
            window.setTimeout(() => setOverlay(true), done);
            window.setTimeout(() => setOverlay(false), done + overlayMs);
          }
          window.setTimeout(() => setPhase('idle'), done + 2500); // tidy up the demo's fixed bar
        }}
      >
        Load a section ({(ms + (nestedMs ?? 0)) / 1000}s{nestedMs ? ', nested' : ''}
        {overlayMs ? ', opens a full-screen layer' : ''})
      </Button>
      {overlay &&
        createPortal(
          <div
            className="bg-background fixed inset-0 z-[100] flex items-center justify-center text-lg font-bold"
            data-testid={`${testId}-overlay`}
          >
            Saving your card…
          </div>,
          document.body,
        )}
      {phase === 'loading' ? (
        <DemoPlaceholder key="placeholder" testId={`${testId}-placeholder`} />
      ) : phase === 'nested' ? (
        <div key="nested" className="flex flex-col gap-3" data-testid={`${testId}-partial`}>
          <p className="font-bold">Part of the section</p>
          <DemoPlaceholder testId={`${testId}-nested`} />
        </div>
      ) : phase === 'done' ? (
        <div
          key="content"
          className="flex h-64 items-center justify-center rounded-2xl border-2"
          data-testid={`${testId}-content`}
        >
          <Button
            variant="outline"
            data-testid={`${testId}-action`}
            onClick={() => {
              const w = window as unknown as { __demoClicks?: number };
              w.__demoClicks = (w.__demoClicks ?? 0) + 1;
            }}
          >
            Loaded: an action
          </Button>
          {/* like checkout's mobile total bar: fixed, above the page (z-40); must stay hidden during a hold too */}
          <div
            className="bg-primary text-primary-foreground fixed inset-x-0 bottom-0 z-40 p-3 text-center"
            data-testid={`${testId}-bar`}
          >
            Fixed bar of the loaded section
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Design-review content (AUTH_MOCK only): one of everything in every state, inside the app layout's <main>. */
export function Gallery() {
  const locale = useLocale();
  const c: Copy = COPY[(locale in COPY ? locale : 'en') as keyof typeof COPY];
  const [day, setDay] = React.useState<CalendarDate | undefined>(new CalendarDate(2026, 12, 21));
  const [range, setRange] = React.useState<DayRange>({});
  const [gender, setGender] = React.useState('M');
  const [lang, setLang] = React.useState('en');
  const [tab, setTab] = React.useState('all');
  const [bold, setBold] = React.useState(true);
  const today = new CalendarDate(2026, 12, 18);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6">
      <h1 className="text-3xl font-extrabold">{c.title}</h1>

      <Section id="g-buttons" title={c.buttons}>
        <div className="flex flex-wrap items-center gap-3">
          {VARIANTS.map(v => (
            <Button key={v} variant={v}>
              {v}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {VARIANTS.map(v => (
            <Button key={v} variant={v} disabled>
              {v}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="outline">
            sm outline
          </Button>
          <Button size="sm" variant="secondary">
            <Plus aria-hidden="true" />
            sm add
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="delete">
            <Trash2 aria-hidden="true" />
          </Button>
          <Button size="icon-sm" variant="outline" aria-label="delete outline">
            <Trash2 aria-hidden="true" />
          </Button>
          <Button size="lg" variant="catch">
            lg catch
          </Button>
          <Button size="lg">lg default</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <LoadDemo c={c} />
          <Button loading loadingLabel={c.saving}>
            {c.save}
          </Button>
          <Button loading variant="catch" loadingLabel="Snatching…">
            Snatch
          </Button>
          <Button loading loadingLabel="Adding…" variant="outline" size="sm" data-testid="g-load-lead">
            <Plus aria-hidden="true" />
            Add card
          </Button>
          <Button loading loadingLabel="Loading…" variant="secondary" size="sm" data-testid="g-load-trail">
            Next
            <Plus aria-hidden="true" />
          </Button>
        </div>
      </Section>

      <Section id="g-loaders" title="Loaders">
        <p className="text-muted-foreground text-sm">
          The SnatcherSeal loader: the seal&apos;s ball bobbing on the sea. Nothing spins, and the pointer never
          changes. Inline at 14, 16 and 20px; the section size for a list still loading.
        </p>
        <div className="flex flex-wrap items-center gap-5" data-testid="g-loader-sizes">
          <BrandLoader className="size-3.5" />
          <BrandLoader className="size-4" />
          <BrandLoader className="size-5" />
          <span className="bg-primary text-primary-foreground inline-flex rounded-lg p-2">
            <BrandLoader className="size-5" />
          </span>
          <span className="bg-catch text-catch-foreground inline-flex rounded-lg p-2">
            <BrandLoader className="size-5" />
          </span>
          <span className="bg-block text-block-foreground inline-flex rounded-lg p-2">
            <BrandLoader className="size-5" />
          </span>
          <span className="text-muted-foreground inline-flex items-center gap-2 text-sm">
            <BrandLoader className="size-4" />
            Loading latest check…
          </span>
        </div>
        <LoaderBlock label="Loading payments…" className="bg-secondary rounded-xl" />
        <div className="flex flex-wrap items-center gap-3">
          <PendingLink
            href="/sign-in?returnTo=/ui-gallery"
            data-slot="button"
            data-variant="catch"
            data-testid="g-sign-in"
            loadingLabel="Signing in…"
            className={buttonVariants({ variant: 'catch', size: 'sm' })}
          >
            Sign in
          </PendingLink>
          <Button
            variant="outline"
            size="sm"
            data-testid="g-toast-loading"
            onClick={() => toast.loading('Snatching your ticket…', { id: 'g-loading' })}
          >
            Show a loading toast
          </Button>
          <Button variant="ghost" size="sm" onClick={() => toast.dismiss('g-loading')}>
            Hide it
          </Button>
        </div>
        <p className="text-muted-foreground text-sm">
          Busy buttons answer on the press: the label slides to what is happening under a soft passing light, and stays
          at least ~400ms, so a quick save reads as a calm confirmation, never a blink.
        </p>
        <div className="flex flex-wrap items-center gap-3" data-testid="g-debounce">
          <TimedSave ms={150} label="Quick save (0.15s)" testId="g-debounce-quick" />
          <TimedSave ms={380} label="Just over (0.38s)" testId="g-debounce-edge" />
          <TimedSave ms={1500} label="Slow save (1.5s)" testId="g-debounce-slow" />
        </div>
        <PlaceholderDemo ms={450} testId="g-placeholder" />
        <PlaceholderDemo ms={450} nestedMs={1000} testId="g-placeholder-nested" />
        <PlaceholderDemo ms={450} overlayMs={150} testId="g-placeholder-overlay" />
      </Section>

      <Section id="g-states" title={c.states}>
        <p className="text-muted-foreground text-sm">
          default · hover · pressed · focus · disabled · loading, one row per variant. Hover and press are live: try
          them. Focus: press Tab.
        </p>
        <div className="grid gap-3">
          {(['default', 'catch', 'outline', 'secondary', 'ghost'] as const).map(v => (
            <div key={v} className="flex flex-wrap items-center gap-3" data-variant-row={v}>
              <Button variant={v}>{v}</Button>
              <Button variant={v} disabled>
                {v}
              </Button>
              <Button variant={v} loading loadingLabel={c.saving}>
                {v}
              </Button>
              <Button variant={v} aria-invalid="true">
                invalid
              </Button>
            </div>
          ))}
        </div>
      </Section>

      <Section id="g-fields" title={c.fields}>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-name">{c.fullName}</Label>
            <Input id="g-name" defaultValue="Aisyah Rahman" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-passport">{c.passport}</Label>
            <Input id="g-passport" placeholder="A1234567" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-bad">{c.invalid}</Label>
            <div>
              <Input id="g-bad" defaultValue="oops" {...fieldErrorProps('g-bad-error', c.invalidError)} />
              <FieldError id="g-bad-error">{c.invalidError}</FieldError>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-off">{c.disabled}</Label>
            <Input id="g-off" disabled defaultValue={c.locked} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-select">{c.select}</Label>
            <Select defaultValue="b">
              <SelectTrigger id="g-select" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="a">{c.options[0]}</SelectItem>
                <SelectItem value="b">{c.options[1]}</SelectItem>
                <SelectItem value="c">{c.options[2]}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label id="g-date-label">{c.date}</Label>
            <DatePicker
              labelId="g-date-label"
              size="lg"
              placeholder={c.pickDate}
              value={day}
              onChange={setDay}
              today={today}
              min={today}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-select-off">{c.disabled}</Label>
            <Select defaultValue="a" disabled>
              <SelectTrigger id="g-select-off" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="a">{c.options[0]}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-select-bad">{c.invalid}</Label>
            <Select>
              <SelectTrigger id="g-select-bad" className="w-full" aria-invalid="true">
                <SelectValue placeholder={c.select} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="a">{c.options[0]}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label id="g-date-off-label">{c.disabled}</Label>
            <DatePicker
              labelId="g-date-off-label"
              size="lg"
              placeholder={c.pickDate}
              value={undefined}
              onChange={() => undefined}
              disabled
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label id="g-date-bad-label">{c.invalid}</Label>
            <DatePicker
              labelId="g-date-bad-label"
              size="lg"
              placeholder={c.pickDate}
              value={undefined}
              onChange={() => undefined}
              aria-invalid
            />
          </div>
          <div className="flex flex-col gap-2 md:col-span-2" data-testid="g-range">
            <Label id="g-range-label">{c.range}</Label>
            <DateRangePicker
              labelId="g-range-label"
              size="lg"
              placeholder={c.pickRange}
              value={range}
              onChange={setRange}
              today={today}
              min={today}
            />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <Label className="gap-3">
            <Checkbox defaultChecked /> {c.savePassenger}
          </Label>
          <Label className="gap-3">
            <Checkbox /> {c.notChecked}
          </Label>
          <Label className="gap-3">
            <Checkbox disabled /> {c.disabledBox}
          </Label>
          <Label className="gap-3">
            <Checkbox aria-invalid="true" /> {c.invalidBox}
          </Label>
        </div>
      </Section>

      <Section id="g-copy" title={c.copy}>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-muted-foreground text-sm">{c.ticketNo}</span>
          <span className="font-mono text-sm font-bold">KTM-2048-7731</span>
          <CopyButton value="KTM-2048-7731" label={c.copyName} />
        </div>
      </Section>

      <Section id="g-segments" title={c.segments}>
        <ToggleGroup
          type="single"
          variant="outline"
          value={gender}
          onValueChange={v => v && setGender(v)}
          aria-label={c.gender}
        >
          <ToggleGroupItem value="M">M</ToggleGroupItem>
          <ToggleGroupItem value="F">F</ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup
          type="single"
          variant="outline"
          value={lang}
          onValueChange={v => v && setLang(v)}
          aria-label={c.language}
          className="w-full"
        >
          <ToggleGroupItem value="en" lang="en" className="flex-1">
            English
          </ToggleGroupItem>
          <ToggleGroupItem value="ms" lang="ms" className="flex-1">
            Melayu
          </ToggleGroupItem>
          <ToggleGroupItem value="zh" lang="zh" className="flex-1">
            中文
          </ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup type="single" variant="outline" value="a" disabled aria-label={`${c.disabled}`}>
          <ToggleGroupItem value="a">A</ToggleGroupItem>
          <ToggleGroupItem value="b">B</ToggleGroupItem>
        </ToggleGroup>
        <div className="flex flex-wrap items-center gap-3">
          <Toggle pressed={bold} onPressedChange={setBold} aria-label={c.bold} data-testid="g-toggle">
            <Bold aria-hidden="true" />
          </Toggle>
          <Toggle variant="outline" aria-label={`${c.bold} 2`}>
            <Bold aria-hidden="true" />
          </Toggle>
          <Toggle disabled aria-label={`${c.bold} ${c.disabled}`}>
            <Bold aria-hidden="true" />
          </Toggle>
        </div>
        <Tabs value={tab} onValueChange={setTab} data-testid="g-tabs">
          <TabsList>
            <TabsTrigger value="all">{c.tabAll}</TabsTrigger>
            <TabsTrigger value="pending">{c.tabPending}</TabsTrigger>
            <TabsTrigger value="done">{c.tabDone}</TabsTrigger>
          </TabsList>
          <TabsContent value="all">{c.panelAll}</TabsContent>
          <TabsContent value="pending">{c.panelPending}</TabsContent>
          <TabsContent value="done">{c.panelDone}</TabsContent>
        </Tabs>
        <Tabs defaultValue="all" data-testid="g-tabs-line">
          <TabsList variant="line">
            <TabsTrigger value="all">{c.tabAll}</TabsTrigger>
            <TabsTrigger value="pending">{c.tabPending}</TabsTrigger>
            <TabsTrigger value="done" disabled>
              {c.tabDone}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="all">{c.panelAll}</TabsContent>
          <TabsContent value="pending">{c.panelPending}</TabsContent>
        </Tabs>
      </Section>

      <Section id="g-badges" title={c.badges}>
        <div className="flex flex-wrap items-center gap-2">
          {TONES.map(t => (
            <StatusBadge key={t} tone={t}>
              {t}
            </StatusBadge>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>admin</Badge>
          <Badge variant="secondary">secondary</Badge>
          <Badge variant="destructive">destructive</Badge>
          <Badge variant="outline">outline</Badge>
        </div>
      </Section>
    </div>
  );
}
