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
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { listParentChildren } from "@/lib/store";
import type { Student } from "@/lib/types";

type ParentPortalValue = {
  children: Student[];
  selectedId: string | null;
  selected: Student | null;
  setSelectedId: (id: string) => void;
  ready: boolean;
};

const ParentPortalContext = createContext<ParentPortalValue | null>(null);
const STORAGE_KEY = "parentease.parent.selectedChild";

export function ParentPortalProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { students, notify, ready: dataReady } = useData();
  const [linked, setLinked] = useState<Student[]>([]);
  const [selectedId, setSelectedIdState] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const phone = session?.phone || session?.id || "";

  useEffect(() => {
    if (!phone) return;
    let cancelled = false;
    void listParentChildren()
      .then((matches) => {
        if (cancelled) return;
        setLinked(matches);
        const stored =
          typeof window !== "undefined"
            ? window.sessionStorage.getItem(STORAGE_KEY)
            : null;
        const nextId =
          (stored && matches.some((child) => child.id === stored) && stored) ||
          matches[0]?.id ||
          null;
        setSelectedIdState(nextId);
        setLoaded(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoaded(true);
        notify(
          err instanceof Error ? err.message : "Could not load linked children.",
          "error",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [phone, notify, students]);

  const liveChildren = useMemo(
    () =>
      linked.map(
        (child) => students.find((student) => student.id === child.id) || child,
      ),
    [linked, students],
  );

  const setSelectedId = useCallback((id: string) => {
    setSelectedIdState(id);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, id);
    } catch {
      // Selection still works without storage.
    }
  }, []);

  const selected =
    liveChildren.find((child) => child.id === selectedId) || liveChildren[0] || null;

  const value = useMemo<ParentPortalValue>(
    () => ({
      children: liveChildren,
      selectedId: selected?.id ?? null,
      selected,
      setSelectedId,
      ready: dataReady && loaded,
    }),
    [liveChildren, selected, setSelectedId, dataReady, loaded],
  );

  return (
    <ParentPortalContext.Provider value={value}>
      {children}
    </ParentPortalContext.Provider>
  );
}

export function useParentPortal() {
  const ctx = useContext(ParentPortalContext);
  if (!ctx) throw new Error("useParentPortal must be used within ParentPortalProvider");
  return ctx;
}
