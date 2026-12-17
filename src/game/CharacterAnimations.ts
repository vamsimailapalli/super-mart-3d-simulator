import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type LoadedAnimationSet = {
  idle: THREE.AnimationClip;
  walk: THREE.AnimationClip;
  fastWalk: THREE.AnimationClip;
  run: THREE.AnimationClip;
  walkBack: THREE.AnimationClip;
  turnLeft: THREE.AnimationClip;
  turnRight: THREE.AnimationClip;
  talk: THREE.AnimationClip;
  celebrate: THREE.AnimationClip;
  pickUp: THREE.AnimationClip;
  placeProduct: THREE.AnimationClip;
};

const ANIM_URLS = {
  idle: '/assets/animations/M_Idle.glb',
  walk: '/assets/animations/M_Walk.glb',
  fastWalk: '/assets/animations/M_Jog.glb',
  run: '/assets/animations/M_Run.glb',
  walkBack: '/assets/animations/M_WalkBack.glb',
  turnLeft: '/assets/animations/M_StrafeLeft.glb',
  turnRight: '/assets/animations/M_StrafeRight.glb',
  talk: '/assets/animations/M_Talk.glb',
  celebrate: '/assets/animations/M_Celebrate.glb',
  fIdle: '/assets/animations/F_Idle.glb',
  fWalk: '/assets/animations/F_Walk.glb',
  fRun: '/assets/animations/F_Run.glb',
  fTalk: '/assets/animations/F_Talk.glb',
};

let cachedMasculineAnims: LoadedAnimationSet | null = null;
let cachedFeminineAnims: LoadedAnimationSet | null = null;
let loadingPromise: Promise<{ masculine: LoadedAnimationSet; feminine: LoadedAnimationSet }> | null = null;

/**
 * Strips XZ root motion & keeps Hips grounded around rest height (~1.01m)
 * so character never drifts away from its physics collider or floats.
 */
export function sanitizeClipForInPlace(
  clip: THREE.AnimationClip,
  options?: { mixamoPrefix?: boolean; restHipsY?: number }
): THREE.AnimationClip {
  const cloned = clip.clone();
  const restY = options?.restHipsY ?? 1.01;
  const filteredTracks: THREE.KeyframeTrack[] = [];

  for (const track of cloned.tracks) {
    // Strip scale tracks to avoid skeleton distortion
    if (track.name.endsWith('.scale')) continue;

    // Extract bone name & property
    const dotIdx = track.name.indexOf('.');
    if (dotIdx === -1) continue;
    let boneName = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx);

    if (options?.mixamoPrefix && !boneName.startsWith('mixamorig:')) {
      boneName = `mixamorig:${boneName}`;
    }
    const newName = `${boneName}${prop}`;

    if (prop === '.position') {
      // Only keep Hips vertical bob, zero out XZ root drift
      const isHips = boneName === 'Hips' || boneName === 'mixamorig:Hips';
      if (!isHips) continue;

      const vals = new Float32Array(track.values.length);
      const baseY = track.values.length >= 2 ? track.values[1] : restY;
      for (let i = 0; i < track.values.length; i += 3) {
        vals[i] = 0; // X centered
        const deltaY = track.values[i + 1] - baseY;
        vals[i + 1] = restY + THREE.MathUtils.clamp(deltaY, -0.14, 0.14);
        vals[i + 2] = 0; // Z centered
      }
      filteredTracks.push(new THREE.VectorKeyframeTrack(newName, track.times, vals));
    } else {
      track.name = newName;
      filteredTracks.push(track);
    }
  }

  cloned.tracks = filteredTracks;
  return cloned;
}

/**
 * Generates clean procedural skeletal AnimationClips for actions not in the mocap pack
 * (pickUp, placeProduct) targeting standard RPM/Mixamo bone names.
 */
function buildProceduralClip(
  name: string,
  duration: number,
  tracksSpec: Array<{
    bone: string;
    times: number[];
    eulers: Array<[number, number, number]>;
  }>,
  mixamoPrefix = false
): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = tracksSpec.map((spec) => {
    const values: number[] = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (const [rx, ry, rz] of spec.eulers) {
      e.set(rx, ry, rz, 'XYZ');
      q.setFromEuler(e);
      values.push(q.x, q.y, q.z, q.w);
    }
    const boneName = mixamoPrefix ? `mixamorig:${spec.bone}` : spec.bone;
    return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, spec.times, values);
  });
  return new THREE.AnimationClip(name, duration, tracks);
}

function createPickUpClip(mixamoPrefix = false): THREE.AnimationClip {
  return buildProceduralClip(
    'PickUp',
    0.72,
    [
      {
        bone: 'Spine',
        times: [0, 0.25, 0.5, 0.72],
        eulers: [
          [0.02, 0, 0],
          [0.24, -0.12, 0],
          [0.14, 0.08, 0],
          [0.02, 0, 0],
        ],
      },
      {
        bone: 'RightArm',
        times: [0, 0.24, 0.52, 0.72],
        eulers: [
          [1.05, 0, -0.1],
          [0.25, -0.2, 0.1],
          [0.55, 0.25, -0.15],
          [1.05, 0, -0.1],
        ],
      },
      {
        bone: 'RightForeArm',
        times: [0, 0.24, 0.52, 0.72],
        eulers: [
          [0, 0, -0.2],
          [0, 0, -0.35],
          [0, 0, -1.05],
          [0, 0, -0.2],
        ],
      },
    ],
    mixamoPrefix
  );
}

