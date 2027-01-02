/**
 * Material presets for all game surfaces (stone, metal, wood, fabric, skin, glass, water).
 * Provides physically accurate PBR material definitions.
 */

import { PBRMaterial, createDefaultPBRMaterial, validatePBRMaterial } from './pbr.js';

export type MaterialCategory =
  | 'STONE'
  | 'METAL'
  | 'WOOD'
  | 'FABRIC'
  | 'SKIN'
  | 'GLASS'
  | 'WATER'
  | 'ORGANIC'
  | 'SYNTHETIC'
  | 'TERRAIN'
  | 'VEGETATION'
  | 'PARTICLE'
  | 'UI'
  | 'DEBUG';

export interface MaterialPreset {
  readonly id: string;
  readonly name: string;
  readonly category: MaterialCategory;
  readonly description: string;
  readonly material: PBRMaterial;
  readonly tags: readonly string[];
  readonly lodVariants: readonly MaterialLODVariant[];
}

export interface MaterialLODVariant {
  readonly lodLevel: number;
  readonly material: PBRMaterial;
  readonly textureScale: number;
  readonly maxDistance: number;
}

export interface MaterialLibraryConfig {
  readonly enableLOD: boolean;
  readonly maxTextureSize: number;
  readonly defaultAstcMode: '6x6' | '8x8' | 'none';
  readonly enableVirtualTextures: boolean;
}

export const DEFAULT_MATERIAL_LIBRARY_CONFIG: MaterialLibraryConfig = {
  enableLOD: true,
  maxTextureSize: 2048,
  defaultAstcMode: '8x8',
  enableVirtualTextures: true,
};

export function createMaterialLibrary(): MaterialLibrary {
  return new MaterialLibrary();
}

export class MaterialLibrary {
  private presets: Map<string, MaterialPreset> = new Map();
  private categoryIndex: Map<MaterialCategory, Set<string>> = new Map();
  private tagIndex: Map<string, Set<string>> = new Map();
  private config: MaterialLibraryConfig;

  constructor(config: Partial<MaterialLibraryConfig> = {}) {
    this.config = { ...DEFAULT_MATERIAL_LIBRARY_CONFIG, ...config };
    this.initializeBuiltinMaterials();
  }

  private initializeBuiltinMaterials(): void {
    for (const preset of createStonePresets()) this.registerPreset(preset);
    for (const preset of createMetalPresets()) this.registerPreset(preset);
    for (const preset of createWoodPresets()) this.registerPreset(preset);
    for (const preset of createFabricPresets()) this.registerPreset(preset);
    for (const preset of createSkinPresets()) this.registerPreset(preset);
    for (const preset of createGlassPresets()) this.registerPreset(preset);
    for (const preset of createWaterPresets()) this.registerPreset(preset);
    for (const preset of createOrganicPresets()) this.registerPreset(preset);
    for (const preset of createSyntheticPresets()) this.registerPreset(preset);
    for (const preset of createTerrainPresets()) this.registerPreset(preset);
    for (const preset of createVegetationPresets()) this.registerPreset(preset);
    for (const preset of createParticlePresets()) this.registerPreset(preset);
    for (const preset of createUIPresets()) this.registerPreset(preset);
    for (const preset of createDebugPresets()) this.registerPreset(preset);
  }

  private registerPreset(preset: MaterialPreset): void {
    this.presets.set(preset.id, preset);

    if (!this.categoryIndex.has(preset.category)) {
      this.categoryIndex.set(preset.category, new Set());
    }
    this.categoryIndex.get(preset.category)!.add(preset.id);

    for (const tag of preset.tags) {
      if (!this.tagIndex.has(tag)) {
        this.tagIndex.set(tag, new Set());
      }
      this.tagIndex.get(tag)!.add(preset.id);
    }
  }

  public getPreset(id: string): MaterialPreset | undefined {
    return this.presets.get(id);
  }

  public getPresetsByCategory(category: MaterialCategory): readonly MaterialPreset[] {
    const ids = this.categoryIndex.get(category);
    if (!ids) return [];
    return Array.from(ids).map(id => this.presets.get(id)!).filter(Boolean);
  }

  public getPresetsByTag(tag: string): readonly MaterialPreset[] {
    const ids = this.tagIndex.get(tag);
    if (!ids) return [];
    return Array.from(ids).map(id => this.presets.get(id)!).filter(Boolean);
  }

  public getAllPresets(): readonly MaterialPreset[] {
    return Array.from(this.presets.values());
  }

  public getPresetsForLOD(maxDistance: number): readonly MaterialPreset[] {
    if (!this.config.enableLOD) {
      return this.getAllPresets();
    }

    return this.getAllPresets().filter(preset =>
      preset.lodVariants.some(variant => variant.maxDistance >= maxDistance)
    );
  }

  public createMaterialVariant(
    baseId: string,
    overrides: Partial<PBRMaterial>
  ): MaterialPreset | undefined {
    const base = this.presets.get(baseId);
    if (!base) return undefined;

    const mergedMaterial = this.mergeMaterial(base.material, overrides);
    const validation = validatePBRMaterial(mergedMaterial);
    if (!validation.valid) {
      throw new Error(`Invalid material variant: ${validation.errors.join(', ')}`);
    }

    return {
      ...base,
      id: `${base.id}_variant_${Date.now()}`,
      name: `${base.name} (Variant)`,
      material: mergedMaterial,
    };
  }

  private mergeMaterial(base: PBRMaterial, overrides: Partial<PBRMaterial>): PBRMaterial {
    return {
      ...base,
      ...overrides,
      baseColor: overrides.baseColor ?? base.baseColor,
      emissive: overrides.emissive ?? base.emissive,
      textureMaps: {
        ...base.textureMaps,
        ...overrides.textureMaps,
      },
    };
  }

  public validateAllPresets(): { valid: boolean; errors: Map<string, readonly string[]> } {
    const errors = new Map<string, readonly string[]>();
    let allValid = true;

    for (const [id, preset] of this.presets) {
      const validation = validatePBRMaterial(preset.material);
      if (!validation.valid) {
        allValid = false;
        errors.set(id, validation.errors);
      }

      for (const variant of preset.lodVariants) {
        const varValidation = validatePBRMaterial(variant.material);
        if (!varValidation.valid) {
          allValid = false;
          errors.set(`${id}_lod${variant.lodLevel}`, varValidation.errors);
        }
      }
    }

    return { valid: allValid, errors };
  }

  public getStats(): MaterialLibraryStats {
    let totalPresets = 0;
    let totalVariants = 0;
    const byCategory: Record<MaterialCategory, number> = {
      STONE: 0, METAL: 0, WOOD: 0, FABRIC: 0, SKIN: 0, GLASS: 0, WATER: 0,
      ORGANIC: 0, SYNTHETIC: 0, TERRAIN: 0, VEGETATION: 0, PARTICLE: 0, UI: 0, DEBUG: 0,
    };

    for (const preset of this.presets.values()) {
      totalPresets++;
      totalVariants += preset.lodVariants.length;
      byCategory[preset.category]++;
    }

    return {
      totalPresets,
      totalVariants,
      byCategory,
      config: this.config,
    };
  }
}

export interface MaterialLibraryStats {
  readonly totalPresets: number;
  readonly totalVariants: number;
  readonly byCategory: Record<MaterialCategory, number>;
  readonly config: MaterialLibraryConfig;
}

// ============================================================================
// Stone Materials
// ============================================================================

