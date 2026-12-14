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
  Scale,
  TicketPercent,
  TrainFront,
  Ticket,
  UserRound,
  Users,
  UsersRound,
  Wallet,
  Wallet2,
  type LucideIcon,
} from 'lucide-react';
import type { NavIcon as NavIconName } from './nav-model';

const ICONS: Record<NavIconName, LucideIcon> = {
  book: TrainFront,
  trips: Ticket,
  wallet: Wallet,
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
  partners: Building2,
  invoices: FileText,
};

export function NavIcon({ name, className }: { name: NavIconName; className?: string }) {
  const Icon = ICONS[name];
  return <Icon className={className} aria-hidden="true" />;
}
