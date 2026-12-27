import type { EnvironmentPresetId } from './types';

export interface EnvironmentPreset {
  id: EnvironmentPresetId;
  label: string;
  shortLabel: string;
  description: string;
  defaultTimeOfDay: number; // 0..24 hours
  // Sky dome colors (RGB 0..1)
  skyGroundHaze: string;
  skyHorizon: string;
  skyMid: string;
  skyUpper: string;
  skyZenith: string;
  skyCloudLit: string;
  skyCloudShadow: string;
  skySunHalo: string;
  skyStars: number; // 0..1
  // Sun / key light
  sunAzimuthDeg: number;
  sunElevationDeg: number;
  keyColor: string;
  keyIntensity: number;
  // Fill / hemisphere & rim
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColorWarm: string;
  rimColorCool: string;
  rimIntensity: number;
  // Fog & scene background
  fogColor: string;
  fogWarm: string;
  fogCool: string;
  fogDensity: number;
  // Atmospheric effects
  godRaysOpacity: number;
  lampStrength: number;
  puddleOpacity: number;
  dustOpacity: number;
  // Grading & post
  exposure: number;
  contrast: number;
  saturation: number;
  vignette: number;
  grain: number;
  bloomStrength: number;
  shadowTint: string;
  highlightTint: string;
  envIntensity: number;
  swatch: string;
}

