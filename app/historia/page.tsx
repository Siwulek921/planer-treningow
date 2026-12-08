"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

interface SessionListItem {
  id: number;
  plan_id: number | null;
  name: string;
  split_type: string;
  session_date: string;
  notes: string;
  exercise_count: number;
  total_volume: number;
}

const SPLIT_FILTERS = ["Wszystkie", "PPL", "UL", "FBW", "Split", "Inny"];

function HistoryContent() {
  const searchParams = useSearchParams();
  const [sessions, setSessions] = useState<SessionListItem[]>([]);
  const [activeSplit, setActiveSplit] = useState("Wszystkie");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(searchParams.get("msg"));
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  async function fetchSessions(split: string) {
    setLoading(true);
    setError(null);
    try {
      const url =
        split === "Wszystkie"
          ? "/api/sessions"
          : `/api/sessions?split=${encodeURIComponent(split)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Nie udało się pobrać historii treningów.");
      const data: SessionListItem[] = await res.json();
      setSessions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd podczas ładowania.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchSessions(activeSplit);
  }, [activeSplit]);

  async function handleDelete(sessionId: number) {
    setDeletingId(sessionId);
    setError(null);
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Nie udało się usunąć sesji.");
      }
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setConfirmDeleteId(null);
      setNotice("Sesja treningowa została usunięta.");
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
          <h1 className="h2 mb-1">Historia i postępy</h1>
          <p className="text-muted mb-0">
            Kliknij wybraną sesję, aby zobaczyć porównanie tonażu i ciężarów z poprzednim treningiem.
          </p>
        </div>
        <Link href="/trening" className="btn btn-success">
          + Zapisz nowy trening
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

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      <div className="d-flex flex-wrap gap-2 mb-4" role="group" aria-label="Filtruj historię">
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
          <p className="mt-2 text-muted">Ładowanie historii treningów...</p>
        </div>
      ) : sessions.length === 0 ? (
        <div className="card p-4 text-center">
          <p className="text-muted mb-3">
            Nie masz jeszcze zapisanych treningów dla tego filtra.
          </p>
          <div>
            <Link href="/trening" className="btn btn-success">
              Zapisz pierwszy trening
            </Link>
          </div>
        </div>
      ) : (
        <div className="row g-3">
          {sessions.map((session) => (
            <div className="col-12 col-md-6" key={session.id}>
              <div className="card p-3 h-100 d-flex flex-column">
                <div className="d-flex justify-content-between align-items-start mb-2">
                  <div>
                    <h2 className="h5 mb-0">{session.name}</h2>
                    <small className="text-muted">{session.session_date}</small>
                  </div>
                  <span className="badge bg-success">{session.split_type}</span>
                </div>

                <div className="d-flex flex-wrap gap-3 my-2 small">
                  <span>
                    <strong>Ćwiczeń:</strong> {session.exercise_count}
                  </span>
                  <span>
                    <strong>Tonaż:</strong> {session.total_volume} kg
                  </span>
                </div>

                {session.notes && (
                  <p className="text-muted small mb-3 fst-italic">„{session.notes}”</p>
                )}

                <div className="mt-auto d-flex flex-wrap gap-2">
                  <Link
                    href={`/historia/${session.id}`}
                    className="btn btn-dark btn-sm flex-grow-1"
                  >
                    Podsumowanie i porównanie
                  </Link>
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    onClick={() => setConfirmDeleteId(session.id)}
                  >
                    Usuń
                  </button>
                </div>

                {confirmDeleteId === session.id && (
                  <div className="alert alert-warning p-2 mb-0 mt-2 small">
                    <div className="mb-2">Usunąć tę sesję z historii?</div>
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className="btn btn-danger btn-sm flex-grow-1"
                        disabled={deletingId === session.id}
                        onClick={() => handleDelete(session.id)}
                      >
                        {deletingId === session.id ? "Usuwanie..." : "Tak, usuń"}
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
          ))}
        </div>
      )}
    </div>
  );
}

export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-5">
          <div className="spinner-border text-success" role="status" />
        </div>
      }
    >
      <HistoryContent />
    </Suspense>
  );
}