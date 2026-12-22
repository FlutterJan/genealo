'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Film, ImagePlus, Plus, Trash2, Video } from 'lucide-react';
import { VisibilitySelector } from '@/components/profile/VisibilitySelector';
import { compressPhotoToWebP } from '@/lib/media/image-processor';
import { PLAN_VIDEO_LIMITS, validateVideoForPlan } from '@/lib/media/video-validator';
import { cn } from '@/lib/utils';
import type { SaveMediaInput } from '@/services/repository';
import type {
  MediaItem,
  Person,
  PlanTier,
  Tree,
  TreeMember,
  UserIdentity,
  Visibility,
} from '@/types/domain';

interface ProfileMediaTabProps {
  person: Person;
  tree: Tree;
  media: MediaItem[];
  members: TreeMember[];
  currentUser: UserIdentity;
  defaultCloseUids: string[];
  isGuardianOrOwner: boolean;
  isNight: boolean;
  onUploadMedia: (input: SaveMediaInput) => Promise<void>;
  onDeleteMedia: (mediaId: string) => Promise<void>;
  onOpenLightbox: (item: MediaItem) => void;
}

export function ProfileMediaTab({
  person,
  tree,
  media,
  members,
  currentUser,
  defaultCloseUids,
  isGuardianOrOwner,
  isNight,
  onUploadMedia,
  onDeleteMedia,
  onOpenLightbox,
}: ProfileMediaTabProps) {
  const [showUpload, setShowUpload] = useState(false);
  const [caption, setCaption] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('tree');
  const [allowedUids, setAllowedUids] = useState<string[]>([]);
  const [setAsAvatar, setSetAsAvatar] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const cardCls = isNight
    ? 'border-white/10 bg-white/5 text-[#F4EFE6]'
    : 'border-[#211B18]/8 bg-[#FAF6EE] text-[#211B18]';
  const inputCls = isNight
    ? 'border-white/12 bg-[#141820] text-[#F4EFE6]'
    : 'border-[#211B18]/12 bg-[#F4EFE6] text-[#211B18]';

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus('Kompresja do WebP...');
    try {
      const compressed = await compressPhotoToWebP(file);
      await onUploadMedia({
        personId: person.id,
        type: 'photo',
        file: compressed.fullFile,
        thumbBlob: compressed.thumbBlob,
        caption: caption.trim() || undefined,
        visibility,
        allowedUids:
          visibility === 'close'
            ? allowedUids.length > 0
              ? allowedUids
              : defaultCloseUids
            : [],
        setAsAvatar,
      });
      setCaption('');
      setSetAsAvatar(false);
      setStatus(null);
      setShowUpload(false);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Błąd wgrywania.');
    } finally {
      e.target.value = '';
    }
  };

  const handleVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus('Sprawdzanie pliku...');
    try {
      const check = await validateVideoForPlan(file, tree.planTier as PlanTier);
      if (!check.valid) {
        setStatus(check.error ?? 'Plik przekracza limit.');
        return;
      }
      await onUploadMedia({
        personId: person.id,
        type: 'video',
        file,
        durationSec: check.durationSec,
        caption: caption.trim() || undefined,
        visibility,
        allowedUids:
          visibility === 'close'
            ? allowedUids.length > 0
              ? allowedUids
              : defaultCloseUids
            : [],
      });
      setCaption('');
      setStatus(null);
      setShowUpload(false);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Błąd wgrywania.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] opacity-65">Zdjęcia archiwalne i krótkie filmy.</p>
        <button
          type="button"
          onClick={() => setShowUpload((v) => !v)}
          className={cn(
            'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-transform active:scale-95',
            isNight
              ? 'bg-[#E5C17B] text-[#171412]'
              : 'bg-[#2C221E] text-[#F4EFE6]'
          )}
        >
          <Plus className="h-3.5 w-3.5" />
          Dodaj media
        </button>
      </div>

      <AnimatePresence>
        {showUpload && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className={cn('space-y-3 overflow-hidden rounded-2xl border p-4', cardCls)}
          >
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Podpis (opcjonalnie)"
              className={cn('w-full rounded-xl border px-3 py-2 text-xs', inputCls)}
            />
            <VisibilitySelector
              visibility={visibility}
              allowedUids={allowedUids.length > 0 ? allowedUids : defaultCloseUids}
              members={members}
              currentUserUid={currentUser.uid}
              onChange={(v, uids) => {
                setVisibility(v);
                setAllowedUids(uids);
              }}
            />
            <label className="flex items-center gap-2 text-xs opacity-80">
              <input
                type="checkbox"
                checked={setAsAvatar}
                onChange={(e) => setSetAsAvatar(e.target.checked)}
                className="accent-[#C9A462]"
              />
              Ustaw jako portret na karcie 3D
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#2C221E] px-3 text-xs font-medium text-[#F4EFE6]">
                <ImagePlus className="h-3.5 w-3.5" />
                Zdjęcie
                <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
              </label>
              <label className={cn('flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium', cardCls)}>
                <Video className="h-3.5 w-3.5" />
                Film
                <input type="file" accept="video/*" onChange={handleVideo} className="hidden" />
              </label>
            </div>
            <p className="text-[10px] opacity-55">
              {PLAN_VIDEO_LIMITS[tree.planTier as PlanTier].label}
            </p>
            {status && <p className="text-xs font-medium text-[#C9A462]">{status}</p>}
          </motion.div>
        )}
      </AnimatePresence>

      {media.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-current/15 p-6 text-center text-xs opacity-60">
          Brak dodanych zdjęć lub filmów.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {media.map((item) => (
            <div key={item.id} className={cn('group overflow-hidden rounded-2xl border', cardCls)}>
              <button
                type="button"
                onClick={() => onOpenLightbox(item)}
                className="block w-full cursor-pointer"
              >
                {item.type === 'photo' ? (
                  <img
                    src={item.thumbUrl || item.url}
                    alt={item.caption || 'Zdjęcie'}
                    className="h-32 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-32 w-full flex-col items-center justify-center gap-1 bg-[#2C221E]/10">
                    <Film className="h-5 w-5 opacity-70" />
                    <span className="text-[11px]">Film {item.durationSec ? `(${item.durationSec}s)` : ''}</span>
                  </div>
                )}
              </button>
              <div className="flex items-center justify-between p-2.5">
                <p className="truncate text-[11px] font-medium">
                  {item.caption || (item.type === 'photo' ? 'Zdjęcie' : 'Film')}
                </p>
                {(item.authorUid === currentUser.uid || isGuardianOrOwner) && (
                  <button
                    type="button"
                    onClick={() => onDeleteMedia(item.id)}
                    className="cursor-pointer opacity-55 hover:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
