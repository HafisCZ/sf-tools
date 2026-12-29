import EVENT_PERIODS from '../../events.json'

export type EventType = 'experience' | 'gold' | 'epic_shopping' | 'epic_quest' | 'epic_luck' | 'lucky_day' | 'sands_of_time' | 'fortress' | 'forge' | 'souls' | 'pets' | 'witches_dance' | 'toilet' | 'rumble' | 'piecework' | 'free_beer' | 'catalytic_kaboom' | 'birthday'

export function* yieldDatesWithEvent(type: EventType) {
  for (const period of EVENT_PERIODS) {
    if (!period.events.includes(type)) continue

    const end = new Date(`${period.end}T00:00:00`)

    for (const date = new Date(`${period.start}T00:00:00`); date <= end; date.setDate(date.getDate() + 1)) {
      yield new Date(date)
    }
  }
}
