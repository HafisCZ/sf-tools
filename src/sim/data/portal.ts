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

export const GUILD_PORTAL_BOSSES: PortalBoss[] = [
  { pos: 1, id: 500, class: 3, level: 200, str: 955, dex: 3836, int: 967, con: 1248100, lck: 1432, health: 1003472384, min: 236, max: 379, armor: 5000 },
  { pos: 2, id: 501, class: 3, level: 206, str: 1057, dex: 4257, int: 1057, con: 1394050, lck: 1570, health: 1154273408, min: 246, max: 395, armor: 5250 },
  { pos: 3, id: 502, class: 1, level: 212, str: 4644, dex: 1648, int: 1619, con: 1504650, lck: 1141, health: 1602452224, min: 230, max: 290, armor: 10750 },
  { pos: 4, id: 503, class: 1, level: 218, str: 4989, dex: 1755, int: 1737, con: 1638000, lck: 1257, health: 1793609984, min: 235, max: 295, armor: 11000 },
  { pos: 5, id: 504, class: 1, level: 224, str: 5359, dex: 1867, int: 1847, con: 1761200, lck: 1324, health: 1981350016, min: 240, max: 300, armor: 11250 },
  { pos: 6, id: 505, class: 1, level: 230, str: 6394, dex: 2047, int: 2013, con: 1703665, lck: 1405, health: 1967733120, min: 245, max: 305, armor: 11500 },
  { pos: 7, id: 506, class: 1, level: 236, str: 7864, dex: 2215, int: 2192, con: 1664159, lck: 1556, health: 1972028416, min: 255, max: 315, armor: 12000 },
  { pos: 8, id: 507, class: 3, level: 242, str: 1675, dex: 7273, int: 1671, con: 2044152, lck: 2455, health: 1986915712, min: 281, max: 451, armor: 6125 },
  { pos: 9, id: 508, class: 1, level: 248, str: 10527, dex: 2536, int: 2458, con: 1603929, lck: 1721, health: 1996891648, min: 265, max: 325, armor: 12500 },
  { pos: 10, id: 509, class: 2, level: 254, str: 1879, dex: 1909, int: 7710, con: 2465050, lck: 2774, health: 1257175552, min: 567, max: 794, armor: 2520 },
  { pos: 11, id: 510, class: 3, level: 260, str: 2011, dex: 11354, int: 2005, con: 1890767, lck: 2947, health: 1973960704, min: 306, max: 489, armor: 6500 },
  { pos: 12, id: 511, class: 1, level: 266, str: 16374, dex: 3029, int: 2946, con: 1481540, lck: 2038, health: 1977855872, min: 281, max: 373, armor: 13300 },
  { pos: 13, id: 512, class: 2, level: 272, str: 2254, dex: 2288, int: 9230, con: 2969400, lck: 3313, health: 1621292416, min: 603, max: 920, armor: 2610 },
  { pos: 14, id: 513, class: 2, level: 278, str: 2365, dex: 2412, int: 9744, con: 3140200, lck: 3494, health: 1752231552, min: 615, max: 962, armor: 2640 },
  { pos: 15, id: 514, class: 1, level: 284, str: 24734, dex: 3588, int: 3501, con: 1384461, lck: 2394, health: 1972856960, min: 299, max: 427, armor: 14200 },
  { pos: 16, id: 515, class: 3, level: 290, str: 2700, dex: 22630, int: 2691, con: 1691729, lck: 3907, health: 1969172608, min: 366, max: 579, armor: 7250 },
  { pos: 17, id: 516, class: 3, level: 296, str: 2823, dex: 25316, int: 2813, con: 1675855, lck: 4104, health: 1990915712, min: 378, max: 597, armor: 7400 },
  { pos: 18, id: 517, class: 1, level: 302, str: 35079, dex: 4151, int: 4060, con: 1315901, lck: 2748, health: 1993590016, min: 317, max: 481, armor: 15100 },
  { pos: 19, id: 518, class: 1, level: 308, str: 37208, dex: 4226, int: 4175, con: 1294388, lck: 2787, health: 1999829504, min: 323, max: 499, armor: 15400 },
  { pos: 20, id: 519, class: 2, level: 314, str: 3022, dex: 3073, int: 15808, con: 3164802, lck: 4430, health: 1993825280, min: 687, max: 1214, armor: 2820 },
  { pos: 21, id: 520, class: 1, level: 320, str: 42026, dex: 4404, int: 4313, con: 1240767, lck: 2893, health: 1991431040, min: 335, max: 535, armor: 16000 },
  { pos: 22, id: 521, class: 2, level: 326, str: 3164, dex: 3215, int: 17814, con: 3046283, lck: 4568, health: 1992269056, min: 711, max: 1298, armor: 2880 },
  { pos: 23, id: 522, class: 2, level: 332, str: 3203, dex: 3254, int: 18881, con: 2978933, lck: 4683, health: 1983969408, min: 723, max: 1340, armor: 2910 },
  { pos: 24, id: 523, class: 1, level: 338, str: 50181, dex: 4657, int: 4566, con: 1165640, lck: 3038, health: 1975759744, min: 353, max: 589, armor: 16900 },
  { pos: 25, id: 524, class: 3, level: 344, str: 3385, dex: 42562, int: 3375, con: 1428058, lck: 4831, health: 1970720000, min: 474, max: 741, armor: 8600 },
  { pos: 26, id: 525, class: 1, level: 350, str: 56194, dex: 4795, int: 4756, con: 1117865, lck: 3156, health: 1961853056, min: 365, max: 625, armor: 17500 },
  { pos: 27, id: 526, class: 1, level: 356, str: 73865, dex: 5464, int: 5413, con: 1111913, lck: 3535, health: 1984764672, min: 413, max: 770, armor: 19920 },
  { pos: 28, id: 527, class: 3, level: 362, str: 4126, dex: 66187, int: 4076, con: 1373206, lck: 5868, health: 1993895168, min: 622, max: 963, armor: 10450 },
  { pos: 29, id: 528, class: 1, level: 368, str: 94038, dex: 6040, int: 6001, con: 1070322, lck: 3867, health: 1974744064, min: 454, max: 891, armor: 21940 },
  { pos: 30, id: 529, class: 2, level: 374, str: 4484, dex: 4535, int: 41801, con: 2658346, lck: 6480, health: 1993759488, min: 981, max: 2242, armor: 3554 },
  { pos: 31, id: 530, class: 2, level: 380, str: 4683, dex: 4734, int: 46016, con: 2595109, lck: 6691, health: 1977473024, min: 1014, max: 2358, armor: 3637 },
  { pos: 32, id: 531, class: 2, level: 386, str: 4914, dex: 4953, int: 51465, con: 2578867, lck: 7060, health: 1996043008, min: 1062, max: 2527, armor: 3758 },
  { pos: 33, id: 532, class: 1, level: 392, str: 142239, dex: 7166, int: 7115, con: 1001942, lck: 4507, health: 1968816000, min: 535, max: 1134, armor: 25990 },
  { pos: 34, id: 533, class: 2, level: 398, str: 5294, dex: 5345, int: 62319, con: 2456981, lck: 7548, health: 1960670848, min: 1136, max: 2786, armor: 3943 },
  { pos: 35, id: 534, class: 1, level: 404, str: 169259, dex: 7722, int: 7671, con: 976184, lck: 4783, health: 1976772608, min: 573, max: 1249, armor: 27900 },
  { pos: 36, id: 535, class: 1, level: 410, str: 179922, dex: 7869, int: 7830, con: 957580, lck: 4910, health: 1967826944, min: 585, max: 1285, armor: 28500 },
  { pos: 37, id: 536, class: 1, level: 416, str: 187865, dex: 8068, int: 7977, con: 958592, lck: 4985, health: 1998664320, min: 597, max: 1321, armor: 29100 },
  { pos: 38, id: 537, class: 2, level: 422, str: 5840, dex: 5891, int: 80963, con: 2320965, lck: 8316, health: 1963536384, min: 1247, max: 3174, armor: 4220 },
  { pos: 39, id: 538, class: 2, level: 428, str: 6027, dex: 6078, int: 87255, con: 2308940, lck: 8639, health: 1981070464, min: 1289, max: 3320, armor: 4324 },
  { pos: 40, id: 539, class: 1, level: 434, str: 228783, dex: 8701, int: 8610, con: 917772, lck: 5348, health: 1996154112, min: 642, max: 1457, armor: 31360 },
  { pos: 41, id: 540, class: 3, level: 440, str: 6335, dex: 194454, int: 6325, con: 1124565, lck: 8963, health: 1983732608, min: 1065, max: 1627, armor: 15987 },
  { pos: 42, id: 541, class: 1, level: 446, str: 257456, dex: 9017, int: 8978, con: 881293, lck: 5566, health: 1969689856, min: 667, max: 1530, armor: 32590 },
  { pos: 43, id: 542, class: 1, level: 452, str: 277848, dex: 9320, int: 9269, con: 876195, lck: 5737, health: 1984581632, min: 689, max: 1598, armor: 33710 },
  { pos: 44, id: 543, class: 2, level: 458, str: 6770, dex: 6821, int: 117082, con: 2161989, lck: 9618, health: 1984705920, min: 1433, max: 3824, armor: 4684 },
  { pos: 45, id: 544, class: 1, level: 464, str: 306061, dex: 9684, int: 9645, con: 857237, lck: 5949, health: 1993075968, min: 714, max: 1673, armor: 34970 },
  { pos: 46, id: 545, class: 1, level: 470, str: 324812, dex: 9851, int: 9800, con: 837957, lck: 6040, health: 1973388672, min: 727, max: 1711, armor: 35600 },
  { pos: 47, id: 546, class: 1, level: 476, str: 428590, dex: 11324, int: 11285, con: 836890, lck: 6843, health: 1995982592, min: 830, max: 2020, armor: 40750 },
  { pos: 48, id: 547, class: 2, level: 482, str: 8194, dex: 8233, int: 180341, con: 2063367, lck: 11654, health: 1993212544, min: 1719, max: 4826, armor: 5400 },
  { pos: 49, id: 548, class: 3, level: 488, str: 8415, dex: 377976, int: 8353, con: 1019948, lck: 11865, health: 1995018240, min: 1476, max: 2244, armor: 21125 },
  { pos: 50, id: 549, class: 3, level: 500, str: 8694, dex: 416343, int: 8696, con: 995868, lck: 12264, health: 1995719424, min: 1536, max: 2334, armor: 21875 }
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
