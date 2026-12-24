import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

interface ContentScene {
  title: string
  decision: 'use' | 'reject'
  evidence: string[]
  actions: Record<'use' | 'reject', string>
  parts: { id: string; label: string }[]
}

// The API never sends the answer key before submission, so the test reads the content file.
const content: ContentScene[] = JSON.parse(
  readFileSync(new URL('../../backend/app/content/scenes.json', import.meta.url), 'utf-8'),
)
const byTitle = new Map(content.map((scene) => [scene.title, scene]))

const SOCIAL = ['Вакансия в кофейне', 'Лёгкая подработка']

async function answerScene(page: Page, right: boolean) {
  const title = await page.getByRole('heading', { level: 1 }).innerText()
  const scene = byTitle.get(title)!
  const decision = right ? scene.decision : scene.decision === 'use' ? 'reject' : 'use'
  const evidence = scene.parts.find((part) => part.id === scene.evidence[0])!.label
  await page.getByRole('radio', { name: scene.actions[decision], exact: true }).check()
  await page.getByRole('radio', { name: evidence, exact: true }).check()
  await page.getByRole('radio', { name: 'Точно', exact: true }).check()
  return title
}

async function answerPair(page: Page) {
  for (const [index, button] of ['Дальше', 'Завершить и посмотреть разбор'].entries()) {
    await expect(page.getByText(`сцена ${index + 1} из 2`)).toBeVisible()
    await answerScene(page, true)
    await page.getByRole('button', { name: button }).click()
  }
}

/** The row of one skill on the home page. */
const skill = (page: Page, title: string) =>
  page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: title }) })

const map = (page: Page) => page.getByRole('img', { name: /^Карта навыков/ })

async function noSidewaysScroll(page: Page) {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(extra).toBe(0)
}

test('the landing page lets a visitor find a blind spot', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }) // a robot would click while the page still scrolls
  await page.goto('/')
  await noSidewaysScroll(page)

  // The dot opens the idea of the project and can be put back.
  const opener = page.getByRole('button', { name: 'Точка исчезла' })
  await opener.click()
  await expect(page.getByRole('heading', { name: 'Точка была на месте всё время' })).toBeFocused()
  await page.getByRole('button', { name: 'Вернуть точку' }).click()
  await expect(opener).toBeFocused()
  await opener.click()
  await page.getByRole('link', { name: 'Проверить на примере' }).click()

  // The same scene: sure and wrong is a blind spot, sure and right is not.
  await expect(page.getByRole('heading', { name: 'Попробуй одну сцену' })).toBeInViewport()
  await page.getByRole('button', { name: 'Вставлю', exact: true }).click()
  await page.getByRole('button', { name: 'Точно', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Слепая зона', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Ответить иначе' }).click()
  await page.getByRole('button', { name: 'Не вставлю', exact: true }).click()
  await page.getByRole('button', { name: 'Точно', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Видишь ясно' })).toBeVisible()

  // The example map shows a blind spot and then closes it.
  await page.getByRole('button', { name: /^Посмотри на карту/ }).click()
  await expect(map(page)).toHaveAccessibleName(/1 слепая зона/)
  await page.getByRole('button', { name: /^Закрой слепую зону/ }).click()
  await expect(map(page)).toHaveAccessibleName(/0 слепых зон/)
  await noSidewaysScroll(page)
})