export const ENVIRONMENT_PRESETS: EnvironmentPreset[] = [
  {
    id: 'golden_hour',
    label: 'Zlatá hodinka',
    shortLabel: 'Zlatá',
    description: 'Teplé podzimní odpolední slunce, modravé stíny a god-rays.',
    defaultTimeOfDay: 17.4,
    skyGroundHaze: '#735752',
    skyHorizon: '#faa357',
    skyMid: '#c78c80',
    skyUpper: '#4773b8',
    skyZenith: '#21407d',
    skyCloudLit: '#ffd18a',
    skyCloudShadow: '#807085',
    skySunHalo: '#ff9938',
    skyStars: 0.0,
    sunAzimuthDeg: 38,
    sunElevationDeg: 20,
    keyColor: '#ffd4a0',
    keyIntensity: 2.35,
    hemiSky: '#a6c6f0',
    hemiGround: '#5d4d42',
    hemiIntensity: 0.72,
    rimColorWarm: '#ffcc7a',
    rimColorCool: '#70b4ff',
    rimIntensity: 0.85,
    fogColor: '#cf956c',
    fogWarm: '#cf8e5e',
    fogCool: '#556480',
    fogDensity: 0.0085,
    godRaysOpacity: 0.036,
    lampStrength: 0.55,
    puddleOpacity: 0.44,
    dustOpacity: 0.68,
    exposure: 1.08,
    contrast: 1.06,
    saturation: 1.14,
    vignette: 0.16,
    grain: 0.0045,
    bloomStrength: 0.15,
    shadowTint: '#88acd8',
    highlightTint: '#ffe1b4',
    envIntensity: 0.92,
    swatch: 'linear-gradient(135deg, #21407d 0%, #c78c80 55%, #f2a22a 100%)',
  },
  {
    id: 'overcast',
    label: 'Zataženo',
    shortLabel: 'Zataž.',
    description: 'Měkké difuzní světlo bez ostrých stínů a chladná městská atmosféra.',
    defaultTimeOfDay: 13.5,
    skyGroundHaze: '#6b737b',
    skyHorizon: '#a4afb8',
    skyMid: '#8a97a2',
    skyUpper: '#667585',
    skyZenith: '#4c5966',
    skyCloudLit: '#c9d2d9',
    skyCloudShadow: '#5e6b78',
    skySunHalo: '#c8d2dc',
    skyStars: 0.0,
    sunAzimuthDeg: 22,
    sunElevationDeg: 46,
    keyColor: '#dce6f0',
    keyIntensity: 1.25,
    hemiSky: '#b7c7d6',
    hemiGround: '#545b61',
    hemiIntensity: 1.02,
    rimColorWarm: '#d6e2ec',
    rimColorCool: '#8aa4c2',
    rimIntensity: 0.42,
    fogColor: '#98a4ad',
    fogWarm: '#a6b2bc',
    fogCool: '#6d7b89',
    fogDensity: 0.013,
    godRaysOpacity: 0.0,
    lampStrength: 0.35,
    puddleOpacity: 0.62,
    dustOpacity: 0.15,
    exposure: 1.02,
    contrast: 1.02,
    saturation: 0.88,
    vignette: 0.14,
    grain: 0.0055,
    bloomStrength: 0.09,
    shadowTint: '#7a8ea3',
    highlightTint: '#e8eff5',
    envIntensity: 0.86,
    swatch: 'linear-gradient(135deg, #4c5966 0%, #8a97a2 55%, #c9d2d9 100%)',
  },
  {
    id: 'neon_night',
    label: 'Neonová noc',
    shortLabel: 'Noc',
    description: 'Noční sídliště s teplými lampami, jemným neonovým rim světlem a hvězdami.',
    defaultTimeOfDay: 22.8,
    skyGroundHaze: '#1a1a28',
    skyHorizon: '#2a2240',
    skyMid: '#191a33',
    skyUpper: '#0e1326',
    skyZenith: '#070a14',
    skyCloudLit: '#4e3c6b',
    skyCloudShadow: '#151829',
    skySunHalo: '#e86842',
    skyStars: 0.92,
    sunAzimuthDeg: -140,
    sunElevationDeg: 28,
    keyColor: '#8aaeff',
    keyIntensity: 1.05,
    hemiSky: '#3b4f85',
    hemiGround: '#241e28',
    hemiIntensity: 0.56,
    rimColorWarm: '#ff7d52',
    rimColorCool: '#55d6ff',
    rimIntensity: 1.15,
    fogColor: '#1b1d30',
    fogWarm: '#3d2838',
    fogCool: '#141a33',
    fogDensity: 0.014,
    godRaysOpacity: 0.0,
    lampStrength: 1.35,
    puddleOpacity: 0.8,
    dustOpacity: 0.42,
    exposure: 1.18,
    contrast: 1.12,
    saturation: 1.22,
    vignette: 0.24,
    grain: 0.007,
    bloomStrength: 0.26,
    shadowTint: '#55689e',
    highlightTint: '#ffc7a3',
    envIntensity: 0.62,
    swatch: 'linear-gradient(135deg, #070a14 0%, #2a2240 50%, #dc4b38 100%)',
  },
  {
    id: 'studio_softbox',
    label: 'Studio softbox',
    shortLabel: 'Studio',
    description: 'Neutrální prezentační světlo s čistým tříbodovým kontrastem pro animace.',
    defaultTimeOfDay: 11.0,
    skyGroundHaze: '#2b2926',
    skyHorizon: '#46433e',
    skyMid: '#373430',
    skyUpper: '#262421',
    skyZenith: '#1b1917',
    skyCloudLit: '#524e48',
    skyCloudShadow: '#2a2825',
    skySunHalo: '#ede6d8',
    skyStars: 0.0,
    sunAzimuthDeg: 48,
    sunElevationDeg: 38,
    keyColor: '#fff5e6',
    keyIntensity: 2.15,
    hemiSky: '#c7d3e0',
    hemiGround: '#3d3933',
    hemiIntensity: 0.88,
    rimColorWarm: '#ffe6bd',
    rimColorCool: '#a4c8f0',
    rimIntensity: 0.95,
    fogColor: '#36332f',
    fogWarm: '#47433c',
    fogCool: '#2c2d30',
    fogDensity: 0.005,
    godRaysOpacity: 0.0,
    lampStrength: 0.2,
    puddleOpacity: 0.22,
    dustOpacity: 0.08,
    exposure: 1.04,
    contrast: 1.05,
    saturation: 0.98,
    vignette: 0.12,
    grain: 0.003,
    bloomStrength: 0.08,
    shadowTint: '#8e96a1',
    highlightTint: '#fff3df',
    envIntensity: 1.05,
    swatch: 'linear-gradient(135deg, #1b1917 0%, #46433e 55%, #eee8dc 100%)',
  },
  {
    id: 'midday_desert',
    label: 'Polední poušť',
    shortLabel: 'Poušť',
    description: 'Prudké polední slunce, teplý pískový bounce a ostrý kontrast oblohy.',
    defaultTimeOfDay: 12.6,
    skyGroundHaze: '#c49d74',
    skyHorizon: '#f0cfa0',
    skyMid: '#c9c2b2',
    skyUpper: '#4b86c4',
    skyZenith: '#1e5899',
    skyCloudLit: '#fff4df',
    skyCloudShadow: '#9e8e7a',
    skySunHalo: '#fff0c7',
    skyStars: 0.0,
    sunAzimuthDeg: 18,
    sunElevationDeg: 64,
    keyColor: '#fff0cf',
    keyIntensity: 2.75,
    hemiSky: '#a8d0fa',
    hemiGround: '#b0865c',
    hemiIntensity: 0.78,
    rimColorWarm: '#ffe0a3',
    rimColorCool: '#8bc3f5',
    rimIntensity: 0.52,
    fogColor: '#d9ba93',
    fogWarm: '#e0b984',
    fogCool: '#9eaec2',
    fogDensity: 0.007,
    godRaysOpacity: 0.012,
    lampStrength: 0.0,
    puddleOpacity: 0.08,
    dustOpacity: 0.55,
    exposure: 1.0,
    contrast: 1.09,
    saturation: 1.12,
    vignette: 0.14,
    grain: 0.0038,
    bloomStrength: 0.16,
    shadowTint: '#7ca2c9',
    highlightTint: '#fff0d4',
    envIntensity: 0.96,
    swatch: 'linear-gradient(135deg, #1e5899 0%, #c9c2b2 45%, #e0b984 100%)',
  },
  {
    id: 'dusk_blue_hour',
    label: 'Dusk Blue Hour',
    shortLabel: 'Soumrak',
    description: 'Sytě modrý soumrak s doznívajícím měděným horizontem a teplými lampami.',
    defaultTimeOfDay: 20.1,
    skyGroundHaze: '#2b2d42',
    skyHorizon: '#b87664',
    skyMid: '#4f5d87',
    skyUpper: '#263a6e',
    skyZenith: '#131d3d',
    skyCloudLit: '#cf917a',
    skyCloudShadow: '#2a3352',
    skySunHalo: '#e88b5a',
    skyStars: 0.42,
    sunAzimuthDeg: -68,
    sunElevationDeg: 11,
    keyColor: '#9eb8f0',
    keyIntensity: 1.38,
    hemiSky: '#5878ba',
    hemiGround: '#3d3033',
    hemiIntensity: 0.68,
    rimColorWarm: '#ffab6e',
    rimColorCool: '#7aaeff',
    rimIntensity: 1.02,
    fogColor: '#485270',
    fogWarm: '#966b5e',
    fogCool: '#2c3a5e',
    fogDensity: 0.011,
    godRaysOpacity: 0.02,
    lampStrength: 1.05,
    puddleOpacity: 0.68,
    dustOpacity: 0.25,
    exposure: 1.12,
    contrast: 1.08,
    saturation: 1.15,
    vignette: 0.2,
    grain: 0.0055,
    bloomStrength: 0.2,
    shadowTint: '#5e7cb8',
    highlightTint: '#ffd6ba',
    envIntensity: 0.74,
    swatch: 'linear-gradient(135deg, #131d3d 0%, #4f5d87 55%, #cf917a 100%)',
  },
  {
    id: 'dust_storm',
    label: 'Prašná bouře',
    shortLabel: 'Bouře',
    description: 'Hustý okrový prach, nízká viditelnost, rozptýlené teplé světlo a silný vítr.',
    defaultTimeOfDay: 15.8,
    skyGroundHaze: '#8f6c47',
    skyHorizon: '#c99b63',
    skyMid: '#ab8050',
    skyUpper: '#7d5f41',
    skyZenith: '#5c4631',
    skyCloudLit: '#deb781',
    skyCloudShadow: '#6b5138',
    skySunHalo: '#f5c77e',
    skyStars: 0.0,
    sunAzimuthDeg: 52,
    sunElevationDeg: 26,
    keyColor: '#f2c17e',
    keyIntensity: 1.85,
    hemiSky: '#c7a47b',
    hemiGround: '#634830',
    hemiIntensity: 0.85,
    rimColorWarm: '#ffd28c',
    rimColorCool: '#c4a882',
    rimIntensity: 0.62,
    fogColor: '#b38859',
    fogWarm: '#cf9b63',
    fogCool: '#7a6149',
    fogDensity: 0.022,
    godRaysOpacity: 0.028,
    lampStrength: 0.72,
    puddleOpacity: 0.06,
    dustOpacity: 1.0,
    exposure: 1.04,
    contrast: 1.1,
    saturation: 0.94,
    vignette: 0.24,
    grain: 0.008,
    bloomStrength: 0.14,
    shadowTint: '#8a6f52',
    highlightTint: '#ffe3b3',
    envIntensity: 0.82,
    swatch: 'linear-gradient(135deg, #5c4631 0%, #ab8050 55%, #f5c77e 100%)',
  },
];

