import * as THREE from 'three';
import { getAccentForPerson } from '@/components/world3d/scene-palette';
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

function formatPolishEntriesCount(count: number): string {
  if (count === 1) return '1 wpis';
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} wpisy`;
  }
  return `${count} wpisów`;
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

/**
 * Generates a high-DPI (1024x640) CanvasTexture plaque with expressive generational color accents,
 * crisp Polish typography, and story richness indicators.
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

  const accent = getAccentForPerson(params.generation, params.isEgo);
  const active = params.isSelected || params.isHighlighted || params.isMagnetFocused;
  const dark = Boolean(params.isDarkMood);

  const draw = (avatarImg?: HTMLImageElement) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    // Main card surface (warm alabaster in day/sunset, deep obsidian lantern in night)
    roundRectPath(ctx, 14, 14, width - 28, height - 28, 52);
    ctx.fillStyle = dark
      ? active
        ? '#1C2A3E'
        : '#152030'
      : active
        ? '#FFFDF8'
        : '#FAF6EC';
    ctx.fill();

    // Subtle top sheen gradient
    const grad = ctx.createLinearGradient(0, 14, 0, height - 14);
    if (dark) {
      grad.addColorStop(0, 'rgba(148, 163, 184, 0.14)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0.25)');
    } else {
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      grad.addColorStop(1, 'rgba(232, 223, 204, 0.2)');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    // Expressive left color accent ribbon clipped inside card
    ctx.save();
    roundRectPath(ctx, 14, 14, width - 28, height - 28, 52);
    ctx.clip();
    ctx.fillStyle = active ? accent.vivid : accent.primary;
    ctx.fillRect(14, 14, 18, height - 28);
    ctx.restore();

    // Crisp outer frame
    roundRectPath(ctx, 14, 14, width - 28, height - 28, 52);
    ctx.lineWidth = active ? 12 : 5;
    ctx.strokeStyle = active
      ? accent.vivid
      : dark
        ? 'rgba(248, 250, 252, 0.18)'
        : 'rgba(24, 23, 21, 0.14)';
    ctx.stroke();

    // Saturated jewel medallion for avatar / initials
    const avX = 82;
    const avY = 74;
    const avSize = 214;
    ctx.save();
    roundRectPath(ctx, avX, avY, avSize, avSize, 48);
    ctx.clip();
    ctx.fillStyle = accent.medallionBg;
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
      ctx.fillStyle = accent.medallionInk;
      ctx.font = '700 84px Inter, system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(getInitials(params.person), avX + avSize / 2, avY + avSize / 2 + 4);
    }
    ctx.restore();

    // Subtle colored ring around medallion
    ctx.lineWidth = 5;
    ctx.strokeStyle = accent.softBg;
    roundRectPath(ctx, avX, avY, avSize, avSize, 48);
    ctx.stroke();

    // Typography block
    const textX = 338;
    const maxTextW = width - textX - 68;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = dark ? '#F8F4EC' : '#181715';
    ctx.font = '700 64px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(
      truncateText(ctx, params.person.firstName, maxTextW),
      textX,
      146
    );

    ctx.font = '600 56px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(
      truncateText(ctx, params.person.lastName, maxTextW),
      textX,
      214
    );

    if (params.person.maidenName) {
      ctx.fillStyle = dark ? '#94A3B8' : '#78736A';
      ctx.font = '500 34px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(
        truncateText(ctx, `z d. ${params.person.maidenName}`, maxTextW),
        textX,
        264
      );
    }

    ctx.fillStyle = dark ? '#CBD5E1' : '#4A4740';
    ctx.font = '600 38px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(
      formatLifespan(params.person),
      textX,
      params.person.maidenName ? 318 : 282
    );

    // Divider
    ctx.fillStyle = dark
      ? 'rgba(248, 250, 252, 0.12)'
      : 'rgba(24, 23, 21, 0.09)';
    ctx.fillRect(82, 430, width - 150, 3);

    // Bottom colorful kinship badge pill
    const badgeLabel = params.isEgo
      ? '★ Ty (Ego)'
      : params.kinshipLabel || 'Członek rodu';
    ctx.font = '700 34px Inter, system-ui, -apple-system, sans-serif';
    const badgeText = truncateText(ctx, badgeLabel, 520);
    const pillW = Math.min(600, ctx.measureText(badgeText).width + 76);
    const pillH = 76;
    const pillY = 478;

    roundRectPath(ctx, 82, pillY, pillW, pillH, 38);
    ctx.fillStyle = params.isEgo
      ? accent.vivid
      : dark
        ? accent.medallionBg
        : accent.softBg;
    ctx.fill();

    ctx.fillStyle =
      params.isEgo || dark ? accent.medallionInk : accent.primary;
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, 120, pillY + pillH / 2 + 2);

    // Right story count or interactive cue
    ctx.textAlign = 'right';
    if (params.storyCount > 0) {
      ctx.fillStyle = dark ? accent.vivid : accent.primary;
      ctx.font = '700 31px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(
        `✦ ${formatPolishEntriesCount(params.storyCount)}`,
        width - 72,
        pillY + pillH / 2 + 2
      );
    } else {
      ctx.fillStyle = dark ? '#94A3B8' : '#8A8479';
      ctx.font = '500 29px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText('Dotknij karty →', width - 72, pillY + pillH / 2 + 2);
    }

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
