/**
 * Customer directory aggregation (Phase 9) — server-only.
 * Customers are derived from REAL records: registered User accounts merged
 * with guest-checkout order emails. Spend counts paid orders only.
 */
export interface AdminCustomerRow {
  email: string;
  name: string | null;
  phone: string | null;
  source: 'account' | 'guest';
  isActive: boolean | null; // null for guest-only (no account row)
  orderCount: number;
  paidOrderCount: number;
  totalSpentPaise: number; // paid orders only — real money, never estimated
  lastOrderAt: Date | null;
}

/** Aggregate customers from real records: User accounts + guest checkout emails. */
export async function aggregateCustomers(q: string): Promise<AdminCustomerRow[]> {
  const { prisma } = await import('@/lib/prisma');

  const [grouped, paidGrouped, users, recentOrders] = await Promise.all([
    prisma.order.groupBy({ by: ['email'], _count: { _all: true }, _max: { createdAt: true } }),
    prisma.order.groupBy({
      by: ['email'],
      where: { paymentStatus: 'PAID' },
      _count: { _all: true },
      _sum: { totalPaise: true },
    }),
    prisma.user.findMany({ select: { email: true, name: true, isActive: true, role: true } }),
    // Most-recent contact details per email (bounded scan; fine at MVP scale).
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 2000,
      select: { email: true, name: true, phone: true },
    }),
  ]);

  const paidByEmail = new Map(paidGrouped.map((g) => [g.email.toLowerCase(), g]));
  const userByEmail = new Map(users.map((u) => [u.email.toLowerCase(), u]));
  const contactByEmail = new Map<string, { name: string; phone: string }>();
  for (const o of recentOrders) {
    const key = o.email.toLowerCase();
    if (!contactByEmail.has(key)) contactByEmail.set(key, { name: o.name, phone: o.phone });
  }

  const emails = new Set<string>([...grouped.map((g) => g.email.toLowerCase()), ...userByEmail.keys()]);
  const needle = q.trim().toLowerCase();
  const rows: AdminCustomerRow[] = [...emails]
    .filter((email) => !needle || email.includes(needle) || (contactByEmail.get(email)?.name.toLowerCase().includes(needle) ?? false))
    .map((email) => {
      const g = grouped.find((x) => x.email.toLowerCase() === email);
      const paid = paidByEmail.get(email);
      const user = userByEmail.get(email);
      return {
        email,
        name: user?.name ?? contactByEmail.get(email)?.name ?? null,
        phone: contactByEmail.get(email)?.phone ?? null,
        source: (user ? 'account' : 'guest') as 'account' | 'guest',
        isActive: user ? user.isActive : null,
        orderCount: g?._count._all ?? 0,
        paidOrderCount: paid?._count._all ?? 0,
        totalSpentPaise: paid?._sum.totalPaise ?? 0,
        lastOrderAt: g?._max.createdAt ?? null,
      };
    })
    .sort((a, b) => (b.lastOrderAt?.getTime() ?? 0) - (a.lastOrderAt?.getTime() ?? 0));
  return rows;
}
