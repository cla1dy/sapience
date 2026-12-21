import { chromium, firefox, webkit } from 'playwright';

const url = process.argv[2] || 'https://cla1dy.github.io/sapience/';
const engines = { chromium, firefox, webkit };
const failures = [];

function check(engine, name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} [${engine}] ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures.push(`${engine}: ${name}${detail ? ' — ' + detail : ''}`);
}

for (const [engine, browserType] of Object.entries(engines)) {
  const browser = await browserType.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => consoleErrors.push('PAGEERROR ' + err.message));

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(async () => { await document.fonts.ready; return true; });
  await page.waitForTimeout(250);

  check(engine, 'title', (await page.title()).includes('Sapience'), await page.title());
  check(engine, '10 book cards', await page.locator('.book-card').count() === 10);
  check(engine, 'Lora loaded', await page.evaluate(() => document.fonts.check('600 19px Lora')));
  check(engine, 'Golos Text loaded', await page.evaluate(() => document.fonts.check('400 14px "Golos Text"')));

  // Фильтр жанров и URL
  await page.locator('[data-filter="scifi"]').click();
  const scifi = await page.locator('.book-card:visible').count();
  check(engine, 'genre filter', scifi > 0 && scifi < 10 && page.url().includes('genre=scifi'), `visible=${scifi}`);
  await page.locator('[data-filter="all"]').click();

  // Живой поиск
  await page.locator('#catalogSearch').fill('Дюна');
  const searchCount = await page.locator('.book-card:visible').count();
  check(engine, 'live search', searchCount === 1, `visible=${searchCount}`);
  await page.locator('#searchClear').click();

  // Корзина: добавление, открытие, Escape
  await page.locator('.book-card[data-id="master"] [data-action="add-to-cart"]').click();
  check(engine, 'add to cart', ((await page.locator('#cartCount').textContent()) || '').trim() === '1');
  await page.locator('#cartOpen').click();
  await page.waitForTimeout(300);
  check(engine, 'cart drawer opens', await page.locator('#cart').evaluate((el) => el.classList.contains('is-open')));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check(engine, 'cart closes on Escape', await page.locator('#cart').evaluate((el) => !el.classList.contains('is-open')));

  // Своя книга: createElement/append и remove (форма в раскрывающемся блоке details)
  await page.locator('#addBook summary').click();
  await page.waitForTimeout(200);
  await page.locator('#bookTitle').fill('Тихий сад');
  await page.locator('#bookAuthor').fill('Иван Тестов');
  await page.locator('#bookGenre').selectOption('prose');
  await page.locator('#bookPrice').fill('450');
  await page.locator('#addBookForm button[type="submit"]').click();
  await page.waitForTimeout(250);
  check(engine, 'custom book added', await page.locator('.book-card[data-custom="true"]').count() === 1);
  await page.locator('.book-card[data-custom="true"] [data-action="remove-book"]').click();
  await page.waitForTimeout(200);
  check(engine, 'custom book removed', await page.locator('.book-card[data-custom="true"]').count() === 0);

  // Таблица дневника: скрыть и вернуть книгу
  const toggle = page.locator('#diaryTable .table-btn').first();
  await toggle.click();
  await page.waitForTimeout(150);
  const hidden = await toggle.evaluate((el) => el.classList.contains('is-hidden-state') && !el.classList.contains('is-shown'));
  const cardGone = await page.locator('.book-card[data-id="master"]:visible').count() === 0;
  check(engine, 'diary hides book', hidden && cardGone);
  await toggle.click();
  await page.waitForTimeout(150);
  check(engine, 'diary returns book', await page.locator('.book-card[data-id="master"]:visible').count() === 1);

  // Форма заказа: disabled -> валидация -> успешное демо-сообщение
  check(engine, 'submit disabled initially', await page.locator('#orderSubmit').isDisabled());
  await page.locator('#orderName').fill('Вячеслав Мозолевский');
  await page.locator('#orderEmail').fill('slava@example.ru');
  await page.locator('#orderCity').selectOption('Москва');
  await page.locator('#orderAddress').fill('Москва, ул. Тверская, д. 1, кв. 1');
  await page.locator('label.check', { hasText: 'Согласен на обработку персональных данных' }).click();
  await page.waitForTimeout(250);
  check(engine, 'submit enabled when valid', !(await page.locator('#orderSubmit').isDisabled()));
  await page.locator('#orderSubmit').click();
  await page.waitForTimeout(400);
  const message = ((await page.locator('#formMessage').textContent()) || '').trim();
  check(engine, 'order success message', message.length > 0, message.slice(0, 80));

  // Адаптив: нет горизонтального переполнения на всех контрольных ширинах
  let overflow = [];
  for (const width of [320, 390, 600, 768, 900, 1200, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(120);
    const dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    if (dims.sw > dims.iw + 1) overflow.push(`${width}:${dims.sw}>${dims.iw}`);
  }
  check(engine, 'no horizontal overflow 320–1920', overflow.length === 0, overflow.join(', '));
  check(engine, 'console has 0 errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(150);
  await browser.close();
}

if (failures.length) {
  console.error('\nFAILED checks:\n' + failures.map((f) => ' - ' + f).join('\n'));
  process.exit(1);
}
console.log('\nALL CROSS-BROWSER CHECKS PASSED');
