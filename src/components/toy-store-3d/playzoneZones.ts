import { getBengaliProductDetails } from '../toy-world/bengaliToyData';

export interface PlayzoneDef {
  id: number;
  name: string;
  colorHex: number;
  colorCss: string;
}

export const PLAYZONES: PlayzoneDef[] = [
  { id: 0, name: 'শেখার জোন', colorHex: 0x2fa4e7, colorCss: '#1f86c4' },
  { id: 1, name: 'ধাঁধা জোন', colorHex: 0x7b4bc4, colorCss: '#7b4bc4' },
  { id: 2, name: 'ছুটোছুটি জোন', colorHex: 0xf58a1f, colorCss: '#c8620a' },
  { id: 3, name: 'গান ও আঁকা জোন', colorHex: 0xe8505b, colorCss: '#d03a46' },
];

export interface PlayzoneProduct {
  product: any;
  index: number;
  zoneId: number;
  name: string;
  price: number;
  image: string;
  tags: [string, string];
}

export function getProductImage(prod: any): string {
  return (
    prod?.featuredImage ||
    prod?.images?.main ||
    (Array.isArray(prod?.images) ? prod.images[0]?.url : '') ||
    '/items/busy-cube.jfif'
  );
}

export function getSkillTags(prod: any, bData: any): [string, string] {
  const text = `${bData?.bName || ''} ${bData?.bSubtitle || ''} ${(bData?.features || []).join(' ')} ${prod?.name || ''}`.toLowerCase();
  const matched: string[] = [];

  const rules: { test: RegExp; label: string }[] = [
    { test: /ভাষা|শব্দ|অক্ষর|উচ্চারণ|বর্ণ|alphabet|word|flash|talking|spell|book/, label: 'ভাষা শেখা' },
    { test: /সংখ্যা|গণনা|গণিত|অংক|number|count|math|10 in 1/, label: 'সংখ্যা শেখা' },
    { test: /গান|মিউজিক|ক্যাকটাস|dancing|cactus|music|sound/, label: 'গান' },
    { test: /আঁকা|ড্রয়িং|রাইটিং|ট্যাবলেট|led|draw|paint|writing|slate/, label: 'আঁকা' },
    { test: /ভারসাম্য|সাইকেল|balance|cycle|bike/, label: 'ভারসাম্য' },
    { test: /পাঞ্চিং|ডার্ট|নিশানা|punch|dart|ball|sport|track|truck|slide/, label: 'মজা' },
    { test: /রঙ|রং|কালার|color|rainbow|fish/, label: 'রঙ চেনা' },
    { test: /কল্পনা|সৃজনশীল|ব্লক|build|arch|camera|vegetable|cutter|magnetic/, label: 'কল্পনাশক্তি' },
    { test: /মনোযোগ|একাগ্রতা|ফোকাস|ধৈর্য|ধাঁধা|maze|cube|memory|logic|puzzle/, label: 'মনোযোগ' },
    { test: /আঙুল|হাত|মোটর|গ্রিপ|জিপার|বোতাম|pin|stick|busy|lacing|fishing/, label: 'হাতের দক্ষতা' },
  ];

  for (const r of rules) {
    if (r.test.test(text) && !matched.includes(r.label)) {
      matched.push(r.label);
      if (matched.length === 2) break;
    }
  }

  const defaults = ['বুদ্ধির বিকাশ', 'মনোযোগ', 'হাতের দক্ষতা'];
  for (const d of defaults) {
    if (matched.length >= 2) break;
    if (!matched.includes(d)) matched.push(d);
  }
  return [matched[0], matched[1]];
}

function classifyZone(prod: any, bData: any, fallbackIndex: number): number {
  const text = `${bData?.bName || ''} ${bData?.bSubtitle || ''} ${prod?.name || ''}`.toLowerCase();

  if (/গান|ক্যাকটাস|dancing|cactus|ড্রয়িং|drawing|led|ট্যাবলেট|tablet|আঁকা|রাইটিং|writing|ডাক|duck|slide|track/.test(text)) {
    return 3;
  }
  if (/সাইকেল|cycle|balance bike|পাঞ্চিং|punch|ডার্ট|dart|স্পিনিং|spinning|বল|ball|খেলার|sports/.test(text)) {
    return 2;
  }
  if (/কিউব|cube|ধাঁধা|পাজল|puzzle|logic|লজিক|memory|মেমোরি|ফিশিং|fishing|lacing|chess|ট্রেন|train|maze|মেজ|ব্লক|block|magnetic|ম্যাগনেটিক/.test(text)) {
    return 1;
  }
  if (/alphabet|বর্ণ|word|spell|flash|ফ্ল্যাশ|book|বই|math|ম্যাথ|সংখ্যা|গণনা|count|number|arithmetic|শিক্ষা|board|pin|পিন|gyan|জ্ঞান/.test(text)) {
    return 0;
  }
  return fallbackIndex % 4;
}

export function assignProductsToPlayzones(products: any[]): PlayzoneProduct[] {
  const counts = [0, 0, 0, 0];
  const mapped: PlayzoneProduct[] = [];

  products.forEach((prod, index) => {
    const bData = getBengaliProductDetails(prod);
    let zoneId = classifyZone(prod, bData, index);

    // Keep all 4 islands balanced when there are many products
    const minCount = Math.min(...counts);
    if (counts[zoneId] - minCount >= 3) {
      zoneId = counts.indexOf(minCount);
    }
    counts[zoneId]++;

    mapped.push({
      product: prod,
      index,
      zoneId,
      name: bData.bName || prod?.name || 'GrowKins খেলনা',
      price: Number(prod?.price) || 0,
      image: getProductImage(prod),
      tags: getSkillTags(prod, bData),
    });
  });

  return mapped;
}
