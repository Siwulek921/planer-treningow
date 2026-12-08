"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import PlanForm, { type PlanData } from "../../../components/PlanForm";

function EditPlanContent() {
  const params = useParams<{ id: string }>();
  const [plan, setPlan] = useState<PlanData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadPlan() {
      try {
        const res = await fetch(`/api/plans/${params.id}`);
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Nie znaleziono planu.");
        }
        const data: PlanData = await res.json();
        setPlan(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Błąd pobierania planu.");
      } finally {
        setLoading(false);
      }
    }
    if (params.id) loadPlan();
  }, [params.id]);

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-success" role="status" />
        <p className="mt-2 text-muted">Ładowanie planu...</p>
      </div>
    );
  }

  if (error || !plan) {
    return (
      <div className="card p-4">
        <div className="alert alert-danger">{error || "Plan nie istnieje."}</div>
        <Link href="/" className="btn btn-outline-secondary">
          Wróć do listy planów
        </Link>
      </div>
    );
  }

  return <PlanForm mode="edit" initialPlan={plan} />;
}

export default function EditPlanPage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-5">
          <div className="spinner-border text-success" role="status" />
        </div>
      }
    >
      <EditPlanContent />
    </Suspense>
  );
}