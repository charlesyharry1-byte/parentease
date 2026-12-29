import Papa from "papaparse";
import { isSelfDismissEligible } from "./class-level";
import { normalizePhone } from "./format";
import type { BulkStudentInput } from "./types";

export const BULK_STUDENT_COLUMNS = [
  "full_name",
  "class_section",
  "bus_route",
  "parent_name",
  "parent_whatsapp",
  "term_fee",
  "fee_balance",
  "authorized_pickup_name",
  "authorized_pickup_phone",
  "can_self_dismiss",
] as const;

export const MAX_BULK_STUDENTS = 500;

const SAMPLE_ROWS: Record<(typeof BULK_STUDENT_COLUMNS)[number], string>[] = [
  {
    full_name: "Adaeze Okonkwo",
    class_section: "Crèche",
    bus_route: "Bus A",
    parent_name: "Ngozi Okonkwo",
    parent_whatsapp: "08031234567",
    term_fee: "185000",
    fee_balance: "185000",
    authorized_pickup_name: "Chinedu Okonkwo",
    authorized_pickup_phone: "08039876543",
    can_self_dismiss: "no",
  },
  {
    full_name: "Ibrahim Musa",
    class_section: "Primary 4",
    bus_route: "Bus B",
    parent_name: "Amina Musa",
    parent_whatsapp: "08035551234",
    term_fee: "185000",
    fee_balance: "45000",
    authorized_pickup_name: "Yusuf Musa",
    authorized_pickup_phone: "08031112222",
    can_self_dismiss: "yes",
  },
];

const HEADER_ALIASES: Record<string, (typeof BULK_STUDENT_COLUMNS)[number]> = {
  full_name: "full_name",
  student_name: "full_name",
  student: "full_name",
  name: "full_name",
  class_section: "class_section",
  section: "class_section",
  class: "class_section",
  class_name: "class_section",
  bus_route: "bus_route",
  bus: "bus_route",
  route: "bus_route",
  parent_name: "parent_name",
  parent: "parent_name",
  guardian_name: "parent_name",
  parent_whatsapp: "parent_whatsapp",
  parent_phone: "parent_whatsapp",
  whatsapp: "parent_whatsapp",
  phone: "parent_whatsapp",
  term_fee: "term_fee",
  fee: "term_fee",
  school_fee: "term_fee",
  fee_balance: "fee_balance",
  balance: "fee_balance",
  outstanding: "fee_balance",
  authorized_pickup_name: "authorized_pickup_name",
  pickup_name: "authorized_pickup_name",
  authorized_pickup: "authorized_pickup_name",
  authorized_pickup_phone: "authorized_pickup_phone",
  pickup_phone: "authorized_pickup_phone",
  can_self_dismiss: "can_self_dismiss",
  self_dismiss: "can_self_dismiss",
  unescorted_exit: "can_self_dismiss",
};

export type BulkPreviewRow = {
  rowNumber: number;
  input: BulkStudentInput;
  warnings: string[];
  errors: string[];
  valid: boolean;
};

export type BulkParseResult = {
  rows: BulkPreviewRow[];
  validCount: number;
  warningCount: number;
  errorCount: number;
};

function cellText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "number" && Number.isFinite(value)) {
    return Number.isInteger(value) ? String(value) : String(value);
  }
  if (typeof value === "boolean") return value ? "yes" : "no";
  return String(value).replace(/^\uFEFF/, "").trim();
}

function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

export function normalizeSpreadsheetPhone(value: unknown): string {
  const raw = cellText(value);
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10 && !digits.startsWith("0")) {
    return normalizePhone(`0${digits}`);
  }
  return normalizePhone(raw);
}

function parseMoney(value: unknown): number | null {
  const raw = cellText(value).replace(/[₦,\s]/g, "");
  if (!raw) return null;
  const amount = Number(raw);
  return Number.isFinite(amount) ? amount : null;
}

