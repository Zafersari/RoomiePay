/**
 * services/balances.ts
 *
 * Pure balance-calculation logic for a shared-expense group.
 *
 * Terminology
 * -----------
 * - "paid"      : total amount a member actually paid (in TRY).
 * - "fairShare"  : what each member *should* have paid = totalExpenses / memberCount.
 * - "balance"    : paid − fairShare.
 *       positive → the member is owed money (creditor).
 *       negative → the member owes money  (debtor).
 *
 * The settlement algorithm uses a greedy approach that
 * minimises the number of individual transfers.
 */

import type { CurrencyCode } from './currency';

/* ------------------------------------------------------------------ */
/*  Public types                                                       */
/* ------------------------------------------------------------------ */

/** One member's summary in the group. */
export interface MemberBalance {
  userId: string;
  name: string;
  /** Total this member paid, converted to TRY. */
  totalPaidTRY: number;
  /** Equal share each member owes, in TRY. */
  fairShareTRY: number;
  /** totalPaidTRY − fairShareTRY.  +ve = owed,  −ve = owes. */
  balance: number;
}

/** A single optimised transfer to settle debts. */
export interface Settlement {
  fromUserId: string;
  fromName: string;
  toUserId: string;
  toName: string;
  /** Amount in TRY. */
  amount: number;
}

/** Input: one expense row, already enriched with TRY amount. */
export interface ExpenseRow {
  paidBy: string;
  amountTRY: number;
}

/** Input: one group member. */
export interface MemberRow {
  userId: string;
  name: string;
}

/* ------------------------------------------------------------------ */
/*  Core calculation                                                    */
/* ------------------------------------------------------------------ */

/**
 * Given a list of members and expenses (all amounts pre-converted to TRY),
 * returns per-member balances and optimised settlements.
 */
export function calculateBalances(
  members: MemberRow[],
  expenses: ExpenseRow[]
): { balances: MemberBalance[]; settlements: Settlement[] } {
  if (members.length === 0) {
    return { balances: [], settlements: [] };
  }

  /* 1. Sum up how much each member paid (in TRY). */
  const paidMap = new Map<string, number>();
  for (const m of members) {
    paidMap.set(m.userId, 0);
  }
  for (const e of expenses) {
    // Only count expenses paid by current members.
    if (paidMap.has(e.paidBy)) {
      paidMap.set(e.paidBy, (paidMap.get(e.paidBy) ?? 0) + e.amountTRY);
    }
  }

  /* 2. Total group spending & fair share. */
  let totalExpensesTRY = 0;
  for (const value of paidMap.values()) {
    totalExpensesTRY += value;
  }
  const fairShare = totalExpensesTRY / members.length;

  /* 3. Build per-member balances. */
  const balances: MemberBalance[] = members.map((m) => {
    const paid = paidMap.get(m.userId) ?? 0;
    return {
      userId: m.userId,
      name: m.name,
      totalPaidTRY: paid,
      fairShareTRY: fairShare,
      balance: paid - fairShare,
    };
  });

  /* 4. Compute optimised settlements (greedy). */
  const settlements = computeSettlements(balances);

  return { balances, settlements };
}

/* ------------------------------------------------------------------ */
/*  Settlement algorithm                                                */
/* ------------------------------------------------------------------ */

/**
 * Greedy settlement: always match the largest debtor with the
 * largest creditor. Produces at most (n − 1) transfers.
 *
 * We work on copies so the original balance objects aren't mutated.
 */
function computeSettlements(balances: MemberBalance[]): Settlement[] {
  // Tiny threshold to ignore floating-point dust (< 0.01 TRY).
  const EPSILON = 0.01;

  // Working copies with running balance.
  interface Entry {
    userId: string;
    name: string;
    remaining: number; // positive = creditor, negative = debtor
  }

  const entries: Entry[] = balances.map((b) => ({
    userId: b.userId,
    name: b.name,
    remaining: b.balance,
  }));

  const settlements: Settlement[] = [];

  // Keep settling until all balances are within EPSILON of zero.
  // eslint-disable-next-line no-constant-condition
  while (true) {
    // Find the biggest creditor and biggest debtor.
    let maxCreditor: Entry | null = null;
    let maxDebtor: Entry | null = null;

    for (const e of entries) {
      if (e.remaining > EPSILON) {
        if (!maxCreditor || e.remaining > maxCreditor.remaining) {
          maxCreditor = e;
        }
      }
      if (e.remaining < -EPSILON) {
        if (!maxDebtor || e.remaining < maxDebtor.remaining) {
          maxDebtor = e;
        }
      }
    }

    // If no creditor or no debtor remains, we're done.
    if (!maxCreditor || !maxDebtor) break;

    // Transfer the smaller of the two absolute values.
    const transferAmount = Math.min(
      maxCreditor.remaining,
      Math.abs(maxDebtor.remaining)
    );

    settlements.push({
      fromUserId: maxDebtor.userId,
      fromName: maxDebtor.name,
      toUserId: maxCreditor.userId,
      toName: maxCreditor.name,
      amount: transferAmount,
    });

    // Adjust running balances.
    maxCreditor.remaining -= transferAmount;
    maxDebtor.remaining += transferAmount;
  }

  return settlements;
}
