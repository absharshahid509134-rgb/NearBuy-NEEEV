/**
 * Master catalogue — transcribed VERBATIM from the owner's uploaded list
 * (151 products, 10 main categories). Every product name, main category,
 * subcategory and Qikink product code below is exactly as supplied.
 * Codes shown as "—" in the upload are null here: never invented.
 *
 * Known supplied-data anomaly (flagged by validateMasterCatalogue, preserved
 * as-is, NOT corrected): S.No 151 "Unisex Dog T-Shirts" arrived with the
 * single-character code "w" — almost certainly truncated in the upload.
 * It is kept verbatim and listed in the import error/warning report for the
 * owner to confirm. No price, description, image, size/colour or
 * availability data was supplied, so none is generated anywhere.
 */

export interface MasterProduct {
  sno: number;
  mainCategory: string;
  subCategory: string;
  name: string;
  /** Qikink product code exactly as supplied, or null when "—". */
  qikinkCode: string | null;
}

const MEN = 'APPAREL — MEN & UNISEX';
const WOMEN = 'APPAREL — WOMEN';
const KIDS = 'KIDS WEAR';
const HEADWEAR = 'HEADWEAR & SCARVES';
const BAGS = 'BAGS & TOTES';
const ACCESSORIES_TECH = 'ACCESSORIES & TECH';
const DRINKWARE = 'DRINKWARE';
const HOME = 'HOME & LIVING';
const STATIONERY = 'STATIONERY & PAPER GOODS';
const PETS = 'PET WEAR & ACCESSORIES';

type Row = [number, string, string | null]; // sno, name, code

