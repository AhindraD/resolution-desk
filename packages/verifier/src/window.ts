/**
 * v1 window: after opening slot S and at or before cutoff C.
 * Qualifying upgrade slots satisfy S < slot <= C.
 */
export function isQualifyingUpgradeSlot(
  slot: bigint,
  startSlot: bigint,
  endSlot: bigint,
): boolean {
  return slot > startSlot && slot <= endSlot;
}

export function describeWindowPolicy(): string {
  return "after opening slot S and at or before cutoff C (S < upgradeSlot <= C)";
}
