import { expect, test } from '@playwright/test';

async function tapLogical(
  page: import('@playwright/test').Page,
  testId: string,
  logicalX: number,
  logicalY: number,
) {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`Missing canvas ${testId}`);
  const x = box.x + (logicalX / 540) * box.width;
  const y = box.y + (logicalY / 960) * box.height;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.up();
}

async function swipeLogical(
  page: import('@playwright/test').Page,
  testId: string,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  steps = 8,
) {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`Missing canvas ${testId}`);
  const x1 = box.x + (fromX / 540) * box.width;
  const y1 = box.y + (fromY / 960) * box.height;
  const x2 = box.x + (toX / 540) * box.width;
  const y2 = box.y + (toY / 960) * box.height;
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x2, y2, { steps });
  await page.mouse.up();
}

test.describe('Cozy Lure Mobile Portrait Flow (390x844)', () => {
  test('navigates camp via direct prop taps, shows real sprites, and casts/retrieves lure on Map 1', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });

    // Seed 2 caught fish in Glass Tank to verify swimming fish rendering (zero dark box artifact)
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'cozy_lure_save_v1',
        JSON.stringify({
          coins: 120,
          rodLevel: 1,
          tankLevel: 1,
          equippedLureId: 'mini_spoon',
          unlockedLures: ['mini_spoon'],
          tankFish: [
            {
              uid: 'seed_1',
              speciesId: 'hampala_barb',
              mapId: 'map1_forest_lake',
              weightKg: 1.85,
              lengthCm: 42,
              rarity: 'uncommon',
              caughtAt: '2026-12-16T07:00:00Z',
            },
            {
              uid: 'seed_2',
              speciesId: 'peacock_bass',
              mapId: 'map1_forest_lake',
              weightKg: 3.4,
              lengthCm: 58,
              rarity: 'epic',
              caughtAt: '2026-12-16T07:05:00Z',
            },
          ],
          fishdex: {
            hampala_barb: {
              speciesId: 'hampala_barb',
              catchCount: 1,
              bestWeightKg: 1.85,
              bestLengthCm: 42,
              firstCaughtAt: '2026-12-16T07:00:00Z',
            },
          },
          activeBuff: null,
          hasCompletedFirstCast: false,
        }),
      );
    });

    await page.goto('/');
    await expect(page.getByTestId('camp-canvas')).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/01-camp-hub.png' });

    // 1. Tap Backpack prop directly (432, 800) -> opens BackpackModal -> check real lure sprites
    await tapLogical(page, 'camp-canvas', 432, 800);
    await expect(page.getByTestId('backpack-modal')).toBeVisible();
    await page.getByTestId('tab-lures').click();
    await expect(page.locator('[data-testid="lure-item-mini_spoon"] img')).toBeVisible();
    await page.screenshot({ path: 'test-results/02-backpack-modal.png' });
    await page.getByTestId('modal-close').click();
    await expect(page.getByTestId('backpack-modal')).toBeHidden();

    // 2. Tap Campfire prop directly (300, 716) -> opens CookingModal with real dish & fish sprites
    await tapLogical(page, 'camp-canvas', 300, 716);
    await expect(page.getByTestId('cooking-modal')).toBeVisible();
    await page.getByTestId('modal-close').click();

    // 3. Tap Tank prop directly (126, 636) -> enters GlassTankHub with 2 swimming fish
    await tapLogical(page, 'camp-canvas', 126, 636);
    await expect(page.getByTestId('tank-hub')).toBeVisible();
    await page.waitForTimeout(350);
    await tapLogical(page, 'tank-canvas', 194, 233);
    await expect(page.getByTestId('tank-fish-card')).toBeVisible();
    await page.screenshot({ path: 'test-results/03-glass-tank.png' });
    await page.getByTestId('btn-back-camp').click();
    await expect(page.getByTestId('camp-canvas')).toBeVisible();

    // 4. Tap Map Sign prop directly (414, 474) -> MapSelectModal -> Map 1 Fishing
    await tapLogical(page, 'camp-canvas', 414, 474);
    await expect(page.getByTestId('map-select-modal')).toBeVisible();
    await page.getByTestId('enter-map-map1_forest_lake').click();
    await expect(page.getByTestId('fishing-hub')).toBeVisible();
    await expect(page.getByTestId('fishing-hub')).toHaveAttribute('data-phase', 'READY');
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'test-results/04-fishing-ready.png' });

    // 5. Swipe UP to cast -> lure enters water -> RETRIEVING
    await swipeLogical(page, 'fishing-canvas', 270, 720, 306, 285, 6);
    await expect(page.getByTestId('fishing-hub')).toHaveAttribute('data-phase', 'RETRIEVING', {
      timeout: 3000,
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/05-fishing-retrieving.png' });

    // 6. Swipe DOWN to lure retrieve -> cadence icon badge appears
    await swipeLogical(page, 'fishing-canvas', 270, 420, 270, 675, 10);
    await expect(page.getByTestId('cadence-indicator')).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
