import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch, type InjectionKey, type Ref } from 'vue'
import { stringToColor } from '@utils/colors'
import { type ExpressionSuggestion } from '@utils/components'
import { useDialog } from '@utils/dialogs'
import { type IconName } from '@utils/icons'
import { useLoader } from '@utils/loader'
import { toArray, unique } from '@utils/utils'
import { type GroupModel } from '~/core/models/group'
import { type PlayerModel } from '~/core/models/player'
import { Site } from '~/core/site'
import { Store } from '~/core/store'
import { DatabaseManager, type PlayerHistory, type RemovalData } from '~/data/database-manager'
import { ScriptCommands, type ScriptType } from '~/script/commands'
import { Constants } from '~/script/constants'
import { type Expression } from '~/script/expression'
import { DEFAULT_EXPRESSION_CONFIG, TABLE_EXPRESSION_CONFIG, type ExpressionConfig } from '~/script/expression-config'
import { type QueryLanguage, type QueryOptionName, type QueryTarget } from '~/script/query'
import { ScriptRenderer } from '~/script/renderer'
import { type StoredScript } from '~/script/scripts'
import DataManageDialog from './dialogs/DataManageDialog.vue'
import { type PlayerDetailContext } from './types'

export type StatsView = 'players_grid' | 'player' | 'groups_grid' | 'group' | 'players' | 'groups' | 'scripts' | 'files' | 'settings' | 'profiles'

export type StatsOrigin = {
  view: StatsView
  identifier?: string
}

export type StatsShowParams = {
  origin?: StatsOrigin | null
  identifier?: string
  blank?: boolean
  key?: string
  forceUpdate?: boolean
}

export type StatsViewInstance = {
  show: (params: StatsShowParams) => void
  hide?: () => void
  reload?: () => void
  readonly identifier?: string
}

export type StatsNavigation = {
  show: (view: StatsView, params?: Omit<StatsShowParams, 'origin'>) => void
  returnTo: (view: StatsView) => void
  readonly current: StatsView | null
}

export const STATS_NAVIGATION_KEY: InjectionKey<StatsNavigation> = Symbol('StatsNavigation')

export const PLAYER_DETAIL_KEY: InjectionKey<PlayerDetailContext> = Symbol('PlayerDetail')

const CHART_POINT_LIMIT = 60

// Scans of the player between the two timestamps, oldest first, thinned out for the charts
export function getPlayerDetailHistory(identifier: string, reference: number, timestamp: number) {
  const timestamps = (DatabaseManager.getPlayer(identifier) as PlayerHistory).List.map((entry) => entry.Timestamp)

  const range = timestamps.filter((value) => value >= reference && value <= timestamp).reverse()
  const step = (range.length - 1) / (CHART_POINT_LIMIT - 1)

  const picked = range.length <= CHART_POINT_LIMIT ? range : Array.from({ length: CHART_POINT_LIMIT }, (_, index) => range[Math.round(index * step)])

  return picked.map((value) => DatabaseManager.getPlayer(identifier, value) as PlayerModel)
}

export type ContextMenuItem = {
  /**
   * Text of the item
   */
  label: string
  /**
   * Runs with the element the menu was opened on
   */
  action: (source: HTMLElement) => void
}

export type GridAction = {
  /**
   * Text of the button
   */
  label: string
  /**
   * Icon shown before the text
   */
  icon: IconName
  /**
   * Shows the button without letting it be clicked
   */
  disabled?: boolean
  /**
   * Runs when the button is clicked
   */
  action: () => void
}

export type FileListEntry = {
  /**
   * Timestamp of the file
   */
  timestamp: number
  /**
   * Formatted timestamp
   */
  date: string
  /**
   * Number of players in the file
   */
  playerCount: number
  /**
   * Number of guilds in the file
   */
  groupCount: number
  /**
   * Game version the file was captured with
   */
  version: unknown
  /**
   * Tags used in the file
   */
  tagList: string[]
  /**
   * Tag labels, with the count when not every entry has the tag
   */
  tags: { name: string; label: string }[]
  /**
   * Shows the file greyed out
   */
  hidden: boolean
}

