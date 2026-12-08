import { NextRequest, NextResponse } from "next/server";
import db from "../../../../lib/db";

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

function parseId(rawId: string): number | null {
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function getSessionExercises(sessionId: number): SessionExerciseRow[] {
  return db
    .prepare("SELECT * FROM session_exercises WHERE session_id = ? ORDER BY id ASC")
    .all(sessionId) as SessionExerciseRow[];
}

function calcVolume(sets: number, reps: number, weight: number): number {
  return Math.round(sets * reps * weight * 100) / 100;
}

function buildComparison(current: SessionRow, currentExercises: SessionExerciseRow[]) {
  // Szukamy poprzedniej sesji dla tego samego planu, a jeśli brak - dla tego samego typu treningu
  let previousSession: SessionRow | undefined;

  if (current.plan_id !== null) {
    previousSession = db
      .prepare(
        `SELECT * FROM sessions
         WHERE plan_id = ?
           AND (session_date < ? OR (session_date = ? AND id < ?))
         ORDER BY session_date DESC, id DESC
         LIMIT 1`
      )
      .get(current.plan_id, current.session_date, current.session_date, current.id) as
      | SessionRow
      | undefined;
  }

  if (!previousSession) {
    previousSession = db
      .prepare(
        `SELECT * FROM sessions
         WHERE split_type = ? AND name = ?
           AND (session_date < ? OR (session_date = ? AND id < ?))
         ORDER BY session_date DESC, id DESC
         LIMIT 1`
      )
      .get(current.split_type, current.name, current.session_date, current.session_date, current.id) as
      | SessionRow
      | undefined;
  }

  const totalVolume = currentExercises.reduce(
    (sum, ex) => sum + calcVolume(ex.sets, ex.reps, ex.weight),
    0
  );

  if (!previousSession) {
    return {
      total_volume: Math.round(totalVolume * 100) / 100,
      previous_session: null,
      exercises: currentExercises.map((ex) => ({
        ...ex,
        volume: calcVolume(ex.sets, ex.reps, ex.weight),
        previous: null,
      })),
    };
  }

  const prevExercises = getSessionExercises(previousSession.id);
  const prevTotalVolume = prevExercises.reduce(
    (sum, ex) => sum + calcVolume(ex.sets, ex.reps, ex.weight),
    0
  );
  const volumeDiff = Math.round((totalVolume - prevTotalVolume) * 100) / 100;

  const exercisesWithDiff = currentExercises.map((ex) => {
    const currentVol = calcVolume(ex.sets, ex.reps, ex.weight);
    const prevMatch = prevExercises.find(
      (p) =>
        (ex.exercise_id !== null && p.exercise_id === ex.exercise_id) ||
        p.exercise_name.toLowerCase() === ex.exercise_name.toLowerCase()
    );

    if (!prevMatch) {
      return { ...ex, volume: currentVol, previous: null };
    }

    const prevVol = calcVolume(prevMatch.sets, prevMatch.reps, prevMatch.weight);
    return {
      ...ex,
      volume: currentVol,
      previous: {
        sets: prevMatch.sets,
        reps: prevMatch.reps,
        weight: prevMatch.weight,
        volume: prevVol,
        weight_diff: Math.round((ex.weight - prevMatch.weight) * 100) / 100,
        volume_diff: Math.round((currentVol - prevVol) * 100) / 100,
      },
    };
  });

  return {
    total_volume: Math.round(totalVolume * 100) / 100,
    previous_session: {
      id: previousSession.id,
      name: previousSession.name,
      session_date: previousSession.session_date,
      total_volume: Math.round(prevTotalVolume * 100) / 100,
      volume_diff: volumeDiff,
    },
    exercises: exercisesWithDiff,
  };
}

// GET /api/sessions/:id - szczegóły sesji wraz z porównaniem do poprzedniej
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const sessionId = parseId(id);

  if (!sessionId) {
    return NextResponse.json({ error: "Nieprawidłowe ID sesji." }, { status: 400 });
  }

  const session = db
    .prepare("SELECT * FROM sessions WHERE id = ?")
    .get(sessionId) as SessionRow | undefined;

  if (!session) {
    return NextResponse.json({ error: "Nie znaleziono sesji o podanym ID." }, { status: 404 });
  }

  const exercises = getSessionExercises(sessionId);
  const summary = buildComparison(session, exercises);

  return NextResponse.json({ ...session, ...summary }, { status: 200 });
}

// PUT /api/sessions/:id - edycja zapisanej sesji
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const sessionId = parseId(id);

  if (!sessionId) {
    return NextResponse.json({ error: "Nieprawidłowe ID sesji." }, { status: 400 });
  }

  const existing = db.prepare("SELECT * FROM sessions WHERE id = ?").get(sessionId) as
    | SessionRow
    | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Nie znaleziono sesji o podanym ID." }, { status: 404 });
  }

  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const splitType = typeof body.split_type === "string" ? body.split_type.trim() : "";
    const sessionDate = typeof body.session_date === "string" ? body.session_date.trim() : "";
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";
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
        { error: "Data sesji musi mieć format RRRR-MM-DD." },
        { status: 400 }
      );
    }

    if (exercises.length === 0) {
      return NextResponse.json(
        { error: "Sesja musi zawierać co najmniej jedno ćwiczenie." },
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

      if (
        exName.length < 2 ||
        muscleGroup.length < 2 ||
        !Number.isInteger(ex.sets) ||
        ex.sets < 1 ||
        !Number.isInteger(ex.reps) ||
        ex.reps < 1 ||
        typeof ex.weight !== "number" ||
        !Number.isFinite(ex.weight) ||
        ex.weight < 0
      ) {
        return NextResponse.json(
          { error: "Sprawdź poprawność nazwy, partii, serii (>= 1), powtórzeń (>= 1) i ciężaru (>= 0)." },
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

    const updateTx = db.transaction(() => {
      db.prepare(
        "UPDATE sessions SET name = ?, split_type = ?, session_date = ?, notes = ? WHERE id = ?"
      ).run(name, splitType, sessionDate, notes, sessionId);

      db.prepare("DELETE FROM session_exercises WHERE session_id = ?").run(sessionId);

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
    });

    updateTx();

    const updated = db.prepare("SELECT * FROM sessions WHERE id = ?").get(sessionId) as SessionRow;
    const savedExercises = getSessionExercises(sessionId);
    const summary = buildComparison(updated, savedExercises);

    return NextResponse.json({ ...updated, ...summary }, { status: 200 });
  } catch (error) {
    console.error("Błąd PUT /api/sessions/:id:", error);
    return NextResponse.json({ error: "Nieprawidłowy format danych JSON." }, { status: 400 });
  }
}

// DELETE /api/sessions/:id
export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const sessionId = parseId(id);

  if (!sessionId) {
    return NextResponse.json({ error: "Nieprawidłowe ID sesji." }, { status: 400 });
  }

  const result = db.prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
  if (result.changes === 0) {
    return NextResponse.json({ error: "Nie znaleziono sesji o podanym ID." }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}