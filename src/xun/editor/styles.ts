import type { TableSides, TableDynamicValue, TableTextStyle } from '~/xun/configuration/types'

export const EXPRESSION = Symbol('Expression')

export const ZERO_SIDES: TableSides = {
  top: 0,
  right: 0,
  bottom: 0,
  left: 0
}

export function isChanged(setting: TableDynamicValue<unknown>) {
  return setting.dynamic || setting.value !== null
}

export function isTextStyleChanged(style: TableTextStyle) {
  const values = [style.font, style.fontSize, style.weight, style.slant, ...Object.values(style.alignment), ...Object.values(style.padding)]

  return isChanged(style.foreground) || values.some((value) => value !== null)
}

export function getInherited<TValue>(settings: TableDynamicValue<TValue | null>[]): TValue | typeof EXPRESSION | null {
  for (const setting of settings) {
    if (setting.dynamic) {
      return EXPRESSION
    } else if (setting.value !== null) {
      return setting.value
    }
  }

  return null
}

export function getFirstSet<TValue>(values: (TValue | null)[]) {
  return values.find((value) => value !== null) ?? null
}
