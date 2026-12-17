import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface AtlasTileSpec {
  id: string;
  col: number;
  row: number;
  brand: string;
  title: string;
  sub: string;
  bg: string;
  band: string;
  accent: string;
  mrp: string;
  kind: 'snack' | 'drink' | 'dairy' | 'grain' | 'household' | 'spice';
}

export const PACKAGING_ATLAS_TILES: AtlasTileSpec[] = [
  { id: 'parle', col: 0, row: 0, brand: 'PARLE-G', title: 'GOLD BISCUITS', sub: '250g', bg: '#fef08a', band: '#dc2626', accent: '#78350f', mrp: '₹30', kind: 'snack' },
  { id: 'goodday', col: 1, row: 0, brand: 'BRITANNIA', title: 'GOOD DAY', sub: 'Butter 200g', bg: '#0284c7', band: '#fbbf24', accent: '#dc2626', mrp: '₹45', kind: 'snack' },
  { id: 'lays', col: 2, row: 0, brand: "LAY'S", title: 'MAGIC MASALA', sub: 'Chips 50g', bg: '#1d4ed8', band: '#facc15', accent: '#dc2626', mrp: '₹20', kind: 'snack' },
  { id: 'maggi', col: 3, row: 0, brand: 'MAGGI', title: '2-MIN NOODLES', sub: '4-Pack', bg: '#facc15', band: '#dc2626', accent: '#ffffff', mrp: '₹56', kind: 'snack' },

  { id: 'cadbury', col: 0, row: 1, brand: 'CADBURY', title: 'DAIRY MILK', sub: 'Silk 150g', bg: '#4c1d95', band: '#fbbf24', accent: '#f8fafc', mrp: '₹175', kind: 'snack' },
  { id: 'cola', col: 1, row: 1, brand: 'THUMS UP', title: 'STRONG COLA', sub: '750ml', bg: '#b91c1c', band: '#0f172a', accent: '#f8fafc', mrp: '₹45', kind: 'drink' },
  { id: 'water', col: 2, row: 1, brand: 'BISLERI', title: 'PURE WATER', sub: '1 Litre', bg: '#e0f2fe', band: '#0f766e', accent: '#14b8a6', mrp: '₹20', kind: 'drink' },
  { id: 'juice', col: 3, row: 1, brand: 'REAL', title: 'MIXED FRUIT', sub: '1 L Tetra', bg: '#ea580c', band: '#16a34a', accent: '#fef08a', mrp: '₹120', kind: 'drink' },

  { id: 'milk', col: 0, row: 2, brand: 'AMUL', title: 'TAAZA MILK', sub: '500ml', bg: '#f8fafc', band: '#1d4ed8', accent: '#0ea5e9', mrp: '₹30', kind: 'dairy' },
  { id: 'rice', col: 1, row: 2, brand: 'INDIA GATE', title: 'BASMATI RICE', sub: '1 kg', bg: '#fef3c7', band: '#b45309', accent: '#14532d', mrp: '₹135', kind: 'grain' },
  { id: 'atta', col: 2, row: 2, brand: 'AASHIRVAAD', title: 'SHUDH ATTA', sub: '5 kg', bg: '#fde68a', band: '#991b1b', accent: '#d97706', mrp: '₹265', kind: 'grain' },
  { id: 'oil', col: 3, row: 2, brand: 'FORTUNE', title: 'SUNLITE OIL', sub: '1 Litre', bg: '#fef08a', band: '#15803d', accent: '#f97316', mrp: '₹155', kind: 'grain' },

  { id: 'surf', col: 0, row: 3, brand: 'SURF EXCEL', title: 'QUICK WASH', sub: '1 kg', bg: '#1d4ed8', band: '#f97316', accent: '#ffffff', mrp: '₹145', kind: 'household' },
  { id: 'colgate', col: 1, row: 3, brand: 'COLGATE', title: 'MAX FRESH', sub: '150g', bg: '#dc2626', band: '#ffffff', accent: '#0ea5e9', mrp: '₹95', kind: 'household' },
  { id: 'soap', col: 2, row: 3, brand: 'LIFEBUOY', title: 'TOTAL SOAP', sub: '4x125g', bg: '#b91c1c', band: '#f8fafc', accent: '#facc15', mrp: '₹148', kind: 'household' },
  { id: 'masala', col: 3, row: 3, brand: 'EVEREST', title: 'GARAM MASALA', sub: '100g', bg: '#991b1b', band: '#facc15', accent: '#16a34a', mrp: '₹85', kind: 'spice' },
];

