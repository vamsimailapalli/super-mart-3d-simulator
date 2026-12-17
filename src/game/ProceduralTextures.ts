import * as THREE from 'three';
import { ProductCatalogItem } from '../state/gameTypes';

const textureCache = new Map<string, THREE.CanvasTexture>();
let globalMaxAnisotropy = 8;

export function setGlobalTextureAnisotropy(maxAniso: number): void {
  globalMaxAnisotropy = Math.max(1, Math.min(16, maxAniso));
  textureCache.forEach((tex) => {
    tex.anisotropy = Math.min(tex.anisotropy, globalMaxAnisotropy);
  });
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  key: string,
  canvas: HTMLCanvasElement,
  options?: {
    srgb?: boolean;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
    clamp?: boolean;
  }
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options?.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = options?.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = options?.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (options?.repeatX || options?.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(options?.anisotropy ?? 8, globalMaxAnisotropy);
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function getFloorTileTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const mapKey = 'floor-tile-map';
  const roughKey = 'floor-tile-rough';
  const bumpKey = 'floor-tile-bump';

  if (textureCache.has(mapKey) && textureCache.has(roughKey) && textureCache.has(bumpKey)) {
    return {
      map: textureCache.get(mapKey)!,
      roughnessMap: textureCache.get(roughKey)!,
      bumpMap: textureCache.get(bumpKey)!,
    };
  }

  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);

  // Base polished porcelain ivory-grey tile
  ctxMap.fillStyle = '#e7e5df';
  ctxMap.fillRect(0, 0, size, size);

  ctxRough.fillStyle = '#323232'; // Glossy polished surface (~0.2 roughness)
  ctxRough.fillRect(0, 0, size, size);

  ctxBump.fillStyle = '#d8d8d8';
  ctxBump.fillRect(0, 0, size, size);

  // Subtle marble veining & micro speckles
  for (let i = 0; i < 650; i++) {
    const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * size;
    const y = (Math.cos(i * 78.233) * 0.5 + 0.5) * size;
    const r = 1 + (i % 4);
    ctxMap.fillStyle = i % 2 === 0 ? 'rgba(205, 200, 190, 0.25)' : 'rgba(255, 255, 255, 0.35)';
    ctxMap.beginPath();
    ctxMap.arc(x, y, r, 0, Math.PI * 2);
    ctxMap.fill();
  }

  // Subtle vein streaks
  ctxMap.strokeStyle = 'rgba(188, 182, 172, 0.18)';
  ctxMap.lineWidth = 2;
  for (let v = 0; v < 8; v++) {
    ctxMap.beginPath();
    ctxMap.moveTo((v * 73) % size, 0);
    ctxMap.bezierCurveTo(
      ((v * 111) % size),
      size * 0.35,
      ((v * 197) % size),
      size * 0.7,
      ((v * 151) % size),
      size
    );
    ctxMap.stroke();
  }

  // Tile grid (2x2 tiles per repeat)
  const step = size / 2;
  ctxMap.strokeStyle = '#b9b4aa';
  ctxMap.lineWidth = 4;
  ctxRough.strokeStyle = '#d8d8d8'; // Grout is matte
  ctxRough.lineWidth = 5;
  ctxBump.strokeStyle = '#383838'; // Grout is recessed
  ctxBump.lineWidth = 5;

  for (let pos = 0; pos <= size; pos += step) {
    [ctxMap, ctxRough, ctxBump].forEach((c) => {
      c.beginPath();
      c.moveTo(pos, 0);
      c.lineTo(pos, size);
      c.stroke();
      c.beginPath();
      c.moveTo(0, pos);
      c.lineTo(size, pos);
      c.stroke();
    });
  }

  return {
    map: finalizeTexture(mapKey, cMap, { srgb: true, repeatX: 16, repeatY: 18 }),
    roughnessMap: finalizeTexture(roughKey, cRough, { srgb: false, repeatX: 16, repeatY: 18 }),
    bumpMap: finalizeTexture(bumpKey, cBump, { srgb: false, repeatX: 16, repeatY: 18 }),
  };
}

