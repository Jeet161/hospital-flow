import { test, expect } from "@playwright/test";

test.describe("HospitalFlow E2E Demo Walkthrough", () => {
  test("Navigates landing page, views about estimates, and loads reception desk", async ({ page }) => {
    // 1. Visit landing page
    await page.goto("/");
    await expect(page).toHaveTitle(/HospitalFlow/);
    await expect(page.locator("h1")).toContainText("HospitalFlow");

    // 2. Click About Estimates
    await page.click("text=About Estimates");
    await expect(page.locator("h1")).toContainText("How HospitalFlow Calculates Waiting Times");

    // 3. Return to Reception Desk
    await page.goto("/reception");
    await expect(page.locator("h1")).toContainText("Reception Desk");
    await expect(page.locator("#patientName")).toBeVisible();
    await expect(page.locator("#patientPhone")).toBeVisible();
  });

  test("Checks login page rendering and demo accounts helper", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator("h2")).toContainText("Staff Authentication");
    await expect(page.locator("#username")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
  });
});