export type EntryListEntry = {
  /**
   * Key of the entry
   */
  key: string
  /**
   * Formatted timestamp
   */
  date: string
  /**
   * Formatted server
   */
  prefix: string
  /**
   * Shows the player icon instead of the guild icon
   */
  player: boolean
  /**
   * Name of the player or guild
   */
  name: string
  /**
   * Guild name of the player
   */
  group: string
  /**
   * Tags of the entry
   */
  tags: string[]
  /**
   * Shows the entry greyed out
   */
  hidden: boolean
}

export type ScriptEditResult = {
  script: Pick<StoredScript, 'name' | 'description'> & { tables: string[]; content?: string }
  source: string | null
}

export const TABLE_VIEWS: StatsView[] = ['players', 'groups', 'groups_grid', 'group', 'players_grid', 'player']

export const PLAYER_CLASS_SEARCH = ['', 'warrior', 'mage', 'scout', 'assassin', 'battle mage', 'berserker', 'demon hunter', 'druid', 'bard', 'necromancer', 'paladin', 'plague doctor', 'blood weaver']

const PLAYER_CLASS_NAMES = PLAYER_CLASS_SEARCH.map((name) => name.replace(/\b\w/g, (letter) => letter.toUpperCase()))

const TABLE_QUERY_OPTIONS: QueryOptionName[] = ['sort', 'first', 'latest', 'hidden', 'own', 'recalculate', 'columns', 'template']
const GRID_QUERY_OPTIONS: QueryOptionName[] = ['latest', 'hidden', 'others', 'all']

function getQueryHeaders(...metas: string[]) {
  return metas.flatMap((meta) => TABLE_EXPRESSION_CONFIG.all('header', meta)).filter((name) => /^[A-Za-z][A-Za-z0-9 ]*$/.test(name))
}

function getQueryTags() {
  return Object.keys(DatabaseManager.getTagsForTimestamp()).filter((tag) => tag !== 'undefined')
}

export function getTagStyle(tag: string, color = Site.options.tag_colors[tag]) {
  return {
    backgroundColor: color?.background ? `#${color.background.replace('#', '')}` : stringToColor(tag),
    color: color?.foreground ? `#${color.foreground.replace('#', '')}` : 'white'
  }
}

export function createPlayerQueryLanguage(table: boolean): QueryLanguage {
  return {
    fields: ['class', 'name', 'guild', 'server'],
    aliases: { c: 'class', p: 'name', g: 'guild', s: 'server' },
    options: table ? TABLE_QUERY_OPTIONS : GRID_QUERY_OPTIONS,
    headers: getQueryHeaders('public', 'protected', 'private'),
    functions: TABLE_EXPRESSION_CONFIG.all('function'),
    classes: PLAYER_CLASS_NAMES,
    values: (kind) => {
      const players = Object.values(DatabaseManager.Players).map((player) => player.Latest)

      switch (kind) {
        case 'name':
          return unique(players.map((player) => player.Name))
        case 'guild':
          return unique(players.flatMap((player) => (player.hasGuild() && player.Group.Name ? [player.Group.Name] : [])))
        case 'server':
          return unique(players.map((player) => player.Prefix))
        default:
          return getQueryTags()
      }
    }
  }
}

export function createGroupQueryLanguage(table: boolean): QueryLanguage {
  return {
    fields: ['name', 'server'],
    aliases: { p: 'name', g: 'name', guild: 'name', s: 'server' },
    options: table ? TABLE_QUERY_OPTIONS : GRID_QUERY_OPTIONS,
    headers: getQueryHeaders('group'),
    functions: TABLE_EXPRESSION_CONFIG.all('function'),
    classes: [],
    values: (kind) => {
      const groups = Object.values(DatabaseManager.Groups).map((group) => group.Latest)

      switch (kind) {
        case 'server':
          return unique(groups.map((group) => group.Prefix))
        case 'tag':
          return getQueryTags()
        default:
          return unique(groups.map((group) => group.Name))
      }
    }
  }
}

export function createPlayerQueryTarget(player: PlayerModel, evaluate: (expression: Expression) => unknown): QueryTarget {
  const getGuild = () => (player.hasGuild() ? (player.Group.Name ?? '') : '')

  return {
    values: () => [player.Name, player.Prefix, PLAYER_CLASS_NAMES[player.Class], getGuild()],
    field: (field) => (field === 'name' ? player.Name : field === 'guild' ? getGuild() : player.Prefix),
    classId: () => player.Class,
    tags: () => toArray(player.Data.tag),
    evaluate
  }
}

