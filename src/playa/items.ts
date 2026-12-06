/*
    A part of localization was extracted from game localization.
    Everything is owned exclusively by Playa Games and by using it you acknowledge that you have usage rights to this content.
    Playa Games has a right to request takedown of this content at support@mar21.eu if needed.
*/
import { globalLocalize } from '@utils/localization'
import { PlayerModel } from '~/core/models/player'
import { ASSASSIN, BARD, BATTLEMAGE, BERSERKER, BLOODWEAVER, CONFIG, DEMONHUNTER, DRUID, MAGE, NECROMANCER, PALADIN, PLAGUEDOCTOR, SCOUT, WARRIOR } from '~/sim/workers/base'

export type ClassItems = {
  weapon: number
  shield: boolean
  armor: number
}

export const CLASS_ITEMS: Record<CharacterClass, ClassItems> = {
  [WARRIOR]: { weapon: WARRIOR, shield: true, armor: WARRIOR },
  [MAGE]: { weapon: MAGE, shield: false, armor: MAGE },
  [SCOUT]: { weapon: SCOUT, shield: false, armor: SCOUT },
  [ASSASSIN]: { weapon: WARRIOR, shield: false, armor: SCOUT },
  [BATTLEMAGE]: { weapon: WARRIOR, shield: false, armor: MAGE },
  [BERSERKER]: { weapon: WARRIOR, shield: false, armor: WARRIOR },
  [DEMONHUNTER]: { weapon: SCOUT, shield: false, armor: WARRIOR },
  [DRUID]: { weapon: MAGE, shield: false, armor: SCOUT },
  [BARD]: { weapon: MAGE, shield: false, armor: SCOUT },
  [NECROMANCER]: { weapon: MAGE, shield: false, armor: MAGE },
  [PALADIN]: { weapon: WARRIOR, shield: true, armor: WARRIOR },
  [PLAGUEDOCTOR]: { weapon: WARRIOR, shield: false, armor: MAGE },
  [BLOODWEAVER]: { weapon: WARRIOR, shield: false, armor: WARRIOR }
}

const SLOT_IMAGES: Record<number, string> = {
  1: 'weapon',
  2: 'shield',
  3: 'body',
  4: 'feet',
  5: 'hand',
  6: 'head',
  7: 'belt',
  8: 'neck',
  9: 'ring',
  10: 'misc'
}

export const Loca = {
  fill: function (value: number, length: number, text = value.toString()) {
    return '0'.repeat(Math.max(0, length - text.length)) + text
  },
  name: function (itemType: number, itemIndex: number, itemClass?: number) {
    if (itemClass == undefined || itemType >= 8) {
      return globalLocalize(`items.item_type_${this.fill(itemType, 2)}_pic_${this.fill(itemIndex, 3)}`)
    } else {
      const shownClass = itemType > 1 && itemIndex >= 100 ? 1 : itemClass

      return globalLocalize(`items.item_type_${this.fill(itemType, 2)}_class_${shownClass}_pic_${Loca.fill(itemIndex, 3)}`)
    }
  },
  pic: function (itemType: number, itemIndex: number, itemVariant?: number, itemClass?: number) {
    if (itemType >= 10) {
      return `res/items/${itemType}_${itemIndex}_1_1.png`
    }

    return `res/items/${itemType}_${itemIndex}_${(itemVariant ?? 0) + 1}_${itemClass || 1}.png`
  },
  slot: function (itemType: number) {
    return `res/player/slot-${SLOT_IMAGES[itemType]}.webp`
  }
}

export type ItemRange = {
  Min: number
  Max: number
}

export type ItemVariant = 'Single' | 'Double' | 'Epic' | 'EpicAll'

// 0 empty, 1 weapon, 2 shield, 3 breastplate, 4 boots, 5 gloves, 6 helmet, 7 belt, 8 amulet, 9 ring, 10 talisman, above that not equipment
export type ItemType = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20

