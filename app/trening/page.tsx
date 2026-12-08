"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import SessionForm from "../../components/SessionForm";

function WorkoutLoggerContent() {
  const searchParams = useSearchParams();
  const planIdParam = searchParams.get("planId");
  const parsedPlanId = planIdParam ? Number(planIdParam) : null;
  const initialPlanId =
    parsedPlanId && Number.isInteger(parsedPlanId) && parsedPlanId > 0
      ? parsedPlanId
      : null;

  return <SessionForm mode="create" initialPlanId={initialPlanId} />;
}

export default function WorkoutPage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-5">
          <div className="spinner-border text-success" role="status" />
        </div>
      }
    >
      <WorkoutLoggerContent />
    </Suspense>
  );
}