import type { Confidence, Kind, SkillStatus } from './api'

export const STATUS: Record<SkillStatus, string> = {
  met: 'Цель достигнута',
  needs_practice: 'Нужна практика',
  unknown: 'Мало данных',
}

export const CONFIDENCE: Record<Confidence, string> = {
  guess: 'Наугад',
  likely: 'Скорее да',
  sure: 'Точно',
}

export const KIND: Record<Kind, string> = {
  diagnostic: 'Диагностика',
  practice: 'Практика',
  recheck: 'Новая проверка',
}

export const DIFFICULTY: Record<number, string> = { 1: 'Основы', 2: 'Применение' }

const dateFormat = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric' })
export const formatDate = (iso: string) => dateFormat.format(new Date(iso))

const pluralRules = new Intl.PluralRules('ru')
/** pluralWord(3, 'сцена', 'сцены', 'сцен') gives "сцены" */
export function pluralWord(count: number, one: string, few: string, many: string) {
  const rule = pluralRules.select(count)
  return rule === 'one' ? one : rule === 'few' ? few : many
}
/** The same with the number: "3 сцены" */
export const plural = (count: number, one: string, few: string, many: string) =>
  `${count} ${pluralWord(count, one, few, many)}`