export function getWoodTexture(): THREE.CanvasTexture {
  const key = 'warm-oak-wood';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#9c6b3b';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const tone = Math.sin(y * 0.08) * 14 + Math.cos(y * 0.23) * 8;
    ctx.fillStyle = `rgb(${Math.round(156 + tone)}, ${Math.round(107 + tone * 0.7)}, ${Math.round(59 + tone * 0.5)})`;
    ctx.fillRect(0, y, 512, 2);
  }
  ctx.strokeStyle = 'rgba(72, 42, 18, 0.28)';
  ctx.lineWidth = 2;
  for (let p = 64; p < 512; p += 64) {
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  return finalizeTexture(key, canvas, { srgb: true, repeatX: 2, repeatY: 2 });
}

export function getConveyorBeltTexture(): THREE.CanvasTexture {
  const key = 'conveyor-belt';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#1b1f26';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#262b35';
    ctx.fillRect(0, y, 256, 5);
    ctx.fillStyle = '#111419';
    ctx.fillRect(0, y + 5, 256, 2);
  }

  return finalizeTexture(key, canvas, { srgb: true, repeatX: 1, repeatY: 4 });
}

export function getDepartmentSignTexture(title: string, subtitle: string, accentColor: string): THREE.CanvasTexture {
  const key = `dept-sign-${title}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(768, 224);
  // Deep slate architectural sign
  const grad = ctx.createLinearGradient(0, 0, 768, 224);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 224);

  // Colored top and bottom accent bar
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 768, 18);
  ctx.fillRect(0, 206, 768, 18);

  // Department badge dot
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(64, 112, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px "Segoe UI", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), 108, 92);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText(subtitle, 108, 150);

  return finalizeTexture(key, canvas, { srgb: true });
}

export function getStoreFrontSignTexture(): THREE.CanvasTexture {
  const key = 'supermart-facade-sign';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(1024, 256);
  const grad = ctx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, '#071124');
  grad.addColorStop(0.5, '#0f2544');
  grad.addColorStop(1, '#071124');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Emerald & Gold trim
  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 242, 1024, 14);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '900 104px "Segoe UI", Arial, sans-serif';
  ctx.fillText('SUPER MART', 512, 128);

  ctx.fillStyle = '#34d399';
  ctx.font = '600 32px "Segoe UI", Arial, sans-serif';
  ctx.fillText('EXPERIENCE SHOPPING LIKE NEVER BEFORE • FRESH • QUALITY • VALUE', 512, 198);

  return finalizeTexture(key, canvas, { srgb: true });
}

export function getDirectoryBoardTexture(): THREE.CanvasTexture {
  const key = 'store-directory-board';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(512, 640);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 640);

  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, 0, 512, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
  ctx.fillText('SUPER MART DIRECTORY', 32, 54);

  const aisles = [
    ['LEFT WING', 'Fruits, Vegetables & Organic Greens', '#22c55e'],
    ['WEST WALL', 'Amul Dairy, Milk, Paneer & Eggs', '#38bdf8'],
    ['NORTH-WEST', 'Frozen Foods & Ice Creams', '#60a5fa'],
    ['AISLE 1', 'Basmati Rice, Atta, Dal & Spices', '#f59e0b'],
    ['AISLE 2', 'Cooking Oils, Snacks & Noodles', '#a855f7'],
    ['AISLE 3', 'Bisleri Water, Juices & Soft Drinks', '#06b6d4'],
    ['AISLE 4', 'Household, Soaps & Cleaning', '#14b8a6'],
    ['RIGHT WING', 'Fresh Artisan Bakery & Cakes', '#fb923c'],
    ['FRONT BAY', 'Express Billing & Checkout Lanes 1-3', '#10b981'],
  ];

  aisles.forEach(([zone, desc, color], idx) => {
    const y = 122 + idx * 54;
    ctx.fillStyle = color;
    ctx.fillRect(24, y, 10, 36);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText(zone, 46, y + 16);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '17px "Segoe UI", Arial, sans-serif';
    ctx.fillText(desc, 46, y + 38);
  });

  return finalizeTexture(key, canvas, { srgb: true });
}

export function getFoilCrinkleBumpMap(): THREE.CanvasTexture {
  const key = 'foil-crinkle-bump';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Diagonal foil crease ridges + subtle packet folds near edges
  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(220,220,220,0.28)' : 'rgba(55,55,55,0.28)';
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.35, y + Math.sin(i) * 14, size * 0.65, y - Math.cos(i) * 14, size, y);
    ctx.stroke();
  }
  // Vertical crimp fold ridges along top/bottom seal bands
  for (let x = 0; x < size; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.35)' : 'rgba(30,30,30,0.35)';
    ctx.fillRect(x, 0, 4, 24);
    ctx.fillRect(x, size - 24, 4, 24);
  }

  return finalizeTexture(key, canvas, { srgb: false, repeatX: 1, repeatY: 1 });
}

export function getProduceSkinTexture(item: ProductCatalogItem): THREE.CanvasTexture {
  const key = `produce-skin-${item.id}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = item.primaryColor;
  ctx.fillRect(0, 0, size, size);

  // Organic shading & mottling
  const grad = ctx.createRadialGradient(size * 0.35, size * 0.3, 12, size * 0.5, size * 0.5, size * 0.7);
  grad.addColorStop(0, item.secondaryColor);
  grad.addColorStop(1, item.primaryColor);
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.globalAlpha = 0.25;
  for (let i = 0; i < 240; i++) {
    const x = (Math.sin(i * 19.3) * 0.5 + 0.5) * size;
    const y = (Math.cos(i * 41.7) * 0.5 + 0.5) * size;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#000000';
    ctx.beginPath();
    ctx.arc(x, y, 1 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  return finalizeTexture(key, canvas, { srgb: true });
}

export function getProductFaceTexture(
  item: ProductCatalogItem,
  face: 'front' | 'back' | 'side' = 'front',
  aspect: 'wide' | 'tall' | 'square' = 'square'
): THREE.CanvasTexture {
  const key = `product-face-${item.id}-${face}-${aspect}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const W = aspect === 'wide' ? 768 : 512;
  const H = aspect === 'wide' ? 384 : aspect === 'tall' ? 768 : 512;
  const [canvas, ctx] = makeCanvas(W, H);

  if (face === 'side') {
    ctx.fillStyle = item.primaryColor;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = item.secondaryColor;
    ctx.fillRect(0, H * 0.14, W, H * 0.16);
    ctx.fillStyle = item.accentColor;
    ctx.fillRect(0, H * 0.78, W, H * 0.14);
    return finalizeTexture(key, canvas, { srgb: true, clamp: true });
  }

  if (face === 'back') {
    ctx.fillStyle = item.primaryColor;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.beginPath();
    ctx.roundRect(W * 0.08, H * 0.08, W * 0.84, H * 0.84, 16);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'left';
    ctx.font = `900 ${Math.round(H * 0.06)}px "Segoe UI", Arial, sans-serif`;
    ctx.fillText('NUTRITION FACTS', W * 0.13, H * 0.18);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W * 0.13, H * 0.21);
    ctx.lineTo(W * 0.87, H * 0.21);
    ctx.stroke();

    const rows = [
      ['Serving Size', item.unit],
      ['Brand', item.brand],
      ['Department', item.departmentLabel],
      ['MRP (Incl. Taxes)', `₹${item.price}`],
      ['FSSAI Lic.', '10014022002819'],
    ];
    ctx.font = `600 ${Math.round(H * 0.044)}px "Segoe UI", Arial, sans-serif`;
    rows.forEach(([k, v], idx) => {
      const ry = H * (0.29 + idx * 0.085);
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'left';
      ctx.fillText(k, W * 0.13, ry);
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'right';
      ctx.fillText(v, W * 0.87, ry);
    });

    // Crisp rear barcode
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(W * 0.26, H * 0.72, W * 0.48, H * 0.15);
    ctx.fillStyle = '#0f172a';
    for (let bx = W * 0.3; bx < W * 0.7; bx += 5) {
      ctx.fillRect(bx, H * 0.74, (bx * 3) % 4 === 0 ? 3 : 1.6, H * 0.1);
    }

    return finalizeTexture(key, canvas, { srgb: true, clamp: true });
  }

  // ==================== FRONT HERO PACKAGING ====================
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, item.primaryColor);
  grad.addColorStop(1, item.primaryColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle sunburst / gloss highlight
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.arc(W * 0.78, H * 0.24, Math.min(W, H) * 0.36, 0, Math.PI * 2);
  ctx.fill();

  // Top brand ribbon
  ctx.fillStyle = item.secondaryColor;
  ctx.fillRect(0, H * 0.06, W, H * 0.21);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(W * 0.08, H * 0.085, W * 0.84, H * 0.16, 12);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(Math.min(W * 0.085, H * 0.11))}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText(item.brand.toUpperCase(), W / 2, H * 0.165);

  // Center illustration + readable product name panel
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  ctx.beginPath();
  ctx.roundRect(W * 0.06, H * 0.32, W * 0.88, H * 0.44, 16);
  ctx.fill();

  // Category-specific crisp illustration on left/top of card
  const iconX = aspect === 'wide' ? W * 0.22 : W * 0.5;
  const iconY = aspect === 'wide' ? H * 0.54 : H * 0.44;
  if (item.id.includes('oreo')) {
    // Oreo dark sandwich cookie with white cream filling
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(iconX, iconY, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(iconX - 34, iconY - 5, 68, 10);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(iconX, iconY, 26, 0, Math.PI * 2);
    ctx.stroke();
  } else if (item.department === 'snacks' && item.shape === 'pouch' && item.dimensions[0] > item.dimensions[1]) {
    // Golden biscuit illustration
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.roundRect(iconX - 42, iconY - 24, 84, 48, 8);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    for (let dx = -24; dx <= 24; dx += 16) {
      for (let dy = -10; dy <= 10; dy += 20) {
        ctx.beginPath();
        ctx.arc(iconX + dx, iconY + dy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (item.id.includes('lays')) {
    // Golden potato chip slices
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 3;
    [-18, 14].forEach((ox, idx) => {
      ctx.beginPath();
      ctx.ellipse(iconX + ox, iconY + (idx === 0 ? -4 : 6), 24, 16, idx * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (item.id.includes('maggi')) {
    // Noodle bowl waves
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.arc(iconX, iconY + 4, 28, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(iconX - 24, iconY - 4);
    ctx.quadraticCurveTo(iconX, iconY - 18, iconX + 24, iconY - 4);
    ctx.stroke();
  } else if (item.department === 'beverages' || item.department === 'dairy') {
    // Splash / droplet badge
    ctx.fillStyle = item.secondaryColor;
    ctx.beginPath();
    ctx.arc(iconX, iconY + 4, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(iconX - 6, iconY - 4, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Product Name & Unit
  const textCenterX = aspect === 'wide' ? W * 0.62 : W * 0.5;
  const titleY = aspect === 'wide' ? H * 0.48 : H * 0.6;
  const unitY = aspect === 'wide' ? H * 0.64 : H * 0.69;

  ctx.fillStyle = '#0f172a';
  ctx.font = `900 ${Math.round(Math.min(W * 0.068, H * 0.092))}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText(item.labelText, textCenterX, titleY);

  ctx.fillStyle = '#475569';
  ctx.font = `700 ${Math.round(Math.min(W * 0.048, H * 0.068))}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText(item.unit, textCenterX, unitY);

  // Bottom bar with Veg Symbol + MRP ₹
  ctx.fillStyle = item.accentColor === '#ffffff' ? item.secondaryColor : item.accentColor;
  ctx.fillRect(0, H * 0.81, W, H * 0.19);

  if (item.department !== 'household') {
    const vSize = Math.round(H * 0.09);
    const vx = W * 0.06;
    const vy = H * 0.86;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(vx, vy, vSize, vSize);
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 3;
    ctx.strokeRect(vx + 3, vy + 3, vSize - 6, vSize - 6);
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(vx + vSize / 2, vy + vSize / 2, vSize * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.font = `900 ${Math.round(Math.min(W * 0.065, H * 0.09))}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText(`MRP ₹${item.price}`, W * 0.94, H * 0.91);

  return finalizeTexture(key, canvas, { srgb: true, clamp: true });
}

export function getProductLabelTexture(item: ProductCatalogItem): THREE.CanvasTexture {
  return getProductFaceTexture(item, 'front', 'square');
}

export function getPriceTagTexture(
  item: ProductCatalogItem,
  effectivePrice?: number,
  offerBadge?: string,
  expiryStatus?: 'fresh' | 'nearing_expiry' | 'expired'
): THREE.CanvasTexture {
  const displayPrice = effectivePrice ?? item.price;
  const key = `price-tag-${item.id}-${displayPrice}-${offerBadge || ''}-${expiryStatus || 'fresh'}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 96);
  ctx.fillStyle = expiryStatus === 'expired' ? '#fee2e2' : expiryStatus === 'nearing_expiry' ? '#fef3c7' : '#f8fafc';
  ctx.fillRect(0, 0, 256, 96);

  ctx.fillStyle = expiryStatus === 'expired' ? '#dc2626' : offerBadge ? '#10b981' : '#facc15';
  ctx.fillRect(0, 0, 96, 96);

  ctx.fillStyle = offerBadge || expiryStatus === 'expired' ? '#ffffff' : '#0f172a';
  ctx.font = '900 32px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(expiryStatus === 'expired' ? 'EXP' : `₹${displayPrice}`, 48, 56);

  ctx.textAlign = 'left';
  ctx.font = 'bold 19px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText(item.labelText.slice(0, 12), 106, 36);

  if (offerBadge && expiryStatus !== 'expired') {
    ctx.fillStyle = '#059669';
    ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText(offerBadge.slice(0, 16), 106, 62);
    if (displayPrice < item.price) {
      ctx.fillStyle = '#64748b';
      ctx.font = '600 14px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`MRP ₹${item.price}`, 106, 84);
    }
  } else {
    ctx.fillStyle = expiryStatus === 'expired' ? '#b91c1c' : '#475569';
    ctx.font = '600 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      expiryStatus === 'expired' ? 'REMOVAL NEEDED' : expiryStatus === 'nearing_expiry' ? 'USE SOON' : item.unit,
      106,
      68
    );
  }

  return finalizeTexture(key, canvas, { srgb: true });
}

export function getPromoBannerTexture(headline: string, subline: string, badge: string, bgHex: string): THREE.CanvasTexture {
  const key = `promo-banner-${headline}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(640, 320);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 640, 320);

  // Subtle geometric overlay
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.arc(540, 80, 150, 0, Math.PI * 2);
  ctx.fill();

  // Yellow promo pill
  ctx.fillStyle = '#facc15';
  ctx.fillRect(36, 36, 220, 46);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 24px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(badge.toUpperCase(), 146, 67);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px "Segoe UI", Arial, sans-serif';
  ctx.fillText(headline, 36, 152);

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 24px "Segoe UI", Arial, sans-serif';
  ctx.fillText(subline, 36, 214);

  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 266, 640, 54);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
  ctx.fillText('SUPER MART • EVERYDAY LOW PRICES IN ₹', 36, 300);

  return finalizeTexture(key, canvas, { srgb: true });
}

