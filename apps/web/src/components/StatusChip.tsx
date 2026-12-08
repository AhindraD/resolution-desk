type StatusChipProps = {
  label: string;
  tone?:
    | "yes"
    | "no"
    | "match"
    | "mismatch"
    | "pending"
    | "inconclusive"
    | "unverifiable"
    | "pass"
    | "fail"
    | "unknown"
    | "not_applicable"
    | "invalid_rule"
    | "warn";
};

export function StatusChip({ label, tone }: StatusChipProps) {
  const resolved = (tone ?? label.toLowerCase().replace(/\s+/g, "_")) as string;
  return (
    <span className={`desk-chip desk-chip-${resolved}`} role="status">
      {label}
    </span>
  );
}
