/**
 * LIFESPHERE — UNIFIED EDITORIAL ARCHIVE DESIGN SYSTEM
 * Deep Espresso (#0C0705 / #18100B) + Warm Ivory (#F5EFE2 / #FBF7ED) + Antique Champagne Gold (#C4A068 / #9C7A47)
 */

export const LIFE_ATLAS_TOKENS = {
  colors: {
    warmCanvas: '#F5EFE2',
    white: '#FBF7ED',
    forestInk: '#18100B',
    deepForest: '#241912',
    forestElevated: '#2A1E16',

    electricLime: '#C4A068',
    livingTeal: '#2F5D46',
    intelligenceBlue: '#9C7A47',
    humanCoral: '#963B2D',
    financialViolet: '#9A6324',

    textOnLightPrimary: '#18100B',
    textOnLightMuted: '#6F5F4A',
    textOnDarkPrimary: '#FBF7ED',
    textOnDarkMuted: '#D8CBB2',
  },
  typography: {
    fontDisplay: "var(--font-serif-display), 'Cormorant Garamond', Georgia, serif",
    fontProse: "var(--font-serif-body), 'Lora', Georgia, serif",
    fontSans: "var(--font-manrope-var), 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif",
    fontMono: "var(--font-ibm-mono-var), 'IBM Plex Mono', monospace",
  },
  gradients: {
    walnutRadial: 'radial-gradient(circle at 50% 45%, #2c1c10 0%, #18100B 48%, #0f0a06 100%)',
    ivoryStage: 'linear-gradient(155deg, #FBF7ED 0%, #F5EFE2 62%, #EFE6D4 100%)',
    goldOrb: 'radial-gradient(circle at 35% 30%, #F3DDAE, #C4A068 48%, #6B4A1E)',
  },
  radii: {
    sm: '6px',
    md: '8px',
    lg: '12px',
    xl: '16px',
    pill: '9999px',
  },
} as const;

export const LIFEGRID_TOKENS = {
  colors: {
    bgDarkMain: '#0C0705',
    bgDarkSecondary: '#18100B',
    bgDarkElevated: '#241912',

    bgLightWarm: '#F5EFE2',
    bgLightCool: '#EFE6D4',
    bgLightPure: '#FBF7ED',

    textOnDarkPrimary: '#FBF7ED',
    textOnDarkSecondary: '#E6CB97',
    textOnDarkMuted: '#D8CBB2',

    textOnLightPrimary: '#18100B',
    textOnLightSecondary: '#4A3A2A',
    textOnLightMuted: '#6F5F4A',

    accentCyan: '#C4A068',
    accentTeal: '#2F5D46',
    accentIndigo: '#9C7A47',
    accentAmber: '#9A6324',
    accentLime: '#E6CB97',
    accentRose: '#963B2D',

    bgCanvas: '#F5EFE2',
    bgMidnight: '#18100B',
    bgSurface: '#241912',
    bgSurfaceElevated: '#2A1E16',
    bgWarmEditorial: '#F5EFE2',

    textPrimary: '#18100B',
    textSecondary: '#4A3A2A',
    textMuted: '#6F5F4A',
    textDarkHeading: '#18100B',
    textDarkBody: '#4A3A2A',

    electricBlue: '#9C7A47',
    electricBlueBright: '#C4A068',
    tealGlow: '#2F5D46',
    tealBright: '#3E7358',
    indigoAccent: '#9C7A47',
    amberAlert: '#9A6324',
    roseDanger: '#963B2D',
    emeraldSafe: '#2F5D46',

    borderSubtle: 'rgba(110, 82, 52, 0.14)',
    borderDefault: 'rgba(110, 82, 52, 0.24)',
    borderElectric: 'rgba(196, 160, 104, 0.42)',
    borderTeal: 'rgba(47, 93, 70, 0.35)',
    borderLightCard: 'rgba(110, 82, 52, 0.20)',
  },
  typography: {
    fontDisplay: LIFE_ATLAS_TOKENS.typography.fontDisplay,
    fontEditorial: LIFE_ATLAS_TOKENS.typography.fontDisplay,
    fontSans: LIFE_ATLAS_TOKENS.typography.fontSans,
    fontMono: LIFE_ATLAS_TOKENS.typography.fontMono,
  },
  radii: LIFE_ATLAS_TOKENS.radii,
  shadows: {
    cardDark: '0 24px 56px rgba(12, 7, 5, 0.45)',
    cardLight: '0 8px 24px rgba(24, 16, 11, 0.06)',
    electricHalo: '0 0 28px rgba(196, 160, 104, 0.22)',
    tealHalo: '0 0 28px rgba(47, 93, 70, 0.20)',
  },
} as const;

