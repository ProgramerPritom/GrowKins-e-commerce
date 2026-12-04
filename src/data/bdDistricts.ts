export const INSIDE_DHAKA_DELIVERY_FEE = 70;
export const OUTSIDE_DHAKA_DELIVERY_FEE = 130;

/**
 * Complete list of all 64 districts of Bangladesh in Bengali.
 * Dhaka is placed first for fast selection, followed by other divisional cities and all remaining districts.
 */
export const BD_DISTRICTS: readonly string[] = [
  'ঢাকা',
  'চট্টগ্রাম',
  'গাজীপুর',
  'নারায়ণগঞ্জ',
  'কুমিল্লা',
  'সিলেট',
  'রাজশাহী',
  'খুলনা',
  'বরিশাল',
  'রংপুর',
  'ময়মনসিংহ',
  'বগুড়া',
  'ফেনী',
  'নোয়াখালী',
  'কক্সবাজার',
  'ব্রাহ্মণবাড়িয়া',
  'চাঁদপুর',
  'লক্ষ্মীপুর',
  'টাঙ্গাইল',
  'নরসিংদী',
  'মানিকগঞ্জ',
  'মুন্সীগঞ্জ',
  'ফরিদপুর',
  'গোপালগঞ্জ',
  'মাদারীপুর',
  'শরীয়তপুর',
  'রাজবাড়ী',
  'কিশোরগঞ্জ',
  'জামালপুর',
  'শেরপুর',
  'নেত্রকোণা',
  'যশোর',
  'সাতক্ষীরা',
  'বাগেরহাট',
  'কুষ্টিয়া',
  'ঝিনাইদহ',
  'মাগুরা',
  'নড়াইল',
  'চুয়াডাঙ্গা',
  'মেহেরপুর',
  'পাবনা',
  'সিরাজগঞ্জ',
  'নাটোর',
  'নওগাঁ',
  'চাঁপাইনবাবগঞ্জ',
  'জয়পুরহাট',
  'দিনাজপুর',
  'ঠাকুরগাঁও',
  'পঞ্চগড়',
  'নীলফামারী',
  'লালমনিরহাট',
  'কুড়িগ্রাম',
  'গাইবান্ধা',
  'হবিগঞ্জ',
  'মৌলভীবাজার',
  'সুনামগঞ্জ',
  'পটুয়াখালী',
  'ভোলা',
  'বরগুনা',
  'পিরোজপুর',
  'ঝালকাঠি',
  'রাঙ্গামাটি',
  'খাগড়াছড়ি',
  'বান্দরবান'
];

/**
 * Normalize Bengali Unicode characters (NFC + nukta combinations)
 * so variations like য় (\u09AF\u09BC vs \u09DF) or ড় (\u09A1\u09BC vs \u09DC) match identically.
 */
export const normalizeBengaliText = (text: string): string => {
  return (text || '')
    .trim()
    .normalize('NFC')
    .replace(/\u09AF\u09BC/g, '\u09DF')
    .replace(/\u09A1\u09BC/g, '\u09DC')
    .replace(/\u09A2\u09BC/g, '\u09DD');
};

export const findMatchingDistrict = (input: string): string | null => {
  const normalized = normalizeBengaliText(input).toLowerCase();
  if (!normalized) return null;
  return (
    BD_DISTRICTS.find(
      (d) => normalizeBengaliText(d).toLowerCase() === normalized
    ) || null
  );
};

export const isDhakaDistrict = (district: string): boolean => {
  const normalized = normalizeBengaliText(district).toLowerCase();
  return normalized === 'ঢাকা' || normalized === 'dhaka';
};

export const getDeliveryZoneForDistrict = (
  district: string
): 'inside-dhaka' | 'outside-dhaka' => {
  return isDhakaDistrict(district) ? 'inside-dhaka' : 'outside-dhaka';
};

export const getDeliveryFeeForZone = (
  zone: 'inside-dhaka' | 'outside-dhaka'
): number => {
  return zone === 'inside-dhaka'
    ? INSIDE_DHAKA_DELIVERY_FEE
    : OUTSIDE_DHAKA_DELIVERY_FEE;
};