export type ItemOptions = {
  // Shop items are types 1 to 7
  Type: ItemType
  Variant: ItemVariant
  // Character class id, defaults to warrior
  Class?: number
}

export type ItemStats = {
  Attributes: ItemRange[]
  AttributeTypes: number[]
  DamageMin: ItemRange
  DamageMax: ItemRange
  Armor: ItemRange
}

export class ItemGenerator {
  static qualityMultiplier(quality: number) {
    return quality < 350 ? 1 : 0.8809305 + 0.00145443 * quality
  }

  // Classes without a shield or a second weapon hold their weapon in both hands
  static isTwoHanded(klass: number) {
    return klass !== WARRIOR && klass !== ASSASSIN && klass !== PALADIN
  }

  // Two handed weapons carry exactly twice the attributes
  static attributes(quality: number, variant: ItemVariant, twoHanded = false): ItemRange[] {
    const multiplier = this.qualityMultiplier(quality)
    const hands = twoHanded ? 2 : 1

    switch (variant) {
      case 'Single': {
        const base = Math.ceil(1.5 * quality)
        const value = hands * (quality < 350 ? Math.ceil((base * (quality <= 25 ? 9 : quality <= 35 ? 10 : quality <= 50 ? 11 : 12)) / 9) : Math.ceil(base * multiplier))

        return [{ Min: value, Max: value }]
      }
      case 'Double': {
        const top = Math.ceil(1.25 * quality)

        return [
          { Min: hands * Math.ceil(quality * multiplier), Max: hands * Math.ceil(top * multiplier) },
          { Min: hands * Math.ceil((2 * quality - top) * multiplier), Max: hands * Math.ceil(quality * multiplier) }
        ]
      }
      case 'Epic': {
        const value = hands * Math.ceil(Math.floor((6 * quality) / 5) * multiplier)

        return [{ Min: value, Max: value }]
      }
      case 'EpicAll': {
        const value = hands * Math.ceil(quality * multiplier)

        return [{ Min: value, Max: value }]
      }
    }
  }

  static attributeTypes(variant: ItemVariant, klass = WARRIOR) {
    switch (variant) {
      case 'Epic':
        return [20 + PlayerModel.ATTRIBUTE_TO_TYPE[CONFIG.fromID(klass).Attribute]]
      case 'EpicAll':
        return [6]
      default:
        return []
    }
  }

  static damage(quality: number, klass = WARRIOR): Pick<ItemStats, 'DamageMin' | 'DamageMax'> {
    const average = CONFIG.fromID(klass).WeaponMultiplier * (quality + 1)

    // Minimum damage is rolled, maximum damage is twice the average minus the minimum
    return {
      DamageMin: { Min: Math.ceil(average / 2) - 1, Max: Math.ceil(average) - 1 },
      DamageMax: { Min: Math.floor(average) + 1, Max: Math.floor(1.5 * average) + 1 }
    }
  }

  static armor(quality: number, klass = WARRIOR): ItemRange {
    const scale = CONFIG.fromID(klass).MaximumDamageReduction / 50

    return { Min: Math.floor(quality * 11 * scale), Max: Math.floor(quality * 15 * scale) }
  }

  static blockChance(quality: number) {
    return Math.min(25, Math.floor(2.5 * quality))
  }

  static stats(quality: number, options: ItemOptions): ItemStats {
    const klass = options.Class ?? WARRIOR
    const block = this.blockChance(quality)

    return {
      Attributes: this.attributes(quality, options.Variant, options.Type === 1 && this.isTwoHanded(klass)),
      AttributeTypes: this.attributeTypes(options.Variant, klass),
      ...(options.Type === 1 ? this.damage(quality, klass) : { DamageMin: { Min: 0, Max: 0 }, DamageMax: { Min: 0, Max: 0 } }),
      Armor: options.Type === 1 ? { Min: 0, Max: 0 } : options.Type === 2 ? { Min: block, Max: block } : this.armor(quality, klass)
    }
  }
}
