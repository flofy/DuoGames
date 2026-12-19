import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function openCardGuide(page) {
  await page.goto('/');
  await expect(page.locator('.splash')).toBeHidden();
  await page.getByRole('button', { name: /Multi/ }).click();
  await page.getByRole('button', { name: /Love Letter/ }).click();
  await page.getByRole('button', { name: /Entrer dans le jardin/ }).click();
  await page.getByRole('button', { name: 'Aide & cartes' }).click();
  await expect(page.getByRole('dialog', { name: /Les cartes & leurs secrets/ })).toBeVisible();
}

test.describe('Love Letter accessibility', () => {
  test('card guide has no WCAG 2 A/AA axe violations on desktop', async ({ page }) => {
    await openCardGuide(page);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
  });

  test('card guide remains accessible on a narrow mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openCardGuide(page);
    const guideButton = page.getByRole('button', { name: 'Aide & cartes' });
    await expect(guideButton).toBeVisible();
    await expect(guideButton).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.guide-card')).toHaveCount(8);
    await page.locator('.guide-card').first().click();
    await expect(page.locator('.guide-zoom')).toBeVisible();
    await page.getByRole('button', { name: 'Fermer la carte agrandie' }).click();
    await expect(page.locator('.guide-zoom')).toBeHidden();
    await expect(page.locator('.guide-dialog')).toBeVisible();
    await page.locator('.guide-card').first().click();
    await page.keyboard.press('Escape');
    await expect(page.locator('.guide-zoom')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(page.locator('.guide-dialog')).toBeHidden();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
  });
});
