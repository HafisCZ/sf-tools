import { TABLE_EXPRESSION_CONFIG, type ExpressionElementType, type ExpressionValueType } from '~/script/expression-config'
import type { BlockMenuOption, BlockValueType, TableBlock, TableType } from '~/xun/configuration/types'
import { call, closed, labelled, menu, slot, word } from './templates'
import type { BlockDefinition, BlockMenuContext, DataBlockId } from './types'
import { getLocalKey } from './variables'

function sortByLabel(options: BlockMenuOption[]) {
  return options.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
}

const HEADER_OPTIONS = sortByLabel(
  Array.from(TABLE_EXPRESSION_CONFIG.entries())
    .filter(function ([, entry]) {
      return entry.type === 'header' && !entry.isInternal && !entry.isDeprecated
    })
    .map(function ([name, entry]): BlockMenuOption {
      return {
        value: name,
        label: name,
        family: entry.family ?? 'other'
      }
    })
)

const ACCESSOR_OPTIONS = sortByLabel(
  TABLE_EXPRESSION_CONFIG.all('accessor').map(function (name) {
    return { value: name, label: name }
  })
)

const ENUMERATIONS = TABLE_EXPRESSION_CONFIG.all('enumeration')

function isArrayValue(value: ExpressionValueType): value is `${ExpressionElementType}[]` {
  return value.endsWith('[]')
}

function getVariableNames(accepts: (value: ExpressionValueType) => boolean) {
  return TABLE_EXPRESSION_CONFIG.all('variable').filter((name) => {
    const value = TABLE_EXPRESSION_CONFIG.find(name, 'variable')?.value

    return value !== undefined && accepts(value)
  })
}

export const ENTITIES = getVariableNames((value) => value === 'entity')

const VARIABLES = [...getVariableNames(isArrayValue), 'current', 'compare', 'row', 'classes', 'database', 'table_timestamp', 'table_reference']

function getConfigValueType(name: string): BlockValueType {
  const value = TABLE_EXPRESSION_CONFIG.get(name)?.value
  if (!value) return 'number'

  if (isArrayValue(value)) {
    return 'array'
  }

  return value === 'entity' ? 'object' : value
}

export function getValueNames(name: string): BlockMenuOption[] | null {
  const enumeration = TABLE_EXPRESSION_CONFIG.get(name)?.nameEnumeration
  if (!enumeration) return null

  const names = TABLE_EXPRESSION_CONFIG.get(enumeration)?.data as (string | number | undefined)[]

  return names.flatMap((label, index) => (label === '' || label === undefined ? [] : { value: String(index), label: String(label) }))
}

const VARIABLE_LABELS: Record<string, string> = {
  entries: 'all scans of this player',
  table_array: 'all players',
  joined: 'joined players',
  missing: 'missing players',
  kicked: 'kicked players',
  current: 'this player',
  compare: 'the compare scan',
  row: "this row's player",
  item: 'the repeat item',
  classes: 'players per class',
  database: 'all saved data',
  table_timestamp: 'scan time',
  table_reference: 'compare scan time',
  table_guild: 'this guild',
  table_guild_compare: 'this guild at the compare scan',
  table_player: 'the player',
  table_player_compare: 'the player one scan earlier'
}

const ENUMERATION_LABELS: Record<string, string> = {
  GoldCurve: 'gold curve',
  AchievementCount: 'achievement count',
  AchievementNames: 'achievement names',
  ItemTypes: 'item types',
  GroupRoles: 'guild roles',
  Classes: 'class names',
  FortressBuildings: 'fortress buildings',
  PlayerActions: 'player actions',
  PotionTypes: 'potion types',
  GemTypes: 'gem types',
  AttributeTypes: 'attributes',
  RuneTypes: 'rune types',
  UnderworldBuildings: 'underworld buildings',
  ExperienceCurve: 'experience per level',
  ExperienceTotal: 'total experience per level',
  SoulsCurve: 'souls curve',
  ScrapbookSize: 'scrapbook size',
  MountSizes: 'mount sizes'
}

