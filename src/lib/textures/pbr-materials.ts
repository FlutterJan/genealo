import * as THREE from 'three';

export type ProceduralMaterialKind =
  | 'bark'
  | 'travertine'
  | 'walnut'
  | 'brass'
  | 'cottonPaper'
  | 'foliage';

export interface ProceduralPbrMapSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

const mapCache = new Map<ProceduralMaterialKind, ProceduralPbrMapSet>();

function createFallbackTexture(r: number, g: number, b: number, isColor: boolean): THREE.DataTexture {
  const data = new Uint8Array([r, g, b, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function configureLoadedTexture(
  tex: THREE.Texture,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  wrap: THREE.Wrapping = THREE.RepeatWrapping
): THREE.Texture {
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

const TEXTURE_SPECS: Record<
  ProceduralMaterialKind,
  {
    albedo?: string;
    normal: string;
    roughness: string;
    repeatX: number;
    repeatY: number;
    clamp?: boolean;
    fallbackAlbedo: [number, number, number];
  }
> = {
  bark: {
    albedo: '/textures/bark-albedo.webp?v=6.0',
    normal: '/textures/bark-normal.webp?v=6.0',
    roughness: '/textures/bark-roughness.webp?v=6.0',
    repeatX: 2,
    repeatY: 3,
    fallbackAlbedo: [124, 100, 76],
  },
  travertine: {
    albedo: '/textures/travertine-albedo.webp?v=6.0',
    normal: '/textures/travertine-normal.webp?v=6.0',
    roughness: '/textures/travertine-roughness.webp?v=6.0',
    repeatX: 3,
    repeatY: 3,
    fallbackAlbedo: [228, 218, 200],
  },
  walnut: {
    albedo: '/textures/walnut-albedo.webp?v=6.0',
    normal: '/textures/walnut-normal.webp?v=6.0',
    roughness: '/textures/walnut-roughness.webp?v=6.0',
    repeatX: 1,
    repeatY: 1,
    fallbackAlbedo: [92, 68, 50],
  },
  brass: {
    normal: '/textures/brass-normal.webp?v=6.0',
    roughness: '/textures/brass-roughness.webp?v=6.0',
    repeatX: 2,
    repeatY: 2,
    fallbackAlbedo: [204, 166, 94],
  },
  cottonPaper: {
    albedo: '/textures/paper-albedo.webp?v=6.0',
    normal: '/textures/paper-normal.webp?v=6.0',
    roughness: '/textures/paper-roughness.webp?v=6.0',
    repeatX: 2,
    repeatY: 2,
    fallbackAlbedo: [242, 236, 224],
  },
  foliage: {
    albedo: '/textures/foliage-albedo.webp?v=6.0',
    normal: '/textures/foliage-normal.webp?v=6.0',
    roughness: '/textures/foliage-roughness.webp?v=6.0',
    repeatX: 1,
    repeatY: 1,
    clamp: true,
    fallbackAlbedo: [52, 98, 62],
  },
};

/**
 * Shared client-side singleton cache loading genuine Poly Haven CC0 `.webp` PBR maps
 * and Cycles-rendered botanical foliage twig maps (`anisotropy = 8`, OpenGL `nor_gl`).
 * Safe in SSR/Node unit tests.
 */
export function getProceduralPbrMaps(kind: ProceduralMaterialKind): ProceduralPbrMapSet {
  const existing = mapCache.get(kind);
  if (existing) return existing;

  const spec = TEXTURE_SPECS[kind];
  if (typeof window === 'undefined') {
    const fallback: ProceduralPbrMapSet = {
      map: createFallbackTexture(...spec.fallbackAlbedo, true),
      normalMap: createFallbackTexture(128, 128, 255, false),
      roughnessMap: createFallbackTexture(180, 180, 180, false),
    };
    mapCache.set(kind, fallback);
    return fallback;
  }

  const loader = new THREE.TextureLoader();
  const wrap = spec.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;

  const map = spec.albedo
    ? configureLoadedTexture(loader.load(spec.albedo), true, spec.repeatX, spec.repeatY, wrap)
    : createFallbackTexture(...spec.fallbackAlbedo, true);
  const normalMap = configureLoadedTexture(
    loader.load(spec.normal),
    false,
    spec.repeatX,
    spec.repeatY,
    wrap
  );
  const roughnessMap = configureLoadedTexture(
    loader.load(spec.roughness),
    false,
    spec.repeatX,
    spec.repeatY,
    wrap
  );

  const set: ProceduralPbrMapSet = { map, normalMap, roughnessMap };
  mapCache.set(kind, set);
  return set;
}

/**
 * Disposes all cached PBR textures when the WebGL scene unmounts permanently.
 */
export function disposeProceduralPbrMaps(): void {
  for (const set of mapCache.values()) {
    set.map.dispose();
    set.normalMap.dispose();
    set.roughnessMap.dispose();
  }
  mapCache.clear();
}