let cachedAtlasTex: THREE.CanvasTexture | null = null;
const cachedAtlasMaterials = new Map<string, THREE.MeshStandardMaterial>();
const cachedInstancedGeoms = new Map<string, THREE.BufferGeometry>();

export function getPackagingAtlasTexture(maxAniso = 8): THREE.CanvasTexture {
  if (cachedAtlasTex) {
    cachedAtlasTex.anisotropy = Math.min(8, maxAniso);
    return cachedAtlasTex;
  }

  const size = 1024;
  const tile = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  for (const spec of PACKAGING_ATLAS_TILES) {
    const x0 = spec.col * tile;
    const y0 = spec.row * tile;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, tile, tile);
    ctx.clip();

    // Rich packaging base
    ctx.fillStyle = spec.bg;
    ctx.fillRect(x0, y0, tile, tile);

    // Graphic highlight circle
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(x0 + tile * 0.82, y0 + tile * 0.25, 76, 0, Math.PI * 2);
    ctx.fill();

    // Top brand band
    ctx.fillStyle = spec.band;
    ctx.fillRect(x0, y0 + 14, tile, 58);

    // Brand badge
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(x0 + 18, y0 + 22, tile - 36, 42, 8);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 24px "Segoe UI", Arial, sans-serif';
    ctx.fillText(spec.brand, x0 + tile / 2, y0 + 44);

    // Center product artwork / title panel
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.roundRect(x0 + 16, y0 + 88, tile - 32, 98, 12);
    ctx.fill();

    // Visual emblem per category
    ctx.fillStyle = spec.accent;
    if (spec.kind === 'snack') {
      ctx.beginPath();
      ctx.arc(x0 + 44, y0 + 124, 15, 0, Math.PI * 2);
      ctx.fill();
    } else if (spec.kind === 'drink') {
      ctx.beginPath();
      ctx.roundRect(x0 + 34, y0 + 106, 20, 34, 6);
      ctx.fill();
    } else if (spec.kind === 'dairy') {
      ctx.beginPath();
      ctx.arc(x0 + 44, y0 + 126, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 21px "Segoe UI", Arial, sans-serif';
    ctx.fillText(spec.title, x0 + tile / 2 + 8, y0 + 124);

    ctx.fillStyle = '#475569';
    ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
    ctx.fillText(spec.sub, x0 + tile / 2, y0 + 162);

    // Bottom accent bar with MRP & barcode
    ctx.fillStyle = spec.accent;
    ctx.fillRect(x0, y0 + 200, tile, 56);

    if (spec.kind !== 'household') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x0 + 14, y0 + 212, 24, 24);
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x0 + 17, y0 + 215, 18, 18);
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(x0 + 26, y0 + 224, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Barcode lines
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x0 + 54, y0 + 213, 96, 22);
    ctx.fillStyle = '#0f172a';
    for (let bx = x0 + 60; bx < x0 + 144; bx += 4) {
      ctx.fillRect(bx, y0 + 216, bx % 8 === 0 ? 2.2 : 1.1, 16);
    }

    // MRP text
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText(spec.mrp, x0 + tile - 14, y0 + 226);

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  cachedAtlasTex = tex;
  return tex;
}

/**
 * Atlas-mapped MeshStandardMaterial for InstancedMesh.
 * Reads per-instance `aAtlasUv` (u0, v0, uWidth, vHeight) so 1,200+ instanced products
 * each display distinct printed labels from the 4x4 packaging atlas in a single draw call.
 */
export function getAtlasInstancedMaterial(
  variant: 'matte' | 'glossy' | 'metallic',
  maxAniso = 8
): THREE.MeshStandardMaterial {
  const key = `atlas-inst-${variant}`;
  if (cachedAtlasMaterials.has(key)) {
    return cachedAtlasMaterials.get(key)!;
  }

  const atlasTex = getPackagingAtlasTexture(maxAniso);
  const mat = new THREE.MeshStandardMaterial({
    map: atlasTex,
    roughness: variant === 'glossy' ? 0.24 : variant === 'metallic' ? 0.28 : 0.44,
    metalness: variant === 'metallic' ? 0.38 : variant === 'glossy' ? 0.08 : 0.04,
  });

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aAtlasUv;
        varying vec4 vAtlasUv;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vAtlasUv = aAtlasUv;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec4 vAtlasUv;`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec2 atlasCoord = vAtlasUv.xy + fract(vMapUv) * vAtlasUv.zw;
          vec4 sampledDiffuseColor = texture2D(map, atlasCoord);
          diffuseColor *= sampledDiffuseColor;
        #endif`
      );
  };
  mat.customProgramCacheKey = () => `supermart-atlas-${variant}`;

  cachedAtlasMaterials.set(key, mat);
  return mat;
}

