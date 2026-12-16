import { expect, test } from '@playwright/test';

async function tapLogical(
  page: import('@playwright/test').Page,
  testId: string,
  logicalX: number,
  logicalY: number,
) {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`Missing canvas ${testId}`);
  const x = box.x + (logicalX / 180) * box.width;
  const y = box.y + (logicalY / 320) * box.height;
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
  const x1 = box.x + (fromX / 180) * box.width;
  const y1 = box.y + (fromY / 320) * box.height;
  const x2 = box.x + (toX / 180) * box.width;
  const y2 = box.y + (toY / 320) * box.height;
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x2, y2, { steps });
  await page.mouse.up();
}

test.describe('Cozy Lure Mobile Portrait Flow (390x844)', () => {
  test('navigates camp via direct prop taps and casts/retrieves lure on Map 1', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });

    await page.goto('/');
    await expect(page.getByTestId('camp-canvas')).toBeVisible();
    await page.screenshot({ path: 'test-results/01-camp-hub.png' });

    // 1. Tap Backpack prop directly (146, 266) -> opens BackpackModal
    await tapLogical(page, 'camp-canvas', 146, 266);
    await expect(page.getByTestId('backpack-modal')).toBeVisible();
    await page.screenshot({ path: 'test-results/02-backpack-modal.png' });
    await page.getByTestId('modal-close').click();
    await expect(page.getByTestId('backpack-modal')).toBeHidden();

    // 2. Tap Campfire prop directly (102, 238) -> opens CookingModal
    await tapLogical(page, 'camp-canvas', 102, 238);
    await expect(page.getByTestId('cooking-modal')).toBeVisible();
    await page.getByTestId('modal-close').click();

    // 3. Tap Tank prop directly (42, 214) -> enters GlassTankHub
    await tapLogical(page, 'camp-canvas', 42, 214);
    await expect(page.getByTestId('tank-hub')).toBeVisible();
    await page.screenshot({ path: 'test-results/03-glass-tank.png' });
    await page.getByTestId('btn-back-camp').click();
    await expect(page.getByTestId('camp-canvas')).toBeVisible();

    // 4. Tap Map Sign prop directly (138, 158) -> MapSelectModal -> Map 1 Fishing
    await tapLogical(page, 'camp-canvas', 138, 158);
    await expect(page.getByTestId('map-select-modal')).toBeVisible();
    await page.getByTestId('enter-map-map1_forest_lake').click();
    await expect(page.getByTestId('fishing-hub')).toBeVisible();
    await expect(page.getByTestId('fishing-hub')).toHaveAttribute('data-phase', 'READY');
    await page.screenshot({ path: 'test-results/04-fishing-ready.png' });

    // 5. Swipe UP to cast -> lure enters water -> RETRIEVING
    await swipeLogical(page, 'fishing-canvas', 90, 240, 102, 95, 6);
    await expect(page.getByTestId('fishing-hub')).toHaveAttribute('data-phase', 'RETRIEVING', {
      timeout: 3000,
    });
    await page.screenshot({ path: 'test-results/05-fishing-retrieving.png' });

    // 6. Swipe DOWN to lure retrieve -> cadence icon badge appears
    await swipeLogical(page, 'fishing-canvas', 90, 140, 90, 225, 10);
    await expect(page.getByTestId('cadence-indicator')).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