function createStonePresets(): MaterialPreset[] {
  return [
    {
      id: 'stone_granite',
      name: 'Granite',
      category: 'STONE',
      description: 'Coarse-grained igneous rock, polished finish',
      tags: ['rock', 'polished', 'hard', 'construction'],
      material: {
        ...createDefaultPBRMaterial('stone_granite', 'Granite'),
        baseColor: [0.45, 0.42, 0.40],
        metallic: 0.0,
        roughness: 0.3,
        ao: 1.0,
        normalScale: 1.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('stone_granite_lod0', 'Granite LOD0'), baseColor: [0.45, 0.42, 0.40], metallic: 0.0, roughness: 0.3, ao: 1.0, normalScale: 1.0 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('stone_granite_lod1', 'Granite LOD1'), baseColor: [0.45, 0.42, 0.40], metallic: 0.0, roughness: 0.4, ao: 0.9, normalScale: 0.5 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('stone_granite_lod2', 'Granite LOD2'), baseColor: [0.45, 0.42, 0.40], metallic: 0.0, roughness: 0.5, ao: 0.8, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'stone_marble',
      name: 'Marble',
      category: 'STONE',
      description: 'Metamorphic limestone, highly polished with veining',
      tags: ['rock', 'polished', 'veined', 'luxury'],
      material: {
        ...createDefaultPBRMaterial('stone_marble', 'Marble'),
        baseColor: [0.92, 0.90, 0.88],
        metallic: 0.0,
        roughness: 0.1,
        ao: 1.0,
        normalScale: 0.5,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('stone_marble_lod0', 'Marble LOD0'), baseColor: [0.92, 0.90, 0.88], metallic: 0.0, roughness: 0.1, ao: 1.0, normalScale: 0.5 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('stone_marble_lod1', 'Marble LOD1'), baseColor: [0.92, 0.90, 0.88], metallic: 0.0, roughness: 0.2, ao: 0.9, normalScale: 0.25 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('stone_marble_lod2', 'Marble LOD2'), baseColor: [0.92, 0.90, 0.88], metallic: 0.0, roughness: 0.3, ao: 0.8, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'stone_sandstone',
      name: 'Sandstone',
      category: 'STONE',
      description: 'Sedimentary rock, rough porous surface',
      tags: ['rock', 'rough', 'porous', 'desert'],
      material: {
        ...createDefaultPBRMaterial('stone_sandstone', 'Sandstone'),
        baseColor: [0.75, 0.65, 0.50],
        metallic: 0.0,
        roughness: 0.9,
        ao: 0.9,
        normalScale: 1.5,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('stone_sandstone_lod0', 'Sandstone LOD0'), baseColor: [0.75, 0.65, 0.50], metallic: 0.0, roughness: 0.9, ao: 0.9, normalScale: 1.5 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('stone_sandstone_lod1', 'Sandstone LOD1'), baseColor: [0.75, 0.65, 0.50], metallic: 0.0, roughness: 0.95, ao: 0.8, normalScale: 0.75 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('stone_sandstone_lod2', 'Sandstone LOD2'), baseColor: [0.75, 0.65, 0.50], metallic: 0.0, roughness: 1.0, ao: 0.7, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'stone_slate',
      name: 'Slate',
      category: 'STONE',
      description: 'Fine-grained foliated rock, dark matte finish',
      tags: ['rock', 'matte', 'foliated', 'roofing'],
      material: {
        ...createDefaultPBRMaterial('stone_slate', 'Slate'),
        baseColor: [0.20, 0.22, 0.25],
        metallic: 0.0,
        roughness: 0.8,
        ao: 1.0,
        normalScale: 0.8,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('stone_slate_lod0', 'Slate LOD0'), baseColor: [0.20, 0.22, 0.25], metallic: 0.0, roughness: 0.8, ao: 1.0, normalScale: 0.8 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('stone_slate_lod1', 'Slate LOD1'), baseColor: [0.20, 0.22, 0.25], metallic: 0.0, roughness: 0.85, ao: 0.9, normalScale: 0.4 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('stone_slate_lod2', 'Slate LOD2'), baseColor: [0.20, 0.22, 0.25], metallic: 0.0, roughness: 0.9, ao: 0.8, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'stone_cobblestone',
      name: 'Cobblestone',
      category: 'STONE',
      description: 'Weathered rounded stones with mortar gaps',
      tags: ['rock', 'weathered', 'mortar', 'street'],
      material: {
        ...createDefaultPBRMaterial('stone_cobblestone', 'Cobblestone'),
        baseColor: [0.40, 0.38, 0.35],
        metallic: 0.0,
        roughness: 0.85,
        ao: 0.8,
        normalScale: 2.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('stone_cobblestone_lod0', 'Cobblestone LOD0'), baseColor: [0.40, 0.38, 0.35], metallic: 0.0, roughness: 0.85, ao: 0.8, normalScale: 2.0 }, textureScale: 1.0, maxDistance: 15.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('stone_cobblestone_lod1', 'Cobblestone LOD1'), baseColor: [0.40, 0.38, 0.35], metallic: 0.0, roughness: 0.9, ao: 0.7, normalScale: 1.0 }, textureScale: 0.5, maxDistance: 75.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('stone_cobblestone_lod2', 'Cobblestone LOD2'), baseColor: [0.40, 0.38, 0.35], metallic: 0.0, roughness: 0.95, ao: 0.6, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
  ];
}

// ============================================================================
// Metal Materials
// ============================================================================

function createMetalPresets(): MaterialPreset[] {
  return [
    {
      id: 'metal_gold',
      name: 'Gold',
      category: 'METAL',
      description: 'Pure gold, highly reflective',
      tags: ['precious', 'conductive', 'noble', 'jewelry'],
      material: {
        ...createDefaultPBRMaterial('metal_gold', 'Gold'),
        baseColor: [1.0, 0.766, 0.336],
        metallic: 1.0,
        roughness: 0.1,
        ao: 1.0,
        normalScale: 0.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('metal_gold_lod0', 'Gold LOD0'), baseColor: [1.0, 0.766, 0.336], metallic: 1.0, roughness: 0.1, ao: 1.0, normalScale: 0.0 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('metal_gold_lod1', 'Gold LOD1'), baseColor: [1.0, 0.766, 0.336], metallic: 1.0, roughness: 0.2, ao: 0.9, normalScale: 0.0 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('metal_gold_lod2', 'Gold LOD2'), baseColor: [1.0, 0.766, 0.336], metallic: 1.0, roughness: 0.3, ao: 0.8, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'metal_silver',
      name: 'Silver',
      category: 'METAL',
      description: 'Pure silver, highest reflectivity',
      tags: ['precious', 'conductive', 'mirror', 'jewelry'],
      material: {
        ...createDefaultPBRMaterial('metal_silver', 'Silver'),
        baseColor: [0.97, 0.96, 0.94],
        metallic: 1.0,
        roughness: 0.05,
        ao: 1.0,
        normalScale: 0.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('metal_silver_lod0', 'Silver LOD0'), baseColor: [0.97, 0.96, 0.94], metallic: 1.0, roughness: 0.05, ao: 1.0, normalScale: 0.0 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('metal_silver_lod1', 'Silver LOD1'), baseColor: [0.97, 0.96, 0.94], metallic: 1.0, roughness: 0.15, ao: 0.9, normalScale: 0.0 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('metal_silver_lod2', 'Silver LOD2'), baseColor: [0.97, 0.96, 0.94], metallic: 1.0, roughness: 0.25, ao: 0.8, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'metal_copper',
      name: 'Copper',
      category: 'METAL',
      description: 'Pure copper, reddish metallic',
      tags: ['conductive', 'industrial', 'piping', 'electrical'],
      material: {
        ...createDefaultPBRMaterial('metal_copper', 'Copper'),
        baseColor: [0.95, 0.64, 0.54],
        metallic: 1.0,
        roughness: 0.2,
        ao: 1.0,
        normalScale: 0.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('metal_copper_lod0', 'Copper LOD0'), baseColor: [0.95, 0.64, 0.54], metallic: 1.0, roughness: 0.2, ao: 1.0, normalScale: 0.0 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('metal_copper_lod1', 'Copper LOD1'), baseColor: [0.95, 0.64, 0.54], metallic: 1.0, roughness: 0.3, ao: 0.9, normalScale: 0.0 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('metal_copper_lod2', 'Copper LOD2'), baseColor: [0.95, 0.64, 0.54], metallic: 1.0, roughness: 0.4, ao: 0.8, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'metal_steel_polished',
      name: 'Polished Steel',
      category: 'METAL',
      description: 'Stainless steel, mirror polish',
      tags: ['industrial', 'corrosion-resistant', 'modern', 'appliance'],
      material: {
        ...createDefaultPBRMaterial('metal_steel_polished', 'Polished Steel'),
        baseColor: [0.65, 0.67, 0.69],
        metallic: 1.0,
        roughness: 0.08,
        ao: 1.0,
        normalScale: 0.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('metal_steel_polished_lod0', 'Polished Steel LOD0'), baseColor: [0.65, 0.67, 0.69], metallic: 1.0, roughness: 0.08, ao: 1.0, normalScale: 0.0 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('metal_steel_polished_lod1', 'Polished Steel LOD1'), baseColor: [0.65, 0.67, 0.69], metallic: 1.0, roughness: 0.18, ao: 0.9, normalScale: 0.0 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('metal_steel_polished_lod2', 'Polished Steel LOD2'), baseColor: [0.65, 0.67, 0.69], metallic: 1.0, roughness: 0.28, ao: 0.8, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'metal_steel_brushed',
      name: 'Brushed Steel',
      category: 'METAL',
      description: 'Stainless steel with directional brushing',
      tags: ['industrial', 'brushed', 'modern', 'appliance'],
      material: {
        ...createDefaultPBRMaterial('metal_steel_brushed', 'Brushed Steel'),
        baseColor: [0.60, 0.62, 0.64],
        metallic: 1.0,
        roughness: 0.35,
        ao: 1.0,
        normalScale: 1.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('metal_steel_brushed_lod0', 'Brushed Steel LOD0'), baseColor: [0.60, 0.62, 0.64], metallic: 1.0, roughness: 0.35, ao: 1.0, normalScale: 1.0 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('metal_steel_brushed_lod1', 'Brushed Steel LOD1'), baseColor: [0.60, 0.62, 0.64], metallic: 1.0, roughness: 0.45, ao: 0.9, normalScale: 0.5 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('metal_steel_brushed_lod2', 'Brushed Steel LOD2'), baseColor: [0.60, 0.62, 0.64], metallic: 1.0, roughness: 0.55, ao: 0.8, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'metal_iron_rusted',
      name: 'Rusted Iron',
      category: 'METAL',
      description: 'Corroded iron with orange-brown rust',
      tags: ['corroded', 'weathered', 'industrial', 'abandoned'],
      material: {
        ...createDefaultPBRMaterial('metal_iron_rusted', 'Rusted Iron'),
        baseColor: [0.45, 0.25, 0.15],
        metallic: 0.7,
        roughness: 0.85,
        ao: 0.7,
        normalScale: 1.5,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('metal_iron_rusted_lod0', 'Rusted Iron LOD0'), baseColor: [0.45, 0.25, 0.15], metallic: 0.7, roughness: 0.85, ao: 0.7, normalScale: 1.5 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('metal_iron_rusted_lod1', 'Rusted Iron LOD1'), baseColor: [0.45, 0.25, 0.15], metallic: 0.6, roughness: 0.9, ao: 0.6, normalScale: 0.75 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('metal_iron_rusted_lod2', 'Rusted Iron LOD2'), baseColor: [0.45, 0.25, 0.15], metallic: 0.5, roughness: 0.95, ao: 0.5, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'metal_aluminum_anodized',
      name: 'Anodized Aluminum',
      category: 'METAL',
      description: 'Colored anodized aluminum, matte finish',
      tags: ['lightweight', 'colored', 'corrosion-resistant', 'electronics'],
      material: {
        ...createDefaultPBRMaterial('metal_aluminum_anodized', 'Anodized Aluminum'),
        baseColor: [0.40, 0.40, 0.45],
        metallic: 0.9,
        roughness: 0.4,
        ao: 1.0,
        normalScale: 0.2,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('metal_aluminum_anodized_lod0', 'Anodized Aluminum LOD0'), baseColor: [0.40, 0.40, 0.45], metallic: 0.9, roughness: 0.4, ao: 1.0, normalScale: 0.2 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('metal_aluminum_anodized_lod1', 'Anodized Aluminum LOD1'), baseColor: [0.40, 0.40, 0.45], metallic: 0.85, roughness: 0.5, ao: 0.9, normalScale: 0.1 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('metal_aluminum_anodized_lod2', 'Anodized Aluminum LOD2'), baseColor: [0.40, 0.40, 0.45], metallic: 0.8, roughness: 0.6, ao: 0.8, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'metal_chrome',
      name: 'Chrome',
      category: 'METAL',
      description: 'Mirror chrome plating, perfect reflection',
      tags: ['plated', 'mirror', 'automotive', 'reflective'],
      material: {
        ...createDefaultPBRMaterial('metal_chrome', 'Chrome'),
        baseColor: [0.98, 0.98, 0.98],
        metallic: 1.0,
        roughness: 0.02,
        ao: 1.0,
        normalScale: 0.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('metal_chrome_lod0', 'Chrome LOD0'), baseColor: [0.98, 0.98, 0.98], metallic: 1.0, roughness: 0.02, ao: 1.0, normalScale: 0.0 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('metal_chrome_lod1', 'Chrome LOD1'), baseColor: [0.98, 0.98, 0.98], metallic: 1.0, roughness: 0.12, ao: 0.9, normalScale: 0.0 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('metal_chrome_lod2', 'Chrome LOD2'), baseColor: [0.98, 0.98, 0.98], metallic: 1.0, roughness: 0.22, ao: 0.8, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
  ];
}

// ============================================================================
// Wood Materials
// ============================================================================

function createWoodPresets(): MaterialPreset[] {
  return [
    {
      id: 'wood_oak',
      name: 'Oak',
      category: 'WOOD',
      description: 'Hardwood with prominent grain pattern',
      tags: ['hardwood', 'grain', 'furniture', 'flooring'],
      material: {
        ...createDefaultPBRMaterial('wood_oak', 'Oak'),
        baseColor: [0.55, 0.40, 0.25],
        metallic: 0.0,
        roughness: 0.6,
        ao: 0.95,
        normalScale: 1.2,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('wood_oak_lod0', 'Oak LOD0'), baseColor: [0.55, 0.40, 0.25], metallic: 0.0, roughness: 0.6, ao: 0.95, normalScale: 1.2 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('wood_oak_lod1', 'Oak LOD1'), baseColor: [0.55, 0.40, 0.25], metallic: 0.0, roughness: 0.7, ao: 0.85, normalScale: 0.6 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('wood_oak_lod2', 'Oak LOD2'), baseColor: [0.55, 0.40, 0.25], metallic: 0.0, roughness: 0.8, ao: 0.75, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'wood_pine',
      name: 'Pine',
      category: 'WOOD',
      description: 'Softwood with visible knots and lighter color',
      tags: ['softwood', 'knots', 'construction', 'light'],
      material: {
        ...createDefaultPBRMaterial('wood_pine', 'Pine'),
        baseColor: [0.75, 0.65, 0.45],
        metallic: 0.0,
        roughness: 0.55,
        ao: 0.9,
        normalScale: 1.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('wood_pine_lod0', 'Pine LOD0'), baseColor: [0.75, 0.65, 0.45], metallic: 0.0, roughness: 0.55, ao: 0.9, normalScale: 1.0 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('wood_pine_lod1', 'Pine LOD1'), baseColor: [0.75, 0.65, 0.45], metallic: 0.0, roughness: 0.65, ao: 0.8, normalScale: 0.5 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('wood_pine_lod2', 'Pine LOD2'), baseColor: [0.75, 0.65, 0.45], metallic: 0.0, roughness: 0.75, ao: 0.7, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'wood_mahogany',
      name: 'Mahogany',
      category: 'WOOD',
      description: 'Premium reddish-brown hardwood, fine grain',
      tags: ['hardwood', 'premium', 'fine-grain', 'furniture'],
      material: {
        ...createDefaultPBRMaterial('wood_mahogany', 'Mahogany'),
        baseColor: [0.45, 0.20, 0.15],
        metallic: 0.0,
        roughness: 0.45,
        ao: 0.95,
        normalScale: 0.8,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('wood_mahogany_lod0', 'Mahogany LOD0'), baseColor: [0.45, 0.20, 0.15], metallic: 0.0, roughness: 0.45, ao: 0.95, normalScale: 0.8 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('wood_mahogany_lod1', 'Mahogany LOD1'), baseColor: [0.45, 0.20, 0.15], metallic: 0.0, roughness: 0.55, ao: 0.85, normalScale: 0.4 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('wood_mahogany_lod2', 'Mahogany LOD2'), baseColor: [0.45, 0.20, 0.15], metallic: 0.0, roughness: 0.65, ao: 0.75, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'wood_bamboo',
      name: 'Bamboo',
      category: 'WOOD',
      description: 'Fast-growing grass, distinctive node pattern',
      tags: ['grass', 'sustainable', 'nodes', 'flooring'],
      material: {
        ...createDefaultPBRMaterial('wood_bamboo', 'Bamboo'),
        baseColor: [0.70, 0.65, 0.50],
        metallic: 0.0,
        roughness: 0.4,
        ao: 0.9,
        normalScale: 1.5,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('wood_bamboo_lod0', 'Bamboo LOD0'), baseColor: [0.70, 0.65, 0.50], metallic: 0.0, roughness: 0.4, ao: 0.9, normalScale: 1.5 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('wood_bamboo_lod1', 'Bamboo LOD1'), baseColor: [0.70, 0.65, 0.50], metallic: 0.0, roughness: 0.5, ao: 0.8, normalScale: 0.75 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('wood_bamboo_lod2', 'Bamboo LOD2'), baseColor: [0.70, 0.65, 0.50], metallic: 0.0, roughness: 0.6, ao: 0.7, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'wood_weathered',
      name: 'Weathered Wood',
      category: 'WOOD',
      description: 'Aged, grayed wood with raised grain',
      tags: ['aged', 'gray', 'outdoor', 'barn'],
      material: {
        ...createDefaultPBRMaterial('wood_weathered', 'Weathered Wood'),
        baseColor: [0.35, 0.33, 0.30],
        metallic: 0.0,
        roughness: 0.9,
        ao: 0.7,
        normalScale: 2.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('wood_weathered_lod0', 'Weathered Wood LOD0'), baseColor: [0.35, 0.33, 0.30], metallic: 0.0, roughness: 0.9, ao: 0.7, normalScale: 2.0 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('wood_weathered_lod1', 'Weathered Wood LOD1'), baseColor: [0.35, 0.33, 0.30], metallic: 0.0, roughness: 0.95, ao: 0.6, normalScale: 1.0 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('wood_weathered_lod2', 'Weathered Wood LOD2'), baseColor: [0.35, 0.33, 0.30], metallic: 0.0, roughness: 1.0, ao: 0.5, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
  ];
}

// ============================================================================
// Fabric Materials
// ============================================================================

function createFabricPresets(): MaterialPreset[] {
  return [
    {
      id: 'fabric_cotton',
      name: 'Cotton',
      category: 'FABRIC',
      description: 'Natural cotton weave, soft matte finish',
      tags: ['natural', 'soft', 'breathable', 'clothing'],
      material: {
        ...createDefaultPBRMaterial('fabric_cotton', 'Cotton'),
        baseColor: [0.85, 0.85, 0.82],
        metallic: 0.0,
        roughness: 0.95,
        ao: 0.9,
        normalScale: 0.8,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('fabric_cotton_lod0', 'Cotton LOD0'), baseColor: [0.85, 0.85, 0.82], metallic: 0.0, roughness: 0.95, ao: 0.9, normalScale: 0.8 }, textureScale: 1.0, maxDistance: 5.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('fabric_cotton_lod1', 'Cotton LOD1'), baseColor: [0.85, 0.85, 0.82], metallic: 0.0, roughness: 0.98, ao: 0.8, normalScale: 0.4 }, textureScale: 0.5, maxDistance: 25.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('fabric_cotton_lod2', 'Cotton LOD2'), baseColor: [0.85, 0.85, 0.82], metallic: 0.0, roughness: 1.0, ao: 0.7, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'fabric_denim',
      name: 'Denim',
      category: 'FABRIC',
      description: 'Twill cotton weave, indigo dyed',
      tags: ['cotton', 'twill', 'indigo', 'jeans'],
      material: {
        ...createDefaultPBRMaterial('fabric_denim', 'Denim'),
        baseColor: [0.15, 0.25, 0.45],
        metallic: 0.0,
        roughness: 0.9,
        ao: 0.85,
        normalScale: 1.5,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('fabric_denim_lod0', 'Denim LOD0'), baseColor: [0.15, 0.25, 0.45], metallic: 0.0, roughness: 0.9, ao: 0.85, normalScale: 1.5 }, textureScale: 1.0, maxDistance: 5.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('fabric_denim_lod1', 'Denim LOD1'), baseColor: [0.15, 0.25, 0.45], metallic: 0.0, roughness: 0.95, ao: 0.75, normalScale: 0.75 }, textureScale: 0.5, maxDistance: 25.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('fabric_denim_lod2', 'Denim LOD2'), baseColor: [0.15, 0.25, 0.45], metallic: 0.0, roughness: 1.0, ao: 0.65, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'fabric_silk',
      name: 'Silk',
      category: 'FABRIC',
      description: 'Luxurious silk, subtle sheen',
      tags: ['luxury', 'sheen', 'smooth', 'formal'],
      material: {
        ...createDefaultPBRMaterial('fabric_silk', 'Silk'),
        baseColor: [0.95, 0.90, 0.85],
        metallic: 0.0,
        roughness: 0.3,
        ao: 0.95,
        normalScale: 0.3,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('fabric_silk_lod0', 'Silk LOD0'), baseColor: [0.95, 0.90, 0.85], metallic: 0.0, roughness: 0.3, ao: 0.95, normalScale: 0.3 }, textureScale: 1.0, maxDistance: 5.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('fabric_silk_lod1', 'Silk LOD1'), baseColor: [0.95, 0.90, 0.85], metallic: 0.0, roughness: 0.4, ao: 0.85, normalScale: 0.15 }, textureScale: 0.5, maxDistance: 25.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('fabric_silk_lod2', 'Silk LOD2'), baseColor: [0.95, 0.90, 0.85], metallic: 0.0, roughness: 0.5, ao: 0.75, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'fabric_velvet',
      name: 'Velvet',
      category: 'FABRIC',
      description: 'Pile fabric with directional reflectivity',
      tags: ['pile', 'luxury', 'directional', 'upholstery'],
      material: {
        ...createDefaultPBRMaterial('fabric_velvet', 'Velvet'),
        baseColor: [0.30, 0.10, 0.35],
        metallic: 0.0,
        roughness: 0.6,
        ao: 0.8,
        normalScale: 1.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('fabric_velvet_lod0', 'Velvet LOD0'), baseColor: [0.30, 0.10, 0.35], metallic: 0.0, roughness: 0.6, ao: 0.8, normalScale: 1.0 }, textureScale: 1.0, maxDistance: 5.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('fabric_velvet_lod1', 'Velvet LOD1'), baseColor: [0.30, 0.10, 0.35], metallic: 0.0, roughness: 0.7, ao: 0.7, normalScale: 0.5 }, textureScale: 0.5, maxDistance: 25.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('fabric_velvet_lod2', 'Velvet LOD2'), baseColor: [0.30, 0.10, 0.35], metallic: 0.0, roughness: 0.8, ao: 0.6, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'fabric_leather',
      name: 'Leather',
      category: 'FABRIC',
      description: 'Genuine leather with natural grain',
      tags: ['animal', 'grain', 'durable', 'upholstery'],
      material: {
        ...createDefaultPBRMaterial('fabric_leather', 'Leather'),
        baseColor: [0.45, 0.30, 0.20],
        metallic: 0.0,
        roughness: 0.65,
        ao: 0.9,
        normalScale: 1.2,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('fabric_leather_lod0', 'Leather LOD0'), baseColor: [0.45, 0.30, 0.20], metallic: 0.0, roughness: 0.65, ao: 0.9, normalScale: 1.2 }, textureScale: 1.0, maxDistance: 5.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('fabric_leather_lod1', 'Leather LOD1'), baseColor: [0.45, 0.30, 0.20], metallic: 0.0, roughness: 0.75, ao: 0.8, normalScale: 0.6 }, textureScale: 0.5, maxDistance: 25.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('fabric_leather_lod2', 'Leather LOD2'), baseColor: [0.45, 0.30, 0.20], metallic: 0.0, roughness: 0.85, ao: 0.7, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'fabric_canvas',
      name: 'Canvas',
      category: 'FABRIC',
      description: 'Heavy plain-woven fabric, coarse texture',
      tags: ['heavy', 'coarse', 'outdoor', 'tent'],
      material: {
        ...createDefaultPBRMaterial('fabric_canvas', 'Canvas'),
        baseColor: [0.75, 0.72, 0.65],
        metallic: 0.0,
        roughness: 0.9,
        ao: 0.85,
        normalScale: 1.5,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('fabric_canvas_lod0', 'Canvas LOD0'), baseColor: [0.75, 0.72, 0.65], metallic: 0.0, roughness: 0.9, ao: 0.85, normalScale: 1.5 }, textureScale: 1.0, maxDistance: 5.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('fabric_canvas_lod1', 'Canvas LOD1'), baseColor: [0.75, 0.72, 0.65], metallic: 0.0, roughness: 0.95, ao: 0.75, normalScale: 0.75 }, textureScale: 0.5, maxDistance: 25.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('fabric_canvas_lod2', 'Canvas LOD2'), baseColor: [0.75, 0.72, 0.65], metallic: 0.0, roughness: 1.0, ao: 0.65, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
  ];
}

// ============================================================================
// Skin Materials
// ============================================================================

function createSkinPresets(): MaterialPreset[] {
  return [
    {
      id: 'skin_pale',
      name: 'Pale Skin',
      category: 'SKIN',
      description: 'Light caucasian skin tone',
      tags: ['human', 'light', 'character', 'subsurface'],
      material: {
        ...createDefaultPBRMaterial('skin_pale', 'Pale Skin'),
        baseColor: [0.85, 0.70, 0.60],
        metallic: 0.0,
        roughness: 0.45,
        ao: 0.95,
        normalScale: 0.5,
        emissive: [0.01, 0.005, 0.002],
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('skin_pale_lod0', 'Pale Skin LOD0'), baseColor: [0.85, 0.70, 0.60], metallic: 0.0, roughness: 0.45, ao: 0.95, normalScale: 0.5, emissive: [0.01, 0.005, 0.002] }, textureScale: 1.0, maxDistance: 5.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('skin_pale_lod1', 'Pale Skin LOD1'), baseColor: [0.85, 0.70, 0.60], metallic: 0.0, roughness: 0.55, ao: 0.85, normalScale: 0.25, emissive: [0.005, 0.002, 0.001] }, textureScale: 0.5, maxDistance: 20.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('skin_pale_lod2', 'Pale Skin LOD2'), baseColor: [0.85, 0.70, 0.60], metallic: 0.0, roughness: 0.65, ao: 0.75, normalScale: 0.0, emissive: [0.0, 0.0, 0.0] }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'skin_medium',
      name: 'Medium Skin',
      category: 'SKIN',
      description: 'Medium olive skin tone',
      tags: ['human', 'olive', 'character', 'subsurface'],
      material: {
        ...createDefaultPBRMaterial('skin_medium', 'Medium Skin'),
        baseColor: [0.65, 0.50, 0.40],
        metallic: 0.0,
        roughness: 0.45,
        ao: 0.95,
        normalScale: 0.5,
        emissive: [0.008, 0.004, 0.002],
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('skin_medium_lod0', 'Medium Skin LOD0'), baseColor: [0.65, 0.50, 0.40], metallic: 0.0, roughness: 0.45, ao: 0.95, normalScale: 0.5, emissive: [0.008, 0.004, 0.002] }, textureScale: 1.0, maxDistance: 5.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('skin_medium_lod1', 'Medium Skin LOD1'), baseColor: [0.65, 0.50, 0.40], metallic: 0.0, roughness: 0.55, ao: 0.85, normalScale: 0.25, emissive: [0.004, 0.002, 0.001] }, textureScale: 0.5, maxDistance: 20.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('skin_medium_lod2', 'Medium Skin LOD2'), baseColor: [0.65, 0.50, 0.40], metallic: 0.0, roughness: 0.65, ao: 0.75, normalScale: 0.0, emissive: [0.0, 0.0, 0.0] }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'skin_dark',
      name: 'Dark Skin',
      category: 'SKIN',
      description: 'Deep brown skin tone',
      tags: ['human', 'dark', 'character', 'subsurface'],
      material: {
        ...createDefaultPBRMaterial('skin_dark', 'Dark Skin'),
        baseColor: [0.35, 0.22, 0.16],
        metallic: 0.0,
        roughness: 0.4,
        ao: 0.95,
        normalScale: 0.5,
        emissive: [0.005, 0.002, 0.001],
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('skin_dark_lod0', 'Dark Skin LOD0'), baseColor: [0.35, 0.22, 0.16], metallic: 0.0, roughness: 0.4, ao: 0.95, normalScale: 0.5, emissive: [0.005, 0.002, 0.001] }, textureScale: 1.0, maxDistance: 5.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('skin_dark_lod1', 'Dark Skin LOD1'), baseColor: [0.35, 0.22, 0.16], metallic: 0.0, roughness: 0.5, ao: 0.85, normalScale: 0.25, emissive: [0.002, 0.001, 0.0005] }, textureScale: 0.5, maxDistance: 20.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('skin_dark_lod2', 'Dark Skin LOD2'), baseColor: [0.35, 0.22, 0.16], metallic: 0.0, roughness: 0.6, ao: 0.75, normalScale: 0.0, emissive: [0.0, 0.0, 0.0] }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'skin_monster',
      name: 'Monster Skin',
      category: 'SKIN',
      description: 'Non-human creature skin, scaly/rough',
      tags: ['creature', 'scaly', 'rough', 'fantasy'],
      material: {
        ...createDefaultPBRMaterial('skin_monster', 'Monster Skin'),
        baseColor: [0.25, 0.35, 0.20],
        metallic: 0.0,
        roughness: 0.7,
        ao: 0.8,
        normalScale: 2.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('skin_monster_lod0', 'Monster Skin LOD0'), baseColor: [0.25, 0.35, 0.20], metallic: 0.0, roughness: 0.7, ao: 0.8, normalScale: 2.0 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('skin_monster_lod1', 'Monster Skin LOD1'), baseColor: [0.25, 0.35, 0.20], metallic: 0.0, roughness: 0.8, ao: 0.7, normalScale: 1.0 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('skin_monster_lod2', 'Monster Skin LOD2'), baseColor: [0.25, 0.35, 0.20], metallic: 0.0, roughness: 0.9, ao: 0.6, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
  ];
}

// ============================================================================
// Glass Materials
// ============================================================================

function createGlassPresets(): MaterialPreset[] {
  return [
    {
      id: 'glass_clear',
      name: 'Clear Glass',
      category: 'GLASS',
      description: 'Transparent window glass',
      tags: ['transparent', 'window', 'architectural', 'refractive'],
      material: {
        ...createDefaultPBRMaterial('glass_clear', 'Clear Glass'),
        baseColor: [0.95, 0.95, 0.98],
        metallic: 0.0,
        roughness: 0.05,
        ao: 1.0,
        normalScale: 0.0,
        alphaMode: 'BLEND',
        alphaCutoff: 0.1,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('glass_clear_lod0', 'Clear Glass LOD0'), baseColor: [0.95, 0.95, 0.98], metallic: 0.0, roughness: 0.05, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: 20.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('glass_clear_lod1', 'Clear Glass LOD1'), baseColor: [0.95, 0.95, 0.98], metallic: 0.0, roughness: 0.1, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: 100.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('glass_clear_lod2', 'Clear Glass LOD2'), baseColor: [0.95, 0.95, 0.98], metallic: 0.0, roughness: 0.2, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'glass_tinted',
      name: 'Tinted Glass',
      category: 'GLASS',
      description: 'Automotive/architectural tinted glass',
      tags: ['transparent', 'tinted', 'automotive', 'privacy'],
      material: {
        ...createDefaultPBRMaterial('glass_tinted', 'Tinted Glass'),
        baseColor: [0.30, 0.35, 0.45],
        metallic: 0.0,
        roughness: 0.08,
        ao: 1.0,
        normalScale: 0.0,
        alphaMode: 'BLEND',
        alphaCutoff: 0.1,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('glass_tinted_lod0', 'Tinted Glass LOD0'), baseColor: [0.30, 0.35, 0.45], metallic: 0.0, roughness: 0.08, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: 20.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('glass_tinted_lod1', 'Tinted Glass LOD1'), baseColor: [0.30, 0.35, 0.45], metallic: 0.0, roughness: 0.15, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: 100.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('glass_tinted_lod2', 'Tinted Glass LOD2'), baseColor: [0.30, 0.35, 0.45], metallic: 0.0, roughness: 0.25, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'glass_frosted',
      name: 'Frosted Glass',
      category: 'GLASS',
      description: 'Translucent frosted/etched glass',
      tags: ['translucent', 'frosted', 'privacy', 'diffuse'],
      material: {
        ...createDefaultPBRMaterial('glass_frosted', 'Frosted Glass'),
        baseColor: [0.85, 0.85, 0.90],
        metallic: 0.0,
        roughness: 0.6,
        ao: 1.0,
        normalScale: 0.5,
        alphaMode: 'BLEND',
        alphaCutoff: 0.1,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('glass_frosted_lod0', 'Frosted Glass LOD0'), baseColor: [0.85, 0.85, 0.90], metallic: 0.0, roughness: 0.6, ao: 1.0, normalScale: 0.5, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: 20.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('glass_frosted_lod1', 'Frosted Glass LOD1'), baseColor: [0.85, 0.85, 0.90], metallic: 0.0, roughness: 0.7, ao: 1.0, normalScale: 0.25, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: 100.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('glass_frosted_lod2', 'Frosted Glass LOD2'), baseColor: [0.85, 0.85, 0.90], metallic: 0.0, roughness: 0.8, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'glass_colored',
      name: 'Stained Glass',
      category: 'GLASS',
      description: 'Colored artistic glass',
      tags: ['colored', 'artistic', 'church', 'decorative'],
      material: {
        ...createDefaultPBRMaterial('glass_colored', 'Stained Glass'),
        baseColor: [0.80, 0.20, 0.20],
        metallic: 0.0,
        roughness: 0.1,
        ao: 1.0,
        normalScale: 0.0,
        alphaMode: 'BLEND',
        alphaCutoff: 0.1,
        emissive: [0.1, 0.02, 0.02],
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('glass_colored_lod0', 'Stained Glass LOD0'), baseColor: [0.80, 0.20, 0.20], metallic: 0.0, roughness: 0.1, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1, emissive: [0.1, 0.02, 0.02] }, textureScale: 1.0, maxDistance: 20.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('glass_colored_lod1', 'Stained Glass LOD1'), baseColor: [0.80, 0.20, 0.20], metallic: 0.0, roughness: 0.2, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1, emissive: [0.05, 0.01, 0.01] }, textureScale: 1.0, maxDistance: 100.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('glass_colored_lod2', 'Stained Glass LOD2'), baseColor: [0.80, 0.20, 0.20], metallic: 0.0, roughness: 0.3, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1, emissive: [0.0, 0.0, 0.0] }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
  ];
}

// ============================================================================
// Water Materials
// ============================================================================

function createWaterPresets(): MaterialPreset[] {
  return [
    {
      id: 'water_ocean',
      name: 'Ocean Water',
      category: 'WATER',
      description: 'Deep ocean water with volume absorption',
      tags: ['deep', 'volume', 'absorption', 'waves'],
      material: {
        ...createDefaultPBRMaterial('water_ocean', 'Ocean Water'),
        baseColor: [0.02, 0.15, 0.35],
        metallic: 0.0,
        roughness: 0.05,
        ao: 1.0,
        normalScale: 0.0,
        alphaMode: 'BLEND',
        alphaCutoff: 0.05,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('water_ocean_lod0', 'Ocean Water LOD0'), baseColor: [0.02, 0.15, 0.35], metallic: 0.0, roughness: 0.05, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.05 }, textureScale: 1.0, maxDistance: 50.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('water_ocean_lod1', 'Ocean Water LOD1'), baseColor: [0.02, 0.15, 0.35], metallic: 0.0, roughness: 0.1, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.05 }, textureScale: 1.0, maxDistance: 500.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('water_ocean_lod2', 'Ocean Water LOD2'), baseColor: [0.02, 0.15, 0.35], metallic: 0.0, roughness: 0.2, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.05 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'water_tropical',
      name: 'Tropical Water',
      category: 'WATER',
      description: 'Clear shallow tropical water',
      tags: ['shallow', 'clear', 'tropical', 'coral'],
      material: {
        ...createDefaultPBRMaterial('water_tropical', 'Tropical Water'),
        baseColor: [0.10, 0.55, 0.65],
        metallic: 0.0,
        roughness: 0.03,
        ao: 1.0,
        normalScale: 0.0,
        alphaMode: 'BLEND',
        alphaCutoff: 0.05,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('water_tropical_lod0', 'Tropical Water LOD0'), baseColor: [0.10, 0.55, 0.65], metallic: 0.0, roughness: 0.03, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.05 }, textureScale: 1.0, maxDistance: 50.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('water_tropical_lod1', 'Tropical Water LOD1'), baseColor: [0.10, 0.55, 0.65], metallic: 0.0, roughness: 0.08, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.05 }, textureScale: 1.0, maxDistance: 500.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('water_tropical_lod2', 'Tropical Water LOD2'), baseColor: [0.10, 0.55, 0.65], metallic: 0.0, roughness: 0.15, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.05 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'water_river',
      name: 'River Water',
      category: 'WATER',
      description: 'Flowing river with sediment',
      tags: ['flowing', 'sediment', 'freshwater', 'current'],
      material: {
        ...createDefaultPBRMaterial('water_river', 'River Water'),
        baseColor: [0.15, 0.25, 0.30],
        metallic: 0.0,
        roughness: 0.1,
        ao: 1.0,
        normalScale: 0.0,
        alphaMode: 'BLEND',
        alphaCutoff: 0.05,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('water_river_lod0', 'River Water LOD0'), baseColor: [0.15, 0.25, 0.30], metallic: 0.0, roughness: 0.1, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.05 }, textureScale: 1.0, maxDistance: 50.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('water_river_lod1', 'River Water LOD1'), baseColor: [0.15, 0.25, 0.30], metallic: 0.0, roughness: 0.2, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.05 }, textureScale: 1.0, maxDistance: 500.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('water_river_lod2', 'River Water LOD2'), baseColor: [0.15, 0.25, 0.30], metallic: 0.0, roughness: 0.3, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.05 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'water_swamp',
      name: 'Swamp Water',
      category: 'WATER',
      description: 'Murky stagnant water with organic matter',
      tags: ['murky', 'stagnant', 'organic', 'dark'],
      material: {
        ...createDefaultPBRMaterial('water_swamp', 'Swamp Water'),
        baseColor: [0.08, 0.12, 0.08],
        metallic: 0.0,
        roughness: 0.2,
        ao: 0.8,
        normalScale: 0.0,
        alphaMode: 'BLEND',
        alphaCutoff: 0.1,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('water_swamp_lod0', 'Swamp Water LOD0'), baseColor: [0.08, 0.12, 0.08], metallic: 0.0, roughness: 0.2, ao: 0.8, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: 50.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('water_swamp_lod1', 'Swamp Water LOD1'), baseColor: [0.08, 0.12, 0.08], metallic: 0.0, roughness: 0.3, ao: 0.7, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: 500.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('water_swamp_lod2', 'Swamp Water LOD2'), baseColor: [0.08, 0.12, 0.08], metallic: 0.0, roughness: 0.4, ao: 0.6, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
  ];
}

// ============================================================================
// Organic Materials
// ============================================================================

function createOrganicPresets(): MaterialPreset[] {
  return [
    {
      id: 'organic_flesh',
      name: 'Raw Flesh',
      category: 'ORGANIC',
      description: 'Raw muscle tissue',
      tags: ['meat', 'muscle', 'biological', 'gore'],
      material: {
        ...createDefaultPBRMaterial('organic_flesh', 'Raw Flesh'),
        baseColor: [0.65, 0.25, 0.20],
        metallic: 0.0,
        roughness: 0.55,
        ao: 0.8,
        normalScale: 0.8,
        emissive: [0.005, 0.001, 0.001],
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('organic_flesh_lod0', 'Raw Flesh LOD0'), baseColor: [0.65, 0.25, 0.20], metallic: 0.0, roughness: 0.55, ao: 0.8, normalScale: 0.8, emissive: [0.005, 0.001, 0.001] }, textureScale: 1.0, maxDistance: 5.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('organic_flesh_lod1', 'Raw Flesh LOD1'), baseColor: [0.65, 0.25, 0.20], metallic: 0.0, roughness: 0.65, ao: 0.7, normalScale: 0.4, emissive: [0.002, 0.0005, 0.0005] }, textureScale: 0.5, maxDistance: 25.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('organic_flesh_lod2', 'Raw Flesh LOD2'), baseColor: [0.65, 0.25, 0.20], metallic: 0.0, roughness: 0.75, ao: 0.6, normalScale: 0.0, emissive: [0.0, 0.0, 0.0] }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'organic_bone',
      name: 'Bone',
      category: 'ORGANIC',
      description: 'Dry skeletal bone',
      tags: ['skeleton', 'calcium', 'hard', 'white'],
      material: {
        ...createDefaultPBRMaterial('organic_bone', 'Bone'),
        baseColor: [0.90, 0.88, 0.82],
        metallic: 0.0,
        roughness: 0.7,
        ao: 0.9,
        normalScale: 0.5,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('organic_bone_lod0', 'Bone LOD0'), baseColor: [0.90, 0.88, 0.82], metallic: 0.0, roughness: 0.7, ao: 0.9, normalScale: 0.5 }, textureScale: 1.0, maxDistance: 5.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('organic_bone_lod1', 'Bone LOD1'), baseColor: [0.90, 0.88, 0.82], metallic: 0.0, roughness: 0.8, ao: 0.8, normalScale: 0.25 }, textureScale: 0.5, maxDistance: 25.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('organic_bone_lod2', 'Bone LOD2'), baseColor: [0.90, 0.88, 0.82], metallic: 0.0, roughness: 0.9, ao: 0.7, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
  ];
}

// ============================================================================
// Synthetic Materials
// ============================================================================

function createSyntheticPresets(): MaterialPreset[] {
  return [
    {
      id: 'synthetic_plastic_abs',
      name: 'ABS Plastic',
      category: 'SYNTHETIC',
      description: 'Common thermoplastic, matte finish',
      tags: ['plastic', 'thermoplastic', 'matte', 'consumer'],
      material: {
        ...createDefaultPBRMaterial('synthetic_plastic_abs', 'ABS Plastic'),
        baseColor: [0.80, 0.80, 0.82],
        metallic: 0.0,
        roughness: 0.5,
        ao: 1.0,
        normalScale: 0.1,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('synthetic_plastic_abs_lod0', 'ABS Plastic LOD0'), baseColor: [0.80, 0.80, 0.82], metallic: 0.0, roughness: 0.5, ao: 1.0, normalScale: 0.1 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('synthetic_plastic_abs_lod1', 'ABS Plastic LOD1'), baseColor: [0.80, 0.80, 0.82], metallic: 0.0, roughness: 0.6, ao: 0.9, normalScale: 0.05 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('synthetic_plastic_abs_lod2', 'ABS Plastic LOD2'), baseColor: [0.80, 0.80, 0.82], metallic: 0.0, roughness: 0.7, ao: 0.8, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'synthetic_rubber',
      name: 'Rubber',
      category: 'SYNTHETIC',
      description: 'Elastic rubber, high friction',
      tags: ['elastic', 'high-friction', 'tire', 'seal'],
      material: {
        ...createDefaultPBRMaterial('synthetic_rubber', 'Rubber'),
        baseColor: [0.12, 0.12, 0.13],
        metallic: 0.0,
        roughness: 0.95,
        ao: 0.85,
        normalScale: 0.3,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('synthetic_rubber_lod0', 'Rubber LOD0'), baseColor: [0.12, 0.12, 0.13], metallic: 0.0, roughness: 0.95, ao: 0.85, normalScale: 0.3 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('synthetic_rubber_lod1', 'Rubber LOD1'), baseColor: [0.12, 0.12, 0.13], metallic: 0.0, roughness: 0.98, ao: 0.75, normalScale: 0.15 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('synthetic_rubber_lod2', 'Rubber LOD2'), baseColor: [0.12, 0.12, 0.13], metallic: 0.0, roughness: 1.0, ao: 0.65, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'synthetic_carbon_fiber',
      name: 'Carbon Fiber',
      category: 'SYNTHETIC',
      description: 'Woven carbon fiber composite',
      tags: ['composite', 'woven', 'lightweight', 'high-tech'],
      material: {
        ...createDefaultPBRMaterial('synthetic_carbon_fiber', 'Carbon Fiber'),
        baseColor: [0.15, 0.15, 0.16],
        metallic: 0.0,
        roughness: 0.4,
        ao: 0.95,
        normalScale: 2.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('synthetic_carbon_fiber_lod0', 'Carbon Fiber LOD0'), baseColor: [0.15, 0.15, 0.16], metallic: 0.0, roughness: 0.4, ao: 0.95, normalScale: 2.0 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('synthetic_carbon_fiber_lod1', 'Carbon Fiber LOD1'), baseColor: [0.15, 0.15, 0.16], metallic: 0.0, roughness: 0.5, ao: 0.85, normalScale: 1.0 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('synthetic_carbon_fiber_lod2', 'Carbon Fiber LOD2'), baseColor: [0.15, 0.15, 0.16], metallic: 0.0, roughness: 0.6, ao: 0.75, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
  ];
}

// ============================================================================
// Terrain Materials
// ============================================================================

function createTerrainPresets(): MaterialPreset[] {
  return [
    {
      id: 'terrain_grass',
      name: 'Grass',
      category: 'TERRAIN',
      description: 'Healthy green grass blades',
      tags: ['grass', 'green', 'vegetation', 'ground'],
      material: {
        ...createDefaultPBRMaterial('terrain_grass', 'Grass'),
        baseColor: [0.25, 0.55, 0.15],
        metallic: 0.0,
        roughness: 0.85,
        ao: 0.7,
        normalScale: 0.5,
        alphaMode: 'MASK',
        alphaCutoff: 0.5,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('terrain_grass_lod0', 'Grass LOD0'), baseColor: [0.25, 0.55, 0.15], metallic: 0.0, roughness: 0.85, ao: 0.7, normalScale: 0.5, alphaMode: 'MASK', alphaCutoff: 0.5 }, textureScale: 1.0, maxDistance: 30.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('terrain_grass_lod1', 'Grass LOD1'), baseColor: [0.25, 0.55, 0.15], metallic: 0.0, roughness: 0.9, ao: 0.6, normalScale: 0.25, alphaMode: 'MASK', alphaCutoff: 0.5 }, textureScale: 0.5, maxDistance: 100.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('terrain_grass_lod2', 'Grass LOD2'), baseColor: [0.25, 0.55, 0.15], metallic: 0.0, roughness: 0.95, ao: 0.5, normalScale: 0.0, alphaMode: 'OPAQUE', alphaCutoff: 0.5 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'terrain_dirt',
      name: 'Dirt',
      category: 'TERRAIN',
      description: 'Bare earth soil',
      tags: ['soil', 'earth', 'brown', 'ground'],
      material: {
        ...createDefaultPBRMaterial('terrain_dirt', 'Dirt'),
        baseColor: [0.35, 0.28, 0.20],
        metallic: 0.0,
        roughness: 0.95,
        ao: 0.8,
        normalScale: 1.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('terrain_dirt_lod0', 'Dirt LOD0'), baseColor: [0.35, 0.28, 0.20], metallic: 0.0, roughness: 0.95, ao: 0.8, normalScale: 1.0 }, textureScale: 1.0, maxDistance: 30.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('terrain_dirt_lod1', 'Dirt LOD1'), baseColor: [0.35, 0.28, 0.20], metallic: 0.0, roughness: 0.98, ao: 0.7, normalScale: 0.5 }, textureScale: 0.5, maxDistance: 100.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('terrain_dirt_lod2', 'Dirt LOD2'), baseColor: [0.35, 0.28, 0.20], metallic: 0.0, roughness: 1.0, ao: 0.6, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'terrain_sand',
      name: 'Sand',
      category: 'TERRAIN',
      description: 'Fine desert sand',
      tags: ['desert', 'fine', 'beach', 'ground'],
      material: {
        ...createDefaultPBRMaterial('terrain_sand', 'Sand'),
        baseColor: [0.85, 0.78, 0.60],
        metallic: 0.0,
        roughness: 0.9,
        ao: 0.85,
        normalScale: 0.5,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('terrain_sand_lod0', 'Sand LOD0'), baseColor: [0.85, 0.78, 0.60], metallic: 0.0, roughness: 0.9, ao: 0.85, normalScale: 0.5 }, textureScale: 1.0, maxDistance: 30.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('terrain_sand_lod1', 'Sand LOD1'), baseColor: [0.85, 0.78, 0.60], metallic: 0.0, roughness: 0.95, ao: 0.75, normalScale: 0.25 }, textureScale: 0.5, maxDistance: 100.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('terrain_sand_lod2', 'Sand LOD2'), baseColor: [0.85, 0.78, 0.60], metallic: 0.0, roughness: 1.0, ao: 0.65, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'terrain_snow',
      name: 'Snow',
      category: 'TERRAIN',
      description: 'Fresh fallen snow',
      tags: ['winter', 'white', 'cold', 'ground'],
      material: {
        ...createDefaultPBRMaterial('terrain_snow', 'Snow'),
        baseColor: [0.98, 0.98, 0.99],
        metallic: 0.0,
        roughness: 0.7,
        ao: 0.9,
        normalScale: 0.3,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('terrain_snow_lod0', 'Snow LOD0'), baseColor: [0.98, 0.98, 0.99], metallic: 0.0, roughness: 0.7, ao: 0.9, normalScale: 0.3 }, textureScale: 1.0, maxDistance: 30.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('terrain_snow_lod1', 'Snow LOD1'), baseColor: [0.98, 0.98, 0.99], metallic: 0.0, roughness: 0.8, ao: 0.8, normalScale: 0.15 }, textureScale: 0.5, maxDistance: 100.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('terrain_snow_lod2', 'Snow LOD2'), baseColor: [0.98, 0.98, 0.99], metallic: 0.0, roughness: 0.9, ao: 0.7, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'terrain_mud',
      name: 'Mud',
      category: 'TERRAIN',
      description: 'Wet muddy ground',
      tags: ['wet', 'muddy', 'brown', 'ground'],
      material: {
        ...createDefaultPBRMaterial('terrain_mud', 'Mud'),
        baseColor: [0.25, 0.20, 0.15],
        metallic: 0.0,
        roughness: 0.6,
        ao: 0.7,
        normalScale: 1.2,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('terrain_mud_lod0', 'Mud LOD0'), baseColor: [0.25, 0.20, 0.15], metallic: 0.0, roughness: 0.6, ao: 0.7, normalScale: 1.2 }, textureScale: 1.0, maxDistance: 30.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('terrain_mud_lod1', 'Mud LOD1'), baseColor: [0.25, 0.20, 0.15], metallic: 0.0, roughness: 0.7, ao: 0.6, normalScale: 0.6 }, textureScale: 0.5, maxDistance: 100.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('terrain_mud_lod2', 'Mud LOD2'), baseColor: [0.25, 0.20, 0.15], metallic: 0.0, roughness: 0.8, ao: 0.5, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'terrain_rock',
      name: 'Rocky Ground',
      category: 'TERRAIN',
      description: 'Exposed bedrock and gravel',
      tags: ['rock', 'gravel', 'bedrock', 'ground'],
      material: {
        ...createDefaultPBRMaterial('terrain_rock', 'Rocky Ground'),
        baseColor: [0.40, 0.38, 0.36],
        metallic: 0.0,
        roughness: 0.85,
        ao: 0.75,
        normalScale: 1.5,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('terrain_rock_lod0', 'Rocky Ground LOD0'), baseColor: [0.40, 0.38, 0.36], metallic: 0.0, roughness: 0.85, ao: 0.75, normalScale: 1.5 }, textureScale: 1.0, maxDistance: 30.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('terrain_rock_lod1', 'Rocky Ground LOD1'), baseColor: [0.40, 0.38, 0.36], metallic: 0.0, roughness: 0.9, ao: 0.65, normalScale: 0.75 }, textureScale: 0.5, maxDistance: 100.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('terrain_rock_lod2', 'Rocky Ground LOD2'), baseColor: [0.40, 0.38, 0.36], metallic: 0.0, roughness: 0.95, ao: 0.55, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
  ];
}

// ============================================================================
// Vegetation Materials
// ============================================================================

function createVegetationPresets(): MaterialPreset[] {
  return [
    {
      id: 'vegetation_leaves_broadleaf',
      name: 'Broadleaf Leaves',
      category: 'VEGETATION',
      description: 'Deciduous tree leaves',
      tags: ['leaves', 'deciduous', 'broadleaf', 'tree'],
      material: {
        ...createDefaultPBRMaterial('vegetation_leaves_broadleaf', 'Broadleaf Leaves'),
        baseColor: [0.20, 0.50, 0.15],
        metallic: 0.0,
        roughness: 0.7,
        ao: 0.6,
        normalScale: 0.5,
        alphaMode: 'MASK',
        alphaCutoff: 0.5,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('vegetation_leaves_broadleaf_lod0', 'Broadleaf Leaves LOD0'), baseColor: [0.20, 0.50, 0.15], metallic: 0.0, roughness: 0.7, ao: 0.6, normalScale: 0.5, alphaMode: 'MASK', alphaCutoff: 0.5 }, textureScale: 1.0, maxDistance: 30.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('vegetation_leaves_broadleaf_lod1', 'Broadleaf Leaves LOD1'), baseColor: [0.20, 0.50, 0.15], metallic: 0.0, roughness: 0.8, ao: 0.5, normalScale: 0.25, alphaMode: 'MASK', alphaCutoff: 0.5 }, textureScale: 0.5, maxDistance: 100.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('vegetation_leaves_broadleaf_lod2', 'Broadleaf Leaves LOD2'), baseColor: [0.20, 0.50, 0.15], metallic: 0.0, roughness: 0.9, ao: 0.4, normalScale: 0.0, alphaMode: 'OPAQUE', alphaCutoff: 0.5 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'vegetation_leaves_needle',
      name: 'Pine Needles',
      category: 'VEGETATION',
      description: 'Coniferous pine needles',
      tags: ['needles', 'coniferous', 'pine', 'tree'],
      material: {
        ...createDefaultPBRMaterial('vegetation_leaves_needle', 'Pine Needles'),
        baseColor: [0.15, 0.35, 0.12],
        metallic: 0.0,
        roughness: 0.75,
        ao: 0.5,
        normalScale: 1.0,
        alphaMode: 'MASK',
        alphaCutoff: 0.3,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('vegetation_leaves_needle_lod0', 'Pine Needles LOD0'), baseColor: [0.15, 0.35, 0.12], metallic: 0.0, roughness: 0.75, ao: 0.5, normalScale: 1.0, alphaMode: 'MASK', alphaCutoff: 0.3 }, textureScale: 1.0, maxDistance: 30.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('vegetation_leaves_needle_lod1', 'Pine Needles LOD1'), baseColor: [0.15, 0.35, 0.12], metallic: 0.0, roughness: 0.85, ao: 0.4, normalScale: 0.5, alphaMode: 'MASK', alphaCutoff: 0.3 }, textureScale: 0.5, maxDistance: 100.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('vegetation_leaves_needle_lod2', 'Pine Needles LOD2'), baseColor: [0.15, 0.35, 0.12], metallic: 0.0, roughness: 0.9, ao: 0.3, normalScale: 0.0, alphaMode: 'OPAQUE', alphaCutoff: 0.3 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'vegetation_bark',
      name: 'Tree Bark',
      category: 'VEGETATION',
      description: 'Rough tree bark texture',
      tags: ['bark', 'tree', 'rough', 'trunk'],
      material: {
        ...createDefaultPBRMaterial('vegetation_bark', 'Tree Bark'),
        baseColor: [0.30, 0.22, 0.15],
        metallic: 0.0,
        roughness: 0.9,
        ao: 0.6,
        normalScale: 2.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('vegetation_bark_lod0', 'Tree Bark LOD0'), baseColor: [0.30, 0.22, 0.15], metallic: 0.0, roughness: 0.9, ao: 0.6, normalScale: 2.0 }, textureScale: 1.0, maxDistance: 15.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('vegetation_bark_lod1', 'Tree Bark LOD1'), baseColor: [0.30, 0.22, 0.15], metallic: 0.0, roughness: 0.95, ao: 0.5, normalScale: 1.0 }, textureScale: 0.5, maxDistance: 75.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('vegetation_bark_lod2', 'Tree Bark LOD2'), baseColor: [0.30, 0.22, 0.15], metallic: 0.0, roughness: 1.0, ao: 0.4, normalScale: 0.0 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
    {
      id: 'vegetation_flower',
      name: 'Flower Petals',
      category: 'VEGETATION',
      description: 'Colorful flower petals',
      tags: ['flower', 'petals', 'colorful', 'plant'],
      material: {
        ...createDefaultPBRMaterial('vegetation_flower', 'Flower Petals'),
        baseColor: [0.95, 0.30, 0.40],
        metallic: 0.0,
        roughness: 0.5,
        ao: 0.8,
        normalScale: 0.3,
        alphaMode: 'MASK',
        alphaCutoff: 0.4,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('vegetation_flower_lod0', 'Flower Petals LOD0'), baseColor: [0.95, 0.30, 0.40], metallic: 0.0, roughness: 0.5, ao: 0.8, normalScale: 0.3, alphaMode: 'MASK', alphaCutoff: 0.4 }, textureScale: 1.0, maxDistance: 10.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('vegetation_flower_lod1', 'Flower Petals LOD1'), baseColor: [0.95, 0.30, 0.40], metallic: 0.0, roughness: 0.6, ao: 0.7, normalScale: 0.15, alphaMode: 'MASK', alphaCutoff: 0.4 }, textureScale: 0.5, maxDistance: 50.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('vegetation_flower_lod2', 'Flower Petals LOD2'), baseColor: [0.95, 0.30, 0.40], metallic: 0.0, roughness: 0.7, ao: 0.6, normalScale: 0.0, alphaMode: 'OPAQUE', alphaCutoff: 0.4 }, textureScale: 0.25, maxDistance: Infinity },
      ],
    },
  ];
}

// ============================================================================
// Particle Materials
// ============================================================================

function createParticlePresets(): MaterialPreset[] {
  return [
    {
      id: 'particle_fire',
      name: 'Fire Particle',
      category: 'PARTICLE',
      description: 'Emissive fire particle',
      tags: ['fire', 'emissive', 'particle', 'additive'],
      material: {
        ...createDefaultPBRMaterial('particle_fire', 'Fire Particle'),
        baseColor: [1.0, 0.5, 0.1],
        metallic: 0.0,
        roughness: 1.0,
        ao: 1.0,
        normalScale: 0.0,
        emissive: [2.0, 0.8, 0.2],
        alphaMode: 'BLEND',
        alphaCutoff: 0.01,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('particle_fire_lod0', 'Fire Particle LOD0'), baseColor: [1.0, 0.5, 0.1], metallic: 0.0, roughness: 1.0, ao: 1.0, normalScale: 0.0, emissive: [2.0, 0.8, 0.2], alphaMode: 'BLEND', alphaCutoff: 0.01 }, textureScale: 1.0, maxDistance: 50.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('particle_fire_lod1', 'Fire Particle LOD1'), baseColor: [1.0, 0.5, 0.1], metallic: 0.0, roughness: 1.0, ao: 1.0, normalScale: 0.0, emissive: [1.0, 0.4, 0.1], alphaMode: 'BLEND', alphaCutoff: 0.01 }, textureScale: 1.0, maxDistance: 200.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('particle_fire_lod2', 'Fire Particle LOD2'), baseColor: [1.0, 0.5, 0.1], metallic: 0.0, roughness: 1.0, ao: 1.0, normalScale: 0.0, emissive: [0.5, 0.2, 0.05], alphaMode: 'BLEND', alphaCutoff: 0.01 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'particle_smoke',
      name: 'Smoke Particle',
      category: 'PARTICLE',
      description: 'Volumetric smoke particle',
      tags: ['smoke', 'volumetric', 'particle', 'transparent'],
      material: {
        ...createDefaultPBRMaterial('particle_smoke', 'Smoke Particle'),
        baseColor: [0.3, 0.3, 0.35],
        metallic: 0.0,
        roughness: 1.0,
        ao: 0.5,
        normalScale: 0.0,
        alphaMode: 'BLEND',
        alphaCutoff: 0.05,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('particle_smoke_lod0', 'Smoke Particle LOD0'), baseColor: [0.3, 0.3, 0.35], metallic: 0.0, roughness: 1.0, ao: 0.5, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.05 }, textureScale: 1.0, maxDistance: 50.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('particle_smoke_lod1', 'Smoke Particle LOD1'), baseColor: [0.3, 0.3, 0.35], metallic: 0.0, roughness: 1.0, ao: 0.4, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.05 }, textureScale: 1.0, maxDistance: 200.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('particle_smoke_lod2', 'Smoke Particle LOD2'), baseColor: [0.3, 0.3, 0.35], metallic: 0.0, roughness: 1.0, ao: 0.3, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.05 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'particle_spark',
      name: 'Spark Particle',
      category: 'PARTICLE',
      description: 'Bright metallic spark',
      tags: ['spark', 'emissive', 'metallic', 'particle'],
      material: {
        ...createDefaultPBRMaterial('particle_spark', 'Spark Particle'),
        baseColor: [1.0, 0.9, 0.5],
        metallic: 1.0,
        roughness: 0.1,
        ao: 1.0,
        normalScale: 0.0,
        emissive: [5.0, 3.0, 1.0],
        alphaMode: 'BLEND',
        alphaCutoff: 0.01,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('particle_spark_lod0', 'Spark Particle LOD0'), baseColor: [1.0, 0.9, 0.5], metallic: 1.0, roughness: 0.1, ao: 1.0, normalScale: 0.0, emissive: [5.0, 3.0, 1.0], alphaMode: 'BLEND', alphaCutoff: 0.01 }, textureScale: 1.0, maxDistance: 50.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('particle_spark_lod1', 'Spark Particle LOD1'), baseColor: [1.0, 0.9, 0.5], metallic: 1.0, roughness: 0.2, ao: 1.0, normalScale: 0.0, emissive: [2.0, 1.5, 0.5], alphaMode: 'BLEND', alphaCutoff: 0.01 }, textureScale: 1.0, maxDistance: 200.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('particle_spark_lod2', 'Spark Particle LOD2'), baseColor: [1.0, 0.9, 0.5], metallic: 1.0, roughness: 0.3, ao: 1.0, normalScale: 0.0, emissive: [1.0, 0.7, 0.2], alphaMode: 'BLEND', alphaCutoff: 0.01 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'particle_magic',
      name: 'Magic Particle',
      category: 'PARTICLE',
      description: 'Glowing magical particle',
      tags: ['magic', 'glowing', 'fantasy', 'particle'],
      material: {
        ...createDefaultPBRMaterial('particle_magic', 'Magic Particle'),
        baseColor: [0.5, 0.2, 0.9],
        metallic: 0.0,
        roughness: 0.2,
        ao: 1.0,
        normalScale: 0.0,
        emissive: [1.5, 0.5, 3.0],
        alphaMode: 'BLEND',
        alphaCutoff: 0.01,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('particle_magic_lod0', 'Magic Particle LOD0'), baseColor: [0.5, 0.2, 0.9], metallic: 0.0, roughness: 0.2, ao: 1.0, normalScale: 0.0, emissive: [1.5, 0.5, 3.0], alphaMode: 'BLEND', alphaCutoff: 0.01 }, textureScale: 1.0, maxDistance: 50.0 },
        { lodLevel: 1, material: { ...createDefaultPBRMaterial('particle_magic_lod1', 'Magic Particle LOD1'), baseColor: [0.5, 0.2, 0.9], metallic: 0.0, roughness: 0.3, ao: 1.0, normalScale: 0.0, emissive: [0.7, 0.2, 1.5], alphaMode: 'BLEND', alphaCutoff: 0.01 }, textureScale: 1.0, maxDistance: 200.0 },
        { lodLevel: 2, material: { ...createDefaultPBRMaterial('particle_magic_lod2', 'Magic Particle LOD2'), baseColor: [0.5, 0.2, 0.9], metallic: 0.0, roughness: 0.4, ao: 1.0, normalScale: 0.0, emissive: [0.3, 0.1, 0.7], alphaMode: 'BLEND', alphaCutoff: 0.01 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
  ];
}

// ============================================================================
// UI Materials
// ============================================================================

function createUIPresets(): MaterialPreset[] {
  return [
    {
      id: 'ui_button_primary',
      name: 'Primary Button',
      category: 'UI',
      description: 'Primary action button material',
      tags: ['button', 'primary', 'interactive', 'ui'],
      material: {
        ...createDefaultPBRMaterial('ui_button_primary', 'Primary Button'),
        baseColor: [0.20, 0.45, 0.90],
        metallic: 0.0,
        roughness: 0.3,
        ao: 1.0,
        normalScale: 0.0,
        emissive: [0.02, 0.05, 0.15],
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('ui_button_primary_lod0', 'Primary Button LOD0'), baseColor: [0.20, 0.45, 0.90], metallic: 0.0, roughness: 0.3, ao: 1.0, normalScale: 0.0, emissive: [0.02, 0.05, 0.15] }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'ui_panel',
      name: 'UI Panel',
      category: 'UI',
      description: 'Semi-transparent UI panel background',
      tags: ['panel', 'background', 'translucent', 'ui'],
      material: {
        ...createDefaultPBRMaterial('ui_panel', 'UI Panel'),
        baseColor: [0.10, 0.10, 0.15],
        metallic: 0.0,
        roughness: 0.5,
        ao: 1.0,
        normalScale: 0.0,
        alphaMode: 'BLEND',
        alphaCutoff: 0.1,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('ui_panel_lod0', 'UI Panel LOD0'), baseColor: [0.10, 0.10, 0.15], metallic: 0.0, roughness: 0.5, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'ui_text',
      name: 'UI Text',
      category: 'UI',
      description: 'High contrast text material',
      tags: ['text', 'high-contrast', 'readable', 'ui'],
      material: {
        ...createDefaultPBRMaterial('ui_text', 'UI Text'),
        baseColor: [0.98, 0.98, 0.98],
        metallic: 0.0,
        roughness: 0.9,
        ao: 1.0,
        normalScale: 0.0,
        alphaMode: 'BLEND',
        alphaCutoff: 0.5,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('ui_text_lod0', 'UI Text LOD0'), baseColor: [0.98, 0.98, 0.98], metallic: 0.0, roughness: 0.9, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.5 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
  ];
}

// ============================================================================
// Debug Materials
// ============================================================================

function createDebugPresets(): MaterialPreset[] {
  return [
    {
      id: 'debug_normals',
      name: 'Debug Normals',
      category: 'DEBUG',
      description: 'Visualize surface normals as RGB',
      tags: ['debug', 'normals', 'visualization', 'development'],
      material: {
        ...createDefaultPBRMaterial('debug_normals', 'Debug Normals'),
        baseColor: [0.5, 0.5, 1.0],
        metallic: 0.0,
        roughness: 0.5,
        ao: 1.0,
        normalScale: 0.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('debug_normals_lod0', 'Debug Normals LOD0'), baseColor: [0.5, 0.5, 1.0], metallic: 0.0, roughness: 0.5, ao: 1.0, normalScale: 0.0 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'debug_uv',
      name: 'Debug UV',
      category: 'DEBUG',
      description: 'Visualize UV coordinates',
      tags: ['debug', 'uv', 'visualization', 'development'],
      material: {
        ...createDefaultPBRMaterial('debug_uv', 'Debug UV'),
        baseColor: [1.0, 1.0, 1.0],
        metallic: 0.0,
        roughness: 0.5,
        ao: 1.0,
        normalScale: 0.0,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('debug_uv_lod0', 'Debug UV LOD0'), baseColor: [1.0, 1.0, 1.0], metallic: 0.0, roughness: 0.5, ao: 1.0, normalScale: 0.0 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'debug_wireframe',
      name: 'Debug Wireframe',
      category: 'DEBUG',
      description: 'Wireframe overlay material',
      tags: ['debug', 'wireframe', 'visualization', 'development'],
      material: {
        ...createDefaultPBRMaterial('debug_wireframe', 'Debug Wireframe'),
        baseColor: [1.0, 1.0, 1.0],
        metallic: 0.0,
        roughness: 1.0,
        ao: 1.0,
        normalScale: 0.0,
        alphaMode: 'BLEND',
        alphaCutoff: 0.01,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('debug_wireframe_lod0', 'Debug Wireframe LOD0'), baseColor: [1.0, 1.0, 1.0], metallic: 0.0, roughness: 1.0, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.01 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
    {
      id: 'debug_overdraw',
      name: 'Debug Overdraw',
      category: 'DEBUG',
      description: 'Overdraw visualization',
      tags: ['debug', 'overdraw', 'performance', 'development'],
      material: {
        ...createDefaultPBRMaterial('debug_overdraw', 'Debug Overdraw'),
        baseColor: [1.0, 0.0, 1.0],
        metallic: 0.0,
        roughness: 0.5,
        ao: 1.0,
        normalScale: 0.0,
        alphaMode: 'BLEND',
        alphaCutoff: 0.1,
      },
      lodVariants: [
        { lodLevel: 0, material: { ...createDefaultPBRMaterial('debug_overdraw_lod0', 'Debug Overdraw LOD0'), baseColor: [1.0, 0.0, 1.0], metallic: 0.0, roughness: 0.5, ao: 1.0, normalScale: 0.0, alphaMode: 'BLEND', alphaCutoff: 0.1 }, textureScale: 1.0, maxDistance: Infinity },
      ],
    },
  ];
}