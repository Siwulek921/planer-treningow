# Planer treningów

## Opis projektu

**Planer treningów** to aplikacja webowa przeznaczona dla osób regularnie trenujących na siłowni, które chcą w jednym miejscu układać plany treningowe i kontrolować progres siłowy. Rozwiązuje problem zapisywania wyników w luźnych notatkach oraz ręcznego porównywania ciężarów z poprzednich sesji.

**Najważniejsze funkcje:**
- tworzenie, edycja i usuwanie planów treningowych w popularnych systemach (`PPL`, `UL`, `FBW`, `Split`, `Inny`),
- wbudowany katalog ćwiczeń z podziałem na partie mięśniowe, linkami do instrukcji techniki w serwisie MuscleWiki oraz możliwością dodawania własnych ćwiczeń,
- zapisywanie sesji treningowych (serie, powtórzenia, ciężar w kg, data, notatki) z automatycznym wczytaniem ćwiczeń z planu i podpowiedzią wyników z ostatniego treningu,
- obliczanie łącznego tonażu sesji ($\text{serie} \times \text{powtórzenia} \times \text{ciężar}$) na żywo i automatyczne porównanie progresu objętości oraz ciężaru względem poprzedniej sesji tego samego planu,
- filtrowanie planów oraz historii sesji według systemu treningowego.

## Wykorzystane frameworki

| Nazwa | Wersja | Kategoria | Rola w projekcie | Wykorzystane elementy |
| :--- | :--- | :--- | :--- | :--- |
| **Next.js** | 16.5.1 | A – framework aplikacji | Struktura aplikacji fullstack, routing stron i serwerowe API REST | App Router, routing oparty na plikach (w tym strony dynamiczne `/plany/[id]`, `/historia/[id]`), Route Handlers (`/api/*`), budowanie wersji produkcyjnej (`next build` / `next start`) |
| **Bootstrap** | 5.3.9 | B – framework UI | Układ, stylizacja i responsywność interfejsu na komputerze i telefonie | Siatka responsywna (`container`, `row`, `col-*`), pasek nawigacji (`navbar`), karty (`card`), formularze z walidacją (`is-invalid`, `invalid-feedback`), tabele responsywne (`table-responsive`), alerty, przyciski, odznaki (`badge`), spinnery ładowania oraz dostosowany motyw CSS |
| **Playwright** | 1.65.2 | C – framework testowy | Automatyczne testy end-to-end (E2E) interfejsu i warstwy API w przeglądarce | 7 testów automatycznych w Chromium obejmujących pełny CRUD, zapis sesji i scenariusze negatywne walidacji UI oraz API (`page`, `request`, `expect`, automatyczne uruchamianie serwera `webServer`) |

**Dodatkowo w warstwie danych:** `better-sqlite3` (`13.2.0`) do trwałego przechowywania danych w lokalnej bazie SQLite.

## Wymagania

- **Node.js** w wersji LTS lub nowszej (projekt przetestowany na Node.js `v26.14.0`)
- **npm**

## Instalacja i uruchomienie

1. Sklonuj repozytorium i zainstaluj zależności:
   ```bash
   npm install
   ```
2. Skopiuj plik ze zmiennymi środowiskowymi:
   ```bash
   cp .env.example .env
   ```
   *(w Windows PowerShell: `Copy-Item .env.example .env`)*

   **Zmienne środowiskowe (`.env.example`):**
   - `DATABASE_PATH` – nazwa pliku lokalnej bazy danych SQLite tworzonej w katalogu głównym projektu (domyślnie `planer.db`).

3. Uruchomienie w trybie deweloperskim:
   ```bash
   npm run dev
   ```
4. Zbudowanie i uruchomienie w wersji produkcyjnej:
   ```bash
   npm run build
   npm run start
   ```

Aplikacja działa pod adresem `http://localhost:3000`. Przy pierwszym uruchomieniu automatycznie inicjalizowana jest baza SQLite z początkowym katalogiem 18 ćwiczeń i przykładowymi planami PPL.

## Uruchomienie testów

Przed pierwszym uruchomieniem testów zainstaluj przeglądarkę Chromium dla Playwrighta:
```bash
npx playwright install chromium
```

Uruchomienie zestawu testów E2E:
```bash
npm run test:e2e
```

