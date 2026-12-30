export const STANDARD_SUBSCRIPTION_FEE = 5000;
export const BUS_SUBSCRIPTION_FEE = 8000;
export const STANDARD_SUBSCRIPTION_TIER = "Standard (₦5,000/term)";
export const BUS_SUBSCRIPTION_TIER = "Bus + Full Care (₦8,000/term)";

export type SubscriptionSnapshot = {
  uses_school_bus: boolean;
  subscription_tier: string;
  subscription_fee: number;
};

export function subscriptionFromBus(usesSchoolBus: boolean): SubscriptionSnapshot {
  if (usesSchoolBus) {
    return {
      uses_school_bus: true,
      subscription_tier: BUS_SUBSCRIPTION_TIER,
      subscription_fee: BUS_SUBSCRIPTION_FEE,
    };
  }
  return {
    uses_school_bus: false,
    subscription_tier: STANDARD_SUBSCRIPTION_TIER,
    subscription_fee: STANDARD_SUBSCRIPTION_FEE,
  };
}

export function parseUsesSchoolBus(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (value == null) return null;
  const raw = String(value).trim().toLowerCase();
  if (!raw) return null;
  if (["yes", "y", "true", "1", "on", "bus"].includes(raw)) return true;
  if (["no", "n", "false", "0", "off", "standard"].includes(raw)) return false;
  return null;
}

export function inferUsesSchoolBus(input: {
  uses_school_bus?: unknown;
  bus_route?: string | null;
}): boolean {
  const parsed = parseUsesSchoolBus(input.uses_school_bus);
  if (parsed != null) return parsed;
  return Boolean(input.bus_route?.trim());
}

export function billingBreakdown(students: Array<{
  uses_school_bus?: boolean;
  subscription_fee?: number;
  subscription_paid?: boolean;
}>) {
  const standard = students.filter((student) => !student.uses_school_bus);
  const bus = students.filter((student) => student.uses_school_bus);
  const standardDue = standard.length * STANDARD_SUBSCRIPTION_FEE;
  const busDue = bus.length * BUS_SUBSCRIPTION_FEE;
  const totalDue = standardDue + busDue;
  const paidStudents = students.filter((student) => student.subscription_paid);
  const totalPaid = paidStudents.reduce(
    (sum, student) =>
      sum +
      (student.subscription_fee ||
        (student.uses_school_bus ? BUS_SUBSCRIPTION_FEE : STANDARD_SUBSCRIPTION_FEE)),
    0,
  );
  const unpaid = students.filter((student) => !student.subscription_paid);
  const balanceDue = unpaid.reduce(
    (sum, student) =>
      sum +
      (student.subscription_fee ||
        (student.uses_school_bus ? BUS_SUBSCRIPTION_FEE : STANDARD_SUBSCRIPTION_FEE)),
    0,
  );
  return {
    standardCount: standard.length,
    busCount: bus.length,
    standardDue,
    busDue,
    totalDue,
    totalPaid,
    balanceDue,
    unpaidCount: unpaid.length,
    paidCount: paidStudents.length,
    studentCount: students.length,
  };
}

export const PAYSTACK_MISSING_SECRET_MESSAGE =
  "Add PAYSTACK_SECRET_KEY in Vercel Environment Variables so ParentEase can start Paystack checkout.";

export function paystackConfigured(): boolean {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim() || "";
  return Boolean(key) && !key.includes("YOUR_PAYSTACK");
}

export function paystackPublicKeyConfigured(): boolean {
  const key = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY?.trim() || "";
  return Boolean(key) && !key.includes("YOUR_PAYSTACK");
}

export type BillingSummary = ReturnType<typeof billingBreakdown> & {
  schoolName: string;
  paystackReady: boolean;
  paystackPublicReady: boolean;
  invoices: Array<{
    id: string;
    reference: string;
    amount: number;
    standard_count: number;
    bus_count: number;
    payment_mode: string;
    status: string;
    created_at: string;
    receipt_html?: string | null;
  }>;
};
