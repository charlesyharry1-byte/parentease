export type SchoolProfile = {
  school_name: string;
  neighborhood: string;
};

export const DEFAULT_SCHOOL_NAME = "ParentEase Partner School";
export const DEFAULT_SCHOOL_NEIGHBORHOOD = "";
export const SCHOOL_PROFILE_KEY = "parentease.schoolProfile";

export const DEFAULT_SCHOOL_PROFILE: SchoolProfile = {
  school_name: DEFAULT_SCHOOL_NAME,
  neighborhood: DEFAULT_SCHOOL_NEIGHBORHOOD,
};

let cachedProfile: SchoolProfile = { ...DEFAULT_SCHOOL_PROFILE };

function cleanName(value: string | null | undefined): string {
  const trimmed = String(value ?? "").trim();
  return trimmed || DEFAULT_SCHOOL_NAME;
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
    cachedProfile = normalizeSchoolProfile(JSON.parse(raw) as Partial<SchoolProfile>);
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
