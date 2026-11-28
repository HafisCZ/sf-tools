export type Hydra = {
  level: number
  class: CharacterClass
  min: number
  max: number
  str: number
  dex: number
  int: number
  con: number
  lck: number
  health: number
  armor: number
}

export const HYDRA_MAP: Record<number, Hydra> = {
  1: { level: 325, class: 1, min: 1118, max: 1892, str: 52800, dex: 6720, int: 6720, con: 122700, lck: 21600, health: 200000000, armor: 16400 },
  2: { level: 350, class: 1, min: 1190, max: 2012, str: 48416, dex: 11972, int: 12081, con: 216524, lck: 23725, health: 380000000, armor: 17450 },
  3: { level: 370, class: 2, min: 2840, max: 4800, str: 7998, dex: 7998, int: 58256, con: 336927, lck: 24768, health: 250000000, armor: 3700 },
  4: { level: 395, class: 3, min: 1670, max: 2822, str: 10493, dex: 65789, int: 10573, con: 486111, lck: 31720, health: 770000000, armor: 9800 },
  5: { level: 420, class: 3, min: 1764, max: 2985, str: 21357, dex: 67614, int: 21357, con: 807601, lck: 42294, health: 1360000000, armor: 10350 },
  6: { level: 440, class: 1, min: 1490, max: 2518, str: 70908, dex: 25251, int: 25251, con: 1133787, lck: 45372, health: 2500000000, armor: 21850 },
  7: { level: 460, class: 3, min: 1964, max: 3320, str: 22991, dex: 76322, int: 22638, con: 1626898, lck: 46864, health: 3000000000, armor: 11525 },
  8: { level: 480, class: 2, min: 3718, max: 6288, str: 18980, dex: 18980, int: 90136, con: 2598753, lck: 48613, health: 2500000000, armor: 4850 },
  9: { level: 500, class: 5, min: 1720, max: 2910, str: 89425, dex: 34237, int: 34416, con: 5439122, lck: 63017, health: 10900000000, armor: 25250 },
  10: { level: 525, class: 3, min: 2236, max: 3780, str: 37239, dex: 76696, int: 37239, con: 6653992, lck: 53802, health: 14000000000, armor: 13125 },
  11: { level: 550, class: 5, min: 1860, max: 3145, str: 106424, dex: 20679, int: 20679, con: 8620690, lck: 57549, health: 19000000000, armor: 27300 },
  12: { level: 575, class: 1, min: 1932, max: 3265, str: 111363, dex: 39613, int: 39613, con: 6944445, lck: 71319, health: 20000000000, armor: 28350 },
  13: { level: 600, class: 4, min: 4004, max: 6772, str: 34306, dex: 123563, int: 34306, con: 7903494, lck: 80786, health: 19000000000, armor: 14700 },
  14: { level: 610, class: 2, min: 4596, max: 7775, str: 39832, dex: 39832, int: 136753, con: 8183306, lck: 63190, health: 10000000000, armor: 6000 },
  15: { level: 620, class: 1, min: 2084, max: 3525, str: 137144, dex: 39634, int: 39634, con: 9017714, lck: 86381, health: 28000000000, armor: 30000 },
  16: { level: 625, class: 1, min: 2108, max: 3564, str: 153224, dex: 15470, int: 48265, con: 9584665, lck: 88120, health: 30000000000, armor: 30000 },
  17: { level: 630, class: 1, min: 2126, max: 3592, str: 163224, dex: 64781, int: 63721, con: 10142631, lck: 93780, health: 32000000000, armor: 30000 },
  18: { level: 640, class: 5, min: 2206, max: 3732, str: 182015, dex: 41927, int: 41927, con: 14430577, lck: 99832, health: 37000000000, armor: 30000 },
  19: { level: 650, class: 1, min: 2248, max: 3800, str: 195334, dex: 50000, int: 50000, con: 13210445, lck: 117563, health: 43000000000, armor: 30000 },
  20: { level: 660, class: 1, min: 2268, max: 3835, str: 229388, dex: 62835, int: 62835, con: 14523450, lck: 137813, health: 48000000000, armor: 30000 }
}
