import {
  ArrowDownToLine,
  CreditCard,
  BarChart3,
  Building2,
  CircleUserRound,
  FileText,
  Landmark,
  LineChart,
  Percent,
  ReceiptText,
  ShieldCheck,
  Scale,
  TicketPercent,
  TrainFront,
  Ticket,
  UserRound,
  Users,
  UsersRound,
  ShoppingCart,
  Wallet,
  Wallet2,
  type LucideIcon,
} from 'lucide-react';
import type { NavIcon as NavIconName } from './nav-model';

const ICONS: Record<NavIconName, LucideIcon> = {
  book: TrainFront,
  trips: Ticket,
  wallet: Wallet,
  cart: ShoppingCart,
  account: CircleUserRound,
  passengers: UsersRound,
  withdrawals: ArrowDownToLine,
  transactions: ReceiptText,
  profile: UserRound,
  costs: Scale,
  discounts: TicketPercent,
  fees: Percent,
  stats: BarChart3,
  analysis: LineChart,
  pnl: Landmark,
  wallets: Wallet2,
  paymentMethods: CreditCard,
  users: Users,
  piiLog: ShieldCheck,
  partners: Building2,
  invoices: FileText,
};

/**
 * Solid glyphs for the active phone tab (Klook ref): the same pictures as the outline icons, filled, with their
 * details cut out (even-odd) so they stay readable at 20px. Drawn on a 24px grid, in `currentColor`.
 */
const FILLED: Partial<Record<NavIconName, string>> = {
  // train front: body + windscreen and two lamps cut out, two legs
  book: 'M7 2h10a3 3 0 0 1 3 3v10a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V5a3 3 0 0 1 3-3ZM6.5 5.5h11v5h-11ZM8.5 13.5a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5ZM15.5 13.5a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5ZM7 19.5l-1.7 2.4a1 1 0 0 0 1.6 1.2L9.2 19.5ZM17 19.5l1.7 2.4a1 1 0 0 1-1.6 1.2L14.8 19.5Z',
  // ticket: notched stub with the perforation cut out
  trips:
    'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5ZM12.2 7.5v2h1.6v-2ZM12.2 11v2h1.6v-2ZM12.2 14.5v2h1.6v-2Z',
  // wallet: body with the clasp cut out
  wallet:
    'M17 3a1 1 0 0 1 1 1v2h1.5A2.5 2.5 0 0 1 22 8.5v10a2.5 2.5 0 0 1-2.5 2.5h-14A3.5 3.5 0 0 1 2 17.5v-11A3.5 3.5 0 0 1 5.5 3ZM16 12h4v3.5h-4a1.75 1.75 0 0 1 0-3.5Z',
};

export function NavIcon({
  name,
  className,
  filled = false,
}: {
  name: NavIconName;
  className?: string;
  filled?: boolean;
}) {
  const solid = filled ? FILLED[name] : undefined;
  if (solid) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" data-filled="">
        <path fillRule="evenodd" d={solid} />
      </svg>
    );
  }
  const Icon = ICONS[name];
  return <Icon className={className} aria-hidden="true" />;
}
