import { type SimulatorPlayerInput, type SimulatorWeapon } from '~/sim/types'
import { WARRIOR } from '~/sim/workers/base'

export type PortalBoss = {
  pos: number
  id: number
  class: CharacterClass
  level: number
  str: number
  dex: number
  int: number
  con: number
  lck: number
  health: number
  min: number
  max: number
  armor: number
}

export const PORTAL_BOSSES: PortalBoss[] = [
  { pos: 1, id: 550, class: 1, level: 200, str: 3835, dex: 1344, int: 1330, con: 35760, lck: 945, health: 35938800, min: 215, max: 275, armor: 10000 },
  { pos: 2, id: 551, class: 1, level: 206, str: 4308, dex: 1490, int: 1475, con: 39810, lck: 1077, health: 41203352, min: 225, max: 285, armor: 10500 },
  { pos: 3, id: 552, class: 1, level: 212, str: 4654, dex: 1646, int: 1577, con: 43090, lck: 1139, health: 45890848, min: 230, max: 290, armor: 10750 },
  { pos: 4, id: 553, class: 3, level: 218, str: 1259, dex: 5010, int: 1257, con: 46900, lck: 1811, health: 41084400, min: 256, max: 411, armor: 5500 },
  { pos: 5, id: 554, class: 1, level: 224, str: 5357, dex: 1877, int: 1857, con: 50300, lck: 1334, health: 56587500, min: 240, max: 300, armor: 11250 },
  { pos: 6, id: 555, class: 2, level: 230, str: 1448, dex: 1473, int: 5852, con: 52910, lck: 2092, health: 24444420, min: 519, max: 718, armor: 2300 },
  { pos: 7, id: 556, class: 1, level: 236, str: 6307, dex: 2225, int: 2190, con: 59480, lck: 1514, health: 70483800, min: 255, max: 315, armor: 12000 },
  { pos: 8, id: 557, class: 1, level: 242, str: 6707, dex: 2351, int: 2327, con: 63300, lck: 1641, health: 76909504, min: 260, max: 320, armor: 12250 },
  { pos: 9, id: 558, class: 3, level: 248, str: 1825, dex: 7181, int: 1768, con: 67370, lck: 2599, health: 67100520, min: 286, max: 459, armor: 6250 },
  { pos: 10, id: 559, class: 1, level: 254, str: 7575, dex: 2670, int: 2643, con: 71650, lck: 1804, health: 91353752, min: 269, max: 337, armor: 12700 },
  { pos: 11, id: 560, class: 3, level: 260, str: 2021, dex: 8052, int: 2015, con: 76260, lck: 2945, health: 79615440, min: 306, max: 489, armor: 6500 },
  { pos: 12, id: 561, class: 2, level: 266, str: 2145, dex: 2137, int: 8676, con: 79570, lck: 3108, health: 42490380, min: 591, max: 878, armor: 2580 },
  { pos: 13, id: 562, class: 2, level: 272, str: 2252, dex: 2298, int: 9240, con: 84820, lck: 3271, health: 46311720, min: 603, max: 920, armor: 2610 },
  { pos: 14, id: 563, class: 3, level: 278, str: 2411, dex: 9601, int: 2403, con: 91250, lck: 3501, health: 101835000, min: 342, max: 543, armor: 6950 },
  { pos: 15, id: 564, class: 1, level: 284, str: 10178, dex: 3546, int: 3499, con: 96320, lck: 2404, health: 137256000, min: 299, max: 427, armor: 14200 },
  { pos: 16, id: 565, class: 1, level: 290, str: 10716, dex: 3773, int: 3736, con: 102050, lck: 2507, health: 148482752, min: 305, max: 445, armor: 14500 },
  { pos: 17, id: 566, class: 3, level: 296, str: 2833, dex: 11280, int: 2823, con: 107530, lck: 4102, health: 127745640, min: 378, max: 597, armor: 7400 },
  { pos: 18, id: 567, class: 2, level: 302, str: 2942, dex: 2941, int: 11900, con: 110310, lck: 4250, health: 66847860, min: 663, max: 1130, armor: 2760 },
  { pos: 19, id: 568, class: 2, level: 308, str: 2993, dex: 3032, int: 12183, con: 112620, lck: 4313, health: 69599160, min: 675, max: 1172, armor: 2790 },
  { pos: 20, id: 569, class: 2, level: 314, str: 3032, dex: 3083, int: 12402, con: 115330, lck: 4440, health: 72657904, min: 687, max: 1214, armor: 2820 },
  { pos: 21, id: 570, class: 3, level: 320, str: 3163, dex: 12462, int: 3113, con: 119120, lck: 4513, health: 152950080, min: 426, max: 669, armor: 8000 },
  { pos: 22, id: 571, class: 3, level: 326, str: 3214, dex: 12733, int: 3204, con: 121430, lck: 4576, health: 158830432, min: 438, max: 687, armor: 8150 },
  { pos: 23, id: 572, class: 3, level: 332, str: 3253, dex: 12964, int: 3243, con: 124140, lck: 4703, health: 165354480, min: 450, max: 705, armor: 8300 },
  { pos: 24, id: 573, class: 2, level: 338, str: 3304, dex: 3303, int: 13354, con: 124730, lck: 4756, health: 84566944, min: 735, max: 1382, armor: 2940 },
  { pos: 25, id: 574, class: 3, level: 344, str: 3395, dex: 13454, int: 3385, con: 128640, lck: 4829, health: 177523200, min: 474, max: 741, armor: 8600 },
  { pos: 26, id: 575, class: 1, level: 350, str: 13674, dex: 4805, int: 4754, con: 131350, lck: 3166, health: 230519248, min: 365, max: 625, armor: 17500 },
  { pos: 27, id: 576, class: 3, level: 356, str: 3909, dex: 15600, int: 3899, con: 150620, lck: 5613, health: 215085360, min: 583, max: 904, armor: 9960 },
  { pos: 28, id: 577, class: 1, level: 362, str: 16416, dex: 5727, int: 5728, con: 158250, lck: 3680, health: 287223744, min: 433, max: 829, armor: 20900 },
  { pos: 29, id: 578, class: 2, level: 368, str: 4283, dex: 4334, int: 17409, con: 165280, lck: 6139, health: 121976640, min: 937, max: 2088, armor: 3444 },
  { pos: 30, id: 579, class: 2, level: 374, str: 4494, dex: 4533, int: 18268, con: 173990, lck: 6478, health: 130492496, min: 981, max: 2242, armor: 3554 },
  { pos: 31, id: 580, class: 3, level: 380, str: 4733, dex: 18756, int: 4671, con: 182060, lck: 6713, health: 277459456, min: 741, max: 1142, armor: 11937 },
  { pos: 32, id: 581, class: 1, level: 386, str: 19740, dex: 6929, int: 6890, con: 192010, lck: 4328, health: 371539360, min: 517, max: 1080, armor: 25080 },
  { pos: 33, id: 582, class: 1, level: 392, str: 20459, dex: 7164, int: 7125, con: 199200, lck: 4505, health: 391428000, min: 535, max: 1134, armor: 25990 },
  { pos: 34, id: 583, class: 1, level: 398, str: 21242, dex: 7417, int: 7366, con: 206510, lck: 4646, health: 411987456, min: 554, max: 1191, armor: 26930 },
  { pos: 35, id: 584, class: 2, level: 404, str: 5477, dex: 5528, int: 22179, con: 212580, lck: 7809, health: 172189792, min: 1175, max: 2922, armor: 4040 },
  { pos: 36, id: 585, class: 2, level: 410, str: 5588, dex: 5639, int: 22638, con: 217690, lck: 8020, health: 178941184, min: 1199, max: 3006, armor: 4100 },
  { pos: 37, id: 586, class: 2, level: 416, str: 5739, dex: 5738, int: 23109, con: 222280, lck: 8167, health: 185381520, min: 1223, max: 3090, armor: 4160 },
  { pos: 38, id: 587, class: 1, level: 422, str: 23450, dex: 8225, int: 8186, con: 228590, lck: 5070, health: 483467840, min: 609, max: 1357, armor: 29700 },
  { pos: 39, id: 588, class: 2, level: 428, str: 6037, dex: 6088, int: 24435, con: 235660, lck: 8649, health: 202196288, min: 1289, max: 3320, armor: 4324 },
  { pos: 40, id: 589, class: 2, level: 434, str: 6192, dex: 6191, int: 24918, con: 240370, lck: 8800, health: 209121904, min: 1313, max: 3406, armor: 4386 },
  { pos: 41, id: 590, class: 1, level: 440, str: 25271, dex: 8862, int: 8823, con: 246800, lck: 5435, health: 544193984, min: 654, max: 1493, armor: 31975 },
  { pos: 42, id: 591, class: 3, level: 446, str: 6448, dex: 25753, int: 6438, con: 252030, lck: 9178, health: 450629632, min: 1090, max: 1664, armor: 16295 },
  { pos: 43, id: 592, class: 1, level: 452, str: 26669, dex: 9318, int: 9279, con: 260780, lck: 5735, health: 590666688, min: 689, max: 1598, armor: 33710 },
  { pos: 44, id: 593, class: 2, level: 458, str: 6780, dex: 6831, int: 27334, con: 264130, lck: 9628, health: 242471344, min: 1433, max: 3824, armor: 4684 },
  { pos: 45, id: 594, class: 1, level: 464, str: 27647, dex: 9694, int: 9655, con: 271080, lck: 5959, health: 630260992, min: 714, max: 1673, armor: 34970 },
  { pos: 46, id: 595, class: 3, level: 470, str: 7042, dex: 28141, int: 7032, con: 276030, lck: 10000, health: 520040512, min: 1210, max: 1845, armor: 17800 },
  { pos: 47, id: 596, class: 2, level: 476, str: 8063, dex: 8114, int: 32463, con: 315420, lck: 11423, health: 300910688, min: 1689, max: 4721, armor: 5325 },
  { pos: 48, id: 597, class: 2, level: 482, str: 8192, dex: 8243, int: 33054, con: 321730, lck: 11664, health: 310791168, min: 1719, max: 4826, armor: 5400 },
  { pos: 49, id: 598, class: 3, level: 488, str: 8373, dex: 33462, int: 8363, con: 329240, lck: 11863, health: 643993472, min: 1476, max: 2244, armor: 21125 },
  { pos: 50, id: 599, class: 2, level: 500, str: 8664, dex: 8715, int: 34864, con: 339430, lck: 12264, health: 340108864, min: 1809, max: 5141, armor: 5625 }
]

export function getPortalFloorName(pos: number) {
  return `${Math.ceil(pos / 10)}.${((pos - 1) % 10) + 1}`
}

export function createPortalBoss(boss: PortalBoss): SimulatorPlayerInput {
  const weapon: Partial<SimulatorWeapon> = {
    AttributeTypes: { 2: 0 },
    Attributes: { 2: 0 },
    DamageMin: boss.min,
    DamageMax: boss.max,
    HasEnchantment: false
  }

  return {
    Armor: boss.armor,
    Class: boss.class,
    Level: boss.level,
    Health: boss.health,
    NoBaseDamage: true,
    BlockChance: boss.class === WARRIOR ? 25 : undefined,
    Strength: { Total: boss.str },
    Dexterity: { Total: boss.dex },
    Intelligence: { Total: boss.int },
    Constitution: { Total: boss.con },
    Luck: { Total: boss.lck },
    Dungeons: { Player: 0, Group: 0 },
    Fortress: { Gladiator: 0 },
    Potions: { Life: 0 },
    Runes: { Health: 0, ResistanceFire: 0, ResistanceCold: 0, ResistanceLightning: 0 },
    Items: {
      Hand: {},
      Wpn1: weapon,
      Wpn2: { ...weapon }
    }
  }
}
