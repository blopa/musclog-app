// Walks the bottom bar and the account menu of the seeded web build and checks where each lands.
// Run after `seed`:  node .agents/skills/verify-musclog/scripts/musclog-verify.mjs run .agents/skills/verify-musclog/scripts/checks/navigation.mjs
export default async (app) => {
  const { page } = app;
  const failures = [];
  const expect = (ok, message) => {
    console.log(`${ok ? 'PASS' : 'FAIL'} ${message}`);
    if (!ok) {
      failures.push(message);
    }
  };
  const path = () => new URL(page.url()).pathname.replace(/\/$/, '');
  const landed = async (pattern) => {
    await page.waitForURL((url) => pattern.test(url.pathname.replace(/\/$/, '')), { timeout: 20000 }).catch(() => undefined);
    return pattern.test(path());
  };

  await app.goto('/app');
  const account = page.locator('[data-testid="home-account-menu"]:not([inert] *)').first();
  await account.waitFor({ timeout: 30000 }).catch(() => undefined);
  expect(await account.isVisible(), 'Home shows the account button (home-account-menu)');

  const bar = (name) => page.locator(`[role="button"][aria-label="${name}"]:not([inert] *)`).first().click();
  await bar('Food');
  expect(await landed(/^\/app\/nutrition\/food$/), 'the Food slot opens /app/nutrition/food');
  await page.waitForTimeout(2500);
  const blank = async () => (await page.locator('[role="button"][aria-label="Workouts"]:not([inert] *)').count()) === 0;
  const firstVisitBlank = await blank();
  console.log(`INFO first client-side visit to the food diary is ${firstVisitBlank ? 'blank (known web bug, see troubleshooting.md)' : 'drawn'}`);
  if (firstVisitBlank) {
    await page.goBack();
    await landed(/^\/app$/);
    await bar('Food');
    await landed(/^\/app\/nutrition\/food$/);
    await page.waitForTimeout(2500);
    expect(!(await blank()), 'the second visit to the food diary draws it');
  }
  await bar('Workouts');
  expect(await landed(/^\/app\/workout\/workouts$/), 'the Workouts slot opens /app/workout/workouts');
  await bar('Home');
  expect(await landed(/^\/app$/), 'the Home button returns to /app');

  await account.click();
  await page.waitForTimeout(1200);
  const menu = await page.evaluate(() => {
    const greeting = [...document.querySelectorAll('div,span')].find((el) => el.children.length === 0 && el.textContent === 'Account');
    let node = greeting;
    for (let level = 0; level < 6 && node?.parentElement; level++) {
      node = node.parentElement;
    }

    return node ? node.innerText.split('\n').map((line) => line.trim()).filter(Boolean) : [];
  });
  console.log(`INFO account menu text: ${JSON.stringify(menu)}`);
  for (const item of ['Profile', 'Progress', 'Cycle', 'Weekly Review', 'Notes', 'Settings']) {
    expect(menu.includes(item), `the account menu lists "${item}"`);
  }

  for (const item of ['Workouts', 'Food', 'Coach']) {
    expect(!menu.includes(item), `the account menu leaves out "${item}" while it is on the bottom bar`);
  }

  await page.getByText('Notes', { exact: true }).last().click();
  expect(await landed(/^\/app\/notes$/), 'the account menu item "Notes" opens /app/notes');

  await page.goBack();
  await page.waitForTimeout(800);
  console.log(`after browser back: ${path()}`);

  console.log(await app.shot('navigation-final.png'));
  console.log(failures.length ? `${failures.length} check(s) failed` : 'all checks passed');
  return failures.length ? 1 : 0;
};
