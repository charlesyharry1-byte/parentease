export type LogRetentionDays = 14 | 30;

export type SchoolProfile = {
  school_name: string;
  neighborhood: string;
  log_retention_days: LogRetentionDays;
};

export const DEFAULT_SCHOOL_NAME = "Fortland International Academy, Abuja";
export const DEFAULT_SCHOOL_NEIGHBORHOOD = "";
export const SCHOOL_PROFILE_KEY = "parentease.schoolProfile";

const LEGACY_SCHOOL_NAMES = new Set([
  "parentease partner school",
  "school portal",
]);

export const DEFAULT_LOG_RETENTION_DAYS: LogRetentionDays = 14;

export const DEFAULT_SCHOOL_PROFILE: SchoolProfile = {
  school_name: DEFAULT_SCHOOL_NAME,
  neighborhood: DEFAULT_SCHOOL_NEIGHBORHOOD,
  log_retention_days: DEFAULT_LOG_RETENTION_DAYS,
};

export function normalizeRetentionDays(value: unknown): LogRetentionDays {
  return Number(value) === 30 ? 30 : 14;
}

let cachedProfile: SchoolProfile = { ...DEFAULT_SCHOOL_PROFILE };

function isLegacySchoolName(value: string): boolean {
  return LEGACY_SCHOOL_NAMES.has(value.trim().toLowerCase());
}

function cleanName(value: string | null | undefined): string {
  const trimmed = String(value ?? "").trim();
  if (!trimmed || isLegacySchoolName(trimmed)) return DEFAULT_SCHOOL_NAME;
  return trimmed;
}

function cleanNeighborhood(value: string | null | undefined): string {
  return String(value ?? "").trim();
}

export function normalizeSchoolProfile(
  input?: Partial<SchoolProfile> | null,
): SchoolProfile {
  return {
    school_name: cleanName(input?.school_name),
    neighborhood: cleanNeighborhood(input?.neighborhood),
    log_retention_days: normalizeRetentionDays(input?.log_retention_days),
  };
}

export function getCachedSchoolProfile(): SchoolProfile {
  return cachedProfile;
}

export function getSchoolName(): string {
  if (typeof window !== "undefined") return readSchoolProfile().school_name;
  return cachedProfile.school_name || DEFAULT_SCHOOL_NAME;
}

export function getSchoolNeighborhood(): string {
  if (typeof window !== "undefined") return readSchoolProfile().neighborhood;
  return cachedProfile.neighborhood;
}

export function schoolDisplayLine(profile: SchoolProfile = cachedProfile): string {
  return profile.neighborhood
    ? `${profile.school_name} · ${profile.neighborhood}`
    : profile.school_name;
}

export function readSchoolProfile(): SchoolProfile {
  if (typeof window === "undefined") return { ...DEFAULT_SCHOOL_PROFILE };
  try {
    const raw = window.localStorage.getItem(SCHOOL_PROFILE_KEY);
    if (!raw) {
      cachedProfile = { ...DEFAULT_SCHOOL_PROFILE };
      return cachedProfile;
    }
    const parsed = JSON.parse(raw) as Partial<SchoolProfile>;
    cachedProfile = normalizeSchoolProfile(parsed);
    if (String(parsed.school_name ?? "").trim() !== cachedProfile.school_name) {
      window.localStorage.setItem(SCHOOL_PROFILE_KEY, JSON.stringify(cachedProfile));
    }
    return cachedProfile;
  } catch {
    cachedProfile = { ...DEFAULT_SCHOOL_PROFILE };
    return cachedProfile;
  }
}

export function writeSchoolProfile(profile: Partial<SchoolProfile>): SchoolProfile {
  const next = normalizeSchoolProfile(profile);
  cachedProfile = next;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(SCHOOL_PROFILE_KEY, JSON.stringify(next));
  }
  return next;
}
