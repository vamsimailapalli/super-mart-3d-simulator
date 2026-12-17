import * as THREE from 'three';
import { BoxObstacle, EXTERIOR_OBSTACLES, STATIC_OBSTACLES, STORE_BOUNDS } from './storeLayout';
import { getAllCarOBBs } from './ParkingSystem';

function pushOutOfAABB(pos: THREE.Vector3, radius: number, obs: BoxObstacle): boolean {
  const cx = obs.center[0];
  const cz = obs.center[2];
  const hx = obs.halfExtents[0];
  const hz = obs.halfExtents[2];

  const closestX = THREE.MathUtils.clamp(pos.x, cx - hx, cx + hx);
  const closestZ = THREE.MathUtils.clamp(pos.z, cz - hz, cz + hz);

  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) return false;

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    pos.x += (dx / dist) * push;
    pos.z += (dz / dist) * push;
  } else {
    const penX = hx + radius - Math.abs(pos.x - cx);
    const penZ = hz + radius - Math.abs(pos.z - cz);
    if (penX < penZ) {
      pos.x = pos.x >= cx ? cx + hx + radius : cx - hx - radius;
    } else {
      pos.z = pos.z >= cz ? cz + hz + radius : cz - hz - radius;
    }
  }
  return true;
}

/**
 * Resolves a 2D XZ circle of given radius against supermarket static obstacles,
 * exterior parking props, parked vehicles, and perimeter walls.
 */
export function resolveCircleObstaclesXZ(
  pos: THREE.Vector3,
  radius: number,
  includeDoorBoundary = false,
  checkParkedCars = false
): boolean {
  let collided = false;
  const isOutdoors = pos.z > STORE_BOUNDS.doorZ + 0.15;

  // Perimeter walls (wider exterior parking boundaries once outside the front doors)
  const minX = (isOutdoors ? STORE_BOUNDS.exteriorMinX : STORE_BOUNDS.minX) + radius;
  const maxX = (isOutdoors ? STORE_BOUNDS.exteriorMaxX : STORE_BOUNDS.maxX) - radius;
  const minZ = STORE_BOUNDS.minZ + radius;
  const maxZ = includeDoorBoundary ? STORE_BOUNDS.maxZ - radius : STORE_BOUNDS.exteriorMaxZ - radius;

  if (pos.x < minX) {
    pos.x = minX;
    collided = true;
  }
  if (pos.x > maxX) {
    pos.x = maxX;
    collided = true;
  }
  if (pos.z < minZ) {
    pos.z = minZ;
    collided = true;
  }
  if (pos.z > maxZ) {
    pos.z = maxZ;
    collided = true;
  }

  // Front storefront wall beside sliding door opening
  const doorWallZ = STORE_BOUNDS.doorZ;
  const halfOpening = STORE_BOUNDS.doorHalfWidth - radius;
  if (Math.abs(pos.z - doorWallZ) < 0.22 + radius && Math.abs(pos.x) > halfOpening) {
    if (pos.z > doorWallZ) {
      pos.z = doorWallZ + 0.22 + radius;
    } else {
      pos.z = doorWallZ - (0.22 + radius);
    }
    collided = true;
  }

  // Static boxes (gondolas, chillers, islands, checkout counters)
  if (pos.z < STORE_BOUNDS.doorZ + 1.5) {
    for (const obs of STATIC_OBSTACLES) {
      if (pushOutOfAABB(pos, radius, obs)) collided = true;
    }
  }

  // Exterior landscaping, pillars, planters, streetlights, signs
  if (pos.z > STORE_BOUNDS.doorZ - 0.5) {
    for (const obs of EXTERIOR_OBSTACLES) {
      if (pushOutOfAABB(pos, radius, obs)) collided = true;
    }
  }

  // Parked & departing vehicles (OBB collision check in car local frame)
  if (checkParkedCars && pos.z > 29.5) {
    for (const car of getAllCarOBBs()) {
      const dx = pos.x - car.centerX;
      const dz = pos.z - car.centerZ;
      const cosY = Math.cos(car.yaw);
      const sinY = Math.sin(car.yaw);
      const lx = dx * cosY - dz * sinY;
      const lz = dx * sinY + dz * cosY;

      const cx = THREE.MathUtils.clamp(lx, -car.halfW, car.halfW);
      const cz = THREE.MathUtils.clamp(lz, -car.halfL, car.halfL);
      const ex = lx - cx;
      const ez = lz - cz;
      const dSq = ex * ex + ez * ez;
      if (dSq < radius * radius) {
        collided = true;
        let pushLx = 0;
        let pushLz = 0;
        if (dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const push = radius - d;
          pushLx = (ex / d) * push;
          pushLz = (ez / d) * push;
        } else {
          const penX = car.halfW + radius - Math.abs(lx);
          const penZ = car.halfL + radius - Math.abs(lz);
          if (penX < penZ) pushLx = lx >= 0 ? penX : -penX;
          else pushLz = lz >= 0 ? penZ : -penZ;
        }
        // Rotate local push back to world XZ
        pos.x += pushLx * cosY + pushLz * sinY;
        pos.z += -pushLx * sinY + pushLz * cosY;
      }
    }
  }

  return collided;
}

/**
 * Ray-vs-AABB distance helper for third-person camera collision so camera
 * never clips behind shelves or walls.
 */
export function clampCameraRay(origin: THREE.Vector3, desired: THREE.Vector3): THREE.Vector3 {
  const dir = new THREE.Vector3().subVectors(desired, origin);
  const maxDist = dir.length();
  if (maxDist < 0.01) return desired.clone();
  dir.divideScalar(maxDist);

  let bestT = maxDist;

  const testBox = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number) => {
    const min = [cx - hx, cy - hy, cz - hz];
    const max = [cx + hx, cy + hy, cz + hz];
    const orig = [origin.x, origin.y, origin.z];
    const d = [dir.x, dir.y, dir.z];

    let tmin = 0;
    let tmax = bestT;

    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-6) {
        if (orig[i] < min[i] || orig[i] > max[i]) return;
      } else {
        const inv = 1 / d[i];
        let t1 = (min[i] - orig[i]) * inv;
        let t2 = (max[i] - orig[i]) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return;
      }
    }
    if (tmin > 0.15 && tmin < bestT) {
      bestT = Math.max(0.45, tmin - 0.18);
    }
  };

  // Test tall shelving & walls
  for (const obs of STATIC_OBSTACLES) {
    if (obs.halfExtents[1] >= 0.75) {
      testBox(
        obs.center[0],
        obs.center[1],
        obs.center[2],
        obs.halfExtents[0],
        obs.halfExtents[1],
        obs.halfExtents[2]
      );
    }
  }

  // Test outer walls & ceiling
  testBox(0, 2.75, -24.0, 20.5, 2.8, 0.3);
  testBox(-20.0, 2.75, -2, 0.3, 2.8, 22.5);
  testBox(20.0, 2.75, -2, 0.3, 2.8, 22.5);
  testBox(-11.15, 2.75, 20.0, 8.85, 2.8, 0.3);
  testBox(11.15, 2.75, 20.0, 8.85, 2.8, 0.3);

  const result = origin.clone().addScaledVector(dir, bestT);
  // Only clamp below indoor ceiling when camera is inside the building (z < 20.5)
  const maxCamY = result.z < 20.5 ? STORE_BOUNDS.ceilingHeight - 0.35 : 16.0;
  result.y = THREE.MathUtils.clamp(result.y, 0.35, maxCamY);
  return result;
}