test('a new learner goes from sign-up to an updated profile', async ({ page }, info) => {
  const email = `e2e-${info.project.name}-${Date.now()}@example.com`
  const password = 'correct horse battery'

  await page.goto('/')
  await page.getByRole('link', { name: 'Начать диагностику' }).first().click()
  await page.getByRole('button', { name: 'Создать аккаунт' }).click()
  await expect(page.getByText('Заполни это поле.')).toHaveCount(3)
  await page.getByLabel('Имя').fill('Аида')
  await page.getByLabel('Почта').fill(email)
  await page.getByLabel('Пароль').fill(password)
  await page.getByRole('button', { name: 'Создать аккаунт' }).click()

  // Diagnostic: both message scenes are wrong, everything else is right.
  await page.getByRole('button', { name: 'Начать диагностику' }).click()
  for (let i = 1; i <= 8; i++) {
    await expect(page.getByText(`сцена ${i} из 8`)).toBeVisible()
    await noSidewaysScroll(page)
    const title = await page.getByRole('heading', { level: 1 }).innerText()
    await answerScene(page, !SOCIAL.includes(title))
    if (i === 3) {
      await page.reload() // the draft survives a refresh
      await expect(page.getByText('сцена 3 из 8')).toBeVisible()
      await expect(page.getByRole('radio', { name: 'Точно' })).toBeChecked()
    }
    await page.getByRole('button', { name: i < 8 ? 'Дальше' : 'Завершить и посмотреть разбор' }).click()
  }
  await expect(page.getByRole('heading', { name: 'Засчитано 6 из 8' })).toBeVisible()
  await expect(page.getByText('Слепая зона', { exact: true })).toHaveCount(2)
  await noSidewaysScroll(page)

  // Recommendation, lesson, practice.
  await page.getByRole('link', { name: 'К следующему шагу' }).click()
  await expect(page.getByRole('heading', { name: 'Понять, чего от тебя хотят' })).toBeVisible()
  await expect(page.getByText('засчитано 0 из 2 сцен')).toBeVisible()
  await expect(map(page)).toHaveAccessibleName(/2 слепые зоны/)
  await noSidewaysScroll(page)
  await page.getByRole('link', { name: 'Открыть занятие' }).click()
  await expect(page.getByRole('button', { name: 'Пройти новую проверку' })).toBeDisabled()
  await page.getByRole('button', { name: 'Отметить приём изученным' }).click()
  await expect(page.getByText('Приём изучен')).toBeVisible()
  await page.getByRole('button', { name: 'Начать практику' }).click()
  await answerPair(page)

  // Practice and the lesson did not change the profile.
  await expect(page.getByRole('heading', { name: 'Засчитано 2 из 2' })).toBeVisible()
  await page.getByRole('link', { name: 'Мой шаг' }).click()
  const row = skill(page, 'Сообщения и просьбы')
  await expect(row.getByText('Нужна практика')).toBeVisible()

  // The recheck does.
  await page.getByRole('link', { name: 'Повторить занятие' }).click()
  await page.getByRole('button', { name: 'Пройти новую проверку' }).click()
  await answerPair(page)
  await page.getByRole('link', { name: 'К следующему шагу' }).click()
  await expect(row.getByText('Цель достигнута')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Цель достигнута по всем навыкам' })).toBeVisible()
  await expect(map(page)).toHaveAccessibleName(/0 слепых зон/)

  // Everything is still there after signing out and in again.
  await page.getByRole('button', { name: /^Аккаунт/ }).click()
  await page.getByRole('button', { name: 'Выйти' }).click()
  await page.getByLabel('Почта').fill(email)
  await page.getByLabel('Пароль').fill('wrong password')
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.getByText('Почта или пароль не подходят.')).toBeVisible()
  await page.getByLabel('Пароль').fill(password)
  await page.getByRole('button', { name: 'Войти' }).click()
  await page.getByRole('link', { name: 'Прогресс' }).click()
  await expect(page.getByText('Начало 40%, диагностика 2%, практика 49%, новая проверка 97%')).toBeVisible()
  await expect(page.getByRole('row')).toHaveCount(4) // header and three attempts
  await page.getByLabel('Навык').selectOption('S01')
  await expect(page.getByRole('row')).toHaveCount(2)
  await noSidewaysScroll(page)
})

test('skipping everything gives no score', async ({ page }, info) => {
  await page.goto('/register')
  await page.getByLabel('Имя').fill('Тимур')
  await page.getByLabel('Почта').fill(`skip-${info.project.name}-${Date.now()}@example.com`)
  await page.getByLabel('Пароль').fill('correct horse battery')
  await page.getByRole('button', { name: 'Создать аккаунт' }).click()
  await page.getByRole('button', { name: 'Начать диагностику' }).click()
  for (let i = 1; i <= 8; i++) {
    await expect(page.getByText(`сцена ${i} из 8`)).toBeVisible()
    await page.getByRole('button', { name: /^Пропустить/ }).click()
  }
  await expect(page.getByRole('heading', { name: 'Мало данных для результата' })).toBeVisible()
  await page.getByRole('link', { name: 'К следующему шагу' }).click()
  await expect(page.getByRole('listitem').getByText('Мало данных', { exact: true })).toHaveCount(4)
})

test('the diagnostic works from the keyboard alone', async ({ page }, info) => {
  await page.goto('/register')
  for (const text of ['Дана', `keys-${info.project.name}-${Date.now()}@example.com`, 'correct horse battery']) {
    await page.keyboard.press('Tab')
    if (text === 'Дана') await page.getByLabel('Имя').focus()
    await page.keyboard.type(text)
  }
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Начать диагностику' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('сцена 1 из 8')).toBeVisible()

  const focused = () => page.evaluate(() => (document.activeElement as HTMLInputElement).name ?? '')
  for (const group of ['decision', 'evidence', 'confidence']) {
    for (let i = 0; i < 15 && (await focused()) !== group; i++) await page.keyboard.press('Tab')
    expect(await focused()).toBe(group)
    await page.keyboard.press('Space')
  }
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByText('сцена 2 из 8')).toBeVisible()
})
