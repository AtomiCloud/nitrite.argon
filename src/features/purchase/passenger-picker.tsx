'use client';

import { Check, ChevronDown, Plus, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import type { PassengerSummary } from './model';
import { filterPassengers, nextIndex, SEARCH_FROM } from './passenger-search';

type PassengerPickerProps = {
  passengers: PassengerSummary[];
  /** id of the chosen saved passenger; null = filling in a new one. */
  selected: string | null;
  /** A saved passenger, or null for "+ New passenger". */
  onSelect: (p: PassengerSummary | null) => void;
  /** id of the visible <label> naming this field. */
  labelId: string;
  id: string;
};

const NEW = 'new';

/**
 * The saved-passenger dropdown. A button (named by the visible label + the chosen passenger) opens a named popup: a
 * bottom sheet on a phone (big rows, search), a popover under the field on desktop. The popup holds the list:
 * "+ New passenger" first, then the saved ones, and a search box once the list is long. Focus moves into the popup;
 * arrows move, Enter picks, Esc closes and returns focus to the button.
 */
export function PassengerPicker({ passengers, selected, onSelect, labelId, id }: PassengerPickerProps) {
  const t = useTranslations('flow');
  const wide = useMediaQuery('(min-width: 768px)');
  const [open, setOpen] = useState(false);
  const chosen = passengers.find(p => p.id === selected);

  const trigger = (
    <Button
      id={id}
      type="button"
      variant="outline"
      aria-labelledby={`${labelId} ${id}`}
      data-testid="passenger-picker"
      data-empty={chosen ? undefined : 'true'}
      className={cn(
        'h-(--field-h) w-full min-w-0 justify-start gap-2 text-base font-normal md:text-sm',
        'hover:shadow-field active:shadow-field hover:translate-y-0 active:translate-y-0',
        'aria-expanded:border-primary aria-expanded:ring-primary/15 aria-expanded:ring-4',
        !chosen && 'text-muted-foreground',
      )}
    >
      <UserRound aria-hidden="true" />
      {/* cut only when the field is too narrow (a 320px phone); the whole text is then a hover away */}
      <span className="truncate" title={chosen ? chosen.fullName : t('choosePassenger')}>
        {chosen ? chosen.fullName : t('choosePassenger')}
      </span>
      <ChevronDown className="ml-auto opacity-60" aria-hidden="true" />
    </Button>
  );

  const panel = (
    <PassengerList
      passengers={passengers}
      selected={selected}
      onPick={p => {
        onSelect(p);
        setOpen(false);
      }}
    />
  );

  if (wide)
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        <PopoverContent
          align="start"
          aria-label={t('savedPassengers')}
          className="flex max-h-[min(24rem,var(--radix-popover-content-available-height))] w-(--radix-popover-trigger-width) flex-col p-2"
        >
          {panel}
        </PopoverContent>
      </Popover>
    );

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>{trigger}</DrawerTrigger>
      <DrawerContent className="max-h-[85dvh]">
        <DrawerHeader>
          <DrawerTitle>{t('savedPassengers')}</DrawerTitle>
          <DrawerDescription className="sr-only">{t('choosePassenger')}</DrawerDescription>
        </DrawerHeader>
        <div className="flex min-h-0 flex-1 flex-col px-3 pb-3">{panel}</div>
      </DrawerContent>
    </Drawer>
  );
}

