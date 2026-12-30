import { Suspense } from "react";
import { LoadingState } from "@/components/LoadingState";

export default function AdminBillingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<LoadingState label="Calculating the ParentEase termly bill…" />}>
      {children}
    </Suspense>
  );
}