const SUBJECT_VARIABLES: Record<TableType, string[]> = {
  guild: ['table_guild', 'table_guild_compare'],
  player: ['table_player', 'table_player_compare'],
  players: [],
  guilds: []
}

const ALL_SUBJECT_VARIABLES = Object.values(SUBJECT_VARIABLES).flat()

function getSubjectVariables(tableType: TableType | null) {
  return tableType ? SUBJECT_VARIABLES[tableType] : ALL_SUBJECT_VARIABLES
}

function getCurrentKind(context: BlockMenuContext): 'player' | 'group' | null {
  if (!context.table) {
    return context.tableType === 'guilds' ? 'group' : 'player'
  } else if (context.tableType === 'guild') {
    return 'group'
  }

  return context.tableType === 'player' ? 'player' : null
}

function isHeaderFor(kind: 'player' | 'group', name: string) {
  const entry = TABLE_EXPRESSION_CONFIG.find(name, 'header')
  if (!entry) return false

  const compat: ('player' | 'group')[] = entry.compat ?? [entry.meta === 'group' ? 'group' : 'player']

  return compat.includes(kind)
}

function getEntityText(block: TableBlock, local: (entity: string) => string) {
  const entity = block.options.entity ?? ''

  return ENTITIES.includes(entity) || ALL_SUBJECT_VARIABLES.includes(entity) ? entity : local(entity)
}

export const DATA_BLOCKS: Record<DataBlockId, BlockDefinition> = {
  header: {
    output: function (block) {
      return getConfigValueType(block.options.header ?? '')
    },
    parts: [menu('header')],
    menus: {
      header: {
        options: function (_, context) {
          if (!context.tableType) return HEADER_OPTIONS

          const kind = getCurrentKind(context)
          if (!kind) return []

          return HEADER_OPTIONS.filter((option) => isHeaderFor(kind, option.value))
        },
        pieces: true
      }
    },
    compile: function (_, block) {
      return block.options.header ?? ''
    }
  },
  header_of: {
    output: function (block) {
      return getConfigValueType(block.options.header ?? '')
    },
    parts: [menu('header'), word('of'), menu('entity')],
    menus: {
      header: {
        options: function () {
          return HEADER_OPTIONS
        },
        initial: function (tableType) {
          return tableType === 'guilds' ? 'Guild Honor' : 'Level'
        }
      },
      entity: {
        options: function (_, context) {
          return labelled(VARIABLE_LABELS, [...ENTITIES, ...getSubjectVariables(context.tableType)])
        },
        pieces: true,
        locals: true
      }
    },
    reads: function (block) {
      return block.options.entity === 'row' || block.options.entity === 'item' ? 'row' : undefined
    },
    compile: function (_, block) {
      return call(block.options.header ?? '', getEntityText(block, getLocalKey))
    },
    script: function (block) {
      const entity = getEntityText(block, () => block.options.name || '?')

      return closed(`${block.options.header ?? ''}(${entity})`)
    }
  },
  accessor: {
    output: function (block) {
      return getConfigValueType(block.options.accessor ?? '')
    },
    parts: [menu('accessor'), word('of'), slot('object', 'Of')],
    menus: {
      accessor: {
        options: function () {
          return ACCESSOR_OPTIONS
        },
        pieces: true
      }
    },
    compile: function (args, block) {
      return call(block.options.accessor ?? '', args[0])
    }
  },
  variable: {
    output: function (block) {
      return getConfigValueType(block.options.variable ?? '')
    },
    parts: [menu('variable')],
    menus: {
      variable: {
        options: function (_, context) {
          return labelled(VARIABLE_LABELS, [...VARIABLES, ...getSubjectVariables(context.tableType)])
        },
        pieces: true
      }
    },
    reads: function (block) {
      return block.options.variable === 'row' ? 'row' : undefined
    },
    compile: function (_, block) {
      return block.options.variable ?? ''
    }
  },
  enumeration: {
    output: 'array',
    parts: [menu('enumeration')],
    menus: {
      enumeration: {
        options: function () {
          return labelled(ENUMERATION_LABELS, ENUMERATIONS)
        },
        pieces: true
      }
    },
    compile: function (_, block) {
      return block.options.enumeration ?? ''
    }
  }
}