function prepPart(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.getAttribute('uv')) {
    const count = g.getAttribute('position').count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return g;
}

/**
 * Realistic multi-part merged geometries (unit height ~1.0, base centered at Y = 0)
 * for InstancedShelfStock.
 */
export function getInstancedSilhouetteGeometry(
  kind: 'bottle' | 'pouch' | 'carton' | 'box' | 'can'
): THREE.BufferGeometry {
  if (cachedInstancedGeoms.has(kind)) {
    return cachedInstancedGeoms.get(kind)!;
  }

  let merged: THREE.BufferGeometry;

  if (kind === 'bottle') {
    const body = new THREE.CylinderGeometry(0.42, 0.44, 0.64, 14);
    body.translate(0, 0.32, 0);
    const shoulder = new THREE.CylinderGeometry(0.16, 0.42, 0.18, 14);
    shoulder.translate(0, 0.73, 0);
    const neck = new THREE.CylinderGeometry(0.15, 0.16, 0.08, 12);
    neck.translate(0, 0.86, 0);
    const cap = new THREE.CylinderGeometry(0.17, 0.17, 0.1, 12);
    cap.translate(0, 0.95, 0);
    merged = mergeGeometries([prepPart(body), prepPart(shoulder), prepPart(neck), prepPart(cap)], false)!;
  } else if (kind === 'pouch') {
    const body = new THREE.BoxGeometry(0.92, 0.84, 0.52, 2, 2, 2);
    // Subtle pillow bulge on Z faces while keeping clean front/back UVs
    const posAttr = body.getAttribute('position');
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      const bulge = (1 - (x * x) * 1.4) * (1 - (y * y) * 1.2) * 0.08;
      posAttr.setZ(i, z + Math.sign(z) * Math.max(0, bulge));
    }
    body.computeVertexNormals();
    body.translate(0, 0.5, 0);
    const topSeal = new THREE.BoxGeometry(0.94, 0.08, 0.09);
    topSeal.translate(0, 0.96, 0);
    const botSeal = new THREE.BoxGeometry(0.96, 0.08, 0.11);
    botSeal.translate(0, 0.04, 0);
    merged = mergeGeometries([prepPart(body), prepPart(topSeal), prepPart(botSeal)], false)!;
  } else if (kind === 'carton') {
    const body = new THREE.BoxGeometry(0.86, 0.84, 0.86);
    body.translate(0, 0.42, 0);
    const roof = new THREE.ConeGeometry(0.61, 0.16, 4);
    roof.rotateY(Math.PI / 4);
    roof.translate(0, 0.92, 0);
    const cap = new THREE.CylinderGeometry(0.1, 0.1, 0.07, 10);
    cap.translate(0.16, 0.95, 0.16);
    merged = mergeGeometries([prepPart(body), prepPart(roof), prepPart(cap)], false)!;
  } else if (kind === 'can') {
    const body = new THREE.CylinderGeometry(0.45, 0.45, 0.9, 16);
    body.translate(0, 0.45, 0);
    const rimTop = new THREE.CylinderGeometry(0.39, 0.45, 0.07, 16);
    rimTop.translate(0, 0.935, 0);
    const rimBot = new THREE.CylinderGeometry(0.45, 0.39, 0.05, 16);
    rimBot.translate(0, 0.025, 0);
    merged = mergeGeometries([prepPart(body), prepPart(rimTop), prepPart(rimBot)], false)!;
  } else {
    const body = new THREE.BoxGeometry(0.94, 1.0, 0.82);
    body.translate(0, 0.5, 0);
    merged = prepPart(body);
  }

  merged.computeBoundingSphere();
  cachedInstancedGeoms.set(kind, merged);
  return merged;
}

export function getAtlasTileUvRect(tileIndex: number): [number, number, number, number] {
  const spec = PACKAGING_ATLAS_TILES[tileIndex % PACKAGING_ATLAS_TILES.length];
  const u0 = spec.col * 0.25 + 0.004;
  const v0 = (3 - spec.row) * 0.25 + 0.004;
  const span = 0.25 - 0.008;
  return [u0, v0, span, span];
}

export function disposeProductAssets(): void {
  cachedAtlasTex?.dispose();
  cachedAtlasTex = null;
  cachedAtlasMaterials.forEach((m) => m.dispose());
  cachedAtlasMaterials.clear();
  cachedInstancedGeoms.forEach((g) => g.dispose());
  cachedInstancedGeoms.clear();
}
