import { NextRequest, NextResponse } from "next/server";
import db from "../../../../lib/db";

const ALLOWED_SPLITS = ["PPL", "UL", "FBW", "Split", "Inny"];

interface PlanRow {
  id: number;
  name: string;
  split_type: string;
  description: string;
  created_at: string;
}

interface PlanExerciseInput {
  exercise_id: number;
  target_sets: number;
  target_reps: number;
}

function parseId(rawId: string): number | null {
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function getPlanExercises(planId: number) {
  return db
    .prepare(
      `SELECT pe.id, pe.exercise_id, e.name, e.muscle_group, e.musclewiki_url,
              pe.target_sets, pe.target_reps
       FROM plan_exercises pe
       JOIN exercises e ON e.id = pe.exercise_id
       WHERE pe.plan_id = ?
       ORDER BY pe.id ASC`
    )
    .all(planId);
}

// GET /api/plans/:id
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const planId = parseId(id);

  if (!planId) {
    return NextResponse.json({ error: "Nieprawidłowe ID planu." }, { status: 400 });
  }

  const plan = db.prepare("SELECT * FROM plans WHERE id = ?").get(planId) as PlanRow | undefined;

  if (!plan) {
    return NextResponse.json({ error: "Nie znaleziono planu o podanym ID." }, { status: 404 });
  }

  return NextResponse.json({ ...plan, exercises: getPlanExercises(planId) }, { status: 200 });
}

// PUT /api/plans/:id - edycja planu i jego ćwiczeń
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const planId = parseId(id);

  if (!planId) {
    return NextResponse.json({ error: "Nieprawidłowe ID planu." }, { status: 400 });
  }

  const existing = db.prepare("SELECT id FROM plans WHERE id = ?").get(planId);
  if (!existing) {
    return NextResponse.json({ error: "Nie znaleziono planu o podanym ID." }, { status: 404 });
  }

  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const splitType = typeof body.split_type === "string" ? body.split_type.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const exercises: PlanExerciseInput[] = Array.isArray(body.exercises) ? body.exercises : [];

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Nazwa planu musi mieć co najmniej 2 znaki." },
        { status: 400 }
      );
    }

    if (!ALLOWED_SPLITS.includes(splitType)) {
      return NextResponse.json(
        { error: `Typ planu musi być jednym z: ${ALLOWED_SPLITS.join(", ")}.` },
        { status: 400 }
      );
    }

    if (exercises.length === 0) {
      return NextResponse.json(
        { error: "Plan musi zawierać co najmniej jedno ćwiczenie." },
        { status: 400 }
      );
    }

    const checkExercise = db.prepare("SELECT id FROM exercises WHERE id = ?");
    for (const ex of exercises) {
      if (
        !Number.isInteger(ex.exercise_id) ||
        !Number.isInteger(ex.target_sets) ||
        !Number.isInteger(ex.target_reps) ||
        ex.target_sets < 1 ||
        ex.target_reps < 1
      ) {
        return NextResponse.json(
          { error: "Każde ćwiczenie musi mieć poprawne ID, liczbę serii (>= 1) i powtórzeń (>= 1)." },
          { status: 400 }
        );
      }
      if (!checkExercise.get(ex.exercise_id)) {
        return NextResponse.json(
          { error: `Ćwiczenie o ID ${ex.exercise_id} nie istnieje w bazie.` },
          { status: 400 }
        );
      }
    }

    const updateTx = db.transaction(() => {
      db.prepare("UPDATE plans SET name = ?, split_type = ?, description = ? WHERE id = ?").run(
        name,
        splitType,
        description,
        planId
      );

      db.prepare("DELETE FROM plan_exercises WHERE plan_id = ?").run(planId);

      const insertEx = db.prepare(
        "INSERT INTO plan_exercises (plan_id, exercise_id, target_sets, target_reps) VALUES (?, ?, ?, ?)"
      );
      for (const ex of exercises) {
        insertEx.run(planId, ex.exercise_id, ex.target_sets, ex.target_reps);
      }
    });

    updateTx();
    const updatedPlan = db.prepare("SELECT * FROM plans WHERE id = ?").get(planId) as PlanRow;

    return NextResponse.json(
      { ...updatedPlan, exercises: getPlanExercises(planId) },
      { status: 200 }
    );
  } catch (error) {
    console.error("Błąd PUT /api/plans/:id:", error);
    return NextResponse.json({ error: "Nieprawidłowy format danych JSON." }, { status: 400 });
  }
}

// DELETE /api/plans/:id
export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const planId = parseId(id);

  if (!planId) {
    return NextResponse.json({ error: "Nieprawidłowe ID planu." }, { status: 400 });
  }

  const result = db.prepare("DELETE FROM plans WHERE id = ?").run(planId);

  if (result.changes === 0) {
    return NextResponse.json({ error: "Nie znaleziono planu o podanym ID." }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}