export function getWallPanelTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const mapKey = 'wall-panel-map';
  const roughKey = 'wall-panel-rough';
  if (textureCache.has(mapKey) && textureCache.has(roughKey)) {
    return {
      map: textureCache.get(mapKey)!,
      roughnessMap: textureCache.get(roughKey)!,
    };
  }

  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  // Clean commercial satin ivory wall finish
  ctxMap.fillStyle = '#f3f5f8';
  ctxMap.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#b4b4b4';
  ctxRough.fillRect(0, 0, size, size);

  // Architectural wall panel vertical seams & subtle tile shading
  for (let i = 0; i < 4; i++) {
    const x = i * 128;
    ctxMap.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(226,232,240,0.22)';
    ctxMap.fillRect(x, 0, 128, size);
    ctxMap.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctxMap.lineWidth = 3;
    ctxMap.beginPath();
    ctxMap.moveTo(x, 0);
    ctxMap.lineTo(x, size);
    ctxMap.stroke();

    ctxRough.strokeStyle = '#e0e0e0';
    ctxRough.lineWidth = 3;
    ctxRough.beginPath();
    ctxRough.moveTo(x, 0);
    ctxRough.lineTo(x, size);
    ctxRough.stroke();
  }

  // Lower ceramic wainscoting band
  ctxMap.fillStyle = '#e2e8f0';
  ctxMap.fillRect(0, 360, size, 152);
  ctxMap.fillStyle = '#0f766e';
  ctxMap.fillRect(0, 352, size, 12);

  return {
    map: finalizeTexture(mapKey, cMap, { srgb: true, repeatX: 10, repeatY: 1 }),
    roughnessMap: finalizeTexture(roughKey, cRough, { srgb: false, repeatX: 10, repeatY: 1 }),
  };
}

