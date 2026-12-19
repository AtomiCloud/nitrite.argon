'use client';

import { Check, ChevronDown, Plus, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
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

/**
 * The saved-passenger dropdown. A phone gets a bottom sheet (big rows, search above the keyboard), a desktop a
 * popover under the field. Same list in both: "+ New passenger" first, then the saved ones, a search box once the list
 * is long. It is a combobox: arrows move, Enter picks, Esc closes and returns focus to the field.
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
      role="combobox"
      aria-haspopup="listbox"
      aria-expanded={open}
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
      <span className="truncate">{chosen ? chosen.fullName : t('choosePassenger')}</span>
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
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-2">
          {panel}
        </PopoverContent>
      </Popover>
    );

  return (
    <Drawer open={open} onOpenChange={setOpen} repositionInputs={false}>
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
  const [active, setActive] = useState(-1);
  const listRef = useRef<HTMLUListElement>(null);
  const searchable = passengers.length >= SEARCH_FROM;
  const shown = filterPassengers(passengers, query);
  // option 0 is "+ New passenger", then the matches
  const count = shown.length + 1;
  const optionId = (i: number) => `${uid}-opt-${i}`;

  function key(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      // Home / End belong to the text caret while searching
      if (searchable && (e.key === 'Home' || e.key === 'End')) return;
      e.preventDefault();
      const i = nextIndex(active, e.key, count);
      setActive(i);
      document.getElementById(optionId(i))?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      onPick(active === 0 ? null : (shown[active - 1] ?? null));
    }
  }

  const common = {
    onKeyDown: key,
    'aria-controls': `${uid}-list`,
    'aria-activedescendant': active >= 0 ? optionId(active) : undefined,
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2" data-testid="passenger-list">
      {searchable ? (
        <Input
          type="search"
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-label={t('searchPassengers')}
          placeholder={t('searchPassengers')}
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="none"
          value={query}
          onChange={e => {
            setQuery(e.target.value);
            setActive(-1);
          }}
          data-testid="passenger-search"
          className="h-12 shrink-0"
          {...common}
        />
      ) : null}
      <ul
        ref={listRef}
        id={`${uid}-list`}
        role="listbox"
        aria-label={t('savedPassengers')}
        tabIndex={searchable ? -1 : 0}
        className="-mx-1 flex min-h-0 flex-col gap-1 overflow-y-auto px-1 py-1 focus-visible:outline-none"
        {...(searchable ? {} : common)}
      >
        <Option
          id={optionId(0)}
          active={active === 0}
          selected={false}
          onPick={() => onPick(null)}
          onHover={() => setActive(0)}
          testId="passenger-option-new"
        >
          <Plus className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate font-bold">{t('newPassenger')}</span>
        </Option>
        {shown.map((p, i) => (
          <Option
            key={p.id}
            id={optionId(i + 1)}
            active={active === i + 1}
            selected={selected === p.id}
            onPick={() => onPick(p)}
            onHover={() => setActive(i + 1)}
            testId="passenger-option"
          >
            <UserRound className="size-4 shrink-0" aria-hidden="true" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">{p.fullName}</span>
              <span className="text-muted-foreground text-xs" aria-hidden="true">
                •••• {p.passportNumber.slice(-4)}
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
      data-testid={testId}
      onClick={onPick}
      onPointerMove={onHover}
      className={cn(
        'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 px-3 text-base md:min-h-11 md:text-sm',
        selected ? 'border-ink bg-sun text-sun-foreground' : 'border-transparent',
        active && !selected && 'bg-secondary',
      )}
    >
      {children}
    </li>
  );
}
