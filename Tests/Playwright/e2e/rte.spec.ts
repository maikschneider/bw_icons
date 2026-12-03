import { expect, FrameLocator, Page, test } from '@playwright/test';
import {
  contentFrame,
  enableIconSets,
  flushCaches,
  loginAsAdmin,
  mysql,
  openRecord,
} from '../support/typo3';

const ICON = 'fa fa-envelope';

async function selectIcon(page: Page, frame: FrameLocator, editorIndex = 0) {
  const button = frame
    .locator('.ck-editor')
    .nth(editorIndex)
    .locator('.ck-toolbar button', { hasText: 'Icon Picker' });
  await expect(button).toBeVisible({ timeout: 30000 });
  await button.click();

  const wizard = page.locator('.modal bw-icon-wizard');
  await expect(wizard.locator('.icon-grid-item').first()).toBeVisible({ timeout: 30000 });
  await wizard.locator(`.icon-grid-item[title="${ICON}"]`).click();
}

function insertedIcons(frame: FrameLocator, editorIndex = 0) {
  return frame.locator('.ck-editor__editable').nth(editorIndex).locator(`i[data-icon-name="${ICON}"]`);
}

// The RTE preset bw_icons_test (Tests/Fixtures/Rte/IconPicker.yaml, registered
// by `ddev init-typo3`) imports Configuration/RTE/IconPicker.yaml.
test.describe('Rich text editor', () => {
  let errors: string[];

  test.beforeEach(async ({ page }) => {
    errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    enableIconSets(['font-awesome-4.7.0']);
    mysql("UPDATE `pages` SET `TSconfig` = CONCAT(`TSconfig`, '\\nRTE.default.preset = bw_icons_test') WHERE `uid` = 1;");
    flushCaches();
    await loginAsAdmin(page);
  });

  test.afterEach(() => {
    expect(errors).toEqual([]);
  });

  test.afterAll(() => {
    enableIconSets([]);
  });

  test('icon picker button opens the wizard', async ({ page }) => {
    await openRecord(page, 'tt_content', 1);
    const button = contentFrame(page).locator('.ck-toolbar button', { hasText: 'Icon Picker' });
    await expect(button).toBeVisible({ timeout: 30000 });

    await button.click();
    await expect(page.locator('.modal bw-icon-wizard')).toBeVisible({ timeout: 30000 });
    await expect(page.locator('.modal .t3js-modal-title')).toHaveText('Select icon');
    await expect(page.locator('.modal .btn-primary')).toHaveText('Save changes');
  });

  test('cancel closes the wizard, save inserts the icon', async ({ page }) => {
    await openRecord(page, 'tt_content', 1);
    const frame = contentFrame(page);

    await selectIcon(page, frame);
    await page.locator('.modal .btn-default').click();
    await expect(page.locator('.modal bw-icon-wizard')).toHaveCount(0);
    await expect(insertedIcons(frame)).toHaveCount(0);

    await selectIcon(page, frame);
    await page.locator('.modal .btn-primary').click();
    await expect(page.locator('.modal bw-icon-wizard')).toHaveCount(0);
    await expect(insertedIcons(frame)).toHaveCount(1);
  });

  test('the icon is inserted into the editor that opened the wizard', async ({ page }) => {
    mysql(
      "REPLACE INTO `tt_content` (`uid`, `pid`, `CType`, `header`, `bodytext`) VALUES (2, 1, 'text', 'Second', 'Second content element.');"
    );
    await page.goto('/typo3/record/edit?edit[tt_content][1,2]=edit');
    const frame = contentFrame(page);
    await expect(frame.locator('.ck-editor__editable')).toHaveCount(2, { timeout: 30000 });

    await selectIcon(page, frame, 1);
    await page.locator('.modal .btn-primary').click();
    await expect(page.locator('.modal bw-icon-wizard')).toHaveCount(0);
    await expect(insertedIcons(frame, 0)).toHaveCount(0);
    await expect(insertedIcons(frame, 1)).toHaveCount(1);

    await selectIcon(page, frame, 0);
    await page.locator('.modal .btn-primary').click();
    await expect(page.locator('.modal bw-icon-wizard')).toHaveCount(0);
    await expect(insertedIcons(frame, 0)).toHaveCount(1);
    await expect(insertedIcons(frame, 1)).toHaveCount(1);
  });
});
