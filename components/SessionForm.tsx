"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { CatalogExercise, PlanData } from "./PlanForm";

export interface SessionExerciseFormRow {
  exercise_id: number | null;
  exercise_name: string;
  muscle_group: string;
  sets: number;
  reps: number;
  weight: number;
  lastHint?: string;
}

export interface EditableSessionData {
  id: number;
  plan_id: number | null;
  name: string;
  split_type: string;
  session_date: string;
  notes: string;
  exercises: {
    exercise_id: number | null;
    exercise_name: string;
    muscle_group: string;
    sets: number;
    reps: number;
    weight: number;
  }[];
}

interface SessionFormProps {
  mode: "create" | "edit";
  initialPlanId?: number | null;
  initialSession?: EditableSessionData;
  onSuccessEdit?: () => void;
  onCancelEdit?: () => void;
}

const SPLIT_TYPES = ["PPL", "UL", "FBW", "Split", "Inny"];

function getTodayDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function SessionForm({
  mode,
  initialPlanId = null,
  initialSession,
  onSuccessEdit,
  onCancelEdit,
}: SessionFormProps) {
  const router = useRouter();

  const [plans, setPlans] = useState<PlanData[]>([]);
  const [catalog, setCatalog] = useState<CatalogExercise[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    initialSession?.plan_id
      ? String(initialSession.plan_id)
      : initialPlanId
      ? String(initialPlanId)
      : ""
  );
  const [name, setName] = useState(initialSession?.name ?? "");
  const [splitType, setSplitType] = useState(initialSession?.split_type ?? "PPL");
  const [sessionDate, setSessionDate] = useState(
    initialSession?.session_date ?? getTodayDate()
  );
  const [notes, setNotes] = useState(initialSession?.notes ?? "");
  const [rows, setRows] = useState<SessionExerciseFormRow[]>(
    initialSession?.exercises.map((ex) => ({
      exercise_id: ex.exercise_id,
      exercise_name: ex.exercise_name,
      muscle_group: ex.muscle_group,
      sets: ex.sets,
      reps: ex.reps,
      weight: ex.weight,
    })) ?? []
  );

  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    sessionDate?: string;
    exercises?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Pobranie planów i katalogu ćwiczeń
  useEffect(() => {
    async function loadInitial() {
      try {
        const [plansRes, exRes] = await Promise.all([
          fetch("/api/plans"),
          fetch("/api/exercises"),
        ]);
        if (!plansRes.ok || !exRes.ok) {
          throw new Error("Nie udało się pobrać planów lub katalogu ćwiczeń.");
        }
        const plansData: PlanData[] = await plansRes.json();
        const exData: CatalogExercise[] = await exRes.json();
        setPlans(plansData);
        setCatalog(exData);

        if (mode === "create" && initialPlanId) {
          const found = plansData.find((p) => p.id === initialPlanId);
          if (found) {
            await applyPlanToForm(found);
          }
        }
      } catch (err) {
        setApiError(err instanceof Error ? err.message : "Błąd ładowania danych.");
      } finally {
        setLoadingData(false);
      }
    }
    loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function applyPlanToForm(plan: PlanData) {
    setSelectedPlanId(String(plan.id));
    setName(plan.name);
    setSplitType(plan.split_type);

    // Pobieramy ostatnią sesję dla tego planu, żeby podpowiedzieć ciężary
    let prevExercises: {
      exercise_id: number | null;
      exercise_name: string;
      sets: number;
      reps: number;
      weight: number;
    }[] = [];

    try {
      const res = await fetch(`/api/sessions?plan_id=${plan.id}`);
      if (res.ok) {
        const prevSessions = await res.json();
        if (Array.isArray(prevSessions) && prevSessions.length > 0) {
          prevExercises = prevSessions[0].exercises || [];
        }
      }
    } catch {
      // Brak historii nie blokuje formularza
    }

    const mappedRows: SessionExerciseFormRow[] = plan.exercises.map((ex) => {
      const prevMatch = prevExercises.find(
        (p) =>
          (p.exercise_id !== null && p.exercise_id === ex.exercise_id) ||
          p.exercise_name.toLowerCase() === ex.name.toLowerCase()
      );

      return {
        exercise_id: ex.exercise_id,
        exercise_name: ex.name,
        muscle_group: ex.muscle_group,
        sets: prevMatch ? prevMatch.sets : ex.target_sets,
        reps: prevMatch ? prevMatch.reps : ex.target_reps,
        weight: prevMatch ? prevMatch.weight : 0,
        lastHint: prevMatch
          ? `Ostatnio: ${prevMatch.sets} × ${prevMatch.reps} @ ${prevMatch.weight} kg`
          : `Plan: ${ex.target_sets} × ${ex.target_reps} (pierwszy raz)`,
      };
    });

    setRows(mappedRows);
  }

  async function handlePlanSelectChange(planIdValue: string) {
    setSelectedPlanId(planIdValue);
    if (!planIdValue) return;
    const plan = plans.find((p) => p.id === Number(planIdValue));
    if (plan) {
      await applyPlanToForm(plan);
    }
  }

  function addRow() {
    if (catalog.length === 0) return;
    const first = catalog[0];
    setRows((prev) => [
      ...prev,
      {
        exercise_id: first.id,
        exercise_name: first.name,
        muscle_group: first.muscle_group,
        sets: 3,
        reps: 10,
        weight: 20,
      },
    ]);
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  function handleExerciseSelect(index: number, exerciseId: number) {
    const found = catalog.find((c) => c.id === exerciseId);
    if (!found) return;
    setRows((prev) =>
      prev.map((row, i) =>
        i === index
          ? {
              ...row,
              exercise_id: found.id,
              exercise_name: found.name,
              muscle_group: found.muscle_group,
            }
          : row
      )
    );
  }

  function updateNumberField(
    index: number,
    field: "sets" | "reps" | "weight",
    value: number
  ) {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  }

  // Bieżący tonaż liczony na żywo podczas wpisywania
  const liveVolume = rows.reduce((sum, r) => {
    const s = Number.isFinite(r.sets) ? r.sets : 0;
    const rep = Number.isFinite(r.reps) ? r.reps : 0;
    const w = Number.isFinite(r.weight) ? r.weight : 0;
    return sum + s * rep * w;
  }, 0);

  function validateForm(): boolean {
    const errors: { name?: string; sessionDate?: string; exercises?: string } = {};

    if (name.trim().length < 2) {
      errors.name = "Nazwa sesji musi mieć co najmniej 2 znaki.";
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
      errors.sessionDate = "Wybierz poprawną datę treningu.";
    }

    if (rows.length === 0) {
      errors.exercises = "Dodaj co najmniej jedno wykonane ćwiczenie.";
    } else if (
      rows.some(
        (r) =>
          !Number.isInteger(r.sets) ||
          r.sets < 1 ||
          !Number.isInteger(r.reps) ||
          r.reps < 1 ||
          Number.isNaN(r.weight) ||
          r.weight < 0
      )
    ) {
      errors.exercises =
        "Serie i powtórzenia muszą być liczbami całkowitymi (>= 1), a ciężar >= 0 kg.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setApiError(null);
    if (!validateForm()) return;

    setSaving(true);
    try {
      const isEdit = mode === "edit" && initialSession;
      const url = isEdit ? `/api/sessions/${initialSession.id}` : "/api/sessions";
      const method = isEdit ? "PUT" : "POST";

      const payload = {
        plan_id: selectedPlanId ? Number(selectedPlanId) : null,
        name: name.trim(),
        split_type: splitType,
        session_date: sessionDate,
        notes: notes.trim(),
        exercises: rows.map((r) => ({
          exercise_id: r.exercise_id,
          exercise_name: r.exercise_name,
          muscle_group: r.muscle_group,
          sets: Number(r.sets),
          reps: Number(r.reps),
          weight: Number(r.weight),
        })),
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setApiError(data.error || "Nie udało się zapisać sesji treningowej.");
        return;
      }

      if (isEdit) {
        if (onSuccessEdit) onSuccessEdit();
      } else {
        router.push(`/historia/${data.id}?msg=Trening+został+zapisany`);
        router.refresh();
      }
    } catch {
      setApiError("Błąd połączenia z serwerem.");
    } finally {
      setSaving(false);
    }
  }

  if (loadingData) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-success" role="status" />
        <p className="mt-2 text-muted">Ładowanie danych treningu...</p>
      </div>
    );
  }

  return (
    <div className="card p-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h3 mb-0">
          {mode === "edit" ? `Edycja sesji: ${initialSession?.name}` : "Zapisz trening"}
        </h1>
        <span className="badge text-bg-dark fs-6">
          Łączny tonaż: {Math.round(liveVolume * 100) / 100} kg
        </span>
      </div>

      {apiError && (
        <div className="alert alert-danger" role="alert">
          {apiError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        {mode === "create" && (
          <div className="mb-3 p-3 bg-light border rounded">
            <label htmlFor="selectPlan" className="form-label fw-semibold">
              Wczytaj ćwiczenia z zapisanego planu (opcjonalnie)
            </label>
            <select
              id="selectPlan"
              className="form-select"
              value={selectedPlanId}
              onChange={(e) => handlePlanSelectChange(e.target.value)}
            >
              <option value="">-- Wybierz plan (np. Push A, Upper A) lub wpisz ręcznie --</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.split_type}] {p.name} ({p.exercises.length} ćw.)
                </option>
              ))}
            </select>
            <div className="form-text">
              Wybranie planu wczyta listę ćwiczeń i podpowie wyniki z ostatniego treningu.
            </div>
          </div>
        )}

        <div className="row g-3 mb-3">
          <div className="col-12 col-md-5">
            <label htmlFor="sessionName" className="form-label fw-semibold">
              Nazwa treningu *
            </label>
            <input
              id="sessionName"
              type="text"
              className={`form-control ${fieldErrors.name ? "is-invalid" : ""}`}
              placeholder="np. Upper A, Push A"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {fieldErrors.name && <div className="invalid-feedback">{fieldErrors.name}</div>}
          </div>

          <div className="col-6 col-md-3">
            <label htmlFor="sessionSplit" className="form-label fw-semibold">
              System *
            </label>
            <select
              id="sessionSplit"
              className="form-select"
              value={splitType}
              onChange={(e) => setSplitType(e.target.value)}
            >
              {SPLIT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="col-6 col-md-4">
            <label htmlFor="sessionDate" className="form-label fw-semibold">
              Data treningu *
            </label>
            <input
              id="sessionDate"
              type="date"
              className={`form-control ${fieldErrors.sessionDate ? "is-invalid" : ""}`}
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
            />
            {fieldErrors.sessionDate && (
              <div className="invalid-feedback">{fieldErrors.sessionDate}</div>
            )}
          </div>

          <div className="col-12">
            <label htmlFor="sessionNotes" className="form-label fw-semibold">
              Notatki z treningu (opcjonalnie)
            </label>
            <input
              id="sessionNotes"
              type="text"
              className="form-control"
              placeholder="np. Dobra pompa, następnym razem dołożyć +2.5 kg na ławce"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <hr className="my-4" />

        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="h5 mb-0">Wykonane ćwiczenia</h2>
          <button type="button" className="btn btn-outline-success btn-sm" onClick={addRow}>
            + Dodaj ćwiczenie
          </button>
        </div>

        {fieldErrors.exercises && (
          <div className="alert alert-danger py-2">{fieldErrors.exercises}</div>
        )}

        {rows.length === 0 ? (
          <p className="text-muted">
            Wybierz plan powyżej albo kliknij „+ Dodaj ćwiczenie”, aby wpisać serie i ciężary.
          </p>
        ) : (
          <div className="d-flex flex-column gap-3 mb-4">
            {rows.map((row, idx) => (
              <div key={idx} className="border rounded p-3 bg-white">
                <div className="row g-2 align-items-end">
                  <div className="col-12 col-lg-5">
                    <label className="form-label small fw-semibold mb-1">Ćwiczenie</label>
                    <select
                      className="form-select"
                      value={row.exercise_id ?? ""}
                      onChange={(e) => handleExerciseSelect(idx, Number(e.target.value))}
                    >
                      {!row.exercise_id && (
                        <option value="">
                          [{row.muscle_group}] {row.exercise_name}
                        </option>
                      )}
                      {catalog.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          [{ex.muscle_group}] {ex.name}
                        </option>
                      ))}
                    </select>
                    {row.lastHint && (
                      <div className="small text-success mt-1">{row.lastHint}</div>
                    )}
                  </div>

                  <div className="col-4 col-lg-2">
                    <label className="form-label small mb-1">Serie</label>
                    <input
                      type="number"
                      min={1}
                      className="form-control"
                      value={row.sets}
                      onChange={(e) => updateNumberField(idx, "sets", Number(e.target.value))}
                    />
                  </div>

                  <div className="col-4 col-lg-2">
                    <label className="form-label small mb-1">Powtórzenia</label>
                    <input
                      type="number"
                      min={1}
                      className="form-control"
                      value={row.reps}
                      onChange={(e) => updateNumberField(idx, "reps", Number(e.target.value))}
                    />
                  </div>

                  <div className="col-4 col-lg-2">
                    <label className="form-label small mb-1">Ciężar (kg)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      className="form-control"
                      value={row.weight}
                      onChange={(e) => updateNumberField(idx, "weight", Number(e.target.value))}
                    />
                  </div>

                  <div className="col-12 col-lg-1">
                    <button
                      type="button"
                      className="btn btn-outline-danger w-100"
                      onClick={() => removeRow(idx)}
                      title="Usuń ćwiczenie"
                    >
                      ×
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="d-flex flex-wrap gap-2">
          <button type="submit" className="btn btn-success" disabled={saving}>
            {saving
              ? "Zapisywanie..."
              : mode === "edit"
              ? "Zapisz zmiany"
              : "Zakończ i zapisz trening"}
          </button>
          {mode === "edit" && onCancelEdit ? (
            <button type="button" className="btn btn-outline-secondary" onClick={onCancelEdit}>
              Anuluj edycję
            </button>
          ) : (
            <Link href="/" className="btn btn-outline-secondary">
              Anuluj
            </Link>
          )}
        </div>
      </form>
    </div>
  );
}