export const ENVIRONMENT_PRESET_MAP: Record<EnvironmentPresetId, EnvironmentPreset> =
  ENVIRONMENT_PRESETS.reduce(
    (acc, preset) => {
      acc[preset.id] = preset;
      return acc;
    },
    {} as Record<EnvironmentPresetId, EnvironmentPreset>
  );

export function getEnvironmentPreset(id: EnvironmentPresetId): EnvironmentPreset {
  return ENVIRONMENT_PRESET_MAP[id] ?? ENVIRONMENT_PRESETS[0];
}

export interface ComputedSunState {
  dir: [number, number, number];
  elevationDeg: number;
  azimuthDeg: number;
  warmth: number; // 0 (cool night/midday) .. 1 (golden hour)
  dayFactor: number; // 0 (night) .. 1 (bright day)
}

/**
 * Computes sun direction vector, warmth, and daylight factor from time-of-day (0..24h).
 * Smoothly blends azimuth/elevation while keeping studio_softbox stable unless user shifts time.
 */
export function computeSunFromTimeOfDay(
  hours: number,
  preset: EnvironmentPreset
): ComputedSunState {
  const h = ((hours % 24) + 24) % 24;
  // Day arc runs 5:30 -> 20:30
  const sunPhase = ((h - 6) / 14) * Math.PI; // 0 at 06:00, PI/2 at 13:00, PI at 20:00
  const rawElev = Math.sin(sunPhase);
  const dayFactor = Math.max(0, Math.min(1, (rawElev + 0.18) / 0.55));
  const elevDeg =
    preset.id === 'studio_softbox'
      ? Math.max(22, Math.min(72, preset.sunElevationDeg + (h - preset.defaultTimeOfDay) * 2.2))
      : rawElev >= -0.05
        ? Math.max(8, rawElev * 68)
        : Math.max(16, Math.abs(rawElev) * 42);

  const azimDeg =
    preset.id === 'studio_softbox'
      ? preset.sunAzimuthDeg + (h - preset.defaultTimeOfDay) * 10
      : (h - 13) * 14 + preset.sunAzimuthDeg * 0.45;

  const elevRad = (elevDeg * Math.PI) / 180;
  const azimRad = (azimDeg * Math.PI) / 180;
  const dx = Math.cos(elevRad) * Math.sin(azimRad);
  const dy = Math.sin(elevRad);
  const dz = Math.cos(elevRad) * Math.cos(azimRad);
  const warmth =
    rawElev >= -0.15 && rawElev <= 0.52 ? 1 - Math.abs(rawElev - 0.18) / 0.42 : 0.15;

  return {
    dir: [dx, dy, dz],
    elevationDeg: elevDeg,
    azimuthDeg: azimDeg,
    warmth: Math.max(0, Math.min(1, warmth)),
    dayFactor,
  };
}

export function formatTimeOfDay(hours: number): string {
  const norm = ((hours % 24) + 24) % 24;
  const h = Math.floor(norm);
  const m = Math.floor((norm - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
