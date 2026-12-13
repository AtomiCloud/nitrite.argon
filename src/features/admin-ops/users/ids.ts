/** Middle-ellipsis for ids; short ids render untouched (port of argon Withdrawals/withdrawal.ts shortenId). */
export function shortenId(id: string, head = 10, tail = 4): string {
  return id.length <= head + tail + 1 ? id : `${id.slice(0, head)}…${id.slice(-tail)}`;
}
