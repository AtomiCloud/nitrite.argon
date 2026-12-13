export interface MockUser {
  id: string;
  username: string;
  email: string | null;
  emailVerified: boolean;
  roles: string[];
  extraRoles: string[];
  usable: number;
  withdrawing: boolean;
}
export interface WithdrawalSettings {
  cardRefundEnabled: boolean;
  payNowMode: string;
  sweepEnabled: boolean;
}
export const DEFAULT_WITHDRAWAL_SETTINGS: WithdrawalSettings;
export const withdrawalSettings: WithdrawalSettings;
export function resetWithdrawalSettings(next?: Partial<WithdrawalSettings>): WithdrawalSettings;
export const users: MockUser[];
export function resetUsers(): MockUser[];
