import * as THREE from 'three';

export type HairStyleType = 'short' | 'parted' | 'bob' | 'ponytail' | 'bun' | 'curly' | 'none';

/**
 * Attaches a sculpted 3D hairstyle directly onto a character's `Head` bone
 * so it tracks every nod, turn, walk bob, and celebration tilt natively.
 */
export function attachHairToHead(
  characterRoot: THREE.Object3D,
  style: HairStyleType,
  hairColorHex: string
): () => void {
  if (style === 'none') return () => {};
  const headBone = characterRoot.getObjectByName('Head');
  if (!headBone) return () => {};

  const group = new THREE.Group();
  group.name = 'ProceduralHairGroup';

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hairColorHex),
    roughness: 0.78,
    metalness: 0.04,
  });

  // Base scalp cap (fits RPM Head geometry cleanly around Y=0.06..0.16, Z=-0.01)
  const addMesh = (geo: THREE.BufferGeometry, pos: [number, number, number], rot?: [number, number, number]) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    group.add(m);
  };

  if (style === 'short') {
    addMesh(new THREE.SphereGeometry(0.112, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), [0, 0.095, -0.008], [-0.18, 0, 0]);
    addMesh(new THREE.BoxGeometry(0.17, 0.045, 0.14), [0, 0.175, 0.01], [0.15, 0, 0]);
  } else if (style === 'parted') {
    addMesh(new THREE.SphereGeometry(0.115, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), [0, 0.095, -0.008], [-0.15, 0, 0]);
    addMesh(new THREE.CapsuleGeometry(0.042, 0.12, 6, 10), [-0.04, 0.175, 0.015], [0.2, 0.25, 1.3]);
    addMesh(new THREE.CapsuleGeometry(0.036, 0.1, 6, 10), [0.05, 0.17, 0.01], [0.2, -0.2, -1.25]);
  } else if (style === 'bob') {
    addMesh(new THREE.SphereGeometry(0.118, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.64), [0, 0.095, -0.01], [-0.15, 0, 0]);
    // Side & back flowing curtain
    addMesh(new THREE.CylinderGeometry(0.115, 0.128, 0.18, 16, 1, false, Math.PI * 0.35, Math.PI * 1.3), [0, 0.01, -0.015]);
  } else if (style === 'ponytail') {
    addMesh(new THREE.SphereGeometry(0.115, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), [0, 0.095, -0.01], [-0.16, 0, 0]);
    addMesh(new THREE.CapsuleGeometry(0.042, 0.17, 6, 10), [0, 0.06, -0.145], [0.42, 0, 0]);
  } else if (style === 'bun') {
    addMesh(new THREE.SphereGeometry(0.114, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), [0, 0.095, -0.01], [-0.15, 0, 0]);
    addMesh(new THREE.SphereGeometry(0.058, 12, 10), [0, 0.135, -0.115]);
  } else if (style === 'curly') {
    addMesh(new THREE.SphereGeometry(0.118, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), [0, 0.098, -0.01], [-0.16, 0, 0]);
    const puffs: Array<[number, number, number]> = [
      [-0.07, 0.16, 0.04],
      [0.07, 0.16, 0.04],
      [0, 0.19, 0.02],
      [-0.09, 0.12, -0.04],
      [0.09, 0.12, -0.04],
      [0, 0.15, -0.08],
    ];
    for (const p of puffs) {
      addMesh(new THREE.SphereGeometry(0.048, 8, 8), p);
    }
  }

  headBone.add(group);
  return () => {
    headBone.remove(group);
    mat.dispose();
  };
}
