export type EarthQualityLevel = 'low' | 'medium' | 'high';

export type EarthQualityProfile = Readonly<{
  terrainSegments: number;
  shadowMapSize: number;
  anisotropy: number;
  foliageInstances: number;
  pixelRatioCap: number;
}>;

const PROFILES: Record<EarthQualityLevel, EarthQualityProfile> = {
  low: Object.freeze({ terrainSegments: 36, shadowMapSize: 512, anisotropy: 1, foliageInstances: 260, pixelRatioCap: 1 }),
  medium: Object.freeze({ terrainSegments: 55, shadowMapSize: 768, anisotropy: 2, foliageInstances: 420, pixelRatioCap: 1.25 }),
  high: Object.freeze({ terrainSegments: 72, shadowMapSize: 1536, anisotropy: 4, foliageInstances: 620, pixelRatioCap: 1.75 })
};

export function getEarthQualityProfile(level: EarthQualityLevel): EarthQualityProfile {
  return PROFILES[level];
}
