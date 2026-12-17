import * as THREE from 'three';
import { QualityPreset, QualitySetting } from '../state/gameTypes';

export interface DetectedDeviceCapabilities {
  rendererName: string;
  vendorName: string;
  isDedicatedGpu: boolean;
  isSoftwareRenderer: boolean;
  maxTextureSize: number;
  maxAnisotropy: number;
  hardwareConcurrency: number;
  deviceMemoryGb: number | null;
  recommendedPreset: QualityPreset;
  maxSafeDpr: number;
}

export const perfTelemetry = {
  fps: 60,
  frameTimeMs: 16.6,
  drawCalls: 0,
  triangles: 0,
  textures: 0,
  geometries: 0,
  heapUsedMb: 0,
  activeNpcCount: 0,
  gpuRenderer: 'Detecting WebGL GPU…',
  recommendedPreset: 'HIGH' as QualityPreset,
  activePreset: 'HIGH' as QualityPreset,
  qualitySetting: 'AUTO' as QualitySetting,
  maxAnisotropy: 8,
  maxTextureSize: 4096,
};

export function detectWebGLCapabilities(gl: THREE.WebGLRenderer): DetectedDeviceCapabilities {
  const rawCtx = gl.getContext();
  let rendererName = 'WebGL Hardware GPU';
  let vendorName = 'Unknown';

  try {
    const dbg = rawCtx.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      rendererName = String(rawCtx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || rendererName);
      vendorName = String(rawCtx.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || vendorName);
    }
  } catch {
    // Fallback gracefully when browser masks renderer info
  }

  const lower = rendererName.toLowerCase();
  const isSoftwareRenderer =
    lower.includes('swiftshader') || lower.includes('llvmpipe') || lower.includes('microsoft basic');

  const isDedicatedGpu =
    !isSoftwareRenderer &&
    (lower.includes('rtx') ||
      lower.includes('gtx') ||
      lower.includes('nvidia') ||
      lower.includes('radeon rx') ||
      lower.includes('arc ') ||
      lower.includes('apple m'));

  const maxTextureSize = gl.capabilities.maxTextureSize || 4096;
  const maxAnisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy?.() || 4);
  const hardwareConcurrency =
    typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const deviceMemoryGb =
    typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? Number((navigator as unknown as { deviceMemory?: number }).deviceMemory) || null
      : null;

  const isMobileViewport =
    typeof window !== 'undefined' &&
    (window.innerWidth <= 820 || 'ontouchstart' in window);

  let recommendedPreset: QualityPreset = 'HIGH';
  if (isSoftwareRenderer) {
    recommendedPreset = 'LOW';
  } else if (isMobileViewport) {
    recommendedPreset = 'MEDIUM';
  } else if (isDedicatedGpu && maxTextureSize >= 8192 && hardwareConcurrency >= 6) {
    // Dedicated laptop/desktop GPUs (e.g. RTX 3050/4050) sustain ULTRA cleanly with tuned shadows/floor
    recommendedPreset = lower.includes('rtx 40') || lower.includes('rtx 307') || lower.includes('rtx 308')
      ? 'ULTRA'
      : 'HIGH';
  } else if (hardwareConcurrency >= 4 && maxTextureSize >= 4096) {
    recommendedPreset = 'MEDIUM';
  } else {
    recommendedPreset = 'LOW';
  }

  const maxSafeDpr =
    recommendedPreset === 'ULTRA'
      ? 1.5
      : recommendedPreset === 'HIGH'
        ? 1.35
        : recommendedPreset === 'MEDIUM'
          ? 1.1
          : 0.9;

  perfTelemetry.gpuRenderer = rendererName;
  perfTelemetry.recommendedPreset = recommendedPreset;
  perfTelemetry.maxAnisotropy = maxAnisotropy;
  perfTelemetry.maxTextureSize = maxTextureSize;

  return {
    rendererName,
    vendorName,
    isDedicatedGpu,
    isSoftwareRenderer,
    maxTextureSize,
    maxAnisotropy,
    hardwareConcurrency,
    deviceMemoryGb,
    recommendedPreset,
    maxSafeDpr,
  };
}