function PassengerList({
  passengers,
  selected,
  onPick,
}: {
  passengers: PassengerSummary[];
  selected: string | null;
  onPick: (p: PassengerSummary | null) => void;
}) {
  const t = useTranslations('flow');
  const uid = useId();
  const [query, setQuery] = useState('');
  // the highlighted option, by id (not position): a refresh that reorders or drops rows never retargets Enter
  const [activeKey, setActiveKey] = useState<string>(selected ?? NEW);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchable = passengers.length >= SEARCH_FROM;
  const shown = filterPassengers(passengers, query);
  // option 0 is "+ New passenger", then the matches
  const keys = [NEW, ...shown.map(p => p.id)];
  const active = keys.indexOf(activeKey);
  const optionId = (key: string) => `${uid}-opt-${key}`;

  // focus moves into the popup. A phone keeps the soft keyboard down (the list takes focus, search is one tap away);
  // a fine pointer (desktop) lands in the search box so typing starts at once.
  useEffect(() => {
    const typing = searchable && window.matchMedia('(pointer: fine)').matches;
    (typing ? searchRef.current : listRef.current)?.focus({ preventScroll: true });
    // a long list opens with the chosen row below the fold: bring the highlighted row into view
    document.getElementById(optionId(activeKey))?.scrollIntoView({ block: 'nearest' });
    // once, on open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function key(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      // Home / End belong to the text caret while typing in the search box
      if (e.target === searchRef.current && (e.key === 'Home' || e.key === 'End')) return;
      e.preventDefault();
      const next = keys[nextIndex(active, e.key, keys.length)] ?? NEW;
      setActiveKey(next);
      document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      onPick(active === 0 ? null : (shown[active - 1] ?? null));
    }
  }

  const activeId = active >= 0 ? optionId(keys[active]!) : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2" data-testid="passenger-list">
      {searchable ? (
        <Input
          ref={searchRef}
          type="search"
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls={`${uid}-list`}
          aria-activedescendant={activeId}
          aria-label={t('searchPassengers')}
          placeholder={t('searchPassengers')}
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="none"
          value={query}
          onKeyDown={key}
          onChange={e => {
            setQuery(e.target.value);
            // Enter on a search picks the first match; with nothing typed the highlight goes back to where it began.
            // It never lands on "+ New passenger" by itself, which would wipe the form on an uncommitted search.
            const first = filterPassengers(passengers, e.target.value)[0];
            setActiveKey(e.target.value.trim() ? (first?.id ?? '') : (selected ?? NEW));
          }}
          data-testid="passenger-search"
          className="h-12 shrink-0"
        />
      ) : null}
      <ul
        ref={listRef}
        id={`${uid}-list`}
        role="listbox"
        aria-label={t('savedPassengers')}
        aria-activedescendant={activeId}
        tabIndex={0}
        onKeyDown={key}
        className="-mx-1 flex min-h-0 flex-col gap-1 overflow-y-auto px-1 py-1 focus-visible:outline-none"
      >
        <Option
          id={optionId(NEW)}
          active={active === 0}
          selected={false}
          onPick={() => onPick(null)}
          onHover={() => setActiveKey(NEW)}
          testId="passenger-option-new"
        >
          <Plus className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate font-bold">{t('newPassenger')}</span>
        </Option>
        {shown.map(p => (
          <Option
            key={p.id}
            id={optionId(p.id)}
            active={activeKey === p.id}
            selected={selected === p.id}
            onPick={() => onPick(p)}
            onHover={() => setActiveKey(p.id)}
            testId="passenger-option"
          >
            <UserRound className="size-4 shrink-0" aria-hidden="true" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">{p.fullName}</span>
              <span className="text-muted-foreground text-xs">
                <span aria-hidden="true">•••• </span>
                {p.passportNumber.slice(-4)}
              </span>
            </span>
            {selected === p.id ? <Check className="size-4 shrink-0" aria-hidden="true" /> : null}
          </Option>
        ))}
      </ul>
      {query.trim() && shown.length === 0 ? (
        <p role="status" className="text-muted-foreground px-1 text-sm">
          {t('noPassengerMatch')}
        </p>
      ) : null}
    </div>
  );
}

function Option({
  id,
  active,
  selected,
  onPick,
  onHover,
  testId,
  children,
}: {
  id: string;
  active: boolean;
  selected: boolean;
  onPick: () => void;
  onHover: () => void;
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      data-active={active ? 'true' : undefined}
      data-testid={testId}
      onClick={onPick}
      onPointerMove={onHover}
      className={cn(
        'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 px-3 text-base md:min-h-11 md:text-sm',
        selected ? 'border-ink bg-sun text-sun-foreground' : 'border-transparent',
        // the keyboard / hover position: always visible, selected row included
        active && (selected ? 'ring-ring ring-2 ring-offset-2' : 'bg-secondary border-ink/30'),
      )}
    >
      {children}
    </li>
  );
}
