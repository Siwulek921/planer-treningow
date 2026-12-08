import { NextRequest, NextResponse } from "next/server";
import db from "../../../lib/db";

const ALLOWED_SPLITS = ["PPL", "UL", "FBW", "Split", "Inny"];
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

interface SessionRow {
  id: number;
  plan_id: number | null;
  name: string;
  split_type: string;
  session_date: string;
  notes: string;
  created_at: string;
}

interface SessionExerciseRow {
  id: number;
  session_id: number;
  exercise_id: number | null;
  exercise_name: string;
  muscle_group: string;
  sets: number;
  reps: number;
  weight: number;
}

interface SessionExerciseInput {
  exercise_id?: number | null;
  exercise_name?: string;
  muscle_group?: string;
  sets: number;
  reps: number;
  weight: number;
}

interface CatalogExercise {
  id: number;
  name: string;
  muscle_group: string;
}

function getSessionExercises(sessionId: number): SessionExerciseRow[] {
  return db
    .prepare("SELECT * FROM session_exercises WHERE session_id = ? ORDER BY id ASC")
    .all(sessionId) as SessionExerciseRow[];
}

function calcTotalVolume(exercises: SessionExerciseRow[]): number {
  const sum = exercises.reduce((acc, ex) => acc + ex.sets * ex.reps * ex.weight, 0);
  return Math.round(sum * 100) / 100;
}