export type DataOriginType =
  | 'MEASURED'
  | 'DOCUMENT_EXTRACTED'
  | 'USER_ESTIMATE'
  | 'USER_ENTERED'
  | 'MODEL_DERIVED'
  | 'CALCULATED'
  | 'CALIBRATED'
  | 'SIMULATED';

export const PROVENANCE_STYLES: Record<
  string,
  { label: string; color: string; bg: string; border: string; lightColor?: string; lightBg?: string; lightBorder?: string }
> = {
  MEASURED: {
    label: 'Measured Sensor',
    color: '#E6CB97',
    bg: 'rgba(196, 160, 104, 0.16)',
    border: 'rgba(196, 160, 104, 0.40)',
    lightColor: '#18100B',
    lightBg: 'rgba(196, 160, 104, 0.22)',
    lightBorder: 'rgba(156, 122, 71, 0.36)',
  },
  DOCUMENT_EXTRACTED: {
    label: 'Bill Extracted',
    color: '#E6CB97',
    bg: 'rgba(196, 160, 104, 0.16)',
    border: 'rgba(196, 160, 104, 0.40)',
    lightColor: '#9C7A47',
    lightBg: 'rgba(196, 160, 104, 0.14)',
    lightBorder: 'rgba(156, 122, 71, 0.34)',
  },
  USER_ESTIMATE: {
    label: 'User Estimate',
    color: '#D8CBB2',
    bg: 'rgba(216, 203, 178, 0.14)',
    border: 'rgba(216, 203, 178, 0.34)',
    lightColor: '#6F5F4A',
    lightBg: '#EFE6D4',
    lightBorder: 'rgba(110, 82, 52, 0.28)',
  },
  USER_ENTERED: {
    label: 'User Entered',
    color: '#D8CBB2',
    bg: 'rgba(216, 203, 178, 0.14)',
    border: 'rgba(216, 203, 178, 0.34)',
    lightColor: '#6F5F4A',
    lightBg: '#EFE6D4',
    lightBorder: 'rgba(110, 82, 52, 0.28)',
  },
  MODEL_DERIVED: {
    label: 'Calibrated Twin',
    color: '#9DBFA9',
    bg: 'rgba(47, 93, 70, 0.25)',
    border: 'rgba(157, 191, 169, 0.40)',
    lightColor: '#2F5D46',
    lightBg: 'rgba(47, 93, 70, 0.12)',
    lightBorder: 'rgba(47, 93, 70, 0.32)',
  },
  CALCULATED: {
    label: 'Calculated',
    color: '#9DBFA9',
    bg: 'rgba(47, 93, 70, 0.25)',
    border: 'rgba(157, 191, 169, 0.40)',
    lightColor: '#2F5D46',
    lightBg: 'rgba(47, 93, 70, 0.12)',
    lightBorder: 'rgba(47, 93, 70, 0.32)',
  },
  CALIBRATED: {
    label: 'Calibrated Twin',
    color: '#9DBFA9',
    bg: 'rgba(47, 93, 70, 0.25)',
    border: 'rgba(157, 191, 169, 0.40)',
    lightColor: '#2F5D46',
    lightBg: 'rgba(47, 93, 70, 0.12)',
    lightBorder: 'rgba(47, 93, 70, 0.32)',
  },
  SIMULATED: {
    label: 'Simulated Scenario',
    color: '#E3B7A0',
    bg: 'rgba(150, 59, 45, 0.22)',
    border: 'rgba(227, 183, 160, 0.40)',
    lightColor: '#963B2D',
    lightBg: 'rgba(150, 59, 45, 0.10)',
    lightBorder: 'rgba(150, 59, 45, 0.32)',
  },
};
