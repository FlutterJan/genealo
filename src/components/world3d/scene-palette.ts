export type SceneMood = 'studio' | 'sunset' | 'night';

export interface GenerationAccent {
  name: string;
  primary: string;
  vivid: string;
  softBg: string;
  medallionBg: string;
  medallionInk: string;
}

export const EGO_ACCENT: GenerationAccent = {
  name: 'Złoty Bursztyn',
  primary: '#B45309',
  vivid: '#F59E0B',
  softBg: '#FEF3C7',
  medallionBg: '#D97706',
  medallionInk: '#FFFBEB',
};

export const GENERATION_ACCENTS: GenerationAccent[] = [
  {
    name: 'Terakota Korzeni',
    primary: '#C2410C',
    vivid: '#EA580C',
    softBg: '#FFEDD5',
    medallionBg: '#C2410C',
    medallionInk: '#FFF7ED',
  },
  {
    name: 'Szmaragd Dziadków',
    primary: '#0F766E',
    vivid: '#14B8A6',
    softBg: '#CCFBF1',
    medallionBg: '#0F766E',
    medallionInk: '#F0FDFA',
  },
  {
    name: 'Królewskie Indygo',
    primary: '#4338CA',
    vivid: '#6366F1',
    softBg: '#E0E7FF',
    medallionBg: '#4338CA',
    medallionInk: '#EEF2FF',
  },
  {
    name: 'Koral Młodych',
    primary: '#BE123C',
    vivid: '#F43F5E',
    softBg: '#FFE4E6',
    medallionBg: '#BE123C',
    medallionInk: '#FFF1F2',
  },
];

export function getAccentForPerson(generation: number, isEgo: boolean): GenerationAccent {
  if (isEgo) return EGO_ACCENT;
  return GENERATION_ACCENTS[Math.abs(generation) % GENERATION_ACCENTS.length];
}

export interface MoodThemeConfig {
  label: string;
  bgHex: string;
  fogNear: number;
  fogFar: number;
  floorHex: string;
  plinthHex: string;
  plinthTopHex: string;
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
  contactShadowColor: string;
  contactShadowOpacity: number;
  particleColor: string;
  leafColors: [string, string, string];
  isDark: boolean;
}

export const MOOD_THEMES: Record<SceneMood, MoodThemeConfig> = {
  studio: {
    label: 'Poranne Studio',
    bgHex: '#EDE5D2',
    fogNear: 28,
    fogFar: 74,
    floorHex: '#E5DBC4',
    plinthHex: '#D8CCB0',
    plinthTopHex: '#CFC1A1',
    ringHex: '#A6977A',
    trunkHex: '#2E231C',
    branchHex: '#4A3A2E',
    ambientColor: '#FFF7E8',
    ambientIntensity: 0.42,
    hemiSky: '#FFFDF7',
    hemiGround: '#B8AA8E',
    hemiIntensity: 0.62,
    sunPosition: [16, 25, 17],
    sunColor: '#FFF5E0',
    sunIntensity: 2.35,
    rimColor: '#FDE68A',
    rimIntensity: 0.72,
    contactShadowColor: '#261E16',
    contactShadowOpacity: 0.56,
    particleColor: '#D97706',
    leafColors: ['#1B6B50', '#2A8A66', '#D49A2A'],
    isDark: false,
  },
  sunset: {
    label: 'Złota Godzina',
    bgHex: '#F0D9BC',
    fogNear: 25,
    fogFar: 68,
    floorHex: '#E6CAA8',
    plinthHex: '#D9B892',
    plinthTopHex: '#CCA87E',
    ringHex: '#9E7B56',
    trunkHex: '#291D17',
    branchHex: '#473227',
    ambientColor: '#FFE4C4',
    ambientIntensity: 0.38,
    hemiSky: '#FFE8C8',
    hemiGround: '#8C6D53',
    hemiIntensity: 0.58,
    sunPosition: [24, 13, 14],
    sunColor: '#FFAD5C',
    sunIntensity: 2.75,
    rimColor: '#F59E0B',
    rimIntensity: 1.05,
    contactShadowColor: '#291810',
    contactShadowOpacity: 0.64,
    particleColor: '#F59E0B',
    leafColors: ['#1F5E46', '#C26D1F', '#EAB308'],
    isDark: false,
  },
  night: {
    label: 'Nocny Ogród',
    bgHex: '#0F1722',
    fogNear: 24,
    fogFar: 66,
    floorHex: '#131D2B',
    plinthHex: '#1A2738',
    plinthTopHex: '#223247',
    ringHex: '#D97706',
    trunkHex: '#1E1A18',
    branchHex: '#332C28',
    ambientColor: '#93C5FD',
    ambientIntensity: 0.34,
    hemiSky: '#38BDF8',
    hemiGround: '#0F172A',
    hemiIntensity: 0.48,
    sunPosition: [14, 22, 16],
    sunColor: '#E0F2FE',
    sunIntensity: 1.45,
    rimColor: '#F59E0B',
    rimIntensity: 1.25,
    contactShadowColor: '#04070B',
    contactShadowOpacity: 0.75,
    particleColor: '#FBBF24',
    leafColors: ['#0D9488', '#10B981', '#F59E0B'],
    isDark: true,
  },
};
