import * as THREE from 'three';
import type { Person } from '@/types/domain';

function formatLifespan(p: Person): string {
  if (p.birthYear && p.deathYear) return `${p.birthYear} – ${p.deathYear}`;
  if (p.birthYear && !p.isLiving) return `${p.birthYear} – †`;
  if (p.birthYear) return `ur. ${p.birthYear}`;
  return p.isLiving ? '' : '† Pamięć rodu';
}

function getInitials(p: Person): string {
  return `${p.firstName[0] ?? ''}${p.lastName[0] ?? ''}`.toUpperCase();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

// Lightweight RAF batch queue so startup never stalls the main thread drawing 13 cards at once
const drawQueue: Array<() => void> = [];
let rafScheduled = false;

function scheduleBatchedDraw(fn: () => void) {
  drawQueue.push(fn);
  if (rafScheduled || typeof requestAnimationFrame === 'undefined') return;
  rafScheduled = true;
  const flush = () => {
    const batch = drawQueue.splice(0, 3);
    for (const job of batch) job();
    if (drawQueue.length > 0) {
      requestAnimationFrame(flush);
    } else {
      rafScheduled = false;
    }
  };
  requestAnimationFrame(flush);
}

export interface PlaqueRenderParams {
  person: Person;
  generation: number;
  storyCount: number;
  kinshipLabel?: string;
  isEgo: boolean;
  isSelected: boolean;
  isMagnetFocused: boolean;
  isHighlighted: boolean;
  isDarkMood?: boolean;
}

const FONT_SERIF = '"Cormorant Garamond", Georgia, serif';
const FONT_SANS = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

/**
 * Generates the stepped-Z museum portrait + cartel atlas (`512 × 680`, `anisotropy = 8`):
 * - Upper region (`y = 0..396`, `v ∈ [0.418, 1.0]`): FULL-BLEED portrait rendered deep behind
 *   the real 3D bevelled passe-partout cutout (`z = -0.044`) for true 3D parallax with zero edge gaps!
 * - Lower region (`y = 400..680`, `v ∈ [0.0, 0.412]`): Crisp museum cartel typography mounted
 *   flush on the lower passe-partout (`z = -0.0145`) with WCAG AA+ contrast.
 */
export function createPersonPlaqueTexture(
  params: PlaqueRenderParams
): THREE.CanvasTexture {
  const width = 512;
  const height = 680;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 8;

  const active =
    params.isSelected || params.isHighlighted || params.isMagnetFocused;
  const dark = Boolean(params.isDarkMood);

  let loadedImg: HTMLImageElement | undefined;
  let disposed = false;

  const draw = () => {
    if (!ctx || disposed) return;
    ctx.clearRect(0, 0, width, height);

    // -------------------------------------------------------------------------
    // 1. UPPER FULL-BLEED PORTRAIT (y = 0..396) — recessed behind 3D arch cut!
    // -------------------------------------------------------------------------
    const pH = 396;
    ctx.fillStyle = dark ? '#1C232E' : '#2C221E';
    ctx.fillRect(0, 0, width, pH);

    if (loadedImg) {
      // Scale cover with generous framing so faces stay centered inside the 3D arch cutout
      const targetW = width * 0.88;
      const targetH = pH * 0.90;
      const scale = Math.max(targetW / loadedImg.width, targetH / loadedImg.height);
      const dw = loadedImg.width * scale;
      const dh = loadedImg.height * scale;
      const dx = (width - dw) * 0.5;
      const dy = (pH - dh) * 0.24;
      ctx.drawImage(loadedImg, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = '#E5C17B';
      ctx.font = `600 108px ${FONT_SERIF}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(getInitials(params.person), width / 2, pH * 0.54);
    }

    // Subtle photographic vignette for rich depth behind the museum glass
    const vig = ctx.createRadialGradient(
      width / 2,
      pH * 0.48,
      width * 0.22,
      width / 2,
      pH * 0.5,
      width * 0.62
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(18,13,10,0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, pH);

    // -------------------------------------------------------------------------
    // 2. LOWER MUSEUM CARTEL TYPOGRAPHY (y = 400..680)
    // -------------------------------------------------------------------------
    const cTop = 400;
    const cH = height - cTop;
    if (dark) {
      const bgGrad = ctx.createLinearGradient(0, cTop, 0, height);
      bgGrad.addColorStop(0, active ? '#232B38' : '#1B212D');
      bgGrad.addColorStop(1, active ? '#181E27' : '#141923');
      ctx.fillStyle = bgGrad;
    } else {
      const bgGrad = ctx.createLinearGradient(0, cTop, 0, height);
      bgGrad.addColorStop(0, active ? '#F9F4EA' : '#F4EEE2');
      bgGrad.addColorStop(1, active ? '#EFE7D7' : '#EAE1D1');
      ctx.fillStyle = bgGrad;
    }
    ctx.fillRect(0, cTop, width, cH);

    const cx = width / 2;
    const maxTextW = width - 64;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    // Tracked uppercase kinship micro-label (high contrast bronze / champagne gold)
    const rawRel = params.isEgo
      ? 'TY · EGO'
      : (params.kinshipLabel || 'CZŁONEK RODU').toUpperCase();
    const spacedRel = rawRel.length <= 18 ? rawRel.split('').join('\u200A') : rawRel;
    ctx.fillStyle = dark ? '#E5C17B' : '#6B4C1B';
    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, spacedRel, maxTextW), cx, 434);

    // First name — crisp Cormorant Garamond Bold
    ctx.fillStyle = dark ? '#F7F2E8' : '#1C1714';
    ctx.font = `700 60px ${FONT_SERIF}`;
    ctx.fillText(truncateText(ctx, params.person.firstName, maxTextW), cx, 496);

    // Last name — Cormorant Garamond SemiBold
    ctx.fillStyle = dark ? '#E8DEC9' : '#2C231D';
    ctx.font = `600 44px ${FONT_SERIF}`;
    ctx.fillText(truncateText(ctx, params.person.lastName, maxTextW), cx, 544);

    // Delicate horizontal brushed-brass hairline rule
    ctx.fillStyle = dark ? 'rgba(229, 193, 123, 0.72)' : '#B89047';
    ctx.fillRect(cx - 26, 568, 52, 2);

    // Lifespan years (tabular sans)
    const lifespan = formatLifespan(params.person);
    if (lifespan) {
      ctx.fillStyle = dark ? '#D6CDB9' : '#4A4138';
      ctx.font = `600 23px ${FONT_SANS}`;
      ctx.fillText(lifespan, cx, 612);
    }

    // Discreet optional maiden name below years
    if (params.person.maidenName) {
      ctx.fillStyle = dark ? '#AEA391' : '#6D6255';
      ctx.font = `italic 500 21px ${FONT_SERIF}`;
      ctx.fillText(
        truncateText(ctx, `z d. ${params.person.maidenName}`, maxTextW),
        cx,
        645
      );
    }

    // Subtle corner story count indicator ONLY when > 0
    if (params.storyCount > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = dark ? '#E5C17B' : '#7D5A20';
      ctx.font = `600 18px ${FONT_SANS}`;
      ctx.fillText(`✦ ${params.storyCount}`, width - 30, height - 24);
    }

    texture.needsUpdate = true;
  };

  // Paint instant warm base so card is never blank, then queue full draw asynchronously
  if (ctx) {
    ctx.fillStyle = dark ? '#1B212D' : '#F4EEE2';
    ctx.fillRect(0, 0, width, height);
    texture.needsUpdate = true;
  }
  scheduleBatchedDraw(draw);

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (!disposed) scheduleBatchedDraw(draw);
    });
  }

  if (params.person.avatarThumbUrl && typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!disposed) {
        loadedImg = img;
        scheduleBatchedDraw(draw);
      }
    };
    img.src = params.person.avatarThumbUrl;
  }

  const origDispose = texture.dispose.bind(texture);
  texture.dispose = () => {
    disposed = true;
    origDispose();
  };

  return texture;
}
