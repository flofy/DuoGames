import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function openCardGuide(page) {
  await page.goto('/');
  await expect(page.locator('.splash')).toBeHidden();
  await page.getByRole('button', { name: /Multi/ }).click();
  await page.getByRole('button', { name: /Love Letter/ }).click();
  await page.getByRole('button', { name: /Entrer dans le jardin/ }).click();
  await page.locator('body > .burger').click();
  await page.getByRole('button', { name: 'Règles' }).click();
  await expect(page.getByRole('dialog', { name: /Les cartes & leurs secrets/ })).toBeVisible();
}

async function startLoveLetter(page) {
  await page.goto('/');
  await expect(page.locator('.splash')).toBeHidden();
  await page.getByRole('button', { name: /Multi/ }).click();
  await page.getByRole('button', { name: /Love Letter/ }).click();
  await page.getByRole('button', { name: /Entrer dans le jardin/ }).click();
}

async function startHokito(page) {
  await page.goto('/');
  await expect(page.locator('.splash')).toBeHidden();
  await page.getByRole('button', { name: /Hokito/ }).click();
  await page.getByRole('button', { name: /Commencer la partie/ }).click();
}

test.describe('Game accessibility and navigation', () => {
  test('keeps card actions inside the selected card without redundant global panels', async ({ page }) => {
    // Keep the deal reproducible across desktop and mobile browser contexts.
    await page.addInitScript(() => { Math.random = () => 0.42; });
    await startLoveLetter(page);
    await expect(page.locator('.status-banner, .bot-thinking, .chronicle')).toHaveCount(0);
    await expect(page.locator('.player-turn-order')).toHaveCount(3);
    await expect(page.locator('.player-entry.active .turn-clock')).toBeVisible();
    await expect(page.locator('.hand-section')).toBeVisible();
    await expect(page.locator('.draw-pile-count')).toHaveCount(0);
    // The forced-card rule can lock the first card depending on the deal.
    // Select the first playable card instead of waiting forever on a disabled button.
    const card = page.locator('.playing-card').filter({ has: page.locator('.playing-card-face:not(:disabled)') }).first();
    await expect(page.locator('.turn-clock')).toBeVisible();
    await card.locator('.playing-card-face').click();
    await expect(card).toHaveClass(/selected/);
    await expect(page.locator('.turn-clock')).toHaveClass(/paused/);
    await expect(card.locator('.action-panel')).toBeVisible();
    await expect(card.getByRole('button', { name: /Jouer cette carte/ })).toBeVisible();
    const cardBounds = await card.locator('.ll-card.hand').boundingBox();
    const actionBounds = await card.locator('.action-panel').boundingBox();
    expect(cardBounds).not.toBeNull();
    expect(actionBounds).not.toBeNull();
    if (page.viewportSize().width <= 600) {
      expect(actionBounds.y).toBeGreaterThanOrEqual(cardBounds.y + cardBounds.height - 1);
    } else {
      expect(actionBounds.y).toBeGreaterThanOrEqual(cardBounds.y);
      expect(actionBounds.y + actionBounds.height).toBeLessThanOrEqual(cardBounds.y + cardBounds.height + 1);
    }
    const screenBounds = await page.locator('.private-turn-screen').boundingBox();
    expect(screenBounds).not.toBeNull();
    expect(actionBounds.y + actionBounds.height).toBeLessThanOrEqual(screenBounds.y + screenBounds.height + 1);
    expect(actionBounds.x).toBeGreaterThanOrEqual(screenBounds.x);
    expect(actionBounds.x + actionBounds.width).toBeLessThanOrEqual(screenBounds.x + screenBounds.width + 1);
    await expect(page.locator('.player-entry.active .player-card')).toHaveCSS('border-top-width', '0px');
    await card.locator('.playing-card-face').click();
    await expect(card).not.toHaveClass(/selected/);
    await expect(page.locator('.turn-clock')).not.toHaveClass(/paused/);
    await expect(page.locator('.hand-section > .action-panel')).toHaveCount(0);
  });

  test('highlights the full player tile when choosing a target', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0.42; });
    await startLoveLetter(page);

    const cards = page.locator('.playing-card-face:not(:disabled)');
    await cards.first().click();
    if (!(await page.locator('.hand-section .target-options button').count())) {
      await cards.nth(1).click();
    }

    const choices = page.locator('.hand-section .target-options button');
    await expect(choices.first()).toBeVisible();
    await choices.first().click();
    await expect(choices.first()).toHaveClass(/chosen/);
    await expect(choices.first()).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.player-entry.target-selected')).toBeVisible();
  });

  test('starts a fresh 30-second clock for the next human player', async ({ page }) => {
    // A deterministic deal gives the first player a Priest, avoiding random
    // eliminations that could legitimately end the round before player two.
    await page.addInitScript(() => { Math.random = () => 0.42; });
    await page.goto('/');
    await expect(page.locator('.splash')).toBeHidden();
    await page.getByRole('button', { name: /Multi/ }).click();
    await page.getByRole('button', { name: /Love Letter/ }).click();
    await page.locator('.choice-row:not(.humans) button').first().click();
    await page.locator('.choice-row.humans button').nth(1).click();
    await page.getByRole('button', { name: /Entrer dans le jardin/ }).click();
    await expect(page.getByRole('dialog', { name: /Passe le téléphone à/ })).toBeVisible();
    await expect(page.locator('.hand-section')).toHaveCount(0);
    await page.getByRole('button', { name: /Voir mes cartes/ }).click();
    await expect(page.locator('.hand-section')).toBeVisible();

    await page.locator('.playing-card-face:not(:disabled)').first().click();
    const target = page.locator('.hand-section .target-options button').first();
    if (await target.count()) await target.click();
    await page.getByRole('button', { name: /Jouer cette carte/ }).click();

    const priestReveal = page.getByRole('dialog', { name: /La carte de/ });
    if (await priestReveal.isVisible().catch(() => false)) {
      await priestReveal.getByRole('button', { name: /Continuer/ }).click();
    }

    await expect(page.getByRole('dialog', { name: /Passe le téléphone à/ })).toBeVisible({ timeout: 5000 });
    await expect(page.locator('.hand-section')).toHaveCount(0);
    await page.getByRole('button', { name: /Voir mes cartes/ }).click();
    await expect(page.locator('.hand-section')).toBeVisible();
    await expect(page.locator('.turn-clock')).toBeVisible();
    await expect(page.locator('.turn-clock')).not.toHaveClass(/paused/);
  });

  test('gives bot cards a readable 30-second pause with a manual next-turn action', async ({ page }) => {
    if (page.viewportSize().width < 600) await page.setViewportSize({ width: 360, height: 800 });
    await page.addInitScript(() => { Math.random = () => 0.42; });
    await startLoveLetter(page);
    await expect(page.locator('.spectator-fast-forward')).toHaveCount(0);

    if (await page.locator('.hand-section').count()) {
      await page.locator('.playing-card-face:not(:disabled)').first().click();
      const target = page.locator('.hand-section .target-options button').first();
      if (await target.count()) await target.click();
      await page.getByRole('button', { name: /Jouer cette carte/ }).click();
      const reveal = page.getByRole('dialog', { name: /La carte de/ });
      if (await reveal.isVisible().catch(() => false)) {
        await reveal.getByRole('button', { name: /Continuer/ }).click();
      }
    }

    const botClock = page.locator('.bot-reading-clock').first();
    await expect(page.locator('.private-turn-screen, .private-handoff')).toHaveCount(0);
    await expect(botClock).toBeVisible({ timeout: 15000 });
    await expect(botClock.getByRole('button', { name: /Tour suivant/ })).toBeVisible();
    const actionToast = page.locator('.event-toast');
    await expect(actionToast).toBeVisible();
    // Wait for the toast entrance transition through Playwright's retryable
    // assertion instead of awaiting every Web Animation (which can remain
    // pending in headless desktop Chromium).
    await expect(actionToast).toHaveCSS('opacity', '1');
    expect(await actionToast.evaluate((element) => element.parentElement === document.body)).toBe(true);

    // The notification must never sit underneath the fixed burger control.
    const toastBounds = await actionToast.boundingBox();
    const burgerBounds = await page.locator('body > .burger').boundingBox();
    expect(toastBounds).not.toBeNull();
    expect(burgerBounds).not.toBeNull();
    const overlapsBurger = toastBounds.x < burgerBounds.x + burgerBounds.width
      && toastBounds.x + toastBounds.width > burgerBounds.x
      && toastBounds.y < burgerBounds.y + burgerBounds.height
      && toastBounds.y + toastBounds.height > burgerBounds.y;
    expect(overlapsBurger).toBe(false);
    const viewport = page.viewportSize();
    expect(toastBounds.x).toBeGreaterThanOrEqual(0);
    expect(toastBounds.x + toastBounds.width).toBeLessThanOrEqual(viewport.width);
    expect(Math.abs(toastBounds.x + toastBounds.width / 2 - viewport.width / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(toastBounds.y + toastBounds.height / 2 - viewport.height / 2)).toBeLessThanOrEqual(1);

    await page.waitForTimeout(2800);
    await expect(actionToast).toBeVisible();

    // The centered notification intentionally captures pointer events until
    // dismissed; close it before interacting with the card underneath.
    await actionToast.getByRole('button', { name: 'Fermer la notification' }).click();
    await expect(actionToast).toHaveCount(0);

    const botEntry = page.locator('.player-entry').filter({ has: botClock });
    await botEntry.locator('.player-last-card').click();
    await expect(botClock).toHaveClass(/paused/);
    await page.getByRole('button', { name: 'Fermer la carte agrandie' }).click();
    await expect(botClock).not.toHaveClass(/paused/);

    await botClock.getByRole('button', { name: /Tour suivant/ }).click();
    await expect(page.locator('.bot-reading-clock')).toHaveCount(0);
    await expect(page.locator('.event-toast')).toHaveCount(0);
  });

  test('shows the complete last played card inside its player panel', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0.42; });
    await startLoveLetter(page);
    await page.locator('.playing-card-face:not(:disabled)').first().click();
    const target = page.locator('.hand-section .target-options button').first();
    if (await target.count()) await target.click();
    await page.getByRole('button', { name: /Jouer/ }).click();
    const priestReveal = page.getByRole('dialog', { name: /La carte de/ });
    if (await priestReveal.isVisible().catch(() => false)) {
      await priestReveal.getByRole('button', { name: /Continuer/ }).click();
    }

    const playerEntry = page.locator('.player-entry').filter({ has: page.locator('.player-last-card') }).first();
    await expect(playerEntry.locator('.player-last-card')).toBeVisible();
    await expect(playerEntry.locator('.player-last-card-label')).toHaveCount(0);
    await expect(playerEntry.getByRole('button', { name: /Voir la carte jouée par/ })).toBeVisible();
    await expect(playerEntry.locator('.ll-card.gallery .portrait')).toBeVisible();
    await expect(playerEntry.locator('.ll-card.gallery .name-ribbon')).toBeVisible();
    await expect(playerEntry.locator('.ll-card.gallery .power-panel')).toBeVisible();

    await playerEntry.locator('.player-last-card').click();
    await expect(page.locator('.played-card-zoom .ll-card.zoom .power-panel')).toBeVisible();
  });

  test('keeps the shared burger style and uses it to return to the game menu', async ({ page }) => {
    await startLoveLetter(page);
    const burger = page.locator('body > .burger');
    await expect(burger).toBeVisible();
    await expect(burger).toHaveCSS('border-radius', '15px');

    await burger.click();
    const menuAction = page.getByRole('button', { name: 'Retour au menu' });
    await expect(menuAction).toBeVisible();
    await expect(menuAction).toHaveCSS('color', 'rgb(31, 26, 46)');
    await page.getByRole('button', { name: 'Retour au menu' }).click();
    await expect(page.getByRole('heading', { name: 'Jeux à deux' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Love Letter/ })).toBeVisible();
  });

  test('uses the shared burger as the only Hokito exit navigation', async ({ page }) => {
    await startHokito(page);
    await expect(page.locator('.hokito .nav')).toHaveCount(0);
    const burger = page.locator('body > .burger');
    await expect(burger).toBeVisible();
    await burger.click();
    const menuAction = page.getByRole('button', { name: 'Retour au menu' });
    await expect(menuAction).toBeVisible();
    await expect(menuAction).toHaveCSS('color', 'rgb(31, 26, 46)');
    await menuAction.click();
    await expect(page.getByRole('heading', { name: 'Jeux à deux' })).toBeVisible();
  });


  test('shows a private full-screen hand directly for a single human', async ({ page }) => {
    await startLoveLetter(page);
    await expect(page.locator('.private-handoff')).toHaveCount(0);
    await expect(page.locator('.private-turn-screen')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Choisis ta carte' })).toBeVisible();
    await expect(page.locator('.private-turn-screen .playing-card')).toHaveCount(2);

    await page.setViewportSize({ width: 800, height: 360 });
    const landscapeCard = page.locator('.private-turn-screen .ll-card.hand').first();
    const cardBounds = await landscapeCard.boundingBox();
    expect(cardBounds).not.toBeNull();
    expect(cardBounds.height).toBeLessThanOrEqual(360 * 0.46 + 1);
    expect(Math.abs(cardBounds.width / cardBounds.height - 0.69)).toBeLessThan(0.05);
    expect(await page.locator('.private-turn-screen').evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  });

  test('keeps the hand hidden until a human confirms the handoff', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0.42; });
    await page.goto('/');
    await expect(page.locator('.splash')).toBeHidden();
    await page.getByRole('button', { name: /Multi/ }).click();
    await page.getByRole('button', { name: /Love Letter/ }).click();
    await page.locator('.choice-row:not(.humans) button').first().click();
    await page.locator('.choice-row.humans button').nth(1).click();
    await page.getByRole('button', { name: /Entrer dans le jardin/ }).click();

    const handoff = page.getByRole('dialog', { name: /Passe le téléphone à/ });
    await expect(handoff).toBeVisible();
    await expect(page.locator('.hand-section')).toHaveCount(0);
    await expect(handoff.getByRole('button', { name: /Voir mes cartes/ })).toBeVisible();
    await handoff.getByRole('button', { name: /Voir mes cartes/ }).click();
    await expect(page.locator('.private-turn-screen')).toBeVisible();
    await expect(page.locator('.private-handoff')).toHaveCount(0);
  });

  test('card guide has no WCAG 2 A/AA axe violations on desktop', async ({ page }) => {
    await openCardGuide(page);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
  });

  test('card guide remains accessible on a narrow mobile viewport', async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 360, height: 800 });
    await openCardGuide(page);
    await expect(page.locator('body > .burger')).toBeVisible();
    await expect(page.getByRole('dialog', { name: /Les cartes & leurs secrets/ })).toBeVisible();
    await expect(page.locator('.guide-card')).toHaveCount(8);
    await page.locator('.guide-card').first().click();
    await expect(page.locator('.guide-zoom')).toBeVisible();
    const zoomPosition = page.locator('.guide-zoom-position');
    const previousCard = page.getByRole('button', { name: 'Carte précédente' });
    const nextCard = page.getByRole('button', { name: 'Carte suivante' });
    await expect(zoomPosition).toHaveText('Carte 1 sur 8');
    await expect(previousCard).toBeDisabled();
    await nextCard.click();
    await expect(zoomPosition).toHaveText('Carte 2 sur 8');
    await page.keyboard.press('ArrowRight');
    await expect(zoomPosition).toHaveText('Carte 3 sur 8');
    await page.keyboard.press('ArrowLeft');
    await expect(zoomPosition).toHaveText('Carte 2 sur 8');
    // Exercise the same Pointer Events path used by touch browsers.
    const zoomStage = page.locator('.guide-zoom-stage');
    await zoomStage.evaluate((element) => {
      element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: 280, clientY: 400, button: 0 }));
      element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: 190, clientY: 404, button: 0 }));
    });
    await expect(zoomPosition).toHaveText('Carte 3 sur 8');
    await zoomStage.evaluate((element) => {
      element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 8, pointerType: 'touch', isPrimary: true, clientX: 250, clientY: 400, button: 0 }));
      element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 8, pointerType: 'touch', isPrimary: true, clientX: 247, clientY: 320, button: 0 }));
    });
    await expect(zoomPosition).toHaveText('Carte 3 sur 8');
    await zoomStage.evaluate((element) => {
      element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: 260, clientY: 400, button: 0 }));
      element.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: 180, clientY: 400, button: 0 }));
    });
    await expect(zoomPosition).toHaveText('Carte 3 sur 8');
    await page.keyboard.press('ArrowLeft');
    await expect(zoomPosition).toHaveText('Carte 2 sur 8');
    await page.keyboard.press('ArrowLeft');
    await expect(zoomPosition).toHaveText('Carte 1 sur 8');
    await expect(previousCard).toBeDisabled();
    for (let index = 1; index < 8; index += 1) await nextCard.click();
    await expect(zoomPosition).toHaveText('Carte 8 sur 8');
    await expect(nextCard).toBeDisabled();
    await page.getByRole('button', { name: 'Fermer la carte agrandie' }).click();
    await page.locator('.guide-card').first().click();
    await expect(zoomPosition).toHaveText('Carte 1 sur 8');
    await page.getByRole('button', { name: 'Fermer la carte agrandie' }).click();
    await expect(page.locator('.guide-zoom')).toBeHidden();
    await expect(page.locator('.guide-dialog')).toBeVisible();
    await page.locator('.guide-card').first().click();
    await page.keyboard.press('Escape');
    await expect(page.locator('.guide-zoom')).toBeHidden();
    await page.locator('body > .burger').click();
    await page.getByRole('button', { name: 'Règles' }).click();
    await expect(page.locator('.guide-dialog')).toBeHidden();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
  });
});
