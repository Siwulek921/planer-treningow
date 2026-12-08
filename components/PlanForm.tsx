"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export interface CatalogExercise {
  id: number;
  name: string;
  muscle_group: string;
  musclewiki_url: string;
}

export interface PlanExerciseRow {
  exercise_id: number;
  target_sets: number;
  target_reps: number;
}

export interface PlanData {
  id: number;
  name: string;
  split_type: string;
  description: string;
  exercises: {
    exercise_id: number;
    name: string;
    muscle_group: string;
    musclewiki_url: string;
    target_sets: number;
    target_reps: number;
  }[];
}

interface PlanFormProps {
  mode: "create" | "edit";
  initialPlan?: PlanData;
}

const SPLIT_TYPES = ["PPL", "UL", "FBW", "Split", "Inny"];
const MUSCLE_GROUPS = ["Klatka", "Plecy", "Nogi", "Barki", "Biceps", "Triceps", "Brzuch"];

export default function PlanForm({ mode, initialPlan }: PlanFormProps) {
  const router = useRouter();

  const [catalog, setCatalog] = useState<CatalogExercise[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [name, setName] = useState(initialPlan?.name ?? "");
  const [splitType, setSplitType] = useState(initialPlan?.split_type ?? "PPL");
  const [description, setDescription] = useState(initialPlan?.description ?? "");
  const [rows, setRows] = useState<PlanExerciseRow[]>(
    initialPlan?.exercises.map((ex) => ({
      exercise_id: ex.exercise_id,
      target_sets: ex.target_sets,
      target_reps: ex.target_reps,
    })) ?? []
  );

  // Stany walidacji i komunikatów
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; exercises?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Szybkie dodawanie własnego ćwiczenia do katalogu
  const [showNewExercise, setShowNewExercise] = useState(false);
  const [newExName, setNewExName] = useState("");
  const [newExMuscle, setNewExMuscle] = useState("Klatka");
  const [newExUrl, setNewExUrl] = useState("https://musclewiki.com/pl-pl");
  const [newExError, setNewExError] = useState<string | null>(null);
  const [addingExercise, setAddingExercise] = useState(false);

  useEffect(() => {
    async function loadCatalog() {
      try {
        const res = await fetch("/api/exercises");
        if (!res.ok) throw new Error("Nie udało się pobrać katalogu ćwiczeń.");
        const data: CatalogExercise[] = await res.json();
        setCatalog(data);

        if (mode === "create" && data.length > 0 && rows.length === 0) {
          setRows([{ exercise_id: data[0].id, target_sets: 3, target_reps: 10 }]);
        }
      } catch (err) {
        setApiError(err instanceof Error ? err.message : "Błąd pobierania ćwiczeń.");
      } finally {
        setLoadingCatalog(false);
      }
    }
    loadCatalog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addRow() {
    if (catalog.length === 0) return;
    setRows((prev) => [...prev, { exercise_id: catalog[0].id, target_sets: 3, target_reps: 10 }]);
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  function updateRow(index: number, field: keyof PlanExerciseRow, value: number) {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  }

  async function handleAddCustomExercise() {
    setNewExError(null);
    if (newExName.trim().length < 2) {
      setNewExError("Nazwa ćwiczenia musi mieć co najmniej 2 znaki.");
      return;
    }

    setAddingExercise(true);
    try {
      const res = await fetch("/api/exercises", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newExName.trim(),
          muscle_group: newExMuscle,
          musclewiki_url: newExUrl.trim() || "https://musclewiki.com/pl-pl",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNewExError(data.error || "Nie udało się dodać ćwiczenia.");
        return;
      }

      setCatalog((prev) => [...prev, data]);
      setRows((prev) => [...prev, { exercise_id: data.id, target_sets: 3, target_reps: 10 }]);
      setNewExName("");
      setShowNewExercise(false);
    } catch {
      setNewExError("Błąd połączenia z serwerem.");
    } finally {
      setAddingExercise(false);
    }
  }

  function validateForm(): boolean {
    const errors: { name?: string; exercises?: string } = {};

    if (name.trim().length < 2) {
      errors.name = "Nazwa planu musi mieć co najmniej 2 znaki.";
    }

    if (rows.length === 0) {
      errors.exercises = "Dodaj co najmniej jedno ćwiczenie do planu.";
    } else if (rows.some((r) => r.target_sets < 1 || r.target_reps < 1 || Number.isNaN(r.target_sets) || Number.isNaN(r.target_reps))) {
      errors.exercises = "Liczba serii i powtórzeń musi być większa lub równa 1.";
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
      const url = mode === "edit" && initialPlan ? `/api/plans/${initialPlan.id}` : "/api/plans";
      const method = mode === "edit" ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          split_type: splitType,
          description: description.trim(),
          exercises: rows,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setApiError(data.error || "Nie udało się zapisać planu.");
        return;
      }

      router.push(mode === "edit" ? "/?msg=Plan+został+zaktualizowany" : "/?msg=Nowy+plan+został+dodany");
      router.refresh();
    } catch {
      setApiError("Wystąpił błąd połączenia z serwerem.");
    } finally {
      setSaving(false);
    }
  }

  if (loadingCatalog) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-success" role="status" />
        <p className="mt-2 text-muted">Ładowanie katalogu ćwiczeń...</p>
      </div>
    );
  }

  return (
    <div className="card p-4">
      <h1 className="h3 mb-3">
        {mode === "edit" ? `Edycja planu: ${initialPlan?.name}` : "Nowy plan treningowy"}
      </h1>

      {apiError && (
        <div className="alert alert-danger" role="alert">
          {apiError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="row g-3 mb-3">
          <div className="col-12 col-md-6">
            <label htmlFor="planName" className="form-label fw-semibold">
              Nazwa planu *
            </label>
            <input
              id="planName"
              type="text"
              className={`form-control ${fieldErrors.name ? "is-invalid" : ""}`}
              placeholder="np. Upper A, Push B, FBW 1"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {fieldErrors.name && <div className="invalid-feedback">{fieldErrors.name}</div>}
          </div>

          <div className="col-12 col-md-6">
            <label htmlFor="splitType" className="form-label fw-semibold">
              System treningowy *
            </label>
            <select
              id="splitType"
              className="form-select"
              value={splitType}
              onChange={(e) => setSplitType(e.target.value)}
            >
              {SPLIT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="col-12">
            <label htmlFor="planDesc" className="form-label fw-semibold">
              Opis (opcjonalnie)
            </label>
            <input
              id="planDesc"
              type="text"
              className="form-control"
              placeholder="np. Priorytet na klatkę i barki"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </div>

        <hr className="my-4" />

        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h2 className="h5 mb-0">Ćwiczenia w planie</h2>
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setShowNewExercise((prev) => !prev)}
            >
              {showNewExercise ? "Ukryj dodawanie do bazy" : "+ Własne ćwiczenie do bazy"}
            </button>
            <button type="button" className="btn btn-outline-success btn-sm" onClick={addRow}>
              + Dodaj pozycję
            </button>
          </div>
        </div>

        {showNewExercise && (
          <div className="bg-light border rounded p-3 mb-3">
            <h3 className="h6 mb-2">Dodaj nowe ćwiczenie do katalogu</h3>
            {newExError && <div className="alert alert-danger py-2">{newExError}</div>}
            <div className="row g-2 align-items-end">
              <div className="col-12 col-md-4">
                <label className="form-label small mb-1">Nazwa ćwiczenia</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="np. Wyciskanie na maszynie Smitha"
                  value={newExName}
                  onChange={(e) => setNewExName(e.target.value)}
                />
              </div>
              <div className="col-6 col-md-3">
                <label className="form-label small mb-1">Partia mięśniowa</label>
                <select
                  className="form-select form-select-sm"
                  value={newExMuscle}
                  onChange={(e) => setNewExMuscle(e.target.value)}
                >
                  {MUSCLE_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-6 col-md-3">
                <label className="form-label small mb-1">Link MuscleWiki</label>
                <input
                  type="url"
                  className="form-control form-control-sm"
                  value={newExUrl}
                  onChange={(e) => setNewExUrl(e.target.value)}
                />
              </div>
              <div className="col-12 col-md-2">
                <button
                  type="button"
                  className="btn btn-dark btn-sm w-100"
                  disabled={addingExercise}
                  onClick={handleAddCustomExercise}
                >
                  {addingExercise ? "Dodawanie..." : "Dodaj"}
                </button>
              </div>
            </div>
          </div>
        )}

        {fieldErrors.exercises && (
          <div className="alert alert-danger py-2">{fieldErrors.exercises}</div>
        )}

        {rows.length === 0 ? (
          <p className="text-muted">Brak ćwiczeń. Kliknij „+ Dodaj pozycję”, aby zbudować plan.</p>
        ) : (
          <div className="d-flex flex-column gap-2 mb-4">
            {rows.map((row, idx) => {
              const selectedCatalogEx = catalog.find((c) => c.id === row.exercise_id);
              return (
                <div key={idx} className="row g-2 align-items-end border rounded p-2 bg-white">
                  <div className="col-12 col-md-6">
                    <label className="form-label small mb-1">Ćwiczenie</label>
                    <select
                      className="form-select"
                      value={row.exercise_id}
                      onChange={(e) => updateRow(idx, "exercise_id", Number(e.target.value))}
                    >
                      {catalog.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          [{ex.muscle_group}] {ex.name}
                        </option>
                      ))}
                    </select>
                    {selectedCatalogEx && (
                      <a
                        href={selectedCatalogEx.musclewiki_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="small text-decoration-none text-success"
                      >
                        Zobacz technikę na MuscleWiki ↗
                      </a>
                    )}
                  </div>

                  <div className="col-5 col-md-2">
                    <label className="form-label small mb-1">Serie</label>
                    <input
                      type="number"
                      min={1}
                      className="form-control"
                      value={row.target_sets}
                      onChange={(e) => updateRow(idx, "target_sets", Number(e.target.value))}
                    />
                  </div>

                  <div className="col-5 col-md-2">
                    <label className="form-label small mb-1">Powtórzenia</label>
                    <input
                      type="number"
                      min={1}
                      className="form-control"
                      value={row.target_reps}
                      onChange={(e) => updateRow(idx, "target_reps", Number(e.target.value))}
                    />
                  </div>

                  <div className="col-2 col-md-2">
                    <button
                      type="button"
                      className="btn btn-outline-danger w-100"
                      onClick={() => removeRow(idx)}
                      title="Usuń ćwiczenie"
                    >
                      Usuń
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="d-flex flex-wrap gap-2">
          <button type="submit" className="btn btn-success" disabled={saving}>
            {saving ? "Zapisywanie..." : mode === "edit" ? "Zapisz zmiany" : "Utwórz plan"}
          </button>
          <Link href="/" className="btn btn-outline-secondary">
            Anuluj
          </Link>
        </div>
      </form>
    </div>
  );
}