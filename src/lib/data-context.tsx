"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  addCareLog,
  addCareLogs,
  addStaff,
  addStudent,
  applyDerivedCustody,
  createPickupPass,
  deleteStaff,
  ensureDemoStaff,
  generatePickupOtp,
  listStaff,
  listStudents,
  listTodayCareLogs,
  listTodayScanLogs,
  loadSchoolProfile,
  payFeeBalance,
  saveSchoolProfile,
  setSelfDismiss,
  transferCustody,
} from "./store";
import {
  DEFAULT_SCHOOL_PROFILE,
  readSchoolProfile,
  SCHOOL_PROFILE_KEY,
  type SchoolProfile,
} from "./school-profile";
import { friendlyError, getSupabase } from "./supabase";
import type {
  CareLog,
  NewStaffInput,
  NewStudentInput,
  PickupPass,
  ScanAction,
  ScanLog,
  StaffAccount,
  Student,
  ToastMessage,
  ToastTone,
  WhatsAppPreviewPayload,
} from "./types";

type DataContextValue = {
  ready: boolean;
  loading: boolean;
  error: string | null;
  students: Student[];
  scanLogs: ScanLog[];
  careLogs: CareLog[];
  staff: StaffAccount[];
  schoolProfile: SchoolProfile;
  toasts: ToastMessage[];
  refresh: (options?: { silent?: boolean }) => Promise<void>;
  updateSchoolProfile: (input: Partial<SchoolProfile>) => Promise<SchoolProfile>;
  notify: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: string) => void;
  createStudent: (input: NewStudentInput) => Promise<Student>;
  createStaff: (input: NewStaffInput) => Promise<StaffAccount>;
  removeStaff: (id: string) => Promise<void>;
  recordCustody: (input: {
    student_id: string;
    action: ScanAction;
    status: string;
    holder: string;
  }) => Promise<{ student: Student; log: ScanLog }>;
  recordCare: (input: {
    student_id: string;
    category: CareLog["category"];
    action: string;
    temperature?: number | null;
    note?: string | null;
    urgent?: boolean;
    logged_by?: string | null;
  }) => Promise<CareLog>;
  recordCareBatch: (
    inputs: {
      student_id: string;
      category: CareLog["category"];
      action: string;
      temperature?: number | null;
      note?: string | null;
      urgent?: boolean;
      logged_by?: string | null;
    }[],
  ) => Promise<CareLog[]>;
  issueOtp: (studentId: string) => Promise<string>;
  issuePickupPass: (
    studentId: string,
    input: { name: string; phone: string; relationship: string },
  ) => Promise<PickupPass>;
  settleFees: (studentId: string) => Promise<Student>;
  updateSelfDismiss: (studentId: string, canSelfDismiss: boolean) => Promise<Student>;
  whatsapp: WhatsAppPreviewPayload | null;
  showWhatsApp: (payload: WhatsAppPreviewPayload) => void;
  hideWhatsApp: () => void;
};

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [scanLogs, setScanLogs] = useState<ScanLog[]>([]);
  const [careLogs, setCareLogs] = useState<CareLog[]>([]);
  const [staff, setStaff] = useState<StaffAccount[]>([]);
  const [schoolProfile, setSchoolProfile] = useState<SchoolProfile>(DEFAULT_SCHOOL_PROFILE);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [whatsapp, setWhatsapp] = useState<WhatsAppPreviewPayload | null>(null);

  const notify = useCallback((message: string, tone: ToastTone = "info") => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const refresh = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) setLoading(true);
    try {
      setError(null);
      const [nextStudents, nextScans, nextCare, nextStaff, nextProfile] = await Promise.all([
        listStudents(),
        listTodayScanLogs(),
        listTodayCareLogs(),
        listStaff().catch(() => [] as StaffAccount[]),
        loadSchoolProfile(),
      ]);
      setStudents(applyDerivedCustody(nextStudents, nextScans));
      setScanLogs(nextScans);
      setCareLogs(nextCare);
      setStaff(nextStaff);
      setSchoolProfile(nextProfile);
    } catch (err) {
      const message = friendlyError(err);
      setError(message);
      notify(message, "error");
    } finally {
      setReady(true);
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSchoolProfile(readSchoolProfile());
      void ensureDemoStaff().finally(() => {
        void refresh();
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  useEffect(() => {
    const syncLive = () => {
      if (document.visibilityState === "hidden") return;
      void refresh({ silent: true });
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === SCHOOL_PROFILE_KEY) {
        setSchoolProfile(readSchoolProfile());
      }
    };
    window.addEventListener("focus", syncLive);
    document.addEventListener("visibilitychange", syncLive);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("focus", syncLive);
      document.removeEventListener("visibilitychange", syncLive);
      window.removeEventListener("storage", onStorage);
    };
  }, [refresh]);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof getSupabase>["channel"]> | null =
      null;
    try {
      const supabase = getSupabase();
      channel = supabase
        .channel("parentease-live")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "students" },
          () => {
            void refresh({ silent: true });
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "scan_logs" },
          () => {
            void refresh({ silent: true });
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "care_logs" },
          () => {
            void refresh({ silent: true });
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "staff_accounts" },
          () => {
            void refresh({ silent: true });
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "school_profile" },
          () => {
            void refresh({ silent: true });
          },
        )
        .subscribe();
    } catch {
      // Initial refresh already reports configuration errors.
    }
    return () => {
      if (channel) {
        void getSupabase().removeChannel(channel);
      }
    };
  }, [refresh]);

  const value = useMemo<DataContextValue>(
    () => ({
      ready,
      loading,
      error,
      students,
      scanLogs,
      careLogs,
      staff,
      schoolProfile,
      toasts,
      refresh,
      updateSchoolProfile: async (input) => {
        try {
          const profile = await saveSchoolProfile(input);
          setSchoolProfile(profile);
          notify("School profile saved for badges, alerts, and the parent portal.", "success");
          return profile;
        } catch (err) {
          const message = friendlyError(err);
          notify(message, "error");
          throw new Error(message);
        }
      },
      notify,
      dismissToast,
      createStudent: async (input) => {
        try {
          const student = await addStudent(input);
          await refresh();
          notify(`${student.full_name} was saved to the student register.`, "success");
          return student;
        } catch (err) {
          const message = friendlyError(err);
          notify(message, "error");
          throw new Error(message);
        }
      },
      createStaff: async (input) => {
        try {
          const account = await addStaff(input);
          await refresh();
          notify(`${account.full_name} can now sign in.`, "success");
          return account;
        } catch (err) {
          const message = friendlyError(err);
          notify(message, "error");
          throw new Error(message);
        }
      },
      removeStaff: async (id) => {
        try {
          await deleteStaff(id);
          await refresh();
          notify("Staff account removed.", "success");
        } catch (err) {
          const message = friendlyError(err);
          notify(message, "error");
          throw new Error(message);
        }
      },
      recordCustody: async (input) => {
        try {
          const result = await transferCustody(input);
          await refresh();
          notify("Custody updated in real time.", "success");
          return result;
        } catch (err) {
          const message = friendlyError(err);
          notify(message, "error");
          throw new Error(message);
        }
      },
      recordCare: async (input) => {
        try {
          const log = await addCareLog(input);
          await refresh();
          notify("Care update saved.", "success");
          return log;
        } catch (err) {
          const message = friendlyError(err);
          notify(message, "error");
          throw new Error(message);
        }
      },
      recordCareBatch: async (inputs) => {
        try {
          const logs = await addCareLogs(inputs);
          await refresh();
          notify(
            logs.length === 1
              ? "Care update saved."
              : `${logs.length} care updates saved.`,
            "success",
          );
          return logs;
        } catch (err) {
          const message = friendlyError(err);
          notify(message, "error");
          throw new Error(message);
        }
      },
      issueOtp: async (studentId) => {
        try {
          const otp = await generatePickupOtp(studentId);
          await refresh();
          notify("New pickup code saved for today.", "success");
          return otp;
        } catch (err) {
          const message = friendlyError(err);
          notify(message, "error");
          throw new Error(message);
        }
      },
      issuePickupPass: async (studentId, input) => {
        try {
          const pass = await createPickupPass(studentId, input);
          await refresh();
          notify("Pickup assistant pass is ready to share.", "success");
          return pass;
        } catch (err) {
          const message = friendlyError(err);
          notify(message, "error");
          throw new Error(message);
        }
      },
      settleFees: async (studentId) => {
        try {
          const student = await payFeeBalance(studentId);
          await refresh();
          notify("Fee payment recorded. Balance is now cleared.", "success");
          return student;
        } catch (err) {
          const message = friendlyError(err);
          notify(message, "error");
          throw new Error(message);
        }
      },
      updateSelfDismiss: async (studentId, canSelfDismiss) => {
        try {
          const student = await setSelfDismiss(studentId, canSelfDismiss);
          await refresh();
          notify(
            canSelfDismiss
              ? "Unescorted gate exit is now allowed at closing time."
              : "Unescorted gate exit is now turned off.",
            "success",
          );
          return student;
        } catch (err) {
          const message = friendlyError(err);
          notify(message, "error");
          throw new Error(message);
        }
      },
      whatsapp,
      showWhatsApp: setWhatsapp,
      hideWhatsApp: () => setWhatsapp(null),
    }),
    [
      ready,
      loading,
      error,
      students,
      scanLogs,
      careLogs,
      staff,
      schoolProfile,
      toasts,
      refresh,
      notify,
      dismissToast,
      whatsapp,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
}
