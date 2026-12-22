export type SceneMood = 'studio' | 'sunset' | 'night';

export interface GenerationAccent {
  name: string;
  primary: string;
  vivid: string;
  emissive: string;
  softBg: string;
  medallionBg: string;
  medallionInk: string;
}

/**
 * Noble brushed brass / champagne gold reserved for Ego, active selection,
 * hovered cards, golden branch energy pulses, and kinship highlight paths.
 * Zero bright turquoise/cyan anywhere in the highlight system.
 */
export const ACTIVE_GOLD_ACCENT: GenerationAccent = {
  name: 'Szampańskie Złoto',
  primary: '#B89047',
  vivid: '#E5C17B',
  emissive: '#D99B38',
  softBg: '#F7EFE0',
  medallionBg: '#2C221E',
  medallionInk: '#F6EFE2',
};

export const EGO_ACCENT: GenerationAccent = {
  name: 'Szczotkowany Mosiądz',
  primary: '#B89047',
  vivid: '#C9A462',
  emissive: '#D99B38',
  softBg: '#F6ECDA',
  medallionBg: '#2C221E',
  medallionInk: '#F7F1E6',
};

export const GENERATION_ACCENTS: GenerationAccent[] = [
  {
    name: 'Głęboki Cyprys',
    primary: '#183A32',
    vivid: '#244F43',
    emissive: '#C9A462',
    softBg: '#E6ECE8',
    medallionBg: '#183A32',
    medallionInk: '#F4EFE6',
  },
  {
    name: 'Oliwkowa Zieleń',
    primary: '#1D443A',
    vivid: '#2A594C',
    emissive: '#C9A462',
    softBg: '#E5EDE8',
    medallionBg: '#1D443A',
    medallionInk: '#F4EFE6',
  },
  {
    name: 'Szmaragd Muzeum',
    primary: '#214D41',
    vivid: '#2F6254',
    emissive: '#C9A462',
    softBg: '#E4ECE9',
    medallionBg: '#214D41',
    medallionInk: '#F4EFE6',
  },
  {
    name: 'Botaniczny Liść',
    primary: '#244F43',
    vivid: '#34695A',
    emissive: '#C9A462',
    softBg: '#E6EEEA',
    medallionBg: '#244F43',
    medallionInk: '#F4EFE6',
  },
];

export function getAccentForPerson(
  generation: number,
  isEgo: boolean
): GenerationAccent {
  if (isEgo) return EGO_ACCENT;
  return GENERATION_ACCENTS[Math.abs(generation) % GENERATION_ACCENTS.length];
}

export interface MoodThemeConfig {
  label: string;
  bgHex: string;
  zenithHex: string;
  horizonHex: string;
  nadirHex: string;
  fogDensity: number;
  floorHex: string;
  plinthHex: string;
  plinthTopHex: string;
  rockHex: string;
  ringHex: string;
  trunkHex: string;
  branchHex: string;
  ambientColor: string;
  ambientIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunPosition: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  rimColor: string;
  rimIntensity: number;
  bounceColor: string;
  bounceIntensity: number;
  exposure: number;
  bloomIntensity: number;
  vignetteDarkness: number;
  contactShadowColor: string;
  contactShadowOpacity: number;
  particleColor: string;
  leafColors: [string, string, string];
  isDark: boolean;
}

export const MOOD_THEMES: Record<SceneMood, MoodThemeConfig> = {
  studio: {
    label: 'Poranne Studio',
    bgHex: '#F1EAE0',
    zenithHex: '#FAF5EC',
    horizonHex: '#EDE4D6',
    nadirHex: '#D8CCBA',
    fogDensity: 0.0058,
    floorHex: '#EAE1D2',
    plinthHex: '#ECE3D5',
    plinthTopHex: '#E0D4BF',
    rockHex: '#8E7F6E',
    ringHex: '#CFA45A',
    trunkHex: '#9A7C5E',
    branchHex: '#7A6048',
    ambientColor: '#FFF9EF',
    ambientIntensity: 0.22,
    hemiSky: '#FCF7EF',
    hemiGround: '#B6A690',
    hemiIntensity: 0.38,
    sunPosition: [16, 28, 14],
    sunColor: '#FFF2DA',
    sunIntensity: 1.85,
    rimColor: '#E5C17B',
    rimIntensity: 0.72,
    bounceColor: '#EDE1CA',
    bounceIntensity: 0.42,
    exposure: 0.98,
    bloomIntensity: 0.16,
    vignetteDarkness: 0.22,
    contactShadowColor: '#261D17',
    contactShadowOpacity: 0.40,
    particleColor: '#D4AC63',
    leafColors: ['#1E432F', '#35623E', '#C9A462'],
    isDark: false,
  },
  sunset: {
    label: 'Złota Godzina',
    bgHex: '#E8D2B7',
    zenithHex: '#C99F79',
    horizonHex: '#EED6B8',
    nadirHex: '#B28862',
    fogDensity: 0.0072,
    floorHex: '#E0C3A0',
    plinthHex: '#E2C8A9',
    plinthTopHex: '#D2B38D',
    rockHex: '#755A44',
    ringHex: '#D8AF63',
    trunkHex: '#8B6D50',
    branchHex: '#6F543D',
    ambientColor: '#FFE5C7',
    ambientIntensity: 0.20,
    hemiSky: '#FFE8CB',
    hemiGround: '#8B684A',
    hemiIntensity: 0.34,
    sunPosition: [24, 15, 14],
    sunColor: '#FFB66F',
    sunIntensity: 2.15,
    rimColor: '#E5C17B',
    rimIntensity: 1.05,
    bounceColor: '#DFB17E',
    bounceIntensity: 0.40,
    exposure: 0.96,
    bloomIntensity: 0.28,
    vignetteDarkness: 0.28,
    contactShadowColor: '#24160E',
    contactShadowOpacity: 0.52,
    particleColor: '#E5C17B',
    leafColors: ['#214530', '#585229', '#E5C17B'],
    isDark: false,
  },
  night: {
    label: 'Nocny Ogród',
    bgHex: '#0F141B',
    zenithHex: '#090D13',
    horizonHex: '#151D27',
    nadirHex: '#070A0F',
    fogDensity: 0.0085,
    floorHex: '#11161E',
    plinthHex: '#212936',
    plinthTopHex: '#2A3342',
    rockHex: '#222832',
    ringHex: '#C9A462',
    trunkHex: '#4E3D30',
    branchHex: '#3E3127',
    ambientColor: '#C9BFA9',
    ambientIntensity: 0.20,
    hemiSky: '#3A4352',
    hemiGround: '#0D1016',
    hemiIntensity: 0.34,
    sunPosition: [14, 24, 14],
    sunColor: '#E8DEC8',
    sunIntensity: 1.38,
    rimColor: '#E5C17B',
    rimIntensity: 1.55,
    bounceColor: '#2A231B',
    bounceIntensity: 0.38,
    exposure: 1.08,
    bloomIntensity: 0.58,
    vignetteDarkness: 0.42,
    contactShadowColor: '#030508',
    contactShadowOpacity: 0.72,
    particleColor: '#E5C17B',
    leafColors: ['#183B2C', '#24523A', '#E5C17B'],
    isDark: true,
  },
};