function parseBoolean(value: unknown): boolean | null {
  const raw = cellText(value).toLowerCase();
  if (!raw) return null;
  if (["yes", "y", "true", "1", "allowed"].includes(raw)) return true;
  if (["no", "n", "false", "0"].includes(raw)) return false;
  return null;
}

function mapRecord(record: Record<string, unknown>): Record<string, string> {
  const mapped: Record<string, string> = {};
  for (const [key, value] of Object.entries(record)) {
    const canonical = HEADER_ALIASES[normalizeHeader(key)];
    if (!canonical) continue;
    mapped[canonical] = cellText(value);
  }
  return mapped;
}

function isEmptyRecord(record: Record<string, string>): boolean {
  return BULK_STUDENT_COLUMNS.every((column) => !record[column]);
}

export function validateBulkStudentRow(
  record: Record<string, unknown>,
  rowNumber: number,
): BulkPreviewRow {
  const mapped = mapRecord(record);
  const warnings: string[] = [];
  const errors: string[] = [];

  const fullName = mapped.full_name?.trim() ?? "";
  const classSection = mapped.class_section?.trim() ?? "";
  const parentName = mapped.parent_name?.trim() ?? "";
  const parentWhatsapp = normalizeSpreadsheetPhone(mapped.parent_whatsapp);
  const pickupName = mapped.authorized_pickup_name?.trim() ?? "";
  const pickupPhone = normalizeSpreadsheetPhone(mapped.authorized_pickup_phone);
  const busRoute = mapped.bus_route?.trim() ?? "";
  const termFee = parseMoney(mapped.term_fee);
  const feeBalance = parseMoney(mapped.fee_balance);
  const selfDismiss = parseBoolean(mapped.can_self_dismiss);

  if (!fullName) errors.push("Student full name is required.");
  if (!classSection) errors.push("Class / section is required.");
  if (!parentName) errors.push("Parent name is required.");
  if (!mapped.parent_whatsapp?.trim()) {
    errors.push("Parent WhatsApp number is required.");
  } else if (parentWhatsapp.replace(/\D/g, "").length < 13) {
    errors.push("Parent WhatsApp number could not be normalized.");
  }

  if (mapped.term_fee && termFee == null) {
    warnings.push("Term fee is not a number, so 0 will be saved.");
  }
  if (mapped.fee_balance && feeBalance == null) {
    warnings.push("Fee balance is not a number, so 0 will be saved.");
  }
  if (!busRoute) warnings.push("No bus route was provided.");
  if (pickupName && !pickupPhone) {
    warnings.push("Authorized pickup name is present without a phone number.");
  }
  if (!pickupName && pickupPhone) {
    warnings.push("Authorized pickup phone is present without a name.");
  }
  if (mapped.can_self_dismiss && selfDismiss == null) {
    warnings.push("can_self_dismiss should be yes or no.");
  }
  if (selfDismiss && classSection && !isSelfDismissEligible(classSection)) {
    warnings.push(
      "Unescorted exit is usually reserved for Upper Primary and Secondary.",
    );
  }
  if (
    termFee != null &&
    feeBalance != null &&
    feeBalance > termFee
  ) {
    warnings.push("Fee balance is higher than the term fee.");
  }

  const input: BulkStudentInput = {
    full_name: fullName,
    class_section: classSection,
    bus_route: busRoute || undefined,
    parent_name: parentName,
    parent_whatsapp: parentWhatsapp,
    term_fee: termFee ?? 0,
    fee_balance: feeBalance ?? termFee ?? 0,
    authorized_pickup_name: pickupName || undefined,
    authorized_pickup_phone: pickupPhone || undefined,
    can_self_dismiss: Boolean(selfDismiss),
  };

  return {
    rowNumber,
    input,
    warnings,
    errors,
    valid: errors.length === 0,
  };
}

