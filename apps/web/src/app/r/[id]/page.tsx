import { DEMO_RECEIPT_ID, buildDemoEnvelope } from "@/lib/demo-receipt";
import { getReceiptByDigest } from "@/lib/receipt-store";
import { ReceiptView } from "@/components/ReceiptView";

export const runtime = "nodejs";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function ReceiptPage({ params }: PageProps) {
  const { id } = await params;

  if (id === DEMO_RECEIPT_ID) {
    const envelope = buildDemoEnvelope("MATCH");
    return <ReceiptView id={id} envelope={envelope} />;
  }

  if (id === "demo-mismatch") {
    const envelope = buildDemoEnvelope("MISMATCH");
    return (
      <ReceiptView
        id={id}
        envelope={envelope}
        staged
        stagedLabel="Staged contradiction: evidence YES, resolver settled NO"
      />
    );
  }

  const result = await getReceiptByDigest(id).then(
    (stored) => ({ stored, unavailable: false }),
    () => ({ stored: null, unavailable: true }),
  );
  if (result.unavailable) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="font-display text-3xl font-semibold">Receipt storage unavailable</h1>
        <p className="mt-3 text-[var(--ink-muted)]">Please retry shortly.</p>
      </main>
    );
  }
  const { stored } = result;
  if (!stored) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <p className="desk-kicker">Receipt</p>
        <h1 className="mt-2 font-display text-3xl font-semibold">Not found</h1>
        <p className="mt-3 text-[var(--ink-muted)]">
          No published receipt for{" "}
          <span className="font-mono text-[var(--cyan)]">{id}</span>.
        </p>
      </main>
    );
  }

  return <ReceiptView id={stored.digest} envelope={stored.envelope} />;
}
