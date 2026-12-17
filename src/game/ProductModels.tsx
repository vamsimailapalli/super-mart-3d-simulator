import React, { useMemo } from 'react';
import * as THREE from 'three';
import { getProductById } from './ProductInventory';
import {
  getFoilCrinkleBumpMap,
  getPriceTagTexture,
  getProduceSkinTexture,
  getProductFaceTexture,
} from './ProceduralTextures';
import { ProductCatalogItem, ProductOfferRule } from '../state/gameTypes';
import { useGameStore } from '../store/useGameStore';
import { ProductInteraction } from './ProductInteraction';
import { getEffectiveProductPrice } from './PricingSystem';

// Shared geometry cache so 350+ shelf product instances reuse GPU buffers
const sharedGeo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl18: new THREE.CylinderGeometry(0.5, 0.5, 1, 18),
  cyl12: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  cone4: new THREE.ConeGeometry(0.7, 1, 4),
  sphere14: new THREE.SphereGeometry(0.5, 14, 12),
  plane: new THREE.PlaneGeometry(1, 1),
  frontLabelArc: new THREE.CylinderGeometry(0.506, 0.506, 1, 14, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
  backLabelArc: new THREE.CylinderGeometry(0.506, 0.506, 1, 14, 1, true, Math.PI * 0.58, Math.PI * 0.84),
  pillowVert: (() => {
    const g = new THREE.SphereGeometry(0.5, 16, 12);
    g.scale(1.0, 1.0, 0.92);
    return g;
  })(),
};

const sharedMatCache = new Map<string, THREE.Material>();

function getCachedStandardMat(
  key: string,
  params: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  const existing = sharedMatCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (existing) return existing;
  const mat = new THREE.MeshStandardMaterial(params);
  sharedMatCache.set(key, mat);
  return mat;
}

function getCachedPhysicalMat(
  key: string,
  params: THREE.MeshPhysicalMaterialParameters
): THREE.MeshPhysicalMaterial {
  const existing = sharedMatCache.get(key) as THREE.MeshPhysicalMaterial | undefined;
  if (existing) return existing;
  const mat = new THREE.MeshPhysicalMaterial(params);
  sharedMatCache.set(key, mat);
  return mat;
}

/**
 * Renders a detailed, realistic 3D PBR model for any grocery SKU.
 * Used on shelves, in the player's hand, inside the trolley basket, and on checkout belts.
 */
