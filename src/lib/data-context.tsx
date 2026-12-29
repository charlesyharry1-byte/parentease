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
  addScanLog,
  addStudent,
  generatePickupOtp,
  listStudents,
  listTodayCareLogs,
  listTodayScanLogs,
  payFeeBalance,
} from "./store";
import { friendlyError, getSupabase } from "./supabase";
import type {
  CareLog,
  NewStudentInput,
  ScanAction,
  ScanLog,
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
  toasts: ToastMessage[];
  refresh: () => Promise<void>;
  notify: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: string) => void;
  createStudent: (input: NewStudentInput) => Promise<Student>;
  recordScan: (input: {
    student_id: string;
    action: ScanAction;
    picked_up_by?: string | null;
  }) => Promise<ScanLog>;
  recordCare: (input: {
    student_id: string;
    category: CareLog["category"];
    action: string;
    temperature?: number | null;
    note?: string | null;
    urgent?: boolean;
  }) => Promise<CareLog>;
  issueOtp: (studentId: string) => Promise<string>;
  settleFees: (studentId: string) => Promise<Student>;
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

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setError(null);
      const [nextStudents, nextScans, nextCare] = await Promise.all([
        listStudents(),
        listTodayScanLogs(),
        listTodayCareLogs(),
      ]);
      setStudents(nextStudents);
      setScanLogs(nextScans);
      setCareLogs(nextCare);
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
      void refresh();
    }, 0);
    return () => window.clearTimeout(timer);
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
            void refresh();
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "scan_logs" },
          () => {
            void refresh();
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "care_logs" },
          () => {
            void refresh();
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
      toasts,
      refresh,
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
      recordScan: async (input) => {
        try {
          const log = await addScanLog(input);
          await refresh();
          notify("Scan saved to the live activity log.", "success");
          return log;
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
