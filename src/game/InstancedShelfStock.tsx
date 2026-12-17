import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ShelfProductInstance } from '../state/gameTypes';
import {
  getAtlasInstancedMaterial,
  getAtlasTileUvRect,
  getInstancedSilhouetteGeometry,
} from './ProductAssets';

const GONDOLA_X = [-6.6, -0.2, 6.2, 12.6];
const SHELF_TIERS = [0.245, 0.705, 1.205, 1.705];

interface InstanceSpec {
  pos: [number, number, number];
  scale: [number, number, number];
  rotY: number;
  tileIndex: number;
}

interface InstancedShelfStockProps {
  interactiveShelves: ShelfProductInstance[];
}

function pickDepartmentTile(gx: number, side: number, r: number): {
  kind: 'bottle' | 'pouch' | 'carton' | 'box' | 'can';
  tileIndex: number;
} {
  // Gondola 1 (-6.6): West=Grains, East=Cooking
  if (gx < -4) {
    if (side < 0) {
      return r > 0.45 ? { kind: 'pouch', tileIndex: 9 } : { kind: 'pouch', tileIndex: 10 };
    }
    return r > 0.42 ? { kind: 'bottle', tileIndex: 11 } : { kind: 'box', tileIndex: 15 };
  }
  // Gondola 2 (-0.2): West=Cooking, East=Snacks
  if (gx < 3) {
    if (side < 0) {
      return r > 0.4 ? { kind: 'bottle', tileIndex: 11 } : { kind: 'box', tileIndex: 15 };
    }
    if (r < 0.28) return { kind: 'pouch', tileIndex: 0 }; // Parle-G
    if (r < 0.54) return { kind: 'pouch', tileIndex: 2 }; // Lay's
    if (r < 0.78) return { kind: 'pouch', tileIndex: 3 }; // Maggi
    return { kind: 'box', tileIndex: 4 }; // Cadbury
  }
  // Gondola 3 (6.2): West=Snacks, East=Beverages
  if (gx < 9) {
    if (side < 0) {
      return r > 0.5 ? { kind: 'pouch', tileIndex: 1 } : { kind: 'pouch', tileIndex: 2 };
    }
    if (r < 0.36) return { kind: 'bottle', tileIndex: 6 }; // Bisleri
    if (r < 0.7) return { kind: 'carton', tileIndex: 7 }; // Real Juice
    return { kind: 'can', tileIndex: 5 }; // Thums Up
  }
  // Gondola 4 (12.6): Household
  if (r < 0.35) return { kind: 'pouch', tileIndex: 12 }; // Surf Excel
  if (r < 0.68) return { kind: 'box', tileIndex: 13 }; // Colgate
  return { kind: 'box', tileIndex: 14 }; // Lifebuoy
}

/**
 * Uses atlas-mapped THREE.InstancedMesh to populate 1,200+ realistic grocery packages
 * (contoured bottles, crimped snack pouches, gable cartons, cans, printed boxes)
 * across all shelves and chillers in 5 draw calls.
 */
