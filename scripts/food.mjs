// The food stalls, numbered and named as on the festival's printed 2026/27 precinct map:
// https://woodfordfolkfestival.com/info/maps/
//
// Points are the middle of each stall's tent, in pixels on that map at 1414 wide, placed by eye.
// Stalls without a point are out in the camping areas, off the precinct map.
// Tucker Box was found on site at the Tinlids entrance. The printed map has it further in, at [1148, 1681].
export const shops = [
  // Printed as 1 and 2, on either side of the one domed building.
  [2, 'Lake Gkula Cafe and General Store', [1072, 1850], 'General Store Espresso, number 1, is here too.'],
  [3, 'Tucker Box', [1110, 1772], 'At the entrance to Tinlids, the kids’ area, opposite the General Store.'],
  [4, 'Acai Avenue', [1065, 1745]], [5, 'Fresh Juice Slushies', [1067, 1728]], [6, 'Hakoora Foods', [1066, 1710]],
  [7, 'Thai Marquee', [1064, 1692]], [8, 'Loose Leaf Teahouse', [973, 1639]], [9, 'Pipi Cucu', [967, 1338]],
  [10, 'Ibu Bali Vegan', [955, 1316]], [11, 'Moon Dreams', [955, 1290]], [12, 'The Chippery Poutine & Burger Bar', [975, 1279]],
  [13, 'The Funguys Mushroom Kitchen', [1000, 1302]], [14, 'Come On Mate! Gourmet Japanese', [1017, 1325]], [15, 'Xolo Mexican Street Food', [1013, 1240]],
  [16, 'Pizza Loca', [923, 1168]], [17, 'Chillato', [825, 1027]], [18, 'Yum Cha', [809, 1002]],
  [19, 'Jerry’s Pizza', [784, 962]], [20, 'RAIJIN Japanese', [819, 862]], [21, 'Matcha by Raijin', [843, 856]],
  [22, 'Oh Waffles!', [649, 729]], [23, 'Cheeky Fox Lemonade', [669, 727]], [24, 'Brazilian Tapioca', [690, 725]],
  [25, 'Wholefoods Kitchen', [710, 722]], [26, 'Polkadot Polish Street Food', [731, 720]], [27, 'Turkish Gozleme', [753, 714]],
  [28, 'Tiki Bowl', [772, 707]], [29, 'Get Loaded', [795, 693]], [30, 'Kava 4 U2', [816, 681]],
  [31, 'Byron Bay Organic Doughnuts', [861, 685]], [32, 'Brazzo Boys', [962, 375]], [33, 'The Fresco Shack', [997, 467]],
  [34, 'Govindas', [1005, 506]], [35, 'Di Piu Tiramisu', [1022, 548]], [36, 'Crepes de France', [1030, 567]],
  [37, 'Goodies', [1025, 587]], [38, 'Uprising Bakery', [1077, 572]], [39, 'Mr. Pulled Slow Cooked Meats', [1051, 712]],
  [40, 'Gaia Organic', [1032, 781]], [41, 'Homemade Dumplings', [1003, 789]], [42, 'German Sausages', [982, 810]],
  [43, 'Pasta Bar', [962, 831]], [44, 'Pink Lotus', [927, 852]], [45, 'Chai', [1003, 946]],
  [46, 'The Gypsy Grind Artisan Coffee', [1073, 1063]], [47, 'Hierba Santa Organic', [1115, 1117]],
  // The camping maps have no 48. They do show a stall numbered 59, by the Season Camping shuttle stop, which may be it.
  [48, 'Greenfeast', null, 'In the camping areas. The festival’s maps don’t show where.'],
  [49, 'Molly’s Cafe', null, 'In Season Camping, on Penny Lane.'],
  [50, 'Bloody Good Food Company', null, 'In Overnight Camping, near the Prairies Happy Campers’ Office.'],
];

// Places people have told us about that we can't match to a number on the printed map. Their `no` only links them to a menu.
export const unlisted = [
  [101, 'Falafel van', null, 'A little van near Lake Gkula Cafe. We don’t know its real name or exact spot yet.'],
];
