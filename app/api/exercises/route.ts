import { NextRequest, NextResponse } from "next/server";
import db from "../../../lib/db";

// GET /api/exercises lub GET /api/exercises?muscle_group=Klatka
export async function GET(request: NextRequest) {
  try {
    const muscleGroup = request.nextUrl.searchParams.get("muscle_group");

    const exercises = muscleGroup
      ? db
          .prepare("SELECT * FROM exercises WHERE muscle_group = ? ORDER BY name ASC")
          .all(muscleGroup)
      : db.prepare("SELECT * FROM exercises ORDER BY muscle_group ASC, name ASC").all();

    return NextResponse.json(exercises, { status: 200 });
  } catch (error) {
    console.error("Błąd GET /api/exercises:", error);
    return NextResponse.json({ error: "Błąd serwera podczas pobierania ćwiczeń." }, { status: 500 });
  }
}

// POST /api/exercises - dodanie własnego ćwiczenia do katalogu
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const muscleGroup = typeof body.muscle_group === "string" ? body.muscle_group.trim() : "";
    const musclewikiUrl =
      typeof body.musclewiki_url === "string" && body.musclewiki_url.trim()
        ? body.musclewiki_url.trim()
        : "https://musclewiki.com/pl-pl";

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Nazwa ćwiczenia musi mieć co najmniej 2 znaki." },
        { status: 400 }
      );
    }

    if (muscleGroup.length < 2) {
      return NextResponse.json(
        { error: "Podaj poprawną partię mięśniową (min. 2 znaki)." },
        { status: 400 }
      );
    }

    const result = db
      .prepare("INSERT INTO exercises (name, muscle_group, musclewiki_url) VALUES (?, ?, ?)")
      .run(name, muscleGroup, musclewikiUrl);

    const created = db
      .prepare("SELECT * FROM exercises WHERE id = ?")
      .get(result.lastInsertRowid);

    return NextResponse.json(created, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof Error && error.message.includes("UNIQUE")) {
      return NextResponse.json(
        { error: "Ćwiczenie o takiej nazwie już istnieje w bazie." },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Nieprawidłowe dane żądania." }, { status: 400 });
  }
}