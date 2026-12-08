"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { PlanData } from "../components/PlanForm";

const SPLIT_FILTERS = ["Wszystkie", "PPL", "UL", "FBW", "Split", "Inny"];

function PlansContent() {
  const searchParams = useSearchParams();
  const initialMsg = searchParams.get("msg");

  const [plans, setPlans] = useState<PlanData[]>([]);
  const [activeSplit, setActiveSplit] = useState("Wszystkie");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(initialMsg);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  async function fetchPlans(split: string) {
    setLoading(true);
    setError(null);
    try {
      const url = split === "Wszystkie" ? "/api/plans" : `/api/plans?split=${encodeURIComponent(split)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Nie udało się pobrać planów treningowych.");
      const data: PlanData[] = await res.json();
      setPlans(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wystąpił błąd podczas ładowania.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchPlans(activeSplit);
  }, [activeSplit]);

  async function handleDelete(planId: number) {
    setDeletingId(planId);
    setError(null);
    try {
      const res = await fetch(`/api/plans/${planId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Nie udało się usunąć planu.");
      }
      setPlans((prev) => prev.filter((p) => p.id !== planId));
      setConfirmDeleteId(null);
      setNotice("Plan został usunięty.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd podczas usuwania.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h1 className="h2 mb-1">Twoje plany treningowe</h1>
          <p className="text-muted mb-0">
            Wybierz gotową rozpiskę, aby zapisać trening na siłowni, lub utwórz własny plan.
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link href="/plany/nowy" className="btn btn-success">
            + Nowy plan
          </Link>
          <Link href="/trening" className="btn btn-dark">
            Zapisz trening
          </Link>
        </div>
      </div>

      {notice && (
        <div className="alert alert-success alert-dismissible fade show" role="alert">
          {notice}
          <button
            type="button"
            className="btn-close"
            aria-label="Zamknij"
            onClick={() => setNotice(null)}
          />
        </div>
      )}

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {/* Filtry systemu treningowego */}
      <div className="d-flex flex-wrap gap-2 mb-4" role="group" aria-label="Filtruj według systemu">
        {SPLIT_FILTERS.map((split) => (
          <button
            key={split}
            type="button"
            className={`btn btn-sm ${
              activeSplit === split ? "btn-success" : "btn-outline-secondary bg-white"
            }`}
            onClick={() => setActiveSplit(split)}
          >
            {split}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-success" role="status" />
          <p className="mt-2 text-muted">Ładowanie planów...</p>
        </div>
      ) : plans.length === 0 ? (
        <div className="card p-4 text-center">
          <p className="mb-3 text-muted">
            Brak planów dla wybranego filtra ({activeSplit}).
          </p>
          <div>
            <Link href="/plany/nowy" className="btn btn-success">
              Utwórz pierwszy plan
            </Link>
          </div>
        </div>
      ) : (
        <div className="row g-4">
          {plans.map((plan) => (
            <div className="col-12 col-md-6 col-lg-4" key={plan.id}>
              <div className="card h-100 d-flex flex-column">
                <div className="card-body d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <h2 className="h5 card-title mb-0">{plan.name}</h2>
                    <span className="badge bg-success badge-split">{plan.split_type}</span>
                  </div>

                  {plan.description && (
                    <p className="card-text text-muted small mb-3">{plan.description}</p>
                  )}

                  <ul className="list-group list-group-flush mb-3 flex-grow-1">
                    {plan.exercises.map((ex, index) => (
                      <li
                        key={`${plan.id}-${ex.exercise_id}-${index}`}
                        className="list-group-item px-0 py-2 d-flex justify-content-between align-items-center gap-2"
                      >
                        <div>
                          <div className="fw-medium small">{ex.name}</div>
                          <span className="text-muted" style={{ fontSize: "0.75rem" }}>
                            {ex.muscle_group} ·{" "}
                            <a
                              href={ex.musclewiki_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-decoration-none text-success"
                            >
                              MuscleWiki ↗
                            </a>
                          </span>
                        </div>
                        <span className="badge text-bg-light border">
                          {ex.target_sets} × {ex.target_reps}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="d-grid gap-2 mt-auto">
                    <Link href={`/trening?planId=${plan.id}`} className="btn btn-success btn-sm">
                      Rozpocznij ten trening
                    </Link>

                    <div className="d-flex gap-2">
                      <Link
                        href={`/plany/${plan.id}`}
                        className="btn btn-outline-dark btn-sm flex-grow-1"
                      >
                        Edytuj
                      </Link>
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm flex-grow-1"
                        onClick={() => setConfirmDeleteId(plan.id)}
                      >
                        Usuń
                      </button>
                    </div>

                    {confirmDeleteId === plan.id && (
                      <div className="alert alert-warning p-2 mb-0 mt-1 small">
                        <div className="mb-2">Na pewno usunąć plan „{plan.name}”?</div>
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            className="btn btn-danger btn-sm flex-grow-1"
                            disabled={deletingId === plan.id}
                            onClick={() => handleDelete(plan.id)}
                          >
                            {deletingId === plan.id ? "Usuwanie..." : "Tak, usuń"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm flex-grow-1"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Anuluj
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-5">
          <div className="spinner-border text-success" role="status" />
        </div>
      }
    >
      <PlansContent />
    </Suspense>
  );
}