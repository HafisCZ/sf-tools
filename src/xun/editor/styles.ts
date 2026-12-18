import type { TableStyleValue } from '~/xun/configuration/types'

export const EXPRESSION = Symbol('Expression')

export function isChanged(setting: TableStyleValue<unknown>) {
  return setting.dynamic || setting.value !== null
}

export function getInherited<TValue>(settings: TableStyleValue<TValue | null>[]): TValue | typeof EXPRESSION | null {
  for (const setting of settings) {
    if (setting.dynamic) {
      return EXPRESSION
    } else if (setting.value !== null) {
      return setting.value
    }
  }

  return null
}

export function getFirst<TValue>(values: (TValue | null)[]) {
  return values.find((value) => value !== null) ?? null
}