export function previewBulkStudents(
  records: Record<string, unknown>[],
): BulkParseResult {
  const rows: BulkPreviewRow[] = [];
  const seen = new Map<string, number>();

  records.forEach((record, index) => {
    const mapped = mapRecord(record);
    if (isEmptyRecord(mapped)) return;
    const preview = validateBulkStudentRow(record, index + 2);
    const key = `${preview.input.full_name.toLowerCase()}|${preview.input.parent_whatsapp}`;
    if (preview.input.full_name && preview.input.parent_whatsapp) {
      const first = seen.get(key);
      if (first) {
        preview.warnings.push(`Possible duplicate of row ${first}.`);
      } else {
        seen.set(key, preview.rowNumber);
      }
    }
    rows.push(preview);
  });

  return {
    rows,
    validCount: rows.filter((row) => row.valid).length,
    warningCount: rows.filter((row) => row.warnings.length > 0).length,
    errorCount: rows.filter((row) => !row.valid).length,
  };
}

export function downloadStudentCsvTemplate(): void {
  const csv = Papa.unparse({
    fields: [...BULK_STUDENT_COLUMNS],
    data: SAMPLE_ROWS.map((row) => BULK_STUDENT_COLUMNS.map((column) => row[column])),
  });
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "parentease-student-bulk-template.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function parseCsvText(text: string): Record<string, unknown>[] {
  const parsed = Papa.parse<Record<string, unknown>>(text.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.replace(/^\uFEFF/, "").trim(),
  });
  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new Error(parsed.errors[0]?.message || "Could not read that CSV file.");
  }
  return parsed.data;
}

async function parseExcelFile(file: File): Promise<Record<string, unknown>[]> {
  const XLSX = await import("xlsx");
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error("That spreadsheet has no sheets.");
  const sheet = workbook.Sheets[sheetName];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: false,
  });
}

export async function parseStudentSpreadsheet(file: File): Promise<BulkParseResult> {
  const name = file.name.toLowerCase();
  let records: Record<string, unknown>[] = [];
  if (name.endsWith(".csv") || file.type === "text/csv") {
    records = parseCsvText(await file.text());
  } else if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    records = await parseExcelFile(file);
  } else {
    throw new Error("Upload a .csv, .xlsx, or .xls file.");
  }

  if (records.length === 0) {
    throw new Error("That file has no student rows.");
  }

  const preview = previewBulkStudents(records);
  if (preview.rows.length === 0) {
    throw new Error(
      "No student rows were found. Use the sample template columns, starting with full_name.",
    );
  }
  if (preview.rows.length > MAX_BULK_STUDENTS) {
    throw new Error(`Import up to ${MAX_BULK_STUDENTS} students at a time.`);
  }
  return preview;
}

export function sanitizeBulkStudents(value: unknown): BulkStudentInput[] {
  if (!Array.isArray(value)) {
    throw new Error("Send an array of students to import.");
  }
  if (value.length === 0) {
    throw new Error("Add at least one student to import.");
  }
  if (value.length > MAX_BULK_STUDENTS) {
    throw new Error(`Import up to ${MAX_BULK_STUDENTS} students at a time.`);
  }

  const preview = previewBulkStudents(
    value.map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      return {
        full_name: row.full_name,
        class_section: row.class_section ?? row.section,
        bus_route: row.bus_route,
        parent_name: row.parent_name,
        parent_whatsapp: row.parent_whatsapp,
        term_fee: row.term_fee,
        fee_balance: row.fee_balance,
        authorized_pickup_name: row.authorized_pickup_name,
        authorized_pickup_phone: row.authorized_pickup_phone,
        can_self_dismiss: row.can_self_dismiss,
      };
    }),
  );

  const invalid = preview.rows.filter((row) => !row.valid);
  if (invalid.length > 0) {
    throw new Error(
      `Row ${invalid[0].rowNumber}: ${invalid[0].errors[0] || "This student row is incomplete."}`,
    );
  }
  return preview.rows.map((row) => row.input);
}
