import * as THREE from 'three';
import type { Person } from '@/types/domain';

function formatLifespan(p: Person): string {
  if (p.birthYear && p.deathYear) return `${p.birthYear} – ${p.deathYear}`;
  if (p.birthYear && !p.isLiving) return `${p.birthYear} – †`;
  if (p.birthYear) return `ur. ${p.birthYear}`;
  return p.isLiving ? 'Osoba żyjąca' : '† Pamięć rodu';
}

function getInitials(p: Person): string {
  return `${p.firstName[0] ?? ''}${p.lastName[0] ?? ''}`.toUpperCase();
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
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

export interface PlaqueRenderParams {
  person: Person;
  kinshipLabel?: string;
  isEgo: boolean;
  isSelected: boolean;
  isHighlighted: boolean;
}

/**
 * Generates a high-DPI (1024x640) CanvasTexture plaque for a physical 3D Blender block.
 * Supports full Polish diacritics and async avatar image updates.
 */
export function createPersonPlaqueTexture(
  params: PlaqueRenderParams
): THREE.CanvasTexture {
  const width = 1024;
  const height = 640;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const draw = (avatarImg?: HTMLImageElement) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    // Warm cream ceramic plaque background
    roundRectPath(ctx, 16, 16, width - 32, height - 32, 54);
    ctx.fillStyle = params.isSelected || params.isHighlighted ? '#FBF8EE' : '#FAF5E7';
    ctx.fill();

    // Specular subtle border
    ctx.lineWidth = params.isSelected || params.isHighlighted ? 12 : 4;
    ctx.strokeStyle =
      params.isSelected || params.isHighlighted
        ? '#1F1E1B'
        : 'rgba(31, 30, 27, 0.14)';
    ctx.stroke();

    // Top-left avatar medallion
    const avX = 76;
    const avY = 74;
    const avSize = 216;
    ctx.save();
    roundRectPath(ctx, avX, avY, avSize, avSize, 46);
    ctx.clip();
    ctx.fillStyle = '#EAE2CE';
    ctx.fillRect(avX, avY, avSize, avSize);

    if (avatarImg) {
      const scale = Math.max(avSize / avatarImg.width, avSize / avatarImg.height);
      const dw = avatarImg.width * scale;
      const dh = avatarImg.height * scale;
      ctx.drawImage(
        avatarImg,
        avX + (avSize - dw) / 2,
        avY + (avSize - dh) / 2,
        dw,
        dh
      );
    } else {
      ctx.fillStyle = '#1F1E1B';
      ctx.font = '700 84px Inter, system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(getInitials(params.person), avX + avSize / 2, avY + avSize / 2 + 4);
    }
    ctx.restore();

    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(31, 30, 27, 0.12)';
    roundRectPath(ctx, avX, avY, avSize, avSize, 46);
    ctx.stroke();

    // Person Name & Details (strictly warm stone grayscale)
    const textX = 336;
    const maxTextW = width - textX - 72;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = '#1F1E1B';
    ctx.font = '700 62px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(
      truncateText(ctx, params.person.firstName, maxTextW),
      textX,
      148
    );

    ctx.font = '600 56px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(
      truncateText(ctx, params.person.lastName, maxTextW),
      textX,
      216
    );

    if (params.person.maidenName) {
      ctx.fillStyle = '#8A867B';
      ctx.font = '500 34px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(
        truncateText(ctx, `z d. ${params.person.maidenName}`, maxTextW),
        textX,
        266
      );
    }

    ctx.fillStyle = '#57544C';
    ctx.font = '500 38px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(
      formatLifespan(params.person),
      textX,
      params.person.maidenName ? 320 : 284
    );

    // Subtle divider
    ctx.fillStyle = 'rgba(31, 30, 27, 0.1)';
    ctx.fillRect(76, 434, width - 152, 3);

    // Bottom kinship pill
    const badgeLabel = params.isEgo
      ? 'Ty (Ego)'
      : params.kinshipLabel || 'Członek rodu';
    ctx.font = '600 34px Inter, system-ui, -apple-system, sans-serif';
    const badgeText = truncateText(ctx, badgeLabel, 540);
    const pillW = Math.min(620, ctx.measureText(badgeText).width + 76);
    const pillH = 74;
    const pillY = 482;

    roundRectPath(ctx, 76, pillY, pillW, pillH, 37);
    ctx.fillStyle = params.isEgo ? '#1F1E1B' : '#EAE2CE';
    ctx.fill();

    ctx.fillStyle = params.isEgo ? '#F7F3E6' : '#1F1E1B';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, 114, pillY + pillH / 2 + 2);

    // Right status label
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8A867B';
    ctx.font = '500 30px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(
      params.person.claimedByUid ? '● Własny profil' : 'Kliknij, aby otworzyć',
      width - 76,
      pillY + pillH / 2 + 2
    );

    texture.needsUpdate = true;
  };

  draw();

  if (params.person.avatarThumbUrl && typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => draw(img);
    img.src = params.person.avatarThumbUrl;
  }

  return texture;
}