export const ProductMesh3D: React.FC<{
  product: ProductCatalogItem;
  scale?: number;
  highlighted?: boolean;
}> = React.memo(({ product, scale = 1, highlighted = false }) => {
  const [w, h, d] = product.dimensions;
  const isWater = product.id === 'bisleri-water';
  const isPump = product.id === 'dettol-handwash';
  const isHorizontalPacket = product.shape === 'pouch' && w > h * 1.15;
  const aspect: 'wide' | 'tall' | 'square' =
    w > h * 1.25 ? 'wide' : h > w * 1.25 ? 'tall' : 'square';

  const mats = useMemo(() => {
    const hlSuffix = highlighted ? '-hl' : '';
    const emissive = highlighted ? '#10b981' : '#000000';
    const emissiveIntensity = highlighted ? 0.3 : 0;

    const frontTex = getProductFaceTexture(product, 'front', aspect);
    const backTex = getProductFaceTexture(product, 'back', aspect);
    const sideTex = getProductFaceTexture(product, 'side', 'square');
    const crinkleBump = product.shape === 'pouch' || product.shape === 'bag' ? getFoilCrinkleBumpMap() : undefined;

    const isGlossy =
      product.shape === 'chocolate' ||
      product.shape === 'pouch' ||
      product.shape === 'bottle' ||
      product.shape === 'can';

    const frontMat = getCachedStandardMat(`prod-front-${product.id}-${aspect}${hlSuffix}`, {
      map: frontTex,
      bumpMap: crinkleBump,
      bumpScale: crinkleBump ? 0.004 : 0,
      roughness: product.shape === 'chocolate' ? 0.16 : isGlossy ? 0.25 : 0.4,
      metalness: product.shape === 'can' ? 0.56 : product.shape === 'pouch' ? 0.14 : 0.04,
      emissive,
      emissiveIntensity,
    });

    const backMat = getCachedStandardMat(`prod-back-${product.id}-${aspect}${hlSuffix}`, {
      map: backTex,
      bumpMap: crinkleBump,
      bumpScale: crinkleBump ? 0.004 : 0,
      roughness: isGlossy ? 0.28 : 0.44,
      metalness: product.shape === 'can' ? 0.56 : 0.04,
      emissive,
      emissiveIntensity,
    });

    const sideMat = getCachedStandardMat(`prod-side-${product.id}${hlSuffix}`, {
      map: sideTex,
      bumpMap: crinkleBump,
      bumpScale: crinkleBump ? 0.006 : 0,
      roughness: isGlossy ? 0.26 : 0.45,
      metalness: product.shape === 'pouch' ? 0.16 : 0.04,
      emissive,
      emissiveIntensity,
    });

    const produceTex =
      product.shape === 'fruitRound' || product.shape === 'banana' || product.shape === 'carrot'
        ? getProduceSkinTexture(product)
        : undefined;

    const bodyMat = isWater
      ? getCachedPhysicalMat(`prod-pet-${product.id}${hlSuffix}`, {
          color: '#dff4ff',
          transparent: true,
          opacity: 0.52,
          roughness: 0.06,
          metalness: 0.04,
          reflectivity: 0.92,
          clearcoat: 0.95,
          emissive,
          emissiveIntensity,
        })
      : getCachedStandardMat(`prod-prim-${product.id}${hlSuffix}`, {
          color: produceTex ? '#ffffff' : product.primaryColor,
          map: produceTex,
          roughness: product.shape === 'bottle' ? 0.18 : produceTex ? 0.44 : 0.42,
          metalness: product.shape === 'can' ? 0.5 : 0.04,
          emissive,
          emissiveIntensity,
        });

    const secMat = getCachedStandardMat(`prod-sec-${product.id}${hlSuffix}`, {
      color: product.secondaryColor,
      roughness: 0.34,
      metalness: 0.08,
      emissive,
      emissiveIntensity,
    });

    const accentMat = getCachedStandardMat(`prod-acc-${product.id}${hlSuffix}`, {
      color: product.accentColor,
      roughness: 0.44,
    });

    const boxMaterials = [sideMat, sideMat, sideMat, sideMat, frontMat, backMat];

    return { frontMat, backMat, sideMat, bodyMat, secMat, accentMat, boxMaterials };
  }, [product, highlighted, isWater, aspect]);

  const silverMat = useMemo(
    () => getCachedStandardMat('common-silver', { color: '#e2e8f0', metalness: 0.82, roughness: 0.22 }),
    []
  );
  const blisterMat = useMemo(
    () =>
      getCachedPhysicalMat('common-blister', {
        color: '#f8fafc',
        transparent: true,
        opacity: 0.38,
        roughness: 0.06,
        clearcoat: 0.8,
      }),
    []
  );

  return (
    <group scale={[scale, scale, scale]}>
      {product.shape === 'bottle' && (
        <group position={[0, h / 2, 0]}>
          {/* Clear PET or tinted bottle body */}
          <mesh position={[0, -h * 0.08, 0]} scale={[w * 0.94, h * 0.72, w * 0.94]} geometry={sharedGeo.cyl18} material={mats.bodyMat} castShadow />
          {/* Inner mineral water fill */}
          {isWater && (
            <mesh position={[0, -h * 0.12, 0]} scale={[w * 0.84, h * 0.56, w * 0.84]} geometry={sharedGeo.cyl12}>
              <meshStandardMaterial color="#bae6fd" transparent opacity={0.42} roughness={0.1} />
            </mesh>
          )}
          {/* Crisp non-stretched Front & Back label sleeves */}
          <mesh position={[0, -h * 0.06, 0]} scale={[w * 0.95, h * 0.38, w * 0.95]} geometry={sharedGeo.frontLabelArc} material={mats.frontMat} />
          <mesh position={[0, -h * 0.06, 0]} scale={[w * 0.95, h * 0.38, w * 0.95]} geometry={sharedGeo.backLabelArc} material={mats.backMat} />
          {/* Tapered bottle shoulder */}
          <mesh position={[0, h * 0.34, 0]} castShadow>
            <cylinderGeometry args={[w * 0.18, w * 0.45, h * 0.16, 14]} />
            <primitive object={mats.bodyMat} attach="material" />
          </mesh>
          {/* Neck ring & Cap */}
          <mesh position={[0, h * 0.44, 0]} scale={[w * 0.38, h * 0.1, w * 0.38]} geometry={sharedGeo.cyl12} material={mats.secMat} castShadow />
          {isPump && (
            <group position={[0, h * 0.51, 0]}>
              <mesh scale={[w * 0.18, h * 0.08, w * 0.18]} geometry={sharedGeo.cyl12} material={mats.secMat} />
              <mesh position={[w * 0.14, h * 0.04, 0]} scale={[w * 0.36, h * 0.04, w * 0.14]} geometry={sharedGeo.box} material={mats.secMat} />
            </group>
          )}
        </group>
      )}

      {product.shape === 'can' && (
        <group position={[0, h / 2, 0]}>
          <mesh scale={[w * 0.94, h * 0.9, w * 0.94]} geometry={sharedGeo.cyl18} material={mats.sideMat} castShadow receiveShadow />
          <mesh scale={[w * 0.95, h * 0.86, w * 0.95]} geometry={sharedGeo.frontLabelArc} material={mats.frontMat} />
          <mesh scale={[w * 0.95, h * 0.86, w * 0.95]} geometry={sharedGeo.backLabelArc} material={mats.backMat} />
          <mesh position={[0, h * 0.46, 0]} scale={[w * 0.88, h * 0.06, w * 0.88]} geometry={sharedGeo.cyl18} material={silverMat} />
          <mesh position={[0, -h * 0.46, 0]} scale={[w * 0.88, h * 0.04, w * 0.88]} geometry={sharedGeo.cyl18} material={silverMat} />
        </group>
      )}

      {product.shape === 'box' && (
        <mesh position={[0, h / 2, 0]} scale={[w, h, d]} geometry={sharedGeo.box} material={mats.boxMaterials} castShadow receiveShadow />
      )}

      {product.shape === 'carton' && (
        <group position={[0, h / 2, 0]}>
          <mesh position={[0, -h * 0.06, 0]} scale={[w, h * 0.84, d]} geometry={sharedGeo.box} material={mats.boxMaterials} castShadow receiveShadow />
          <mesh position={[0, h * 0.42, 0]} rotation={[0, Math.PI / 4, 0]} scale={[w * 0.98, h * 0.16, d * 0.98]} geometry={sharedGeo.cone4} material={mats.secMat} />
          <mesh position={[w * 0.22, h * 0.48, 0.015]} scale={[0.028, 0.028, 0.028]} geometry={sharedGeo.cyl12} material={silverMat} />
        </group>
      )}

      {(product.shape === 'pouch' || product.shape === 'bag') && (
        <group position={[0, h / 2, 0]}>
          {/* Plump pillow flexible wrapper body */}
          <mesh scale={[w * 0.96, h * 0.92, d * 1.05]} geometry={sharedGeo.pillowVert} material={mats.sideMat} castShadow receiveShadow />
          {/* Crisp flat front & back printed wrapper panels so labels are never stretched */}
          <mesh position={[0, 0, d * 0.44]} scale={[w * 0.84, h * 0.82, 1]} geometry={sharedGeo.plane} material={mats.frontMat} />
          <mesh position={[0, 0, -d * 0.44]} rotation={[0, Math.PI, 0]} scale={[w * 0.84, h * 0.82, 1]} geometry={sharedGeo.plane} material={mats.backMat} />
          {isHorizontalPacket ? (
            <>
              {/* Left & right crimped foil biscuit wrapper flaps */}
              <mesh position={[-w * 0.48, 0, 0]} scale={[0.016, h * 0.92, 0.012]} geometry={sharedGeo.box} material={mats.secMat} />
              <mesh position={[w * 0.48, 0, 0]} scale={[0.016, h * 0.92, 0.012]} geometry={sharedGeo.box} material={mats.secMat} />
            </>
          ) : (
            <>
              {/* Top & bottom crimped foil heat-seal flaps (chips, noodles, pouches) */}
              <mesh position={[0, h * 0.46, 0]} scale={[w * 0.92, 0.018, 0.012]} geometry={sharedGeo.box} material={mats.secMat} />
              <mesh position={[0, -h * 0.46, 0]} scale={[w * 0.94, 0.018, 0.014]} geometry={sharedGeo.box} material={mats.secMat} />
            </>
          )}
        </group>
      )}

      {product.shape === 'chocolate' && (
        <group position={[0, h / 2, 0]}>
          <mesh scale={[w * 0.88, h, d]} geometry={sharedGeo.box} material={mats.boxMaterials} castShadow receiveShadow />
          <mesh position={[-w * 0.47, 0, 0]} scale={[w * 0.08, h * 0.96, d * 0.45]} geometry={sharedGeo.box} material={mats.secMat} />
          <mesh position={[w * 0.47, 0, 0]} scale={[w * 0.08, h * 0.96, d * 0.45]} geometry={sharedGeo.box} material={mats.secMat} />
        </group>
      )}

      {product.shape === 'toothpaste' && (
        <group position={[0, h / 2, 0]}>
          <mesh scale={[w, h, d]} geometry={sharedGeo.box} material={mats.boxMaterials} castShadow receiveShadow />
          <mesh position={[w * 0.52, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[h * 0.52, 0.018, h * 0.52]} geometry={sharedGeo.cyl12} material={mats.secMat} />
        </group>
      )}

      {product.shape === 'toothbrush' && (
        <group position={[0, h / 2, 0]}>
          <mesh position={[0, 0, -0.008]} scale={[w, h, 0.008]} geometry={sharedGeo.box} material={mats.boxMaterials} castShadow />
          <mesh position={[0, -0.01, 0.008]} scale={[w * 0.72, h * 0.78, 0.022]} geometry={sharedGeo.box} material={blisterMat} />
          {[-0.016, 0.016].map((bx, i) => (
            <group key={i} position={[bx, -0.01, 0.006]}>
              <mesh scale={[0.012, h * 0.65, 0.008]} geometry={sharedGeo.box} material={i === 0 ? mats.bodyMat : mats.accentMat} />
              <mesh position={[0, h * 0.27, 0.006]} scale={[0.012, 0.024, 0.01]} geometry={sharedGeo.box} material={silverMat} />
            </group>
          ))}
        </group>
      )}

      {product.shape === 'tub' && (
        <group position={[0, h / 2, 0]}>
          <mesh scale={[w * 0.96, h * 0.86, d * 0.96]} geometry={sharedGeo.cyl18} material={mats.sideMat} castShadow receiveShadow />
          <mesh scale={[w * 0.97, h * 0.74, d * 0.97]} geometry={sharedGeo.frontLabelArc} material={mats.frontMat} />
          <mesh position={[0, h * 0.45, 0]} scale={[w * 1.04, h * 0.14, d * 1.04]} geometry={sharedGeo.cyl18} material={mats.secMat} />
        </group>
      )}

      {product.shape === 'loaf' && (
        <group position={[0, h / 2, 0]}>
          <mesh position={[0, -h * 0.08, 0]} scale={[w, h * 0.78, d]} geometry={sharedGeo.box} material={mats.boxMaterials} castShadow receiveShadow />
          <mesh position={[0, h * 0.34, 0]} rotation={[0, 0, Math.PI / 2]} scale={[d * 0.94, w, d * 0.94]} geometry={sharedGeo.cyl12} material={mats.bodyMat} />
        </group>
      )}

      {product.shape === 'cake' && (
        <group position={[0, h / 2, 0]}>
          <mesh position={[0, -h * 0.42, 0]} scale={[w * 1.12, 0.015, d * 1.12]} geometry={sharedGeo.cyl18} material={silverMat} />
          <mesh scale={[w, h * 0.82, d]} geometry={sharedGeo.cyl18} material={mats.bodyMat} castShadow receiveShadow />
          <mesh position={[0, h * 0.43, 0]} scale={[w * 0.94, h * 0.14, d * 0.94]} geometry={sharedGeo.cyl18} material={mats.accentMat} />
          <mesh position={[0, h * 0.53, 0]} scale={[0.028, 0.028, 0.028]} geometry={sharedGeo.sphere14}>
            <meshStandardMaterial color="#dc2626" roughness={0.2} />
          </mesh>
        </group>
      )}

      {product.shape === 'eggCarton' && (
        <group position={[0, h / 2, 0]}>
          <mesh position={[0, -h * 0.14, 0]} scale={[w, h * 0.56, d]} geometry={sharedGeo.box} material={mats.boxMaterials} castShadow receiveShadow />
          {[-w * 0.28, 0, w * 0.28].map((ex, i) =>
            [-d * 0.22, d * 0.22].map((ez, j) => (
              <mesh key={`${i}-${j}`} position={[ex, h * 0.2, ez]} scale={[0.036, 0.048, 0.036]} geometry={sharedGeo.sphere14} material={mats.secMat} castShadow />
            ))
          )}
        </group>
      )}

      {product.shape === 'tissueRoll' && (
        <group position={[0, h / 2, 0]}>
          {[-w * 0.25, w * 0.25].map((rx, i) => (
            <group key={`roll-${i}`} position={[rx, 0, 0]}>
              <mesh scale={[d * 0.92, h, d * 0.92]} geometry={sharedGeo.cyl18} material={mats.sideMat} castShadow receiveShadow />
              <mesh scale={[d * 0.93, h * 0.85, d * 0.93]} geometry={sharedGeo.frontLabelArc} material={mats.frontMat} />
            </group>
          ))}
        </group>
      )}

      {product.shape === 'fruitRound' && (
        <group position={[0, 0.052, 0]}>
          {[
            [-0.044, 0, -0.04],
            [0.044, 0, -0.04],
            [0, 0, 0.044],
            [0, 0.064, 0],
          ].map(([fx, fy, fz], idx) => (
            <group key={`fruit-${idx}`} position={[fx, fy, fz]}>
              <mesh scale={[0.09, 0.086, 0.09]} geometry={sharedGeo.sphere14} material={mats.bodyMat} castShadow />
              <mesh position={[0, 0.046, 0]} scale={[0.01, 0.02, 0.01]} geometry={sharedGeo.cyl12} material={mats.accentMat} />
            </group>
          ))}
        </group>
      )}

      {product.shape === 'banana' && (
        <group position={[0, 0.04, 0]}>
          {[-0.035, 0, 0.035].map((bz, idx) => (
            <mesh key={`ban-${idx}`} position={[0, 0.015, bz]} rotation={[0.15, 0, 0.25]} material={mats.bodyMat} castShadow>
              <capsuleGeometry args={[0.02, 0.11, 6, 10]} />
            </mesh>
          ))}
        </group>
      )}

      {product.shape === 'carrot' && (
        <group position={[0, 0.03, 0]}>
          {[-0.035, 0.015, 0.06].map((cz, idx) => (
            <group key={`car-${idx}`} position={[0, 0, cz - 0.01]} rotation={[0, 0, Math.PI / 2]}>
              <mesh material={mats.bodyMat} castShadow>
                <coneGeometry args={[0.022, 0.15, 10]} />
              </mesh>
              <mesh position={[0, -0.085, 0]} scale={[0.018, 0.035, 0.018]} geometry={sharedGeo.cyl12} material={mats.accentMat} />
            </group>
          ))}
        </group>
      )}

      {product.shape === 'jar' && (
        <group position={[0, h / 2, 0]}>
          <mesh scale={[w * 0.9, h * 0.85, w * 0.9]} geometry={sharedGeo.cyl18} material={mats.sideMat} castShadow receiveShadow />
          <mesh scale={[w * 0.91, h * 0.65, w * 0.91]} geometry={sharedGeo.frontLabelArc} material={mats.frontMat} />
          <mesh position={[0, h * 0.46, 0]} scale={[w * 0.84, h * 0.14, w * 0.84]} geometry={sharedGeo.cyl12} material={mats.secMat} />
        </group>
      )}
    </group>
  );
});

const CLUSTER_OFFSETS: Array<[number, number]> = [
  [-0.22, -0.09],
  [0, -0.09],
  [0.22, -0.09],
  [-0.22, 0.09],
  [0, 0.09],
  [0.22, 0.09],
];

const ShelfCluster: React.FC<{
  shelfIndex: number;
  instanceId: string;
}> = React.memo(({ shelfIndex, instanceId }) => {
  const shelf = useGameStore((s) => s.shelves[shelfIndex]);
  const highlighted = useGameStore((s) => s.highlightedShelfId === instanceId);
  const guided = useGameStore((s) => s.guidedShelfId === instanceId);
  const offerRules = useGameStore((s) => s.offerRules);

  const product = shelf ? getProductById(shelf.productId) : undefined;
  const offerRule: ProductOfferRule | undefined = product ? offerRules[product.id] : undefined;

  const priceInfo = useMemo(
    () => (product ? getEffectiveProductPrice(product, offerRule ? { [product.id]: offerRule } : {}) : null),
    [product, offerRule]
  );

  const priceTagTex = useMemo(
    () =>
      product && priceInfo && shelf
        ? getPriceTagTexture(
            product,
            priceInfo.effectiveUnitPrice,
            priceInfo.offerBadge,
            shelf.expiryStatus
          )
        : null,
    [product, priceInfo, shelf?.expiryStatus]
  );

  if (!shelf || !product) return null;

  const visibleCount = Math.min(shelf.stock, 6);

  return (
    <group position={shelf.position} rotation={[0, shelf.rotationY, 0]}>
      {CLUSTER_OFFSETS.slice(0, visibleCount).map(([ox, oz], idx) => (
        <group key={idx} position={[ox, 0, oz]}>
          <ProductMesh3D product={product} highlighted={highlighted || guided} />
        </group>
      ))}

      {priceTagTex && (
        <mesh position={[0, -0.04, 0.25]} rotation={[-0.25, 0, 0]} scale={[0.28, 0.1, 1]} geometry={sharedGeo.plane}>
          <meshStandardMaterial map={priceTagTex} roughness={0.45} />
        </mesh>
      )}

      {(highlighted || guided) && (
        <mesh position={[0, 0.015, 0.12]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.28, 0.36, 28]} />
          <meshBasicMaterial
            color={guided ? '#38bdf8' : '#10b981'}
            transparent
            opacity={0.9}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {guided && (
        <mesh position={[0, 0.48, 0]}>
          <octahedronGeometry args={[0.08, 0]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.6} />
        </mesh>
      )}
    </group>
  );
});

export const ProductModels: React.FC = () => {
  const shelfKeys = useMemo(
    () =>
      useGameStore.getState().shelves.map((sh, idx) => ({
        instanceId: sh.instanceId,
        idx,
      })),
    []
  );

  return (
    <group name="SupermarketProducts">
      {shelfKeys.map(({ instanceId, idx }) => (
        <ShelfCluster key={instanceId} shelfIndex={idx} instanceId={instanceId} />
      ))}
      <ProductInteraction />
    </group>
  );
};