// GET /api/sessions (opcjonalne filtry: ?split=PPL lub ?plan_id=1)
export async function GET(request: NextRequest) {
  try {
    const split = request.nextUrl.searchParams.get("split");
    const planIdParam = request.nextUrl.searchParams.get("plan_id");

    let sessions: SessionRow[];

    if (planIdParam) {
      const planId = Number(planIdParam);
      if (!Number.isInteger(planId) || planId <= 0) {
        return NextResponse.json({ error: "Nieprawidłowy parametr plan_id." }, { status: 400 });
      }
      sessions = db
        .prepare("SELECT * FROM sessions WHERE plan_id = ? ORDER BY session_date DESC, id DESC")
        .all(planId) as SessionRow[];
    } else if (split) {
      sessions = db
        .prepare("SELECT * FROM sessions WHERE split_type = ? ORDER BY session_date DESC, id DESC")
        .all(split) as SessionRow[];
    } else {
      sessions = db
        .prepare("SELECT * FROM sessions ORDER BY session_date DESC, id DESC")
        .all() as SessionRow[];
    }

    const result = sessions.map((session) => {
      const exercises = getSessionExercises(session.id);
      return {
        ...session,
        exercise_count: exercises.length,
        total_volume: calcTotalVolume(exercises),
        exercises,
      };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("Błąd GET /api/sessions:", error);
    return NextResponse.json({ error: "Błąd serwera podczas pobierania sesji." }, { status: 500 });
  }
}

// POST /api/sessions - zapisanie wykonanej sesji treningowej
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const splitType = typeof body.split_type === "string" ? body.split_type.trim() : "";
    const sessionDate = typeof body.session_date === "string" ? body.session_date.trim() : "";
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";
    const planId = body.plan_id === null || body.plan_id === undefined ? null : Number(body.plan_id);
    const exercises: SessionExerciseInput[] = Array.isArray(body.exercises) ? body.exercises : [];

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Nazwa sesji musi mieć co najmniej 2 znaki." },
        { status: 400 }
      );
    }

    if (!ALLOWED_SPLITS.includes(splitType)) {
      return NextResponse.json(
        { error: `Typ treningu musi być jednym z: ${ALLOWED_SPLITS.join(", ")}.` },
        { status: 400 }
      );
    }

    if (!DATE_REGEX.test(sessionDate)) {
      return NextResponse.json(
        { error: "Data sesji musi mieć format RRRR-MM-DD (np. 2026-12-08)." },
        { status: 400 }
      );
    }

    if (planId !== null) {
      if (!Number.isInteger(planId) || planId <= 0) {
        return NextResponse.json({ error: "Nieprawidłowe ID planu." }, { status: 400 });
      }
      const planExists = db.prepare("SELECT id FROM plans WHERE id = ?").get(planId);
      if (!planExists) {
        return NextResponse.json({ error: `Plan o ID ${planId} nie istnieje.` }, { status: 400 });
      }
    }

    if (exercises.length === 0) {
      return NextResponse.json(
        { error: "Sesja musi zawierać co najmniej jedno wykonane ćwiczenie." },
        { status: 400 }
      );
    }

    const findCatalogExercise = db.prepare(
      "SELECT id, name, muscle_group FROM exercises WHERE id = ?"
    );

    const validatedExercises: {
      exercise_id: number | null;
      exercise_name: string;
      muscle_group: string;
      sets: number;
      reps: number;
      weight: number;
    }[] = [];

    for (const ex of exercises) {
      let exId: number | null = null;
      let exName = typeof ex.exercise_name === "string" ? ex.exercise_name.trim() : "";
      let muscleGroup = typeof ex.muscle_group === "string" ? ex.muscle_group.trim() : "";

      if (ex.exercise_id !== null && ex.exercise_id !== undefined) {
        const parsedExId = Number(ex.exercise_id);
        if (!Number.isInteger(parsedExId) || parsedExId <= 0) {
          return NextResponse.json({ error: "Nieprawidłowe exercise_id." }, { status: 400 });
        }
        const catalogEx = findCatalogExercise.get(parsedExId) as CatalogExercise | undefined;
        if (!catalogEx) {
          return NextResponse.json(
            { error: `Ćwiczenie o ID ${parsedExId} nie istnieje w katalogu.` },
            { status: 400 }
          );
        }
        exId = catalogEx.id;
        if (!exName) exName = catalogEx.name;
        if (!muscleGroup) muscleGroup = catalogEx.muscle_group;
      }

      if (exName.length < 2 || muscleGroup.length < 2) {
        return NextResponse.json(
          { error: "Każde ćwiczenie musi mieć nazwę oraz partię mięśniową (lub poprawne exercise_id)." },
          { status: 400 }
        );
      }

      if (
        !Number.isInteger(ex.sets) ||
        ex.sets < 1 ||
        !Number.isInteger(ex.reps) ||
        ex.reps < 1 ||
        typeof ex.weight !== "number" ||
        !Number.isFinite(ex.weight) ||
        ex.weight < 0
      ) {
        return NextResponse.json(
          { error: "Serie (>= 1), powtórzenia (>= 1) i ciężar (>= 0) muszą być poprawnymi liczbami." },
          { status: 400 }
        );
      }

      validatedExercises.push({
        exercise_id: exId,
        exercise_name: exName,
        muscle_group: muscleGroup,
        sets: ex.sets,
        reps: ex.reps,
        weight: ex.weight,
      });
    }

    const createSessionTx = db.transaction(() => {
      const res = db
        .prepare(
          "INSERT INTO sessions (plan_id, name, split_type, session_date, notes) VALUES (?, ?, ?, ?, ?)"
        )
        .run(planId, name, splitType, sessionDate, notes);

      const sessionId = Number(res.lastInsertRowid);
      const insertEx = db.prepare(
        `INSERT INTO session_exercises
         (session_id, exercise_id, exercise_name, muscle_group, sets, reps, weight)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );

      for (const ex of validatedExercises) {
        insertEx.run(
          sessionId,
          ex.exercise_id,
          ex.exercise_name,
          ex.muscle_group,
          ex.sets,
          ex.reps,
          ex.weight
        );
      }

      return sessionId;
    });

    const newSessionId = createSessionTx();
    const created = db
      .prepare("SELECT * FROM sessions WHERE id = ?")
      .get(newSessionId) as SessionRow;
    const savedExercises = getSessionExercises(newSessionId);

    return NextResponse.json(
      {
        ...created,
        total_volume: calcTotalVolume(savedExercises),
        exercises: savedExercises,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Błąd POST /api/sessions:", error);
    return NextResponse.json({ error: "Nieprawidłowy format danych JSON." }, { status: 400 });
  }
}