export const InstancedShelfStock: React.FC<InstancedShelfStockProps> = ({ interactiveShelves }) => {
  const bottleRef = useRef<THREE.InstancedMesh>(null);
  const pouchRef = useRef<THREE.InstancedMesh>(null);
  const cartonRef = useRef<THREE.InstancedMesh>(null);
  const boxRef = useRef<THREE.InstancedMesh>(null);
  const canRef = useRef<THREE.InstancedMesh>(null);

  const { bottles, pouches, cartons, boxes, cans } = useMemo(() => {
    const groups: Record<'bottle' | 'pouch' | 'carton' | 'box' | 'can', InstanceSpec[]> = {
      bottle: [],
      pouch: [],
      carton: [],
      box: [],
      can: [],
    };

    const isOccupiedByInteractive = (x: number, y: number, z: number) => {
      for (const sh of interactiveShelves) {
        if (
          Math.abs(sh.position[0] - x) < 0.44 &&
          Math.abs(sh.position[1] - y) < 0.28 &&
          Math.abs(sh.position[2] - z) < 0.5
        ) {
          return true;
        }
      }
      return false;
    };

    let seed = 17;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // 4 double-sided gondolas across all 4 tiers
    for (const gx of GONDOLA_X) {
      for (const side of [-1, 1]) {
        const px = gx + side * 0.42;
        const faceYaw = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        for (const ty of SHELF_TIERS) {
          for (let z = -14.6; z <= 0.2; z += 0.36) {
            if (isOccupiedByInteractive(px, ty, z)) continue;
            const r = nextRand();
            const pick = pickDepartmentTile(gx, side, r);

            if (pick.kind === 'bottle') {
              const w = 0.072 + nextRand() * 0.022;
              const h = 0.21 + nextRand() * 0.06;
              groups.bottle.push({
                pos: [px, ty, z],
                scale: [w, h, w],
                rotY: faceYaw + (nextRand() - 0.5) * 0.25,
                tileIndex: pick.tileIndex,
              });
            } else if (pick.kind === 'pouch') {
              const w = 0.13 + nextRand() * 0.04;
              const h = 0.18 + nextRand() * 0.06;
              const d = 0.09 + nextRand() * 0.03;
              groups.pouch.push({
                pos: [px, ty, z],
                scale: [w, h, d],
                rotY: faceYaw + (nextRand() - 0.5) * 0.16,
                tileIndex: pick.tileIndex,
              });
            } else if (pick.kind === 'carton') {
              const w = 0.085 + nextRand() * 0.02;
              const h = 0.2 + nextRand() * 0.05;
              groups.carton.push({
                pos: [px, ty, z],
                scale: [w, h, w],
                rotY: faceYaw + (nextRand() - 0.5) * 0.12,
                tileIndex: pick.tileIndex,
              });
            } else if (pick.kind === 'can') {
              const w = 0.064;
              const h = 0.13 + nextRand() * 0.02;
              groups.can.push({
                pos: [px, ty, z],
                scale: [w, h, w],
                rotY: faceYaw + (nextRand() - 0.5) * 0.3,
                tileIndex: pick.tileIndex,
              });
            } else {
              const w = 0.14 + nextRand() * 0.05;
              const h = 0.15 + nextRand() * 0.09;
              const d = 0.08 + nextRand() * 0.04;
              groups.box.push({
                pos: [px, ty, z],
                scale: [w, h, d],
                rotY: faceYaw + (nextRand() - 0.5) * 0.14,
                tileIndex: pick.tileIndex,
              });
            }
          }
        }
      }
    }

    // West Dairy Chiller & East Beverage Cooler
    for (const cy of [0.6, 1.08, 1.56, 2.0]) {
      for (let z = -18.5; z <= 0.6; z += 0.34) {
        if (!isOccupiedByInteractive(-18.42, cy, z) && !(z < -9.2 && z > -10.4)) {
          groups.carton.push({
            pos: [-18.45, cy, z],
            scale: [0.085, 0.2, 0.085],
            rotY: Math.PI / 2,
            tileIndex: 8, // Amul Milk
          });
        }
        if (z > -13.6 && z < -0.6 && !isOccupiedByInteractive(18.42, cy, z)) {
          const r = nextRand();
          if (r < 0.4) {
            groups.bottle.push({
              pos: [18.45, cy, z],
              scale: [0.075, 0.24, 0.075],
              rotY: -Math.PI / 2,
              tileIndex: r < 0.2 ? 6 : 5,
            });
          } else if (r < 0.72) {
            groups.can.push({
              pos: [18.45, cy, z],
              scale: [0.065, 0.14, 0.065],
              rotY: -Math.PI / 2,
              tileIndex: 5,
            });
          } else {
            groups.carton.push({
              pos: [18.45, cy, z],
              scale: [0.085, 0.22, 0.085],
              rotY: -Math.PI / 2,
              tileIndex: 7,
            });
          }
        }
      }
    }

    // North back-wall staple shelves (Rice & Atta sacks)
    for (const ny of [0.57, 1.12, 1.67]) {
      for (let x = -2.8; x <= 10.8; x += 0.42) {
        groups.pouch.push({
          pos: [x, ny, -22.42],
          scale: [0.22, 0.26, 0.15],
          rotY: (nextRand() - 0.5) * 0.12,
          tileIndex: nextRand() > 0.45 ? 9 : 10,
        });
      }
    }

    return {
      bottles: groups.bottle,
      pouches: groups.pouch,
      cartons: groups.carton,
      boxes: groups.box,
      cans: groups.can,
    };
  }, [interactiveShelves]);

  // Build per-group geometry clones with `aAtlasUv` instanced attribute
  const geoms = useMemo(() => {
    const makeInstGeom = (kind: 'bottle' | 'pouch' | 'carton' | 'box' | 'can', list: InstanceSpec[]) => {
      const g = getInstancedSilhouetteGeometry(kind).clone();
      const uvData = new Float32Array(Math.max(1, list.length) * 4);
      list.forEach((spec, i) => {
        const [u0, v0, uw, vh] = getAtlasTileUvRect(spec.tileIndex);
        uvData[i * 4 + 0] = u0;
        uvData[i * 4 + 1] = v0;
        uvData[i * 4 + 2] = uw;
        uvData[i * 4 + 3] = vh;
      });
      g.setAttribute('aAtlasUv', new THREE.InstancedBufferAttribute(uvData, 4));
      return g;
    };

    return {
      bottle: makeInstGeom('bottle', bottles),
      pouch: makeInstGeom('pouch', pouches),
      carton: makeInstGeom('carton', cartons),
      box: makeInstGeom('box', boxes),
      can: makeInstGeom('can', cans),
    };
  }, [bottles, pouches, cartons, boxes, cans]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => g.dispose());
    };
  }, [geoms]);

  const materials = useMemo(
    () => ({
      glossy: getAtlasInstancedMaterial('glossy'),
      matte: getAtlasInstancedMaterial('matte'),
      metallic: getAtlasInstancedMaterial('metallic'),
    }),
    []
  );

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const applyMatrices = (mesh: THREE.InstancedMesh | null, list: InstanceSpec[]) => {
      if (!mesh) return;
      list.forEach((item, i) => {
        dummy.position.set(item.pos[0], item.pos[1], item.pos[2]);
        dummy.rotation.set(0, item.rotY, 0);
        dummy.scale.set(item.scale[0], item.scale[1], item.scale[2]);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };

    applyMatrices(bottleRef.current, bottles);
    applyMatrices(pouchRef.current, pouches);
    applyMatrices(cartonRef.current, cartons);
    applyMatrices(boxRef.current, boxes);
    applyMatrices(canRef.current, cans);
  }, [bottles, pouches, cartons, boxes, cans]);

  return (
    <group name="InstancedShelfStock">
      <instancedMesh
        ref={bottleRef}
        geometry={geoms.bottle}
        material={materials.glossy}
        args={[undefined, undefined, Math.max(1, bottles.length)]}
        receiveShadow
      />
      <instancedMesh
        ref={pouchRef}
        geometry={geoms.pouch}
        material={materials.glossy}
        args={[undefined, undefined, Math.max(1, pouches.length)]}
        receiveShadow
      />
      <instancedMesh
        ref={cartonRef}
        geometry={geoms.carton}
        material={materials.matte}
        args={[undefined, undefined, Math.max(1, cartons.length)]}
        receiveShadow
      />
      <instancedMesh
        ref={boxRef}
        geometry={geoms.box}
        material={materials.matte}
        args={[undefined, undefined, Math.max(1, boxes.length)]}
        receiveShadow
      />
      <instancedMesh
        ref={canRef}
        geometry={geoms.can}
        material={materials.metallic}
        args={[undefined, undefined, Math.max(1, cans.length)]}
        receiveShadow
      />
    </group>
  );
};
