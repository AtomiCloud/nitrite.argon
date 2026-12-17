'use client';

import { CalendarDate } from '@internationalized/date';
import { Plus, Trash2 } from 'lucide-react';
import * as React from 'react';
import { StatusBadge, type Tone } from '@/components/data/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CopyButton } from '@/components/ui/copy-button';
import { DatePicker } from '@/components/ui/date-picker';
import { FieldError, fieldErrorProps } from '@/components/ui/field-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

const VARIANTS = ['default', 'catch', 'destructive', 'outline', 'secondary', 'ghost', 'link'] as const;
const TONES: Tone[] = ['success', 'warning', 'danger', 'info', 'neutral', 'primary'];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} data-testid={id} className="surface flex flex-col gap-4 p-4 md:p-6">
      <h2 className="text-xl font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

/** A button that goes busy on click (its label changes, like "Save" → "Saving…"), to show the width holds. */
function LoadDemo() {
  const [busy, setBusy] = React.useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button data-testid="g-load" loading={busy} onClick={() => setBusy(true)}>
        {busy ? 'Saving…' : 'Save'}
      </Button>
      <Button variant="ghost" size="sm" data-testid="g-load-reset" onClick={() => setBusy(false)}>
        Reset
      </Button>
    </div>
  );
}

/** Design-review page (AUTH_MOCK only): one of everything, so a screenshot shows the whole primitive set. */
export function Gallery() {
  const [day, setDay] = React.useState<CalendarDate | undefined>(new CalendarDate(2026, 12, 21));
  const [gender, setGender] = React.useState('M');
  const [tab, setTab] = React.useState('all');
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6">
      <h1 className="text-3xl font-extrabold">UI gallery</h1>

      <Section id="g-buttons" title="Buttons">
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
          <Button loading>Saving…</Button>
          <Button loading variant="catch">
            Snatching…
          </Button>
          <LoadDemo />
          <Button loading variant="outline" size="sm">
            <Plus aria-hidden="true" />
            Add card
          </Button>
        </div>
      </Section>

      <Section id="g-fields" title="Fields">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-name">Full name</Label>
            <Input id="g-name" defaultValue="Aisyah Rahman" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-passport">Passport number</Label>
            <Input id="g-passport" placeholder="A1234567" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-bad">Invalid</Label>
            <div>
              <Input
                id="g-bad"
                defaultValue="oops"
                {...fieldErrorProps('g-bad-error', 'Enter your name as on the passport')}
              />
              <FieldError id="g-bad-error">Enter your name as on the passport</FieldError>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-off">Disabled</Label>
            <Input id="g-off" disabled defaultValue="locked" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-select">Select</Label>
            <Select defaultValue="b">
              <SelectTrigger id="g-select" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="a">Wallet top-up</SelectItem>
                <SelectItem value="b">Booking</SelectItem>
                <SelectItem value="c">Refund</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label id="g-date-label">Date</Label>
            <DatePicker
              labelId="g-date-label"
              size="lg"
              placeholder="Pick a date"
              value={day}
              onChange={setDay}
              today={new CalendarDate(2026, 12, 18)}
              min={new CalendarDate(2026, 12, 18)}
            />
          </div>
        </div>
        <Label className="gap-3">
          <Checkbox defaultChecked /> Save this passenger
        </Label>
        <Label className="gap-3">
          <Checkbox /> Not checked
        </Label>
      </Section>

      <Section id="g-copy" title="Copy">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-muted-foreground text-sm">Ticket no.</span>
          <span className="font-mono text-sm font-bold">KTM-2048-7731</span>
          <CopyButton value="KTM-2048-7731" label="Copy ticket number" />
        </div>
      </Section>

      <Section id="g-segments" title="Segmented controls and tabs">
        <ToggleGroup
          type="single"
          variant="outline"
          value={gender}
          onValueChange={v => v && setGender(v)}
          aria-label="Gender"
        >
          <ToggleGroupItem value="M">M</ToggleGroupItem>
          <ToggleGroupItem value="F">F</ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup type="single" variant="outline" value="en" aria-label="Language" className="w-full">
          <ToggleGroupItem value="en" className="flex-1">
            English
          </ToggleGroupItem>
          <ToggleGroupItem value="ms" className="flex-1">
            Melayu
          </ToggleGroupItem>
          <ToggleGroupItem value="zh" className="flex-1">
            中文
          </ToggleGroupItem>
        </ToggleGroup>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="done">Done</TabsTrigger>
          </TabsList>
        </Tabs>
      </Section>

      <Section id="g-badges" title="Badges">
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
    </main>
  );
}