export function getCeilingGridTexture(): THREE.CanvasTexture {
  const key = 'ceiling-acoustic-grid';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#e5e9f0';
  ctx.fillRect(0, 0, size, size);

  // Fine acoustic perforation stippling
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  for (let i = 0; i < 900; i++) {
    const x = (Math.sin(i * 45.1) * 0.5 + 0.5) * size;
    const y = (Math.cos(i * 89.7) * 0.5 + 0.5) * size;
    ctx.fillRect(x, y, 2, 2);
  }

  // T-bar grid lines (2x2 acoustic tiles)
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 8;
  ctx.strokeRect(0, 0, size, size);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  return finalizeTexture(key, canvas, { srgb: true, repeatX: 18, repeatY: 20 });
}

export function getAisleNumberTexture(aisleNo: string, title: string, accent: string): THREE.CanvasTexture {
  const key = `aisle-blade-${aisleNo}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(384, 192);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 384, 192);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 118, 192);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 78px "Segoe UI", Arial, sans-serif';
  ctx.fillText(aisleNo, 59, 96);

  ctx.textAlign = 'left';
  ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#34d399';
  ctx.fillText('AISLE', 142, 56);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
  ctx.fillText(title, 142, 118);

  return finalizeTexture(key, canvas, { srgb: true, clamp: true });
}

export function getExitSignTexture(): THREE.CanvasTexture {
  const key = 'fire-exit-sign';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(320, 112);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, 320, 112);
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 304, 96);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT ↗', 160, 58);

  return finalizeTexture(key, canvas, { srgb: true, clamp: true });
}

export function getCheckoutTowerTexture(laneNum: number, open: boolean): THREE.CanvasTexture {
  const key = `checkout-tower-${laneNum}-${open ? 'open' : 'std'}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 224);
  ctx.fillStyle = open ? '#064e3b' : '#1e293b';
  ctx.fillRect(0, 0, 256, 224);
  ctx.fillStyle = open ? '#10b981' : '#475569';
  ctx.fillRect(0, 0, 256, 56);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText(open ? 'EXPRESS OPEN' : 'COUNTER', 128, 30);

  ctx.font = '900 96px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`${laneNum}`, 128, 144);

  return finalizeTexture(key, canvas, { srgb: true, clamp: true });
}

