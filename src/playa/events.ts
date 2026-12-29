import EVENT_PERIODS from '../../events.json'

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

export function* yieldDatesWithEvent(type: EventType) {
  for (const period of EVENT_PERIODS) {
    if (!period.events.includes(type)) continue

    const end = new Date(`${period.end}T00:00:00`)

    for (const date = new Date(`${period.start}T00:00:00`); date <= end; date.setDate(date.getDate() + 1)) {
      yield new Date(date)
    }
  }
}
