import Database from "better-sqlite3";
import path from "path";

// Ścieżkę do bazy pobieramy ze zmiennej środowiskowej lub używamy domyślnej nazwy
const dbPath = path.join(process.cwd(), process.env.DATABASE_PATH || "planer.db");

const db = new Database(dbPath);

// Włączamy obsługę kluczy obcych (np. automatyczne usuwanie ćwiczeń przy usunięciu planu)
db.pragma("foreign_keys = ON");

// Tworzenie tabel, jeśli jeszcze nie istnieją
db.exec(`
  CREATE TABLE IF NOT EXISTS exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    muscle_group TEXT NOT NULL,
    musclewiki_url TEXT DEFAULT 'https://musclewiki.com/pl-pl'
  );

  CREATE TABLE IF NOT EXISTS plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    split_type TEXT NOT NULL,
    description TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS plan_exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plan_id INTEGER NOT NULL,
    exercise_id INTEGER NOT NULL,
    target_sets INTEGER NOT NULL,
    target_reps INTEGER NOT NULL,
    FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE,
    FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plan_id INTEGER,
    name TEXT NOT NULL,
    split_type TEXT NOT NULL,
    session_date TEXT NOT NULL,
    notes TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS session_exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    exercise_id INTEGER,
    exercise_name TEXT NOT NULL,
    muscle_group TEXT NOT NULL,
    sets INTEGER NOT NULL,
    reps INTEGER NOT NULL,
    weight REAL NOT NULL,
    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE SET NULL
  );
`);

// Dane startowe (seed) - uruchomią się tylko raz, gdy tabela ćwiczeń jest pusta
const exerciseCount = db.prepare("SELECT COUNT(*) as count FROM exercises").get() as { count: number };

if (exerciseCount.count === 0) {
  const insertExercise = db.prepare(
    "INSERT INTO exercises (name, muscle_group, musclewiki_url) VALUES (?, ?, ?)"
  );

  const starterExercises: [string, string, string][] = [
    ["Wyciskanie sztangi na ławce płaskiej", "Klatka", "https://musclewiki.com/pl-pl/exercise/barbell-bench-press"],
    ["Wyciskanie hantli na ławce skośnej", "Klatka", "https://musclewiki.com/pl-pl/exercise/dumbbell-incline-bench-press"],
    ["Rozpiętki na maszynie (Butterfly)", "Klatka", "https://musclewiki.com/pl-pl/exercise/machine-pec-fly"],
    ["Podciąganie na drążku", "Plecy", "https://musclewiki.com/pl-pl/exercise/pull-ups"],
    ["Wiosłowanie sztangą w opadzie", "Plecy", "https://musclewiki.com/pl-pl/exercise/barbell-bent-over-row"],
    ["Ściąganie drążka wyciągu górnego", "Plecy", "https://musclewiki.com/pl-pl/exercise/cable-bent-over-bar-pullover"],
    ["Przysiad ze sztangą", "Nogi", "https://musclewiki.com/pl-pl/exercise/barbell-squat"],
    ["Rumuński martwy ciąg (RDL)", "Nogi", "https://musclewiki.com/pl-pl/exercise/barbell-romanian-deadlift"],
    ["Wypychanie nóg na suwnicy", "Nogi", "https://musclewiki.com/pl-pl/exercise/machine-leg-press"],
    ["Uginanie nóg leżąc", "Nogi", "https://musclewiki.com/pl-pl/exercise/machine-hamstring-curl"],
    ["Wyciskanie żołnierskie (OHP)", "Barki", "https://musclewiki.com/pl-pl/exercise/barbell-overhead-press"],
    ["Wznosy hantli bokiem", "Barki", "https://musclewiki.com/pl-pl/exercise/dumbbell-lateral-raise"],
    ["Face pull na wyciągu", "Barki", "https://musclewiki.com/pl-pl/exercise/machine-face-pulls"],
    ["Uginanie ramion ze sztangą", "Biceps", "https://musclewiki.com/pl-pl/exercise/barbell-curl"],
    ["Uginanie młotkowe hantlami", "Biceps", "https://musclewiki.com/pl-pl/exercise/dumbbell-hammer-curl"],
    ["Prostowanie ramion na wyciągu (lina)", "Triceps", "https://musclewiki.com/pl-pl/exercise/cable-rope-pushdown"],
    ["Wyciskanie francuskie sztangą łamaną", "Triceps", "https://musclewiki.com/pl-pl/exercise/barbell-skullcrusher"],
    ["Allahy (brzuszki na wyciągu górnym)", "Brzuch", "https://musclewiki.com/pl-pl/exercise/cable-standing-crunch"],
  ];

  const seedExercises = db.transaction(() => {
    for (const ex of starterExercises) {
      insertExercise.run(ex[0], ex[1], ex[2]);
    }
  });
  seedExercises();

  // Przykładowe plany startowe PPL, żeby od razu było na czym testować
  const insertPlan = db.prepare("INSERT INTO plans (name, split_type, description) VALUES (?, ?, ?)");
  const insertPlanEx = db.prepare(
    "INSERT INTO plan_exercises (plan_id, exercise_id, target_sets, target_reps) VALUES (?, ?, ?, ?)"
  );

  const pushId = insertPlan.run("Push A", "PPL", "Klatka, barki i triceps").lastInsertRowid;
  insertPlanEx.run(pushId, 1, 4, 8);
  insertPlanEx.run(pushId, 2, 3, 10);
  insertPlanEx.run(pushId, 11, 3, 8);
  insertPlanEx.run(pushId, 12, 3, 15);
  insertPlanEx.run(pushId, 16, 3, 12);

  const pullId = insertPlan.run("Pull A", "PPL", "Plecy, tył barku i biceps").lastInsertRowid;
  insertPlanEx.run(pullId, 4, 3, 8);
  insertPlanEx.run(pullId, 5, 4, 8);
  insertPlanEx.run(pullId, 6, 3, 12);
  insertPlanEx.run(pullId, 13, 3, 15);
  insertPlanEx.run(pullId, 14, 3, 10);

  const legsId = insertPlan.run("Legs A", "PPL", "Czworogłowe, dwugłowe i brzuch").lastInsertRowid;
  insertPlanEx.run(legsId, 7, 4, 6);
  insertPlanEx.run(legsId, 8, 3, 10);
  insertPlanEx.run(legsId, 9, 3, 12);
  insertPlanEx.run(legsId, 10, 3, 12);
  insertPlanEx.run(legsId, 18, 3, 15);
}

export default db;