const GROUPS: { main: string; sub: string; rows: Row[] }[] = [
  {
    main: MEN, sub: 'Everyday & Core T-Shirts',
    rows: [
      [1, 'Unisex Dry Fit T-Shirt', 'UD15'],
      [2, 'Unisex Jersey T-Shirt', 'US02'],
      [3, 'Unisex Basic T-Shirt PC', 'UB73'],
      [4, 'Unisex Oversized Jersey T-Shirt', 'UJ35'],
      [5, 'Male Standard Crew T-Shirt', 'US21'],
      [6, 'Male Classic Crew T-Shirt', null],
      [7, 'Male Sleeveless T-Shirt', 'MS36'],
      [8, 'Male V Neck T-Shirt', 'UV34'],
      [9, 'Unisex Ringer T-Shirt', 'UR39'],
      [10, 'Unisex Oversized Standard T-Shirt', 'US22'],
      [11, 'Male Full Sleeve T-Shirt', null],
      [12, 'Unisex Cotton Stretch T-Shirt', 'UC48'],
      [13, 'Unisex Oversized Classic T-Shirt', 'UC22'],
      [14, 'Male Raglan T-Shirt', 'UR37'],
      [15, 'Unisex Oversized Raglan', 'UR50'],
      [16, 'Male Polo', 'MP25'],
      [17, 'Unisex TriLayer Terry Oversized Tee', 'UT27'],
      [18, 'Unisex Supima T-Shirt', 'UC23'],
      [19, 'Unisex Oversized Shirt', 'UC28'],
      [20, 'Unisex Tie Dye Oversized T-Shirt', 'UT58'],
      [21, 'Unisex Acid Wash Oversized Tee', 'UC61'],
    ],
  },
  {
    main: MEN, sub: 'Hoodies, Sweatshirts & Jackets',
    rows: [
      [22, 'Unisex TriLayer Comfort Sweatshirt', 'UH26'],
      [23, 'Unisex AOP Sweatshirt', 'UA26'],
      [24, 'Unisex TriLayer Comfort Pullover Hoodie', 'UH83'],
      [25, 'Unisex TriLayer Comfort Hoodie', null],
      [26, 'Unisex TriLayer Comfort Oversized Sweatshirt', 'UH35'],
      [27, 'Unisex TriLayer Varsity Jacket', 'UJ31'],
      [28, 'Unisex TriLayer Comfort Oversized Hoodie', 'UH32'],
      [29, 'Unisex AOP Bomber Jacket', 'UA30'],
      [30, 'Unisex TriLayer Comfort Acid Wash Hoodie', 'UH62'],
      [31, 'Unisex TriLayer Zip Hoodie', 'UH38'],
    ],
  },
  {
    main: MEN, sub: 'All-Over Print (AOP) Tops',
    rows: [
      [32, 'Unisex AOP Oversized Tee', 'UA22'],
      [33, 'Unisex AOP Sports T-Shirt', 'UA51'],
      [34, 'Male AOP Sleeveless Tee', 'MA29'],
      [35, 'Male AOP T-Shirt', 'UA21'],
      [36, 'Male Bike Rider T-Shirt', 'MA39'],
      [37, 'Male AOP Full Sleeve Tee', 'MA27'],
    ],
  },
  {
    main: MEN, sub: 'Bottom Wear',
    rows: [
      [38, 'Unisex AOP Sports Shorts', 'UA52'],
      [39, 'Unisex Tie Dye Shorts', 'UT68'],
      [40, 'Unisex AOP Shorts', 'MA45'],
      [41, 'Unisex TriLayer Comfort Joggers', 'UJ29'],
      [42, 'Unisex TriLayer Comfort Sweatpants', 'US52'],
    ],
  },
  {
    main: WOMEN, sub: 'Tops, Tees & Crop Tops',
    rows: [
      [43, 'Female AOP Tube Top', 'FT12'],
      [44, 'Female Crop Tank', 'FC40'],
      [45, 'Female Baby Tee', 'FT47'],
      [46, 'Female Crop Top', 'FC39'],
      [47, 'Female Classic Crew T-Shirt', null],
      [48, 'Womens Tank Top', 'FT37'],
      [49, 'Womens AOP Crop Tank', 'FA33'],
      [50, 'Female Sports Crop Top', 'FC34'],
      [51, 'Womens AOP Crop Top', 'FA32'],
      [52, 'Womens AOP T-Shirt', 'FA21'],
      [53, 'Womens Tank Top (AOP)', 'FA37'],
      [54, 'Female AOP Full Sleeve Crop Top', 'FC38'],
    ],
  },
  {
    main: WOMEN, sub: 'Dresses, Skirts & Kaftans',
    rows: [
      [55, 'Female Mini Skirt', 'FS59'],
      [56, 'Female Maternity Dress', 'FM44'],
      [57, 'Female T-Shirt Dress', 'FC43'],
      [58, 'Female AOP Pencil Skirt', 'FS58'],
      [59, 'Female AOP Bodycon Dress', 'FD74'],
      [60, 'Female AOP T-Shirt Dress', 'FA35'],
      [61, 'Female Kaftan', 'FK87'],
      [62, 'Female AOP A-Line Dress', 'FD16'],
    ],
  },
  {
    main: WOMEN, sub: 'Activewear & Winter Wear',
    rows: [
      [63, 'Female TriLayer Cropped Hoodie', 'FC32'],
      [64, 'Female AOP Gym Legging', 'FA41'],
      [65, 'Female AOP Sports Bra', 'FA50'],
      [66, 'Womens AOP Bomber Jacket', 'FA30'],
    ],
  },
  {
    main: KIDS, sub: 'T-Shirts & Rompers',
    rows: [
      [67, 'Girl Classic Crew T-Shirt', null],
      [68, 'Kids Rompers', 'KR23'],
      [69, 'Boy Classic Crew T-Shirt', null],
      [70, 'Kids AOP T-Shirt', 'KA71'],
      [71, 'Kids AOP Sports T-Shirt', 'KA51'],
    ],
  },
  {
    main: KIDS, sub: 'Bottoms',
    rows: [[72, 'Kids AOP Sports Shorts', 'KA52']],
  },
  {
    main: KIDS, sub: 'Hoodies, Sweatshirts & Jackets',
    rows: [
      [73, 'Kids TriLayer Comfort Hoodie', null],
      [74, 'Kids AOP Bomber Jacket', 'KA30'],
      [75, 'Kids AOP Sweatshirt', 'KA35'],
    ],
  },
  {
    main: HEADWEAR, sub: 'Caps & Hats',
    rows: [
      [76, 'Unisex Classic Baseball Cap', 'BC33'],
      [77, 'Unisex Classic Snapback Cap', 'SB30'],
      [78, 'Unisex Classic Trucker Cap', 'TC55'],
      [79, 'Unisex Baseball Ottoman Cap', 'BC50'],
      [80, 'Unisex Classic Bucket Hat', 'BH35'],
      [81, 'Unisex Sports Cap', 'SP45'],
    ],
  },
  {
    main: HEADWEAR, sub: 'Winter & Face Coverage',
    rows: [
      [82, 'AOP Scarf', null],
      [83, 'Face Bandana', null],
      [84, 'Male Balaclava', null],
      [85, 'Beanie', 'UB08'],
      [86, 'AOP Stole', null],
    ],
  },
  {
    main: BAGS, sub: 'Tote Bags',
    rows: [
      [87, 'Unisex Tote Bag Non-Zipper', null],
      [88, 'Unisex Tote Bag Zipper', null],
      [89, 'Unisex AOP Tote Bag Non-Zipper', null],
      [90, 'Unisex Everyday Large Tote Bag', null],
      [91, 'Unisex AOP Tote Bag Zipper', null],
      [92, 'Unisex AOP Large Tote Bag', null],
    ],
  },
  {
    main: BAGS, sub: 'Drawstring Bags',
    rows: [
      [93, 'Unisex Drawstring Bag', null],
      [94, 'Unisex AOP Drawstring Bag', null],
    ],
  },
  {
    main: ACCESSORIES_TECH, sub: 'Phone & Tech Accessories',
    rows: [
      [95, 'Mouse Pad', null],
      [96, 'Phone Grip', null],
      [97, 'iPhone Glass Case', null],
      [98, 'Gaming Pad', null],
      [99, 'Hard Clear Case', null],
    ],
  },
  {
    main: ACCESSORIES_TECH, sub: 'Jewelry, Hair & Personal Wear',
    rows: [
      [100, "Unisex AOP Women's Scrunchies", null],
      [101, 'Female Bow Scrunchies', null],
      [102, 'Unisex Headband', null],
      [103, 'Temporary Tattoos', null],
      [104, 'Male Arm Sleeves', null],
      [105, 'Bar Pendant', 'UP11'],
      [106, 'Unisex Apron', null],
    ],
  },
  {
    main: ACCESSORIES_TECH, sub: 'Keychains, Badges & Everyday Carry',
    rows: [
      [107, 'Badge', null],
      [108, 'Black Badge', null],
      [109, 'Keychain', null],
      [110, 'Luggage Tag', null],
      [111, 'Embroidery Patches', null],
      [112, 'Dog Tag', null],
      [113, 'Metal Keychain', 'MK13'],
    ],
  },
  {
    main: DRINKWARE, sub: 'Mugs',
    rows: [
      [114, 'White Coffee Mug', null],
      [115, 'Color Coffee Mug', null],
      [116, 'Black Coffee Mug', null],
      [117, 'Magic Coffee Mug', null],
      [118, 'White Enamel Mugs', null],
    ],
  },
  {
    main: DRINKWARE, sub: 'Bottles & Tumblers',
    rows: [
      [119, 'Steel Water Bottle', null],
      [120, 'Sipper Bottle', null],
      [121, 'Tumbler Bottle', null],
    ],
  },
  {
    main: HOME, sub: 'Wall Art & Decor',
    rows: [
      [122, 'Poster', null],
      [123, 'Christmas Ornaments', null],
      [124, 'Fridge Magnet', null],
      [125, 'Acrylic Display Stand', null],
      [126, 'Acrylic Poster', null],
      [127, 'Acrylic Photo Frame with Stand', 'AF22'],
      [128, 'Framed Poster', null],
      [129, 'Tapestry', null],
      [130, 'Canvas', null],
      [131, 'Metal Posters', null],
    ],
  },
  {
    main: HOME, sub: 'Tableware & Soft Furnishings',
    rows: [
      [132, 'Acrylic Coaster', null],
      [133, 'Coasters', null],
      [134, 'Placemat', null],
      [135, 'Cloth Napkin', null],
      [136, 'Tablerunner', null],
      [137, 'Unisex AOP Cushion Cover', null],
      [138, 'Unisex AOP Pillow Cover', null],
    ],
  },
  {
    main: HOME, sub: 'Games & Puzzles',
    rows: [
      [139, 'Jigsaw Puzzle', null],
      [140, 'MDF Wooden Puzzles', null],
    ],
  },
  {
    main: STATIONERY, sub: 'Notebooks & Planners',
    rows: [
      [141, 'NotePad', null],
      [142, 'Daily Planner', null],
      [143, 'Notebook', null],
      [144, 'Sketchbook', null],
    ],
  },
  {
    main: STATIONERY, sub: 'Stickers, Cards & Extras',
    rows: [
      [145, 'Stickers', null],
      [146, 'Postcards', null],
      [147, 'Greeting Cards', null],
      [148, 'Bookmark', null],
      [149, 'Personalised Pens', null],
    ],
  },
  {
    main: PETS, sub: 'Pet Wear & Accessories',
    rows: [
      [150, 'Pet Tags', null],
      // Supplied verbatim as "w" — flagged by validation, never corrected here.
      [151, 'Unisex Dog T-Shirts', 'w'],
    ],
  },
];

