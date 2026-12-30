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
import { useAuth } from "./auth-context";
import { friendlyError } from "./errors";
import {
  DEFAULT_SCHOOL_PROFILE,
  readSchoolProfile,
  writeSchoolProfile,
  type SchoolProfile,
} from "./school-profile";
import {
  addCareLog,
  addCareLogs,
  addStaff,
  addStudent,
  addStudentsBulk,
  applyDerivedCustody,
  createPickupPass,
  deleteStaff,
  generatePickupOtp,
  listAdminStudents,
  loadDesk,
  saveSchoolProfile,
  setSelfDismiss,
  transferCustody,
} from "./store";
import { setStudentBusTier } from "./admin-client";
import type {
  BulkStudentInput,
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
  notify: (message: string, tone?: ToastTone, durationMs?: number) => void;
  dismissToast: (id: string) => void;
  createStudent: (input: NewStudentInput) => Promise<Student>;
  createStudentsBulk: (students: BulkStudentInput[]) => Promise<Student[]>;
  createStaff: (input: NewStaffInput) => Promise<StaffAccount>;
  removeStaff: (id: string) => Promise<void>;
  recordCustody: (
    input: {
      student_id: string;
      action: ScanAction;
      status: string;
      holder: string;
    },
    options?: { silent?: boolean },
  ) => Promise<{ student: Student; log: ScanLog; gpsStopped?: boolean }>;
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
  updateBusTier: (
    studentId: string,
    usesSchoolBus: boolean,
    busRoute?: string | null,
  ) => Promise<Student>;
  updateSelfDismiss: (studentId: string, canSelfDismiss: boolean) => Promise<Student>;
  whatsapp: WhatsAppPreviewPayload | null;
  showWhatsApp: (payload: WhatsAppPreviewPayload) => void;
  hideWhatsApp: () => void;
};

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { session, ready: authReady } = useAuth();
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
  const asParent = session?.role === "parent";
  const sessionId = session?.id ?? null;
  const sessionRole = session?.role ?? null;

  const notify = useCallback((message: string, tone: ToastTone = "info", durationMs = 4200) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, durationMs);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const refresh = useCallback(async (options?: { silent?: boolean }) => {
    if (!session) {
      setStudents([]);
      setScanLogs([]);
      setCareLogs([]);
      setStaff([]);
      setReady(true);
      setLoading(false);
      return;
    }
    if (!options?.silent) setLoading(true);
    try {
      setError(null);
      const desk = await loadDesk();
      const roster =
        session.role === "admin" ? await listAdminStudents() : desk.students;
      setStudents(applyDerivedCustody(roster, desk.scanLogs));
      setScanLogs(desk.scanLogs);
      setCareLogs(desk.careLogs);
      setStaff(desk.staff);
      setSchoolProfile(writeSchoolProfile(desk.schoolProfile));
    } catch (err) {
      const message = friendlyError(err);
      setError(message);
      notify(message, "error");
    } finally {
      setReady(true);
      setLoading(false);
    }
  }, [notify, session]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSchoolProfile(readSchoolProfile());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const timer = window.setTimeout(() => {
      setStudents([]);
      setScanLogs([]);
      setCareLogs([]);
      setStaff([]);
      setReady(false);
      void refresh();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [authReady, refresh, sessionId, sessionRole]);

  useEffect(() => {
    const syncLive = () => {
      if (document.visibilityState === "hidden") return;
      void refresh({ silent: true });
    };
    window.addEventListener("focus", syncLive);
    document.addEventListener("visibilitychange", syncLive);
    const timer = window.setInterval(syncLive, 8000);
    return () => {
      window.removeEventListener("focus", syncLive);
      document.removeEventListener("visibilitychange", syncLive);
      window.clearInterval(timer);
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
          setSchoolProfile(writeSchoolProfile(profile));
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
      createStudentsBulk: async (students) => {
        try {
          const imported = await addStudentsBulk(students);
          await refresh();
          notify(
            imported.length === 1
              ? "1 student was imported to the register."
              : `${imported.length} students were imported to the register.`,
            "success",
          );
          return imported;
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
      recordCustody: async (input, options) => {
        try {
          const result = await transferCustody(input);
          await refresh({ silent: true });
          if (!options?.silent) {
            notify("Custody updated in real time.", "success");
          }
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
          const pass = await createPickupPass(studentId, input, asParent);
          await refresh();
          notify("Pickup assistant pass is ready to share.", "success");
          return pass;
        } catch (err) {
          const message = friendlyError(err);
          notify(message, "error");
          throw new Error(message);
        }
      },
      updateBusTier: async (studentId, usesSchoolBus, busRoute) => {
        try {
          const student = await setStudentBusTier(studentId, usesSchoolBus, busRoute);
          await refresh();
          notify(
            usesSchoolBus
              ? `${student.full_name} is now on Bus Tracking + Full Care (₦8,000/term).`
              : `${student.full_name} is now on Standard Care & Gate (₦5,000/term).`,
            "success",
          );
          return student;
        } catch (err) {
          const message = friendlyError(err);
          notify(message, "error");
          throw new Error(message);
        }
      },
      updateSelfDismiss: async (studentId, canSelfDismiss) => {
        try {
          const student = await setSelfDismiss(studentId, canSelfDismiss, asParent);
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
      asParent,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
}