export function createGroupQueryTarget(group: GroupModel, evaluate: (expression: Expression) => unknown): QueryTarget {
  return {
    values: () => [group.Name, group.Prefix],
    field: (field) => (field === 'server' ? group.Prefix : group.Name),
    classId: () => 0,
    tags: () => toArray(group.Data.tag),
    evaluate
  }
}

export function useStatsNavigation() {
  return inject(STATS_NAVIGATION_KEY) as StatsNavigation
}

let starredFilters: Ref<string[]> | undefined

// Read on first use, after the page switched the store to temporary mode
export function useStarredFilters() {
  return (starredFilters ??= ref(Store.get<string[]>('starred', [])))
}

export function saveStarredFilters(filters: string[]) {
  useStarredFilters().value = filters

  Store.set('starred', filters)
}

async function removeWithLoader(data: RemovalData) {
  const loader = useLoader()

  loader.start()

  try {
    await DatabaseManager.removeEntries(data)
  } finally {
    loader.stop()
  }
}

export function safeRemove(data: RemovalData) {
  if (Site.options.unsafe_delete) {
    return removeWithLoader(data).then(() => true)
  } else {
    return new Promise<boolean>((resolve) => {
      useDialog(DataManageDialog, { data }, { callback: (removed: boolean) => resolve(removed) })
    })
  }
}

const SUGGESTION_ICONS: Record<string, IconName> = {
  header: 'heading',
  accessor: 'font',
  function: 'gear',
  variable: 'hashtag',
  enumeration: 'book'
}

export function createScriptSuggestions(scriptType: ScriptType): ExpressionSuggestion[] {
  return [
    ...ScriptCommands.commands()
      .filter((command) => command.type & scriptType && command.metadata.isDeprecated === undefined)
      .map((command) => ({ value: command.syntax.fieldText, label: command.syntax.text, icon: 'code' as const, line: true })),
    ...Array.from(TABLE_EXPRESSION_CONFIG.entries())
      .filter(([, entry]) => !entry.isInternal && !entry.isTablesOnly)
      .map(([name, entry]) => ({ value: entry.syntax.fieldText, label: name, icon: SUGGESTION_ICONS[entry.type] })),
    ...Array.from(Constants.DEFAULT_CONSTANTS_VALUES.keys()).map((name) => ({ value: name, label: name.slice(1), icon: 'at' as const }))
  ]
}

export function highlightScript(scriptType: ScriptType) {
  return (value: string) => ScriptRenderer.render(value, scriptType)
}

export function createAccessorConfig(names: string[]) {
  const config = DEFAULT_EXPRESSION_CONFIG.clone()

  for (const name of names) {
    config.register('accessor', 'none', name, (object: Record<string, unknown>) => object[name])
  }

  return config
}

let playerProfileConfig: ExpressionConfig | undefined
let groupProfileConfig: ExpressionConfig | undefined

export function getPlayerProfileConfig() {
  return (playerProfileConfig ??= createAccessorConfig(['timestamp', 'identifier', 'prefix', 'tag', 'version', 'own', 'name', 'identifier', 'group', 'groupname', 'save']))
}

export function getGroupProfileConfig() {
  return (groupProfileConfig ??= createAccessorConfig(['timestamp', 'identifier', 'prefix', 'own', 'name', 'identifier', 'save']))
}

export function useIncrementalList<TItem>(items: Readonly<Ref<TItem[]>>, blockSize: number, sentinel: Readonly<Ref<HTMLElement | null>>) {
  const count = ref(blockSize)

  const visibleItems = computed(() => items.value.slice(0, count.value))

  let observer: IntersectionObserver | undefined

  function isSentinelVisible() {
    const element = sentinel.value

    return element !== null && element.offsetParent !== null && element.getBoundingClientRect().top <= window.innerHeight
  }

  async function loadMore() {
    while (count.value < items.value.length && isSentinelVisible()) {
      count.value += blockSize

      await nextTick()
    }
  }

  watch(items, () => {
    count.value = blockSize

    void nextTick(loadMore)
  })

  onMounted(() => {
    observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadMore()
        }
      },
      { threshold: 1 }
    )

    if (sentinel.value) {
      observer.observe(sentinel.value)
    }
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
  })

  return { visibleItems, loadMore }
}
