// Owner remittances pay rental and utility income only. A security deposit
// billed on the same invoice stays in the trust account.

export interface CollectibleInvoice {
  total_amount: number;
  other_charges: number;
  other_description: string;
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function readInvoice(inv: object): CollectibleInvoice {
  const row = inv as Record<string, unknown>;
  return {
    total_amount: Number(row.total_amount || 0),
    other_charges: Number(row.other_charges || 0),
    other_description: row.other_description == null ? '' : String(row.other_description),
  };
}

export function trustDepositPortion(inv: object): number {
  const row = readInvoice(inv);
  const description = row.other_description;
  if (!description.toLowerCase().includes('security deposit')) return 0;
  const other = row.other_charges;
  const total = row.total_amount;
  if (!Number.isFinite(other) || other <= 0) return 0;
  if (!Number.isFinite(total) || total <= 0) return 0;
  return roundMoney(Math.min(other, total));
}

// Receipts settle rent and utilities before the trust deposit. Anything above
// that cap is the deposit and is not owner income.
export function ownerCollected(amountPaid: number, inv: object): number {
  const paid = Number(amountPaid || 0);
  if (!Number.isFinite(paid) || paid <= 0) return 0;
  const total = readInvoice(inv).total_amount;
  const ownerCap = Math.max(0, (Number.isFinite(total) ? total : 0) - trustDepositPortion(inv));
  return roundMoney(Math.min(paid, ownerCap));
}