export const MASTER_CATALOGUE: MasterProduct[] = GROUPS.flatMap((g) =>
  g.rows.map(([sno, name, qikinkCode]) => ({
    sno,
    mainCategory: g.main,
    subCategory: g.sub,
    name,
    qikinkCode,
  })),
);

/** Storefront taxonomy slug for a master main category (keeps /men etc. working). */
export const STOREFRONT_SLUG_BY_MAIN_CATEGORY: Record<string, string> = {
  [MEN]: 'men',
  [WOMEN]: 'women',
  [KIDS]: 'kids',
  [HEADWEAR]: 'accessories',
  [BAGS]: 'accessories',
  [ACCESSORIES_TECH]: 'accessories',
  [DRINKWARE]: 'drinkware',
  [HOME]: 'home-living',
  [STATIONERY]: 'stationery',
  [PETS]: 'pets',
};

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Deterministic product slug from the supplied name. Collisions (same name
 * twice in the upload) are disambiguated with the source S.No — the name
 * itself is always preserved verbatim in `name`.
 */
export function masterProductSlug(product: MasterProduct, taken: Set<string>): string {
  const base = slugify(product.name) || `product-${product.sno}`;
  if (!taken.has(base)) {
    taken.add(base);
    return base;
  }
  const withSno = `${base}-${product.sno}`;
  taken.add(withSno);
  return withSno;
}

