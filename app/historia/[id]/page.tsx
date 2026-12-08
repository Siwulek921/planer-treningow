"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import SessionForm from "../../../components/SessionForm";

interface ExerciseComparison {
  id: number;
  exercise_id: number | null;
  exercise_name: string;
  muscle_group: string;
  sets: number;
  reps: number;
  weight: number;
  volume: number;
  previous: {
    sets: number;
    reps: number;
    weight: number;
    volume: number;
    weight_diff: number;
    volume_diff: number;
  } | null;
}

interface SessionDetails {
  id: number;
  plan_id: number | null;
  name: string;
  split_type: string;
  session_date: string;
  notes: string;
  total_volume: number;
  previous_session: {
    id: number;
    name: string;
    session_date: string;
    total_volume: number;
    volume_diff: number;
  } | null;
  exercises: ExerciseComparison[];
}

function formatDiff(val: number, unit: string): string {
  if (val > 0) return `+${val} ${unit}`;
  if (val < 0) return `${val} ${unit}`;
  return `0 ${unit}`;
}

function SessionDetailsContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [session, setSession] = useState<SessionDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(searchParams.get("msg"));
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadSession = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/sessions/${params.id}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Nie znaleziono sesji treningowej.");
      }
      const data: SessionDetails = await res.json();
      setSession(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd podczas pobierania sesji.");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    if (params.id) loadSession();
  }, [params.id, loadSession]);

  async function handleDelete() {
    if (!session) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/sessions/${session.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Nie udało się usunąć sesji.");
      router.push("/historia?msg=Sesja+została+usunięta");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd usuwania.");
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-success" role="status" />
        <p className="mt-2 text-muted">Ładowanie podsumowania treningu...</p>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="card p-4">
        <div className="alert alert-danger">{error || "Sesja nie istnieje."}</div>
        <Link href="/historia" className="btn btn-outline-secondary">
          Wróć do historii
        </Link>
      </div>
    );
  }

  if (isEditing) {
    return (
      <SessionForm
        mode="edit"
        initialSession={session}
        onCancelEdit={() => setIsEditing(false)}
        onSuccessEdit={() => {
          setIsEditing(false);
          setNotice("Zmiany w sesji zostały zapisane.");
          loadSession();
        }}
      />
    );
  }

  const prev = session.previous_session;
  const diffBadgeClass =
    !prev
      ? "text-bg-secondary"
      : prev.volume_diff > 0
      ? "text-bg-success"
      : prev.volume_diff < 0
      ? "text-bg-danger"
      : "text-bg-secondary";

  return (
    <div>
      <div className="mb-3">
        <Link href="/historia" className="text-decoration-none text-muted small">
          ← Powrót do historii
        </Link>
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

      <div className="card p-4 mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
          <div>
            <div className="d-flex align-items-center gap-2 mb-1">
              <h1 className="h2 mb-0">{session.name}</h1>
              <span className="badge bg-success">{session.split_type}</span>
            </div>
            <div className="text-muted">Data treningu: {session.session_date}</div>
            {session.notes && <p className="mt-2 mb-0 fst-italic">Notatki: „{session.notes}”</p>}
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-outline-dark btn-sm"
              onClick={() => setIsEditing(true)}
            >
              Edytuj sesję
            </button>
            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={() => setConfirmDelete((p) => !p)}
            >
              Usuń
            </button>
          </div>
        </div>

        {confirmDelete && (
          <div className="alert alert-warning d-flex flex-wrap justify-content-between align-items-center gap-2">
            <span>Czy na pewno chcesz usunąć tę sesję treningową?</span>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={deleting}
                onClick={handleDelete}
              >
                {deleting ? "Usuwanie..." : "Tak, usuń"}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setConfirmDelete(false)}
              >
                Anuluj
              </button>
            </div>
          </div>
        )}

        {/* Karty podsumowania objętości */}
        <div className="row g-3 mt-1">
          <div className="col-12 col-md-4">
            <div className="p-3 rounded bg-light border h-100">
              <div className="text-muted small">Łączny tonaż sesji</div>
              <div className="fs-4 fw-bold">{session.total_volume} kg</div>
            </div>
          </div>

          <div className="col-12 col-md-4">
            <div className="p-3 rounded bg-light border h-100">
              <div className="text-muted small">Poprzednia sesja tego planu</div>
              {prev ? (
                <>
                  <div className="fs-4 fw-bold">{prev.total_volume} kg</div>
                  <div className="small text-muted">z dnia {prev.session_date}</div>
                </>
              ) : (
                <div className="text-muted mt-1">Brak wcześniejszej sesji</div>
              )}
            </div>
          </div>

          <div className="col-12 col-md-4">
            <div className="p-3 rounded bg-light border h-100">
              <div className="text-muted small">Zmiana objętości (progres)</div>
              {prev ? (
                <div className="mt-1">
                  <span className={`badge fs-5 ${diffBadgeClass}`}>
                    {formatDiff(prev.volume_diff, "kg")}
                  </span>
                </div>
              ) : (
                <div className="text-muted mt-1">Punkt odniesienia dla kolejnej sesji</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabela z porównaniem poszczególnych ćwiczeń */}
      <div className="card p-4">
        <h2 className="h5 mb-3">Szczegóły ćwiczeń i porównanie</h2>
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Ćwiczenie</th>
                <th>Wynik</th>
                <th>Tonaż</th>
                <th>Poprzednio</th>
                <th>Progres</th>
              </tr>
            </thead>
            <tbody>
              {session.exercises.map((ex) => (
                <tr key={ex.id}>
                  <td>
                    <div className="fw-semibold">{ex.exercise_name}</div>
                    <small className="text-muted">{ex.muscle_group}</small>
                  </td>
                  <td>
                    {ex.sets} × {ex.reps} @ <strong>{ex.weight} kg</strong>
                  </td>
                  <td>{ex.volume} kg</td>
                  <td>
                    {ex.previous ? (
                      <span className="text-muted small">
                        {ex.previous.sets} × {ex.previous.reps} @ {ex.previous.weight} kg
                      </span>
                    ) : (
                      <span className="text-muted small">—</span>
                    )}
                  </td>
                  <td>
                    {ex.previous ? (
                      <div className="d-flex flex-wrap gap-1">
                        <span
                          className={`badge ${
                            ex.previous.weight_diff > 0
                              ? "text-bg-success"
                              : ex.previous.weight_diff < 0
                              ? "text-bg-danger"
                              : "text-bg-secondary"
                          }`}
                        >
                          ciężar: {formatDiff(ex.previous.weight_diff, "kg")}
                        </span>
                        <span
                          className={`badge ${
                            ex.previous.volume_diff > 0
                              ? "text-bg-success"
                              : ex.previous.volume_diff < 0
                              ? "text-bg-danger"
                              : "text-bg-secondary"
                          }`}
                        >
                          tonaż: {formatDiff(ex.previous.volume_diff, "kg")}
                        </span>
                      </div>
                    ) : (
                      <span className="badge text-bg-light border text-muted">Nowe</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function SessionDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-5">
          <div className="spinner-border text-success" role="status" />
        </div>
      }
    >
      <SessionDetailsContent />
    </Suspense>
  );
}