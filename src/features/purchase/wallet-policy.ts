/**
 * Whether the wallet may pay for this purchase. Mirrors zinc's rule (RequireWalletPurchase):
 * the wallet-purchase flag must be on, except that an admin's assisted purchase always goes through.
 * zinc stays the authority; this only stops the customer being offered a purchase it will refuse.
 */
export function canPayFromWallet(features: { walletPurchase: boolean }, isAdmin: boolean): boolean {
  return isAdmin || features.walletPurchase;
}