export interface MasterValidationReport {
  total: number;
  withCode: number;
  withoutCode: number;
  mainCategories: { name: string; slug: string; count: number }[];
  subCategoryCount: number;
  duplicateCodes: string[];
  duplicateNames: string[];
  errors: string[];
  warnings: string[];
}

const CODE_PATTERN = /^[A-Z]{2,3}\d{2}$/;

export function validateMasterCatalogue(products: MasterProduct[] = MASTER_CATALOGUE): MasterValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (products.length !== 151) errors.push(`Expected 151 products, found ${products.length}`);

  const snos = products.map((p) => p.sno).sort((a, b) => a - b);
  snos.forEach((sno, i) => {
    if (sno !== i + 1) errors.push(`S.No sequence broken at position ${i + 1}: found ${sno}`);
  });

  const codeCounts = new Map<string, number>();
  const nameCounts = new Map<string, number>();
  for (const p of products) {
    if (!p.name.trim()) errors.push(`S.No ${p.sno}: empty product name`);
    if (!p.mainCategory.trim()) errors.push(`S.No ${p.sno}: empty main category`);
    if (!p.subCategory.trim()) errors.push(`S.No ${p.sno}: empty subcategory`);
    nameCounts.set(p.name, (nameCounts.get(p.name) ?? 0) + 1);
    if (p.qikinkCode != null) {
      codeCounts.set(p.qikinkCode, (codeCounts.get(p.qikinkCode) ?? 0) + 1);
      if (!CODE_PATTERN.test(p.qikinkCode)) {
        warnings.push(
          `S.No ${p.sno} "${p.name}": supplied code "${p.qikinkCode}" does not match the usual ` +
          `code pattern (2–3 letters + 2 digits) — preserved verbatim; please confirm with the supplier list.`,
        );
      }
    }
  }

  const duplicateCodes = [...codeCounts.entries()].filter(([, n]) => n > 1).map(([c]) => c);
  const duplicateNames = [...nameCounts.entries()].filter(([, n]) => n > 1).map(([n]) => n);
  for (const c of duplicateCodes) errors.push(`Duplicate Qikink code in upload: ${c}`);
  for (const n of duplicateNames) errors.push(`Duplicate product name in upload: "${n}" (slugs will be disambiguated by S.No)`);

  const mainCategories = [...new Set(products.map((p) => p.mainCategory))].map((name) => ({
    name,
    slug: slugify(name),
    count: products.filter((p) => p.mainCategory === name).length,
  }));
  if (mainCategories.length !== 10) warnings.push(`Expected 10 main categories, found ${mainCategories.length}`);

  const subCategoryCount = new Set(products.map((p) => `${p.mainCategory}||${p.subCategory}`)).size;
  const withCode = products.filter((p) => p.qikinkCode != null).length;

  return {
    total: products.length,
    withCode,
    withoutCode: products.length - withCode,
    mainCategories,
    subCategoryCount,
    duplicateCodes,
    duplicateNames,
    errors,
    warnings,
  };
}

/** CSV export of the catalogue manifest (future import/export round-trip). */
export function masterCatalogueToCsv(products: MasterProduct[] = MASTER_CATALOGUE): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const taken = new Set<string>();
  const lines = ['s_no,main_category,sub_category,product_name,qikink_product_code,slug,status'];
  for (const p of products) {
    lines.push([
      String(p.sno), esc(p.mainCategory), esc(p.subCategory), esc(p.name),
      p.qikinkCode ?? '', masterProductSlug(p, taken), 'draft',
    ].join(','));
  }
  return lines.join('\n') + '\n';
}
