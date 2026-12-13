import type { PlanTier } from '@/types/domain';

export interface VideoLimits {
  maxDurationSec: number;
  maxSizeBytes: number;
  label: string;
}

export const PLAN_VIDEO_LIMITS: Record<PlanTier, VideoLimits> = {
  free: {
    maxDurationSec: 45,
    maxSizeBytes: 25 * 1024 * 1024,
    label: 'Plan Free: wideo do 45 s i 25 MB',
  },
  plus: {
    maxDurationSec: 180,
    maxSizeBytes: 150 * 1024 * 1024,
    label: 'Plan Plus: wideo do 3 min i 150 MB',
  },
};

export interface VideoValidationResult {
  valid: boolean;
  durationSec: number;
  error?: string;
}

/**
 * Extension point for future Cloud Functions / FFmpeg transcoding on the `plus` tier.
 */
export interface VideoTranscodeAdapter {
  prepareUpload(file: File, tier: PlanTier): Promise<File>;
}

export const directPassthroughTranscoder: VideoTranscodeAdapter = {
  async prepareUpload(file) {
    return file;
  },
};

export function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      URL.revokeObjectURL(url);
      resolve(Math.round(duration));
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Nie udało się odczytać metadanych pliku wideo.'));
    };
    video.src = url;
  });
}

export async function validateVideoForPlan(
  file: File,
  tier: PlanTier
): Promise<VideoValidationResult> {
  const limits = PLAN_VIDEO_LIMITS[tier];
  if (!file.type.startsWith('video/')) {
    return { valid: false, durationSec: 0, error: 'Wybierz plik wideo (MP4, WebM lub MOV).' };
  }

  if (file.size > limits.maxSizeBytes) {
    const maxMb = Math.round(limits.maxSizeBytes / (1024 * 1024));
    const fileMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      durationSec: 0,
      error: `Plik ma ${fileMb} MB. Limit dla tego drzewa (${tier.toUpperCase()}) to ${maxMb} MB.`,
    };
  }

  const durationSec = await readVideoDuration(file);
  if (durationSec > limits.maxDurationSec) {
    return {
      valid: false,
      durationSec,
      error: `Nagranie trwa ${durationSec} s. Maksymalna długość w planie ${tier.toUpperCase()} to ${limits.maxDurationSec} s.`,
    };
  }

  return { valid: true, durationSec };
}