export function getPOSScreenTexture(): THREE.CanvasTexture {
  const key = 'pos-screen-ui';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(384, 256);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 384, 256);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, 0, 384, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
  ctx.fillText('SUPER MART POS • TERMINAL 01', 14, 25);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(14, 52, 230, 186);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(256, 52, 114, 86);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(256, 150, 114, 88);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '15px monospace';
  ctx.fillText('READY TO SCAN', 26, 84);
  ctx.fillStyle = '#4ade80';
  ctx.fillText('TAX GST: 5%', 26, 116);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('₹ TOTAL', 270, 102);

  return finalizeTexture(key, canvas, { srgb: true, clamp: true });
}

export function getMoonTexture(): THREE.CanvasTexture {
  const key = 'celestial-moon-tex';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.save();
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.clip();

  const base = ctx.createRadialGradient(96, 92, 16, 128, 128, 122);
  base.addColorStop(0, '#f8fafc');
  base.addColorStop(0.65, '#e2e8f0');
  base.addColorStop(1, '#94a3b8');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle lunar maria & crater patches
  const maria = [
    [95, 92, 42, 0.14],
    [152, 112, 34, 0.12],
    [118, 164, 30, 0.1],
    [82, 148, 22, 0.11],
    [164, 158, 20, 0.09],
  ];
  for (const [cx, cy, r, a] of maria) {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, `rgba(71, 85, 105, ${a})`);
    g.addColorStop(1, 'rgba(71, 85, 105, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return finalizeTexture(key, canvas, { srgb: true, clamp: true });
}

export function getRadialGlowTexture(idSuffix: string, innerHex: string, midHex: string): THREE.CanvasTexture {
  const key = `celestial-glow-${idSuffix}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 126);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.28, midHex);
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return finalizeTexture(key, canvas, { srgb: true, clamp: true });
}

export function getSoftCloudTexture(): THREE.CanvasTexture {
  const key = 'sky-soft-cloud-sprite';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 160);
  ctx.clearRect(0, 0, 256, 160);
  const puffs = [
    [128, 86, 66, 48, 0.92],
    [82, 92, 48, 36, 0.85],
    [172, 94, 46, 34, 0.85],
    [110, 64, 42, 34, 0.9],
    [152, 68, 38, 30, 0.86],
    [54, 102, 32, 22, 0.72],
    [200, 104, 30, 22, 0.72],
  ];
  for (const [px, py, rx, ry, alpha] of puffs) {
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, -rx * 0.15, rx * 0.1, 0, 0, rx);
    g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.55, `rgba(241, 245, 249, ${alpha * 0.65})`);
    g.addColorStop(1, 'rgba(226, 232, 240, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return finalizeTexture(key, canvas, { srgb: true, clamp: true });
}

export function getParkingPuddleRoughnessTexture(): THREE.CanvasTexture {
  const key = 'parking-puddle-rough-mask';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(512, 512);
  // Base slightly damp asphalt roughness (0.35 -> ~90 gray) with mirror-smooth puddles (0.04 -> ~10)
  ctx.fillStyle = '#686868';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Organic puddle basins along parking bays & exit road
  const puddles = [
    [130, 180, 62, 34],
    [290, 140, 74, 38],
    [410, 210, 52, 32],
    [95, 330, 68, 36],
    [245, 310, 88, 42],
    [390, 360, 72, 35],
    [185, 430, 60, 28],
    [340, 445, 66, 30],
  ];
  for (const [px, py, rx, ry] of puddles) {
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
    g.addColorStop(0, 'rgba(8, 8, 8, 0.96)');
    g.addColorStop(0.68, 'rgba(18, 18, 18, 0.85)');
    g.addColorStop(1, 'rgba(104, 104, 104, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return finalizeTexture(key, canvas, { repeatX: 4, repeatY: 2 });
}

export function getGlassRaindropTexture(): THREE.CanvasTexture {
  const key = 'glass-raindrop-streaks';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Subtle translucent rain beads & vertical rivulets on glass
  for (let i = 0; i < 85; i++) {
    const x = (i * 53 + (i % 7) * 19) % 248 + 4;
    const y = (i * 89 + (i % 5) * 23) % 240 + 4;
    const r = 1.6 + (i % 4) * 0.7;

    ctx.fillStyle = 'rgba(224, 242, 254, 0.52)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.35, 0, Math.PI * 2);
    ctx.fill();

    if (i % 3 === 0) {
      const len = 14 + (i % 20);
      const grad = ctx.createLinearGradient(x, y, x, y + len);
      grad.addColorStop(0, 'rgba(224, 242, 254, 0.42)');
      grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + ((i % 2) * 2 - 1) * 1.5, y + len);
      ctx.stroke();
    }
  }
  return finalizeTexture(key, canvas, { srgb: true, repeatX: 6, repeatY: 2 });
}

export function disposeAllProceduralTextures() {
  textureCache.forEach((tex) => tex.dispose());
  textureCache.clear();
}
