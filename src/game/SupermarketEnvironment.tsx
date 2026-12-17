import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { DEPARTMENT_ZONES, EXTERIOR_OBSTACLES, STATIC_OBSTACLES, STORE_BOUNDS } from './storeLayout';
import {
  getAisleNumberTexture,
  getCeilingGridTexture,
  getDepartmentSignTexture,
  getDirectoryBoardTexture,
  getExitSignTexture,
  getFloorTileTextures,
  getGlassRaindropTexture,
  getPromoBannerTexture,
  getStoreFrontSignTexture,
  getWallPanelTextures,
  getWoodTexture,
} from './ProceduralTextures';
import { environmentTelemetry } from './WeatherSystem';
import { useGameStore } from '../store/useGameStore';
import { gameAudio } from './GameAudio';
import { QualityPreset } from '../state/gameTypes';
import { InstancedShelfStock } from './InstancedShelfStock';
import { npcLivePositions } from './npcRegistry';

interface SupermarketEnvironmentProps {
  quality: QualityPreset;
}

const GONDOLA_POSITIONS = [
  { x: -6.6, z: -7.2 },
  { x: -0.2, z: -7.2 },
  { x: 6.2, z: -7.2 },
  { x: 12.6, z: -7.2 },
];

export const SupermarketEnvironment: React.FC<SupermarketEnvironmentProps> = ({ quality }) => {
  const floorTextures = useMemo(() => getFloorTileTextures(), []);
  const wallTextures = useMemo(() => getWallPanelTextures(), []);
  const ceilingGridTex = useMemo(() => getCeilingGridTexture(), []);
  const exitSignTex = useMemo(() => getExitSignTexture(), []);
  const woodTexture = useMemo(() => getWoodTexture(), []);
  const storeSignTex = useMemo(() => getStoreFrontSignTexture(), []);
  const dirBoardTex = useMemo(() => getDirectoryBoardTexture(), []);
  // Initial shelf layout snapshot so picking up items never re-renders the entire building shell
  const initialShelves = useMemo(() => useGameStore.getState().shelves, []);

  const aisleBlades = useMemo(
    () => [
      { x: -6.6, tex: getAisleNumberTexture('1', 'RICE & GRAINS', '#f59e0b') },
      { x: -0.2, tex: getAisleNumberTexture('2', 'OILS & SPICES', '#ef4444') },
      { x: 6.2, tex: getAisleNumberTexture('3', 'SNACKS & DRINKS', '#a855f7') },
      { x: 12.6, tex: getAisleNumberTexture('4', 'HOUSEHOLD CARE', '#14b8a6') },
    ],
    []
  );

  const promoBanners = useMemo(
    () => [
      getPromoBannerTexture('MEGA GROCERY FEST', 'Save up to 25% on Rice, Dal & Atta', 'SUPER SAVER', '#991b1b'),
      getPromoBannerTexture('FRESH FARM HARVEST', 'Hand-picked Apples, Oranges & Greens', 'FARM FRESH', '#14532d'),
      getPromoBannerTexture('SNACKS & BEVERAGES', 'Buy 2 Get 1 Free on Family Packs', 'COMBO OFFER', '#1e3a8a'),
      getPromoBannerTexture('CHILLED DAIRY & ICE', 'Amul Fresh Milk, Paneer & Desserts', 'CHILLED DAILY', '#0369a1'),
    ],
    []
  );

  const deptSigns = useMemo(
    () =>
      DEPARTMENT_ZONES.map((z) => ({
        ...z,
        tex: getDepartmentSignTexture(z.label, z.hindiSub, z.color),
      })),
    []
  );

  // Automatic sliding glass door refs
  const leftDoorRef = useRef<THREE.Group>(null);
  const rightDoorRef = useRef<THREE.Group>(null);
  const doorOpenAmount = useRef(0);
  const wasDoorOpen = useRef(false);
  const plazaMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const glassDropMatsRef = useRef<THREE.MeshBasicMaterial[]>([]);
  const storeSignMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const glassDropTex = useMemo(() => getGlassRaindropTexture(), []);

  useFrame((_, delta) => {
    const wet = environmentTelemetry.wetness;
    if (plazaMatRef.current) {
      plazaMatRef.current.color.set('#8f959e').lerp(new THREE.Color('#475569'), wet * 0.9);
      plazaMatRef.current.roughness = THREE.MathUtils.lerp(0.82, 0.14, wet);
      plazaMatRef.current.metalness = THREE.MathUtils.lerp(0.04, 0.36, wet);
    }

    const dropOp = THREE.MathUtils.clamp(
      Math.max(environmentTelemetry.rainIntensity * 0.72, wet * 0.45),
      0,
      0.72
    );
    glassDropTex.offset.y = (glassDropTex.offset.y - delta * (0.04 + environmentTelemetry.rainIntensity * 0.18)) % 1;
    for (const dm of glassDropMatsRef.current) {
      if (dm) dm.opacity = dropOp;
    }

    if (storeSignMatRef.current) {
      const darkBoost = environmentTelemetry.nightFactor * 0.75 + environmentTelemetry.twilightFactor * 0.35;
      storeSignMatRef.current.emissiveIntensity = 0.55 + darkBoost;
    }

    const state = useGameStore.getState();
    const [px, , pz] = state.playerPosition;

    const isNearDoor = (x: number, z: number) => Math.abs(z - STORE_BOUNDS.doorZ) < 4.5 && Math.abs(x) < 4.3;

    let someoneNearDoor = isNearDoor(px, pz);

    // Prevent door from closing while any NPC or remote multiplayer shopper is passing through
    if (!someoneNearDoor) {
      for (const npc of npcLivePositions.values()) {
        if (isNearDoor(npc.pos.x, npc.pos.z)) {
          someoneNearDoor = true;
          break;
        }
      }
    }
    if (!someoneNearDoor) {
      for (const rp of Object.values(state.remotePlayers)) {
        if (isNearDoor(rp.position[0], rp.position[2])) {
          someoneNearDoor = true;
          break;
        }
      }
    }

    const target = someoneNearDoor ? 1 : 0;

    if (someoneNearDoor && !wasDoorOpen.current) {
      wasDoorOpen.current = true;
      gameAudio.playDoorSlide();
    } else if (!someoneNearDoor && wasDoorOpen.current && doorOpenAmount.current < 0.2) {
      wasDoorOpen.current = false;
    }

    doorOpenAmount.current = THREE.MathUtils.lerp(doorOpenAmount.current, target, Math.min(1, delta * 5.2));
    const slideOffset = doorOpenAmount.current * 2.05;
    if (leftDoorRef.current) leftDoorRef.current.position.x = -1.15 - slideOffset;
    if (rightDoorRef.current) rightDoorRef.current.position.x = 1.15 + slideOffset;
  });

  const useMirrorFloor = quality === 'ULTRA';
  const mirrorStrength = 0.32;

  return (
    <group name="SupermarketEnvironment">
      {/* ==================== FLOOR & EXTERIOR PLAZA ==================== */}
      <RigidBody type="fixed" colliders={false} friction={1.0}>
        {/* Ground physics slab covering interior, entrance apron & complete outdoor parking lot */}
        <CuboidCollider args={[38, 0.25, 44]} position={[0, -0.25, 16]} />

        {/* Perimeter walls physics */}
        {/* North back wall */}
        <CuboidCollider args={[20.5, 3, 0.35]} position={[0, 3, -24.1]} />
        {/* West wall */}
        <CuboidCollider args={[0.35, 3, 22.5]} position={[-20.1, 3, -2.0]} />
        {/* East wall */}
        <CuboidCollider args={[0.35, 3, 22.5]} position={[20.1, 3, -2.0]} />
        {/* South storefront left & right of automatic door opening */}
        <CuboidCollider args={[8.85, 3, 0.3]} position={[-11.15, 3, 20.0]} />
        <CuboidCollider args={[8.85, 3, 0.3]} position={[11.15, 3, 20.0]} />
        {/* Exterior parking lot perimeter boundaries */}
        <CuboidCollider args={[33, 1.5, 0.3]} position={[0, 1.5, 55.8]} />
        <CuboidCollider args={[0.3, 1.5, 18.0]} position={[-32.3, 1.5, 38.0]} />
        <CuboidCollider args={[0.3, 1.5, 18.0]} position={[32.3, 1.5, 38.0]} />
        {/* Exterior side wing return walls bridging building corner x=20 to parking outer boundary x=32 */}
        <CuboidCollider args={[6.2, 1.5, 0.3]} position={[-26.2, 1.5, 20.0]} />
        <CuboidCollider args={[6.2, 1.5, 0.3]} position={[26.2, 1.5, 20.0]} />

        {/* Static furniture & aisle shelf colliders */}
        {STATIC_OBSTACLES.map((obs) => (
          <CuboidCollider key={obs.id} args={obs.halfExtents} position={obs.center} />
        ))}
        {/* Exterior planters, pillars, streetlights & road signs */}
        {EXTERIOR_OBSTACLES.map((obs) => (
          <CuboidCollider key={obs.id} args={obs.halfExtents} position={obs.center} />
        ))}
      </RigidBody>

      {/* Main interior polished tiled floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[40.2, 44.2]} />
        {useMirrorFloor ? (
          <MeshReflectorMaterial
            mirror={mirrorStrength}
            blur={quality === 'ULTRA' ? [260, 80] : [180, 50]}
            resolution={quality === 'ULTRA' ? 512 : 256}
            mixBlur={1}
            mixStrength={0.48}
            roughness={0.3}
            depthScale={0.4}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            map={floorTextures.map}
            roughnessMap={floorTextures.roughnessMap}
            bumpMap={floorTextures.bumpMap}
            bumpScale={0.004}
            metalness={0.08}
          />
        ) : (
          <meshStandardMaterial
            map={floorTextures.map}
            roughnessMap={floorTextures.roughnessMap}
            bumpMap={floorTextures.bumpMap}
            bumpScale={0.004}
            roughness={0.28}
            metalness={0.08}
            envMapIntensity={1.15}
          />
        )}
      </mesh>

      {/* Exterior entrance plaza stone paver floor (turns glossy & wet smoothly during Rain/Storm) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 24.3]} receiveShadow>
        <planeGeometry args={[42, 9]} />
        <meshStandardMaterial
          ref={plazaMatRef}
          color="#8f959e"
          roughness={0.82}
          metalness={0.04}
        />
      </mesh>
      {/* Red-carpet welcome runner through entrance doors */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 20.0]} receiveShadow>
        <planeGeometry args={[4.4, 5.2]} />
        <meshStandardMaterial color="#1e293b" roughness={0.92} />
      </mesh>

      {/* ==================== ARCHITECTURAL SHELL & CEILING ==================== */}
      {/* North Back Wall with ceramic panel finish & brushed steel bumper rail */}
      <mesh position={[0, 2.75, -24]} receiveShadow>
        <boxGeometry args={[40.2, 5.5, 0.3]} />
        <meshStandardMaterial
          map={wallTextures.map}
          roughnessMap={wallTextures.roughnessMap}
          roughness={0.75}
        />
      </mesh>
      <mesh position={[0, 0.72, -23.82]}>
        <boxGeometry args={[40, 0.1, 0.06]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.22} />
      </mesh>
      {/* Emerald accent architectural header band along back wall */}
      <mesh position={[0, 4.95, -23.82]}>
        <boxGeometry args={[40, 0.85, 0.08]} />
        <meshStandardMaterial color="#0f293a" roughness={0.5} />
      </mesh>

      {/* West Wall */}
      <mesh position={[-20, 2.75, -2]} receiveShadow>
        <boxGeometry args={[0.3, 5.5, 44]} />
        <meshStandardMaterial
          map={wallTextures.map}
          roughnessMap={wallTextures.roughnessMap}
          roughness={0.76}
        />
      </mesh>
      <mesh position={[-19.82, 0.72, -2]}>
        <boxGeometry args={[0.06, 0.1, 43.6]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.22} />
      </mesh>

      {/* East Wall */}
      <mesh position={[20, 2.75, -2]} receiveShadow>
        <boxGeometry args={[0.3, 5.5, 44]} />
        <meshStandardMaterial
          map={wallTextures.map}
          roughnessMap={wallTextures.roughnessMap}
          roughness={0.76}
        />
      </mesh>
      <mesh position={[19.82, 0.72, -2]}>
        <boxGeometry args={[0.06, 0.1, 43.6]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.22} />
      </mesh>

      {/* Architectural Wall Pilasters */}
      {[-16, -6, 4, 14].map((pz, i) => (
        <React.Fragment key={`pilaster-${i}`}>
          <mesh position={[-19.72, 2.7, pz]} castShadow receiveShadow>
            <boxGeometry args={[0.32, 5.4, 0.48]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.5} metalness={0.15} />
          </mesh>
          <mesh position={[19.72, 2.7, pz]} castShadow receiveShadow>
            <boxGeometry args={[0.32, 5.4, 0.48]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.5} metalness={0.15} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Suspended Acoustic Tile High Ceiling */}
      <mesh position={[0, 5.45, -2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[40.2, 44.2]} />
        <meshStandardMaterial map={ceilingGridTex} roughness={0.88} />
      </mesh>

      {/* Ceiling Structural Beams, HVAC Ducts & LED Light Strips */}
      {[-18, -12, -6, 0, 6, 12, 18].map((zPos, i) => (
        <group key={`ceiling-row-${i}`} position={[0, 5.32, zPos]}>
          {/* Cross beam */}
          <mesh>
            <boxGeometry args={[39.6, 0.22, 0.35]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
          </mesh>
          {/* Glowing LED linear batten fixtures */}
          {[-13, -4.5, 4.5, 13].map((xPos, j) => (
            <group key={`led-${i}-${j}`} position={[xPos, -0.14, 0]}>
              <mesh>
                <boxGeometry args={[4.4, 0.06, 0.26]} />
                <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
              </mesh>
              <mesh position={[0, -0.032, 0]}>
                <boxGeometry args={[4.2, 0.018, 0.18]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive="#f8fbff"
                  emissiveIntensity={2.6}
                  roughness={0.2}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Commercial HVAC Air Conditioning Ducts running front-to-back */}
      {[-9.5, 9.5].map((xPos, idx) => (
        <group key={`hvac-${idx}`} position={[xPos, 4.98, -2]}>
          <mesh>
            <boxGeometry args={[0.75, 0.42, 40]} />
            <meshStandardMaterial color="#b4bec9" metalness={0.55} roughness={0.38} />
          </mesh>
          {[-14, -4, 6, 14].map((dz, k) => (
            <mesh key={`vent-${k}`} position={[0, -0.22, dz]}>
              <boxGeometry args={[0.58, 0.04, 0.85]} />
              <meshStandardMaterial color="#334155" roughness={0.5} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Security Dome Cameras & Fire Safety Exit Signs */}
      {[
        [-18.8, 4.7, 17],
        [18.8, 4.7, 17],
        [-18.8, 4.7, -18],
        [18.8, 4.7, -18],
        [0, 4.7, 10],
      ].map(([cx, cy, cz], idx) => (
        <group key={`cctv-${idx}`} position={[cx, cy, cz]}>
          <mesh>
            <cylinderGeometry args={[0.14, 0.14, 0.1, 16]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.08, 0]}>
            <sphereGeometry args={[0.11, 16, 12]} />
            <meshStandardMaterial color="#0f172a" roughness={0.15} metalness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Fire Safety Exit Sign above entrance doors */}
      <group position={[0, 3.65, 19.72]}>
        <mesh>
          <boxGeometry args={[1.15, 0.38, 0.08]} />
          <meshStandardMaterial color="#064e3b" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, -0.045]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.08, 0.34]} />
          <meshStandardMaterial
            map={exitSignTex}
            emissiveMap={exitSignTex}
            emissive="#ffffff"
            emissiveIntensity={0.95}
          />
        </mesh>
      </group>

      {/* ==================== GLASS STOREFRONT & AUTOMATIC SLIDING DOORS ==================== */}
      <group position={[0, 0, STORE_BOUNDS.doorZ]}>
        {/* Left & right full-height glass facade bays */}
        {[-11.15, 11.15].map((xCenter, sideIdx) => (
          <group key={`facade-${sideIdx}`} position={[xCenter, 0, 0]}>
            {/* Low masonry curb */}
            <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
              <boxGeometry args={[17.7, 0.7, 0.28]} />
              <meshStandardMaterial color="#1e293b" roughness={0.6} />
            </mesh>
            {/* Clear reflective tempered glass window */}
            <mesh position={[0, 2.35, 0]}>
              <boxGeometry args={[17.5, 3.3, 0.05]} />
              <meshPhysicalMaterial
                color="#dbeafe"
                transparent
                opacity={0.28}
                roughness={0.05}
                metalness={0.1}
                reflectivity={0.9}
              />
            </mesh>
            {/* Exterior water droplet streak layer during rain */}
            <mesh position={[0, 2.35, 0.032]}>
              <planeGeometry args={[17.4, 3.2]} />
              <meshBasicMaterial
                ref={(el) => {
                  if (el) glassDropMatsRef.current[sideIdx] = el;
                }}
                map={glassDropTex}
                transparent
                opacity={0}
                depthWrite={false}
              />
            </mesh>
            {/* Top fascia mullion */}
            <mesh position={[0, 4.35, 0]}>
              <boxGeometry args={[17.7, 0.7, 0.3]} />
              <meshStandardMaterial color="#0f172a" metalness={0.4} roughness={0.4} />
            </mesh>
            {/* Vertical aluminium mullions */}
            {[-6, 0, 6].map((mx, k) => (
              <mesh key={`mullion-${k}`} position={[mx, 2.35, 0]}>
                <boxGeometry args={[0.14, 3.4, 0.22]} />
                <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Automatic Sliding Door Frame */}
        <mesh position={[0, 3.35, 0]}>
          <boxGeometry args={[4.8, 0.25, 0.34]} />
          <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.3} />
        </mesh>
        {/* Motion Sensor Pod above door */}
        <mesh position={[0, 3.32, 0.24]}>
          <boxGeometry args={[0.42, 0.1, 0.14]} />
          <meshStandardMaterial color="#020617" />
        </mesh>

        {/* Sliding Left Glass Door Leaf */}
        <group ref={leftDoorRef} position={[-1.15, 1.62, 0]}>
          <mesh>
            <boxGeometry args={[2.28, 3.2, 0.06]} />
            <meshPhysicalMaterial
              color="#cffafe"
              transparent
              opacity={0.36}
              roughness={0.06}
              reflectivity={0.95}
            />
          </mesh>
          <mesh position={[1.1, 0, 0]}>
            <boxGeometry args={[0.08, 3.22, 0.09]} />
            <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} />
          </mesh>
          {/* Safety glass decal strip */}
          <mesh position={[0, -0.2, 0]}>
            <boxGeometry args={[2.22, 0.08, 0.07]} />
            <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.4} />
          </mesh>
        </group>

        {/* Sliding Right Glass Door Leaf */}
        <group ref={rightDoorRef} position={[1.15, 1.62, 0]}>
          <mesh>
            <boxGeometry args={[2.28, 3.2, 0.06]} />
            <meshPhysicalMaterial
              color="#cffafe"
              transparent
              opacity={0.36}
              roughness={0.06}
              reflectivity={0.95}
            />
          </mesh>
          <mesh position={[-1.1, 0, 0]}>
            <boxGeometry args={[0.08, 3.22, 0.09]} />
            <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[0, -0.2, 0]}>
            <boxGeometry args={[2.22, 0.08, 0.07]} />
            <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.4} />
          </mesh>
        </group>

        {/* Exterior Entrance Canopy & Illuminated SUPER MART Sign */}
        <mesh position={[0, 4.15, 1.6]} castShadow>
          <boxGeometry args={[12.5, 0.28, 3.2]} />
          <meshStandardMaterial color="#0f172a" metalness={0.45} roughness={0.4} />
        </mesh>
        <mesh position={[0, 4.9, 0.28]}>
          <boxGeometry args={[10.5, 1.45, 0.2]} />
          <meshStandardMaterial color="#0f172a" roughness={0.4} />
        </mesh>
        <mesh position={[0, 4.9, 0.4]}>
          <planeGeometry args={[10.1, 1.32]} />
          <meshStandardMaterial
            ref={storeSignMatRef}
            map={storeSignTex}
            emissiveMap={storeSignTex}
            emissive="#ffffff"
            emissiveIntensity={0.55}
            roughness={0.3}
          />
        </mesh>

        {/* Canopy Support Pillars & Decorative Planters */}
        {[-5.6, 5.6].map((px, idx) => (
          <group key={`ext-pillar-${idx}`} position={[px, 0, 2.9]}>
            <mesh position={[0, 2.0, 0]} castShadow>
              <cylinderGeometry args={[0.22, 0.24, 4.05, 18]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.35} roughness={0.4} />
            </mesh>
            {/* Decorative planter box */}
            <mesh position={[0, 0.3, 1.1]} castShadow>
              <boxGeometry args={[1.0, 0.6, 1.0]} />
              <meshStandardMaterial color="#334155" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.78, 1.1]} castShadow>
              <sphereGeometry args={[0.42, 12, 10]} />
              <meshStandardMaterial color="#15803d" roughness={0.85} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ==================== ENTRANCE LOBBY: TROLLEY BAY, BASKETS & DIRECTORY ==================== */}
      {/* Trolley Parking Bay painted floor zone */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-5.75, 0.004, 15.8]}>
        <planeGeometry args={[5.4, 3.6]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-5.75, 0.006, 13.95]}>
        <planeGeometry args={[5.4, 0.09]} />
        <meshStandardMaterial color="#f59e0b" />
      </mesh>
      {/* Trolley Bay Rail */}
      <mesh position={[-8.35, 0.45, 15.8]}>
        <boxGeometry args={[0.08, 0.9, 3.4]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
      </mesh>

      {/* Shopping Basket Stack near Entrance */}
      <group position={[-1.8, 0, 17.7]}>
        <mesh position={[0, 0.14, 0]} castShadow>
          <boxGeometry args={[0.52, 0.28, 0.38]} />
          <meshStandardMaterial color="#1e293b" metalness={0.4} roughness={0.45} />
        </mesh>
        {[0.32, 0.44, 0.56, 0.68].map((by, idx) => (
          <group key={`basket-${idx}`} position={[0, by, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.46, 0.14, 0.34]} />
              <meshStandardMaterial color={idx % 2 === 0 ? '#10b981' : '#059669'} roughness={0.42} />
            </mesh>
            <mesh position={[0, 0.075, 0]}>
              <boxGeometry args={[0.48, 0.02, 0.36]} />
              <meshStandardMaterial color="#0f172a" roughness={0.5} />
            </mesh>
            {idx === 3 && (
              <mesh position={[0, 0.09, 0.15]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.01, 0.01, 0.38, 8]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* Hanging Aisle-Number Blade Signs along Front Gondola End-Caps */}
      {aisleBlades.map((blade, idx) => (
        <group key={`aisle-blade-${idx}`} position={[blade.x, 2.85, 0.85]}>
          <mesh position={[0, -0.35, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.7, 8]} />
            <meshStandardMaterial color="#64748b" metalness={0.8} />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[1.35, 0.66, 0.07]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.04]}>
            <planeGeometry args={[1.28, 0.62]} />
            <meshStandardMaterial map={blade.tex} emissiveMap={blade.tex} emissive="#ffffff" emissiveIntensity={0.28} />
          </mesh>
          <mesh position={[0, 0, -0.04]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[1.28, 0.62]} />
            <meshStandardMaterial map={blade.tex} emissiveMap={blade.tex} emissive="#ffffff" emissiveIntensity={0.28} />
          </mesh>
        </group>
      ))}

      {/* Store Information / Directory Stand */}
      <group position={[4.2, 0, 17.6]} rotation={[0, -0.35, 0]}>
        <mesh position={[0, 1.0, 0]} castShadow>
          <boxGeometry args={[1.3, 2.0, 0.12]} />
          <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, 1.05, 0.065]}>
          <planeGeometry args={[1.18, 1.52]} />
          <meshStandardMaterial
            map={dirBoardTex}
            emissiveMap={dirBoardTex}
            emissive="#ffffff"
            emissiveIntensity={0.25}
          />
        </mesh>
      </group>

      {/* ==================== HANGING DEPARTMENT SIGNS ==================== */}
      {deptSigns.map((sign) => (
        <group key={`sign-${sign.id}`} position={[sign.center[0], 3.95, sign.center[1]]}>
          {/* Suspension cables */}
          <mesh position={[-1.2, 0.72, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 1.45, 6]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} />
          </mesh>
          <mesh position={[1.2, 0.72, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 1.45, 6]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} />
          </mesh>
          {/* Double-sided hanging sign box */}
          <mesh castShadow>
            <boxGeometry args={[3.1, 0.85, 0.1]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.055]}>
            <planeGeometry args={[3.0, 0.8]} />
            <meshStandardMaterial
              map={sign.tex}
              emissiveMap={sign.tex}
              emissive="#ffffff"
              emissiveIntensity={0.35}
            />
          </mesh>
          <mesh position={[0, 0, -0.055]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[3.0, 0.8]} />
            <meshStandardMaterial
              map={sign.tex}
              emissiveMap={sign.tex}
              emissive="#ffffff"
              emissiveIntensity={0.35}
            />
          </mesh>
        </group>
      ))}

      {/* ==================== 4 LONG GONDOLA SUPERMARKET AISLES ==================== */}
      {GONDOLA_POSITIONS.map((g, gIdx) => (
        <group key={`gondola-${gIdx}`} position={[g.x, 0, g.z]}>
          {/* Center vertical spine */}
          <mesh position={[0, 1.08, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.12, 2.16, 15.8]} />
            <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.5} />
          </mesh>
          {/* Base plinth */}
          <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.32, 0.18, 16.0]} />
            <meshStandardMaterial color="#1e293b" metalness={0.3} roughness={0.5} />
          </mesh>
          {/* 4 horizontal shelf tiers on both sides */}
          {[0.22, 0.68, 1.18, 1.68].map((sy, sIdx) => (
            <group key={`shelf-tier-${sIdx}`} position={[0, sy, 0]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[1.26, 0.045, 15.8]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.25} roughness={0.42} />
              </mesh>
              {/* Front price strip rails on both sides */}
              <mesh position={[-0.64, -0.01, 0]}>
                <boxGeometry args={[0.02, 0.04, 15.8]} />
                <meshStandardMaterial color="#0f766e" roughness={0.4} />
              </mesh>
              <mesh position={[0.64, -0.01, 0]}>
                <boxGeometry args={[0.02, 0.04, 15.8]} />
                <meshStandardMaterial color="#0f766e" roughness={0.4} />
              </mesh>
            </group>
          ))}
          {/* End-cap uprights & promotional display boards */}
          {[-7.95, 7.95].map((ez, eIdx) => (
            <group key={`endcap-${eIdx}`} position={[0, 1.12, ez]}>
              <mesh castShadow>
                <boxGeometry args={[1.3, 2.24, 0.08]} />
                <meshStandardMaterial color="#1e293b" roughness={0.45} />
              </mesh>
              <mesh position={[0, 0.45, eIdx === 1 ? 0.05 : -0.05]} rotation={[0, eIdx === 1 ? 0 : Math.PI, 0]}>
                <planeGeometry args={[1.18, 0.6]} />
                <meshStandardMaterial
                  map={promoBanners[gIdx % promoBanners.length]}
                  emissiveMap={promoBanners[gIdx % promoBanners.length]}
                  emissive="#ffffff"
                  emissiveIntensity={0.22}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Instanced 3D Background Products filling every aisle, chiller, and wall shelf */}
      <InstancedShelfStock interactiveShelves={initialShelves} />

      {/* Produce Digital Weighing Scale Stand */}
      <group position={[-12.2, 0.88, 7.6]}>
        <mesh position={[0, 0.05, 0]} castShadow>
          <boxGeometry args={[0.38, 0.08, 0.34]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.28, -0.14]}>
          <cylinderGeometry args={[0.02, 0.02, 0.42, 8]} />
          <meshStandardMaterial color="#475569" metalness={0.7} />
        </mesh>
        <mesh position={[0, 0.48, -0.1]}>
          <boxGeometry args={[0.28, 0.16, 0.06]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
      </group>

      {/* Customer Assistance & Returns Desk (Right Front Corner) */}
      <group position={[14.8, 0, 16.2]}>
        <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.5, 1.04, 0.95]} />
          <meshStandardMaterial color="#0f172a" roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.06, 0]}>
          <boxGeometry args={[2.6, 0.05, 1.05]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.6, 0.49]}>
          <planeGeometry args={[2.2, 0.65]} />
          <meshStandardMaterial
            map={promoBanners[0]}
            emissiveMap={promoBanners[0]}
            emissive="#ffffff"
            emissiveIntensity={0.2}
          />
        </mesh>
      </group>

      {/* Back Stock Supply Pallet & Cardboard Crates (North-East) */}
      <group position={[16.8, 0, -21.8]}>
        <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.6, 0.16, 1.8]} />
          <meshStandardMaterial map={woodTexture} roughness={0.8} />
        </mesh>
        {[
          [-0.65, 0.46, -0.35],
          [0.1, 0.46, -0.35],
          [0.78, 0.46, 0.3],
          [-0.3, 0.96, -0.35],
        ].map(([bx, by, bz], idx) => (
          <mesh key={`crate-${idx}`} position={[bx, by, bz]} castShadow receiveShadow>
            <boxGeometry args={[0.68, 0.54, 0.62]} />
            <meshStandardMaterial color={idx % 2 === 0 ? '#c49a6c' : '#b5895a'} roughness={0.85} />
          </mesh>
        ))}
      </group>

      {/* Wall Fire Extinguishers & Indoor Corner Planters */}
      {[
        [-19.7, 1.1, 14.5],
        [19.7, 1.1, 14.5],
        [-19.7, 1.1, -18.5],
        [19.7, 1.1, -18.5],
      ].map(([fx, fy, fz], idx) => (
        <mesh key={`ext-${idx}`} position={[fx, fy, fz]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 0.56, 12]} />
          <meshStandardMaterial color="#dc2626" roughness={0.35} metalness={0.4} />
        </mesh>
      ))}
      {[
        [-18.6, 0, 18.6],
        [18.6, 0, 18.6],
      ].map(([px, py, pz], idx) => (
        <group key={`indoor-plant-${idx}`} position={[px, py, pz]}>
          <mesh position={[0, 0.3, 0]} castShadow>
            <cylinderGeometry args={[0.35, 0.28, 0.6, 14]} />
            <meshStandardMaterial color="#334155" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.85, 0]} castShadow>
            <dodecahedronGeometry args={[0.48, 1]} />
            <meshStandardMaterial color="#15803d" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Promotional Hanging Aisle Center Banners */}
      {[
        { pos: [-3.4, 4.15, -15.5] as [number, number, number], tex: promoBanners[0] },
        { pos: [3.0, 4.15, -15.5] as [number, number, number], tex: promoBanners[2] },
        { pos: [9.4, 4.15, -15.5] as [number, number, number], tex: promoBanners[3] },
      ].map((pb, idx) => (
        <group key={`hang-promo-${idx}`} position={pb.pos}>
          <mesh>
            <boxGeometry args={[2.4, 1.1, 0.06]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 0, 0.036]}>
            <planeGeometry args={[2.3, 1.02]} />
            <meshStandardMaterial map={pb.tex} emissiveMap={pb.tex} emissive="#ffffff" emissiveIntensity={0.28} />
          </mesh>
          <mesh position={[0, 0, -0.036]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[2.3, 1.02]} />
            <meshStandardMaterial map={pb.tex} emissiveMap={pb.tex} emissive="#ffffff" emissiveIntensity={0.28} />
          </mesh>
        </group>
      ))}

      {/* ==================== FRUITS & VEGETABLES ISLAND TABLES ==================== */}
      {[
        { pos: [-14.2, 0, 7.6] as [number, number, number], size: [2.6, 0.86, 3.6] as [number, number, number] },
        { pos: [-10.4, 0, 7.6] as [number, number, number], size: [2.1, 0.86, 3.6] as [number, number, number] },
        { pos: [-14.2, 0, 2.5] as [number, number, number], size: [2.6, 0.86, 2.5] as [number, number, number] },
      ].map((tbl, idx) => (
        <group key={`produce-table-${idx}`} position={tbl.pos}>
          {/* Wooden base cabinet */}
          <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[tbl.size[0], 0.84, tbl.size[2]]} />
            <meshStandardMaterial map={woodTexture} roughness={0.72} />
          </mesh>
          {/* Dark trim lip */}
          <mesh position={[0, 0.86, 0]}>
            <boxGeometry args={[tbl.size[0] + 0.06, 0.05, tbl.size[2] + 0.06]} />
            <meshStandardMaterial color="#1f2937" roughness={0.5} />
          </mesh>
          {/* Decorative green wicker crate frames */}
          <mesh position={[0, 0.89, 0]}>
            <boxGeometry args={[tbl.size[0] - 0.16, 0.04, tbl.size[2] - 0.16]} />
            <meshStandardMaterial color="#14532d" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* ==================== BAKERY DISPLAY COUNTER & BREAD RACK ==================== */}
      <group position={[14.8, 0, 7.6]}>
        <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.9, 0.92, 3.1]} />
          <meshStandardMaterial map={woodTexture} roughness={0.68} />
        </mesh>
        {/* Warm illuminated glass display hood */}
        <mesh position={[-0.7, 1.25, 0]}>
          <boxGeometry args={[1.3, 0.65, 2.9]} />
          <meshPhysicalMaterial color="#fef3c7" transparent opacity={0.22} roughness={0.08} />
        </mesh>
        <mesh position={[0.4, 1.62, 0]}>
          <boxGeometry args={[2.4, 0.12, 3.0]} />
          <meshStandardMaterial color="#451a03" roughness={0.5} />
        </mesh>
      </group>
      <group position={[14.8, 0, 3.2]}>
        <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.3, 0.92, 2.5]} />
          <meshStandardMaterial map={woodTexture} roughness={0.7} />
        </mesh>
      </group>

      {/* ==================== SECURITY MONITORING ROOM & MEAT/DELI CHILLER ==================== */}
      {/* Security Monitoring Room (Front-Right Corner) */}
      <group position={[18.3, 0, 16.5]}>
        <mesh position={[0, 1.4, 0]} castShadow>
          <boxGeometry args={[2.1, 2.8, 3.1]} />
          <meshPhysicalMaterial color="#93c5fd" transparent opacity={0.22} roughness={0.08} />
        </mesh>
        {/* Solid Desk & CCTV Monitor Array */}
        <mesh position={[0.2, 0.45, 0]} castShadow>
          <boxGeometry args={[0.9, 0.9, 2.4]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} />
        </mesh>
        {[-0.65, 0, 0.65].map((mz, idx) => (
          <mesh key={`cctv-screen-${idx}`} position={[0.25, 1.28, mz]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[0.55, 0.38]} />
            <meshStandardMaterial color="#0284c7" emissive="#38bdf8" emissiveIntensity={0.65} />
          </mesh>
        ))}
      </group>

      {/* Fresh Meat & Deli Chiller (North-West Wall) */}
      <group position={[-18.9, 0, -21.4]}>
        <mesh position={[-0.25, 1.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.7, 2.5, 3.5]} />
          <meshStandardMaterial color="#f1f5f9" metalness={0.3} roughness={0.35} />
        </mesh>
        <mesh position={[0.12, 1.25, 0]}>
          <boxGeometry args={[0.04, 2.15, 3.2]} />
          <meshStandardMaterial color="#ffe4e6" emissive="#fda4af" emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[0.35, 1.06, 0]} receiveShadow>
          <boxGeometry args={[0.62, 0.04, 3.3]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.4} roughness={0.25} />
        </mesh>
        <mesh position={[0.36, 2.38, 0]}>
          <boxGeometry args={[0.65, 0.26, 3.5]} />
          <meshStandardMaterial color="#dc2626" roughness={0.35} />
        </mesh>
      </group>

      {/* ==================== WEST WALL DAIRY REFRIGERATED CHILLERS ==================== */}
      {[
        { z: -4.0, len: 10.2 },
        { z: -14.8, len: 8.6 },
      ].map((ch, idx) => (
        <group key={`dairy-chiller-${idx}`} position={[-18.9, 0, ch.z]}>
          {/* Insulated white/silver chiller cabinet */}
          <mesh position={[-0.25, 1.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.7, 2.5, ch.len]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.35} roughness={0.35} />
          </mesh>
          {/* Cool cyan interior back wall */}
          <mesh position={[0.12, 1.25, 0]}>
            <boxGeometry args={[0.04, 2.15, ch.len - 0.3]} />
            <meshStandardMaterial color="#ecfeff" emissive="#bae6fd" emissiveIntensity={0.45} />
          </mesh>
          {/* Chiller shelves */}
          {[0.58, 1.06, 1.54, 1.98].map((cy, k) => (
            <mesh key={`c-shelf-${k}`} position={[0.35, cy, 0]} receiveShadow>
              <boxGeometry args={[0.62, 0.04, ch.len - 0.2]} />
              <meshStandardMaterial color="#f8fafc" metalness={0.4} roughness={0.25} />
            </mesh>
          ))}
          {/* Top blue branding fascia */}
          <mesh position={[0.36, 2.38, 0]}>
            <boxGeometry args={[0.65, 0.26, ch.len]} />
            <meshStandardMaterial color="#0284c7" roughness={0.35} />
          </mesh>
          {/* Glass chiller door mullions & handles */}
          {Array.from({ length: Math.floor(ch.len / 1.4) }).map((_, mIdx) => {
            const mz = -ch.len / 2 + 0.7 + mIdx * 1.4;
            return (
              <group key={`d-glass-${mIdx}`} position={[0.67, 1.25, mz]}>
                <mesh>
                  <boxGeometry args={[0.02, 1.98, 1.32]} />
                  <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.18} roughness={0.05} />
                </mesh>
                <mesh position={[0.02, 0, -0.58]}>
                  <boxGeometry args={[0.03, 0.55, 0.03]} />
                  <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
                </mesh>
              </group>
            );
          })}
        </group>
      ))}

      {/* ==================== EAST WALL BEVERAGE COOLERS ==================== */}
      <group position={[18.9, 0, -7.2]}>
        <mesh position={[0.25, 1.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.7, 2.5, 13.8]} />
          <meshStandardMaterial color="#1e293b" metalness={0.45} roughness={0.35} />
        </mesh>
        <mesh position={[-0.12, 1.25, 0]}>
          <boxGeometry args={[0.04, 2.15, 13.4]} />
          <meshStandardMaterial color="#f0f9ff" emissive="#7dd3fc" emissiveIntensity={0.4} />
        </mesh>
        {[0.58, 1.06, 1.54, 1.98].map((cy, k) => (
          <mesh key={`b-shelf-${k}`} position={[-0.35, cy, 0]} receiveShadow>
            <boxGeometry args={[0.62, 0.04, 13.4]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.28} />
          </mesh>
        ))}
        <mesh position={[-0.36, 2.38, 0]}>
          <boxGeometry args={[0.65, 0.26, 13.8]} />
          <meshStandardMaterial color="#0891b2" roughness={0.35} />
        </mesh>
        {/* Beverage Cooler Glass Doors, Mullions & Brushed Steel Handles */}
        {Array.from({ length: 9 }).map((_, mIdx) => {
          const mz = -13.8 / 2 + 0.78 + mIdx * 1.52;
          return (
            <group key={`b-glass-${mIdx}`} position={[-0.67, 1.25, mz]}>
              <mesh>
                <boxGeometry args={[0.02, 1.98, 1.42]} />
                <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.18} roughness={0.05} />
              </mesh>
              <mesh position={[-0.02, 0, 0.62]}>
                <boxGeometry args={[0.03, 0.58, 0.03]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* ==================== NORTH-WEST FROZEN FOOD CHEST FREEZERS ==================== */}
      <group position={[-11.5, 0, -19.3]}>
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.7, 0.88, 1.65]} />
          <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.35} />
        </mesh>
        {/* Frosty interior deck */}
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[6.3, 0.05, 1.35]} />
          <meshStandardMaterial color="#e0f2fe" emissive="#bae6fd" emissiveIntensity={0.35} />
        </mesh>
        {/* Rim trim */}
        <mesh position={[0, 0.89, 0]}>
          <boxGeometry args={[6.75, 0.04, 1.68]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
        </mesh>
      </group>

      {/* Back North Wall Freezer & Staple Shelving */}
      <group position={[-10.5, 0, -22.6]}>
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <boxGeometry args={[10.8, 1.12, 1.4]} />
          <meshStandardMaterial color="#1e293b" metalness={0.35} roughness={0.4} />
        </mesh>
        <mesh position={[0, 2.2, -0.35]}>
          <boxGeometry args={[10.8, 2.2, 0.7]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} />
        </mesh>
      </group>
      <group position={[4.0, 0, -22.8]}>
        <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[14.8, 2.2, 1.2]} />
          <meshStandardMaterial color="#334155" roughness={0.55} />
        </mesh>
        {[0.55, 1.1, 1.65].map((ry, k) => (
          <mesh key={`ns-${k}`} position={[0, ry, 0.35]}>
            <boxGeometry args={[14.6, 0.05, 0.65]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