**Testowane scenariusze (7 testów w `tests/planer.spec.ts` – wszystkie przechodzą):**
1. Wyświetlanie planów startowych na stronie głównej i filtrowanie listy po systemie (`PPL`).
2. **Scenariusz negatywny (UI):** próba utworzenia planu z za krótką nazwą – wyświetlenie komunikatu walidacji i blokada wysłania formularza.
3. **Scenariusz negatywny (API):** odrzucenie niepoprawnego żądania `POST /api/sessions` kodem `400 Bad Request` oraz zwrócenie `404 Not Found` dla nieistniejącego planu.
4. Dodanie nowego planu treningowego przez formularz `/plany/nowy` i weryfikacja pojawienia się go na liście.
5. Edycja istniejącego planu pod adresem dynamicznym `/plany/[id]` i zapisanie zmian.
6. Usunięcie planu treningowego po dwustopniowym potwierdzeniu w interfejsie.
7. Zapisanie nowej sesji treningowej w `/trening`, przekierowanie do podsumowania `/historia/[id]` z poprawnie wyliczonym tonażem (`600 kg`) i jej usunięcie.

## API REST

### Katalog ćwiczeń (`/api/exercises`)
- `GET /api/exercises` – lista wszystkich ćwiczeń (opcjonalny filtr `?muscle_group=Klatka`)
- `POST /api/exercises` – dodanie nowego ćwiczenia do katalogu (`201 Created` / `400 Bad Request`)

### Plany treningowe (`/api/plans`)
- `GET /api/plans` – lista planów z ćwiczeniami (opcjonalny filtr `?split=PPL`)
- `GET /api/plans/:id` – szczegóły pojedynczego planu (`200 OK` / `400` / `404 Not Found`)
- `POST /api/plans` – utworzenie nowego planu (`201 Created` / `400 Bad Request`)
- `PUT /api/plans/:id` – edycja planu i przypisanych ćwiczeń (`200 OK` / `400` / `404`)
- `DELETE /api/plans/:id` – usunięcie planu (`204 No Content` / `404 Not Found`)

### Sesje treningowe (`/api/sessions`)
- `GET /api/sessions` – lista zapisanych sesji z tonażem (filtry: `?split=PPL`, `?plan_id=1`)
- `GET /api/sessions/:id` – szczegóły sesji wraz z porównaniem tonażu i ciężarów do poprzedniej sesji (`200 OK` / `400` / `404 Not Found`)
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

## Bezpieczeństwo

- **Zmienne środowiskowe:** konfiguracja ścieżki bazy (`DATABASE_PATH`) została wyniesiona do zmiennych środowiskowych; plik `.env` oraz pliki bazy (`*.db`) znajdują się w `.gitignore`, a w repozytorium umieszczono wyłącznie szablon `.env.example` bez danych poufnych.
- **Walidacja po stronie serwera:** każdy endpoint `POST` i `PUT` niezależnie od formularzy UI sprawdza typy, długości tekstów, format daty, dozwolone typy planów oraz zakresy liczbowe (serie/powtórzenia $\ge 1$, ciężar $\ge 0$), odrzucając niepoprawne żądania kodem `400 Bad Request`.
- **Ochrona przed SQL Injection:** wszystkie zapytania do SQLite w `lib/db.ts` i endpointach API wykorzystują zapytania parametryzowane (`prepare(...).run/get/all(...)`) bez sklejania parametrów użytkownika w ciąg SQL.
- **Audyt zależności (`npm audit`):** polecenie `npm audit` zwróciło wynik **`found 0 vulnerabilities`** – w zainstalowanych paczkach produkcyjnych i deweloperskich nie wykryto znanych podatności bezpieczeństwa.

## Widoki aplikacji

- `/` – lista planów treningowych z filtrowaniem po systemie (`PPL`, `UL`, `FBW`, `Split`, `Inny`), linkami do MuscleWiki oraz usuwaniem z potwierdzeniem.
- `/plany/nowy` oraz `/plany/[id]` – tworzenie i edycja planu treningowego z walidacją pól oraz opcją dodania własnego ćwiczenia do katalogu.
- `/trening` – zapisywanie sesji treningowej z wczytywaniem ćwiczeń z planu, podpowiedzią poprzednich wyników i bieżącym licznikiem tonażu.
- `/historia` oraz `/historia/[id]` – historia treningów z filtrowaniem oraz strona dynamiczna z podsumowaniem objętości, porównaniem progresu i możliwością edycji/usunięcia sesji.

## Zrzuty ekranu

![Lista planów treningowych](docs/screenshots/plany-desktop.png)
![Podsumowanie treningu i porównanie postępów](docs/screenshots/podsumowanie-progres.png)
![Widok mobilny](docs/screenshots/widok-mobilny.png)