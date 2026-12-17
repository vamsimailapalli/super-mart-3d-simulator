import * as THREE from 'three';

const _pS = new THREE.Vector3();
const _pE = new THREE.Vector3();
const _pW = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _bendNormal = new THREE.Vector3();
const _orthoPole = new THREE.Vector3();
const _desiredElbow = new THREE.Vector3();
const _curVec = new THREE.Vector3();
const _tgtVec = new THREE.Vector3();
const _qDelta = new THREE.Quaternion();
const _qParent = new THREE.Quaternion();
const _qCur = new THREE.Quaternion();
const _qNew = new THREE.Quaternion();

export interface ArmChain {
  upperArm: THREE.Object3D;
  foreArm: THREE.Object3D;
  hand: THREE.Object3D;
  fingers: THREE.Object3D[];
}

export function findArmChain(root: THREE.Object3D, side: 'Left' | 'Right'): ArmChain | null {
  const findBone = (name: string) =>
    root.getObjectByName(name) || root.getObjectByName(`mixamorig:${name}`);

  const upperArm = findBone(`${side}Arm`);
  const foreArm = findBone(`${side}ForeArm`);
  const hand = findBone(`${side}Hand`);
  if (!upperArm || !foreArm || !hand) return null;

  const fingerNames = [
    `${side}HandIndex1`,
    `${side}HandIndex2`,
    `${side}HandIndex3`,
    `${side}HandMiddle1`,
    `${side}HandMiddle2`,
    `${side}HandMiddle3`,
    `${side}HandRing1`,
    `${side}HandRing2`,
    `${side}HandRing3`,
    `${side}HandPinky1`,
    `${side}HandPinky2`,
    `${side}HandPinky3`,
    `${side}HandThumb1`,
    `${side}HandThumb2`,
  ];

  const fingers: THREE.Object3D[] = [];
  for (const fn of fingerNames) {
    const b = findBone(fn);
    if (b) fingers.push(b);
  }

  return { upperArm, foreArm, hand, fingers };
}

/**
 * Solves 2-bone analytical Inverse Kinematics in world space so a character's
 * hand locks accurately onto a 3D anchor (e.g., trolley handlebar or grocery item).
 */
export function solveTwoBoneArmIK(
  chain: ArmChain,
  targetWorldPos: THREE.Vector3,
  poleWorldDir: THREE.Vector3,
  weight: number,
  gripCurl = 0
): void {
  if (weight <= 0.001) return;

  chain.upperArm.parent?.updateWorldMatrix(true, true);
  chain.upperArm.getWorldPosition(_pS);
  chain.foreArm.getWorldPosition(_pE);
  chain.hand.getWorldPosition(_pW);

  const l1 = Math.max(0.05, _pS.distanceTo(_pE));
  const l2 = Math.max(0.05, _pE.distanceTo(_pW));

  _toTarget.subVectors(targetWorldPos, _pS);
  const rawDist = _toTarget.length();
  if (rawDist < 0.001) return;

  const minD = Math.abs(l1 - l2) + 0.02;
  const maxD = l1 + l2 - 0.008;
  const d = THREE.MathUtils.clamp(rawDist, minD, maxD);

  _dir.copy(_toTarget).divideScalar(rawDist);

  // Compute bend plane orthonormal basis using pole vector
  _bendNormal.crossVectors(_dir, poleWorldDir);
  if (_bendNormal.lengthSq() < 0.0001) {
    _bendNormal.set(0, 1, 0).cross(_dir);
  }
  _bendNormal.normalize();
  _orthoPole.crossVectors(_bendNormal, _dir).normalize();

  // Ensure orthoPole aligns with poleWorldDir side
  if (_orthoPole.dot(poleWorldDir) < 0) {
    _orthoPole.negate();
  }

  const cosAlpha = THREE.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

  _desiredElbow
    .copy(_pS)
    .addScaledVector(_dir, l1 * cosAlpha)
    .addScaledVector(_orthoPole, l1 * sinAlpha);

  // Rotate upperArm toward desiredElbow
  _curVec.subVectors(_pE, _pS).normalize();
  _tgtVec.subVectors(_desiredElbow, _pS).normalize();
  _qDelta.setFromUnitVectors(_curVec, _tgtVec);

  if (chain.upperArm.parent) {
    chain.upperArm.parent.getWorldQuaternion(_qParent);
    chain.upperArm.getWorldQuaternion(_qCur);
    _qNew.copy(_qDelta).multiply(_qCur);
    _qParent.invert().multiply(_qNew);
    chain.upperArm.quaternion.slerp(_qParent, weight);
  }

  // Update matrices after upperArm rotation
  chain.upperArm.updateMatrixWorld(true);
  chain.foreArm.getWorldPosition(_pE);
  chain.hand.getWorldPosition(_pW);

  // Rotate foreArm toward targetWorldPos
  _curVec.subVectors(_pW, _pE).normalize();
  _tgtVec.subVectors(targetWorldPos, _pE).normalize();
  _qDelta.setFromUnitVectors(_curVec, _tgtVec);

  if (chain.foreArm.parent) {
    chain.foreArm.parent.getWorldQuaternion(_qParent);
    chain.foreArm.getWorldQuaternion(_qCur);
    _qNew.copy(_qDelta).multiply(_qCur);
    _qParent.invert().multiply(_qNew);
    chain.foreArm.quaternion.slerp(_qParent, weight);
  }

  // Natural finger grip curl around trolley handle or picked object
  if (gripCurl > 0.01) {
    const curlAngle = 0.68 * gripCurl * weight;
    for (const finger of chain.fingers) {
      const isThumb = finger.name.includes('Thumb');
      finger.rotation.z = THREE.MathUtils.lerp(
        finger.rotation.z,
        isThumb ? curlAngle * 0.45 : curlAngle,
        0.75
      );
      finger.rotation.x = THREE.MathUtils.lerp(
        finger.rotation.x,
        isThumb ? curlAngle * 0.3 : curlAngle * 0.5,
        0.75
      );
    }
  }
}
