# Planer treningów

Aplikacja webowa dla osób regularnie trenujących na siłowni, umożliwiająca tworzenie planów treningowych (PPL, UL, FBW, Split), zapisywanie wyników poszczególnych sesji (serie, powtórzenia, ciężar) oraz porównywanie objętości z poprzednim treningiem.

## Wymagania
- Node.js (zalecana wersja LTS lub nowsza)
- npm

## Instalacja i uruchomienie
```bash
npm install
npm run dev
```
Aplikacja uruchamia się pod adresem `http://localhost:3000`. Przy pierwszym zapytaniu do API automatycznie tworzona jest lokalna baza danych SQLite (`planer.db`) z początkowym katalogiem ćwiczeń i przykładowymi planami PPL.

## API REST

### Katalog ćwiczeń (`/api/exercises`)
- `GET /api/exercises` – lista wszystkich ćwiczeń (opcjonalny filtr `?muscle_group=Klatka`)
- `POST /api/exercises` – dodanie nowego ćwiczenia do katalogu (`201 Created` / `400 Bad Request`)

### Plany treningowe (`/api/plans`)
- `GET /api/plans` – lista planów z ćwiczeniami (opcjonalny filtr `?split=PPL`)
- `GET /api/plans/:id` – szczegóły pojedynczego planu (`200 OK` / `404 Not Found`)
- `POST /api/plans` – utworzenie nowego planu (`201 Created` / `400 Bad Request`)
- `PUT /api/plans/:id` – edycja planu i przypisanych ćwiczeń (`200 OK` / `400` / `404`)
- `DELETE /api/plans/:id` – usunięcie planu (`204 No Content` / `404 Not Found`)

### Sesje treningowe (`/api/sessions`)
- `GET /api/sessions` – lista zapisanych sesji z tonażem (filtry: `?split=PPL`, `?plan_id=1`)
- `GET /api/sessions/:id` – szczegóły sesji wraz z porównaniem tonażu i ciężarów do poprzedniej sesji (`200 OK` / `404 Not Found`)
- `POST /api/sessions` – zapis nowej sesji (`201 Created` / `400 Bad Request`)
- `PUT /api/sessions/:id` – edycja zapisanej sesji (`200 OK` / `400` / `404`)
- `DELETE /api/sessions/:id` – usunięcie sesji (`204 No Content` / `404 Not Found`)

### Przykład żądania i odpowiedzi

**Żądanie:** `POST /api/sessions`
```json
{
  "plan_id": 1,
  "name": "Push A",
  "split_type": "PPL",
  "session_date": "2026-12-08",
  "notes": "Progres na ławce płaskiej",
  "exercises": [
    { "exercise_id": 1, "sets": 4, "reps": 8, "weight": 82.5 },
    { "exercise_id": 11, "sets": 3, "reps": 8, "weight": 50 }
  ]
}
```

**Odpowiedź:** `201 Created`
```json
{
  "id": 1,
  "plan_id": 1,
  "name": "Push A",
  "split_type": "PPL",
  "session_date": "2026-12-08",
  "notes": "Progres na ławce płaskiej",
  "total_volume": 3840,
  "exercises": [
    {
      "id": 1,
      "session_id": 1,
      "exercise_id": 1,
      "exercise_name": "Wyciskanie sztangi na ławce płaskiej",
      "muscle_group": "Klatka",
      "sets": 4,
      "reps": 8,
      "weight": 82.5
    },
    {
      "id": 2,
      "session_id": 1,
      "exercise_id": 11,
      "exercise_name": "Wyciskanie żołnierskie (OHP)",
      "muscle_group": "Barki",
      "sets": 3,
      "reps": 8,
      "weight": 50
    }
  ]
}
```
## Widoki aplikacji

- `/` – lista planów treningowych z filtrowaniem po systemie (`PPL`, `UL`, `FBW`, `Split`, `Inny`), podglądem linków do MuscleWiki oraz usuwaniem z potwierdzeniem.
- `/plany/nowy` oraz `/plany/[id]` – tworzenie i edycja planu treningowego z walidacją pól oraz możliwością dodania własnego ćwiczenia do bazy.
- `/trening` – formularz zapisywania sesji na siłowni z wczytywaniem ćwiczeń z planu, podpowiedzią poprzednich ciężarów i bieżącym licznikiem tonażu.
- `/historia` oraz `/historia/[id]` – historia treningów z filtrowaniem oraz strona dynamiczna z podsumowaniem objętości, porównaniem postępów względem poprzedniej sesji i możliwością edycji/usunięcia wpisu.

## Zrzuty ekranu

![Lista planów treningowych](docs/screenshots/plany-desktop.png)
![Podsumowanie treningu i porównanie postępów](docs/screenshots/podsumowanie-progres.png)
![Widok mobilny](docs/screenshots/widok-mobilny.png)