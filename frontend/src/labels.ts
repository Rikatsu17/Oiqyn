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
/** plural(3, 'сцена', 'сцены', 'сцен') gives "3 сцены" */
export function plural(count: number, one: string, few: string, many: string) {
  const rule = pluralRules.select(count)
  return `${count} ${rule === 'one' ? one : rule === 'few' ? few : many}`
}
