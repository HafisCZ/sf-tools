import periods from '../../events.json'

export type EventType =
  | 'epics_shops'
  | 'epics_expeditions'
  | 'epics_dice_wheel'
  | 'epics_bbq'
  | 'epics_far_east'
  | 'epics_gloom'
  | 'epics_valentine'
  | 'epics_viking'
  | 'experience'
  | 'gold'
  | 'gold_arena'
  | 'souls'
  | 'pets'
  | 'hourglasses'
  | 'lucky_coins'
  | 'mushrooms'
  | 'fortress'
  | 'black_gems'
  | 'blacksmith'
  | 'toilet'
  | 'witch'
  | 'expeditions_free_skip'
  | 'expeditions_free_beer'
  | 'legendary_dungeon'
  | 'legendary_dungeon_birthday'
  | 'hellevator'
  | 'circus'
  | 'world_boss'
  | 'world_boss_catalysts'
  | 'winter_wonderland'
  | 'advent_calendar'
  | 'egg_hunt'
  | 'summer'
  | 'black_friday'

export const EVENT_COLORS: Record<EventType, string> = {
  black_friday: '#4a3a14',
  hellevator: '#b4561a',
  legendary_dungeon: '#642684',
  legendary_dungeon_birthday: '#642684',
  world_boss: '#953d18',
  circus: '#a04a32',
  winter_wonderland: '#b81f1f',
  advent_calendar: '#74432f',
  summer: '#cb6b1b',
  egg_hunt: '#7d5bb0',
  epics_bbq: '#da3807',
  epics_far_east: '#a91b16',
  epics_gloom: '#933327',
  epics_valentine: '#c464c6',
  epics_viking: '#991514',
  epics_shops: '#d83107',
  epics_expeditions: '#913a38',
  epics_dice_wheel: '#b56109',
  experience: '#ee9c05',
  gold: '#d47a0c',
  gold_arena: '#f6b10d',
  souls: '#5a3b71',
  pets: '#b057c0',
  hourglasses: '#f1860a',
  lucky_coins: '#c9c65a',
  mushrooms: '#2d3f92',
  fortress: '#086a90',
  black_gems: '#7d7e7e',
  blacksmith: '#0e58b3',
  toilet: '#2f7712',
  witch: '#6b9a1c',
  expeditions_free_skip: '#5f62e2',
  expeditions_free_beer: '#5167a4',
  world_boss_catalysts: '#ca2bad'
}

export type EventPeriod = {
  start: Date
  end: Date
  events: EventType[]
}

export const EVENT_PERIODS = periods.map(function (period): EventPeriod {
  return {
    start: new Date(`${period.start}T00:00:00`),
    end: new Date(`${period.end}T00:00:00`),
    events: period.events as EventType[]
  }
})

export function* yieldDatesWithEvent(type: EventType) {
  for (const period of EVENT_PERIODS) {
    if (!period.events.includes(type)) continue

    for (const date = new Date(period.start); date <= period.end; date.setDate(date.getDate() + 1)) {
      yield new Date(date)
    }
  }
}