function createPlaceProductClip(mixamoPrefix = false): THREE.AnimationClip {
  return buildProceduralClip(
    'PlaceProduct',
    0.65,
    [
      {
        bone: 'Spine',
        times: [0, 0.28, 0.65],
        eulers: [
          [0.03, 0, 0],
          [0.18, 0, 0],
          [0.03, 0, 0],
        ],
      },
      {
        bone: 'RightArm',
        times: [0, 0.28, 0.65],
        eulers: [
          [0.65, 0.15, -0.1],
          [0.35, -0.05, 0.05],
          [1.0, 0, -0.1],
        ],
      },
      {
        bone: 'LeftArm',
        times: [0, 0.28, 0.65],
        eulers: [
          [0.65, -0.15, 0.1],
          [0.35, 0.05, -0.05],
          [1.0, 0, 0.1],
        ],
      },
    ],
    mixamoPrefix
  );
}

async function loadSingleClip(loader: GLTFLoader, url: string, fallbackName: string): Promise<THREE.AnimationClip> {
  try {
    const gltf = await loader.loadAsync(url);
    if (gltf.animations && gltf.animations.length > 0) {
      const clip = gltf.animations[0].clone();
      clip.name = fallbackName;
      return clip;
    }
  } catch (err) {
    console.warn(`[CharacterAnimations] Failed to load ${url}, using fallback clip.`, err);
  }
  return new THREE.AnimationClip(fallbackName, 1, []);
}

export async function preloadCharacterAnimations(
  onProgress?: (pct: number, label: string) => void
): Promise<{ masculine: LoadedAnimationSet; feminine: LoadedAnimationSet }> {
  if (cachedMasculineAnims && cachedFeminineAnims) {
    return { masculine: cachedMasculineAnims, feminine: cachedFeminineAnims };
  }
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const loader = new GLTFLoader();
    onProgress?.(25, 'Loading human motion-capture animations...');

    const [
      mIdle,
      mWalk,
      mFastWalk,
      mRun,
      mWalkBack,
      mTurnLeft,
      mTurnRight,
      mTalk,
      mCelebrate,
      fIdle,
      fWalk,
      fRun,
      fTalk,
    ] = await Promise.all([
      loadSingleClip(loader, ANIM_URLS.idle, 'Idle'),
      loadSingleClip(loader, ANIM_URLS.walk, 'Walk'),
      loadSingleClip(loader, ANIM_URLS.fastWalk, 'FastWalk'),
      loadSingleClip(loader, ANIM_URLS.run, 'Run'),
      loadSingleClip(loader, ANIM_URLS.walkBack, 'WalkBack'),
      loadSingleClip(loader, ANIM_URLS.turnLeft, 'TurnLeft'),
      loadSingleClip(loader, ANIM_URLS.turnRight, 'TurnRight'),
      loadSingleClip(loader, ANIM_URLS.talk, 'Talk'),
      loadSingleClip(loader, ANIM_URLS.celebrate, 'Celebrate'),
      loadSingleClip(loader, ANIM_URLS.fIdle, 'FIdle'),
      loadSingleClip(loader, ANIM_URLS.fWalk, 'FWalk'),
      loadSingleClip(loader, ANIM_URLS.fRun, 'FRun'),
      loadSingleClip(loader, ANIM_URLS.fTalk, 'FTalk'),
    ]);

    onProgress?.(65, 'Preparing skeletal rigging & animation state machines...');

    cachedMasculineAnims = {
      idle: sanitizeClipForInPlace(mIdle),
      walk: sanitizeClipForInPlace(mWalk),
      fastWalk: sanitizeClipForInPlace(mFastWalk),
      run: sanitizeClipForInPlace(mRun),
      walkBack: sanitizeClipForInPlace(mWalkBack),
      turnLeft: sanitizeClipForInPlace(mTurnLeft),
      turnRight: sanitizeClipForInPlace(mTurnRight),
      talk: sanitizeClipForInPlace(mTalk),
      celebrate: sanitizeClipForInPlace(mCelebrate),
      pickUp: createPickUpClip(false),
      placeProduct: createPlaceProductClip(false),
    };

    cachedFeminineAnims = {
      idle: sanitizeClipForInPlace(fIdle),
      walk: sanitizeClipForInPlace(fWalk),
      fastWalk: sanitizeClipForInPlace(fWalk),
      run: sanitizeClipForInPlace(fRun),
      walkBack: sanitizeClipForInPlace(mWalkBack),
      turnLeft: sanitizeClipForInPlace(mTurnLeft),
      turnRight: sanitizeClipForInPlace(mTurnRight),
      talk: sanitizeClipForInPlace(fTalk),
      celebrate: sanitizeClipForInPlace(mCelebrate),
      pickUp: createPickUpClip(false),
      placeProduct: createPlaceProductClip(false),
    };

    return { masculine: cachedMasculineAnims, feminine: cachedFeminineAnims };
  })();

  return loadingPromise;
}

export function getCachedAnimations(): {
  masculine: LoadedAnimationSet;
  feminine: LoadedAnimationSet;
} | null {
  if (!cachedMasculineAnims || !cachedFeminineAnims) return null;
  return { masculine: cachedMasculineAnims, feminine: cachedFeminineAnims };
}
