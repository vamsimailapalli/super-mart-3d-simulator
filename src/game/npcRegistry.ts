import * as THREE from 'three';
import { CustomerAIState } from './CustomerAI';

export interface NpcLiveRecord {
  pos: THREE.Vector3;
  yaw: number;
  state: CustomerAIState;
}

export const npcLivePositions = new Map<string, NpcLiveRecord>();
