// Drives Notes through the UI, then proves each effect from the database.
// Run after `seed`:  node .agents/skills/verify-musclog/scripts/musclog-verify.mjs run .agents/skills/verify-musclog/scripts/checks/notes.mjs
const STAMP = Date.now();
const BODY = `verify-musclog ${STAMP}: 70g broccoli, 120g chicken breast`;
const EDITED = `verify-musclog ${STAMP} edited: 200g rice`;

export default async (app) => {
  const { page } = app;
  const failures = [];
  const expect = (ok, message) => {
    console.log(`${ok ? 'PASS' : 'FAIL'} ${message}`);
    if (!ok) {
      failures.push(message);
    }
  };
  const live = async () => (await app.rows('notes')).filter((row) => String(row.body ?? '').startsWith(`verify-musclog ${STAMP}`));

  await app.goto('/app/notes');
  expect((await live()).length === 0, 'starts with none of this run\'s notes');

  await page.getByRole('button', { name: 'Notes', exact: true }).first().click();
  await page.getByText('Create new note').first().click();
  await page.getByText('Save note').last().click();
  await page.waitForTimeout(500);
  expect(await page.getByText('Write something before saving').first().isVisible(), 'an empty body is refused with its message');
  expect((await live()).length === 0, 'an empty body saves nothing');

  await page.getByPlaceholder('e.g. 70g of broccoli, 120g chicken breast').fill(BODY);
  await page.getByText('Save note').last().click();
  await page.waitForTimeout(800);
  const created = await live();
  expect(created.length === 1 && created[0].body === BODY, 'saving writes one notes row with the typed body');
  expect(await page.getByText(BODY).first().isVisible(), 'the saved note is listed on screen');
  await app.shot('notes-created.png');

  await app.goto('/app/notes');
  expect(await page.getByText(BODY).first().isVisible(), 'the note survives a reload');

  const createdId = created[0].id;
  await page.getByText(BODY).first().click();
  await page.getByPlaceholder('e.g. 70g of broccoli, 120g chicken breast').fill(EDITED);
  await page.getByText('Save note').last().click();
  await page.waitForTimeout(800);
  const edited = await live();
  expect(edited.length === 1 && edited[0].id === createdId && edited[0].body === EDITED, 'tapping a note edits it in place (same row, new body)');

  const openNoteMenu = () => page.locator('[role="button"]:not([aria-label])').first().click();
  await openNoteMenu();
  await page.getByText('Duplicate', { exact: true }).last().click();
  await page.waitForTimeout(800);
  expect((await live()).length === 2, 'Duplicate adds a second row');

  await openNoteMenu();
  await page.getByText('Delete', { exact: true }).last().click();
  await page.waitForTimeout(800);
  expect((await live()).length === 1, 'Delete removes the row from the live rows');
  expect(await page.getByText('Note deleted').first().isVisible(), 'a "Note deleted" snackbar shows');
  await page.getByText('Undo', { exact: true }).last().click();
  await page.waitForTimeout(800);
  expect((await live()).length === 2, 'Undo restores the deleted note');

  const evidence = await app.shot('notes-final.png');
  console.log(`evidence: ${evidence}`);
  console.log(failures.length ? `${failures.length} check(s) failed` : 'all checks passed');
  return failures.length ? 1 : 0;
};
