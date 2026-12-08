import { test, expect } from "@playwright/test";

test.describe("Planer Treningów – testy E2E", () => {
  test("1. wyświetla plany startowe i filtruje listę według systemu", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: "Twoje plany treningowe" })
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Push A" })).toBeVisible();

    await page.getByRole("button", { name: "PPL", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Push A" })).toBeVisible();
  });

  test("2. blokuje zapisanie planu z niepoprawną nazwą (scenariusz negatywny UI)", async ({
    page,
  }) => {
    await page.goto("/plany/nowy");

    await page.locator("#planName").fill("A");
    await page.getByRole("button", { name: "Utwórz plan" }).click();

    await expect(
      page.getByText("Nazwa planu musi mieć co najmniej 2 znaki.")
    ).toBeVisible();
    await expect(page).toHaveURL(/\/plany\/nowy/);
  });

  test("3. odrzuca niepoprawne dane w API z kodem 400 i zwraca 404 dla braku zasobu (scenariusz negatywny API)", async ({
    request,
  }) => {
    const badSessionRes = await request.post("/api/sessions", {
      data: {
        name: "A",
        split_type: "NIEPOPRAWNY",
        session_date: "zla-data",
        exercises: [],
      },
    });
    expect(badSessionRes.status()).toBe(400);
    const badBody = (await badSessionRes.json()) as { error?: string };
    expect(badBody.error).toBeTruthy();

    const missingPlanRes = await request.get("/api/plans/999999");
    expect(missingPlanRes.status()).toBe(404);
  });

  test("4. dodaje nowy plan treningowy przez formularz", async ({ page, request }) => {
    const planName = `Plan E2E Dodaj ${Date.now()}`;

    await page.goto("/plany/nowy");
    await page.locator("#planName").fill(planName);
    await page.locator("#splitType").selectOption("FBW");
    await page.locator("#planDesc").fill("Plan utworzony przez test Playwright");
    await page.getByRole("button", { name: "Utwórz plan" }).click();

    await expect(page.getByText("Nowy plan został dodany")).toBeVisible();
    await expect(page.getByRole("heading", { name: planName })).toBeVisible();

    // Sprzątanie po teście
    const plansRes = await request.get("/api/plans");
    const plans = (await plansRes.json()) as { id: number; name: string }[];
    const created = plans.find((p) => p.name === planName);
    if (created) {
      await request.delete(`/api/plans/${created.id}`);
    }
  });

  test("5. edytuje istniejący plan treningowy i zapisuje zmiany", async ({ page, request }) => {
    const originalName = `Plan Do Edycji ${Date.now()}`;
    const updatedName = `Plan Zmieniony ${Date.now()}`;

    const createRes = await request.post("/api/plans", {
      data: {
        name: originalName,
        split_type: "UL",
        description: "Przed edycją",
        exercises: [{ exercise_id: 1, target_sets: 3, target_reps: 10 }],
      },
    });
    expect(createRes.status()).toBe(201);
    const created = (await createRes.json()) as { id: number };

    try {
      await page.goto(`/plany/${created.id}`);
      await page.locator("#planName").fill(updatedName);
      await page.getByRole("button", { name: "Zapisz zmiany" }).click();

      await expect(page.getByText("Plan został zaktualizowany")).toBeVisible();
      await expect(page.getByRole("heading", { name: updatedName })).toBeVisible();
    } finally {
      await request.delete(`/api/plans/${created.id}`);
    }
  });

  test("6. usuwa plan treningowy po potwierdzeniu w interfejsie", async ({ page, request }) => {
    const planName = `Plan Do Usuniecia ${Date.now()}`;

    const createRes = await request.post("/api/plans", {
      data: {
        name: planName,
        split_type: "Split",
        description: "Plan do usunięcia w teście",
        exercises: [{ exercise_id: 1, target_sets: 3, target_reps: 8 }],
      },
    });
    expect(createRes.status()).toBe(201);

    await page.goto("/");
    const card = page.locator(".card", { hasText: planName });
    await expect(card).toBeVisible();

    await card.getByRole("button", { name: "Usuń", exact: true }).click();
    await card.getByRole("button", { name: "Tak, usuń", exact: true }).click();

    await expect(page.getByText("Plan został usunięty.")).toBeVisible();
    await expect(card).toHaveCount(0);
  });

  test("7. zapisuje sesję treningową i wyświetla podsumowanie tonażu", async ({ page }) => {
    const sessionName = `Sesja E2E ${Date.now()}`;

    await page.goto("/trening");
    await page.locator("#sessionName").fill(sessionName);
    await page.locator("#sessionSplit").selectOption("UL");
    await page.locator("#sessionDate").fill("2026-12-08");
    await page.getByRole("button", { name: "+ Dodaj ćwiczenie" }).click();
    await page.getByRole("button", { name: "Zakończ i zapisz trening" }).click();

    await expect(page).toHaveURL(/\/historia\/\d+/);
    await expect(page.getByRole("heading", { name: sessionName })).toBeVisible();
    await expect(page.getByText("600 kg").first()).toBeVisible();

    // Sprzątanie sesji testowej przez interfejs
    await page.getByRole("button", { name: "Usuń", exact: true }).click();
    await page.getByRole("button", { name: "Tak, usuń", exact: true }).click();
    await expect(page).toHaveURL(/\/historia/);
  });
});