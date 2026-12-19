'use client';
import { useTranslations } from 'next-intl';
import { radioGroupKeyDown } from '@/components/radio-keys';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import { DIRECTIONS, isDirection, type Direction } from './query';

/**
 * What a segment says, and the full route that describes it to assistive technology, per direction. Keys of
 * `schedules`: BunnyBooker's own, reused rather than copied into another namespace.
 */
const LABEL = { WToJ: 'woodlandsToJb', JToW: 'jbToWoodlands' } as const;
const ROUTE = { WToJ: 'woodlandsToJbSentral', JToW: 'jbSentralToWoodlands' } as const;

/**
 * Which way you travel, asked the way BunnyBooker's Purchase Tickets page asks it: both routes are written out
 * side by side and the chosen one is raised, so one tap on the words picks a direction. There is no swap button
 * to decode and no From/To pair to re-read after it flips. The Trips filter's direction toggle says the same two
 * labels.
 *
 * - Accessible name of the group: pass `labelId` (the id of the visible label) or `label`.
 * - A route is named by the words on it, so a voice-control user says what is on screen (WCAG 2.5.3). BunnyBooker
 *   puts the full station names in an aria-label over the words; "JB Sentral to Woodlands" does not contain
 *   "JB to Woodlands", so that name would not match. Here the full route is the route's description instead.
 * - It is a radiogroup: arrow keys move between the two routes and check the one they land on, Enter/Space picks;
 *   tapping the route that is already chosen keeps it (a direction is always selected).
 * - The track has a fixed height, so a wider fallback font can only wrap a label inside its segment, never move
 *   anything below the control.
 */
export function DirectionPicker({
  value,
  onChange,
  label,
  labelId,
  className,
}: {
  value: Direction;
  onChange: (next: Direction) => void;
  /** Accessible name when there is no visible label. */
  label?: string;
  /** id of the visible label naming this group. */
  labelId?: string;
  /** Layout only (width); the look never varies. */
  className?: string;
}) {
  const t = useTranslations('schedules');
  return (
    <ToggleGroup
      type="single"
      value={value}
      // tapping the chosen route reports "" (Radix would deselect it): keep the direction instead
      onValueChange={next => {
        if (isDirection(next)) onChange(next);
      }}
      aria-label={label}
      aria-labelledby={labelId}
      // Radix's roving focus only moves focus with the arrow keys; a radiogroup checks the radio they land on
      onKeyDown={radioGroupKeyDown}
      className={cn('h-12 w-full', className)}
      data-testid="direction-picker"
    >
      {DIRECTIONS.map(direction => (
        <ToggleGroupItem
          key={direction}
          value={direction}
          aria-description={t(ROUTE[direction])}
          // the unchosen route is read too (both are the choice), so it keeps at least a 6.2:1 contrast in every
          // palette, light and dark, instead of the toggle's usual 60% ink; a label that does not fit wraps inside
          // its fixed-height segment
          className="data-[spacing=0]:text-foreground/75 h-12 min-w-0 flex-1 px-2 text-[0.8125rem] font-bold whitespace-normal min-[375px]:text-sm sm:text-base"
        >
          {t(LABEL[direction])}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
