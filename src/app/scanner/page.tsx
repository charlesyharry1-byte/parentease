"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoadingState } from "@/components/LoadingState";

export default function ScannerRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/security");
  }, [router]);
  return <LoadingState label="Opening gate security…" />;
}
