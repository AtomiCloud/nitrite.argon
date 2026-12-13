import type { LucideIcon } from 'lucide-react';
import { Inbox } from 'lucide-react';

export function EmptyState({
  title,
  body,
  icon: Icon = Inbox,
  action,
  titleAs: Title = 'p',
}: {
  title: string;
  body?: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
  /** Use 'h1' when the empty state is the whole page, so the page still has a heading. */
  titleAs?: 'p' | 'h1' | 'h2';
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed p-10 text-center">
      <span className="bg-muted text-muted-foreground flex size-12 items-center justify-center rounded-full">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <Title className="font-medium">{title}</Title>
      {body ? <p className="text-muted-foreground max-w-sm text-sm">{body}</p> : null}
      {action}
    </div>
  );
}
