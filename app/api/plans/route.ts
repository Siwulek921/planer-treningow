import { NextRequest, NextResponse } from "next/server";
import db from "../../../lib/db";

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

// GET /api/plans lub GET /api/plans?split=PPL
export async function GET(request: NextRequest) {
  try {
    const split = request.nextUrl.searchParams.get("split");

    const plans = (
      split
        ? db.prepare("SELECT * FROM plans WHERE split_type = ? ORDER BY id DESC").all(split)
        : db.prepare("SELECT * FROM plans ORDER BY id DESC").all()
    ) as PlanRow[];

    const result = plans.map((plan) => ({
      ...plan,
      exercises: getPlanExercises(plan.id),
    }));

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("Błąd GET /api/plans:", error);
    return NextResponse.json({ error: "Błąd serwera podczas pobierania planów." }, { status: 500 });
  }
}

// POST /api/plans - utworzenie nowego planu treningowego
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const splitType = typeof body.split_type === "string" ? body.split_type.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const exercises: PlanExerciseInput[] = Array.isArray(body.exercises) ? body.exercises : [];

    // Walidacja po stronie serwera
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

    // Sprawdzamy każde ćwiczenie z listy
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

    // Zapis planu i jego ćwiczeń w jednej transakcji
    const createPlanTx = db.transaction(() => {
      const planResult = db
        .prepare("INSERT INTO plans (name, split_type, description) VALUES (?, ?, ?)")
        .run(name, splitType, description);

      const planId = Number(planResult.lastInsertRowid);
      const insertEx = db.prepare(
        "INSERT INTO plan_exercises (plan_id, exercise_id, target_sets, target_reps) VALUES (?, ?, ?, ?)"
      );

      for (const ex of exercises) {
        insertEx.run(planId, ex.exercise_id, ex.target_sets, ex.target_reps);
      }

      return planId;
    });

    const newPlanId = createPlanTx();
    const createdPlan = db.prepare("SELECT * FROM plans WHERE id = ?").get(newPlanId) as PlanRow;

    return NextResponse.json(
      { ...createdPlan, exercises: getPlanExercises(newPlanId) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Błąd POST /api/plans:", error);
    return NextResponse.json({ error: "Nieprawidłowy format danych JSON." }, { status: 400 });
  }
}