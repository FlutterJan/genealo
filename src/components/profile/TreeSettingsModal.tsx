'use client';

import React, { useState } from 'react';
import {
  Cloud,
  Download,
  FileCode2,
  Printer,
  RotateCcw,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { SpatialModal } from '@/components/spatial/SpatialModal';
import { SpatialButton } from '@/components/spatial/SpatialButton';
import { buildPortableArchive, parsePortableArchive } from '@/lib/portability/json-archive';
import { exportToGedcom, importFromGedcom } from '@/lib/graph/gedcom';
import type { ImportTreePayload } from '@/services/repository';
import type { PlanTier, Tree, TreeSnapshot, UserIdentity } from '@/types/domain';

interface TreeSettingsModalProps {
  open: boolean;
  onClose: () => void;
  mode: 'firebase' | 'emulator' | 'sandbox';
  snapshot: TreeSnapshot;
  currentUser: UserIdentity;
  onUpdateSettings: (patch: { name?: string; planTier?: PlanTier }) => Promise<void>;
  onImportTree: (payload: ImportTreePayload) => Promise<Tree>;
  onOpenPrint: () => void;
  onResetSandbox?: () => Promise<void>;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function TreeSettingsModal({
  open,
  onClose,
  mode,
  snapshot,
  currentUser,
  onUpdateSettings,
  onImportTree,
  onOpenPrint,
  onResetSandbox,
}: TreeSettingsModalProps) {
  const [treeName, setTreeName] = useState(snapshot.tree.name);
  const [planTier, setPlanTier] = useState<PlanTier>(snapshot.tree.planTier);
  const [redactContacts, setRedactContacts] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isOwner = snapshot.tree.ownerUid === currentUser.uid;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      await onUpdateSettings({ name: treeName, planTier });
      setStatusMsg('Zapisano ustawienia drzewa.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Błąd zapisu ustawień.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = () => {
    const archive = buildPortableArchive(snapshot, {
      redactLivingPrivateContacts: redactContacts,
    });
    const safeSlug = snapshot.tree.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '');
    triggerDownload(
      `${safeSlug || 'genealo'}.genealo.json`,
      JSON.stringify(archive, null, 2),
      'application/json'
    );
    setStatusMsg('Pobrano kopię zapasową .genealo.json.');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const text = await file.text();
      const archive = parsePortableArchive(text);
      const imported = await onImportTree({
        name: archive.tree.name,
        planTier: archive.tree.planTier,
        persons: archive.persons,
        unions: archive.unions,
        unionChildren: archive.unionChildren,
        entries: archive.entries,
      });
      setStatusMsg(`Zaimportowano nowe drzewo: ${imported.name}`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Nie udało się wczytać pliku JSON.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleExportGedcom = () => {
    const ged = exportToGedcom(
      {
        persons: snapshot.persons,
        unions: snapshot.unions,
        unionChildren: snapshot.unionChildren,
      },
      {
        treeName: snapshot.tree.name,
        redactLivingYears: redactContacts,
      }
    );
    triggerDownload('drzewo-rodzinne.ged', ged, 'text/plain;charset=utf-8');
    setStatusMsg('Wyeksportowano standardowy plik GEDCOM 5.5.1 (.ged).');
  };

  const handleImportGedcom = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const text = await file.text();
      const graph = importFromGedcom(text, 'temp', currentUser.uid);
      const baseName = file.name.replace(/\.ged$/i, '') || 'Import GEDCOM';
      const imported = await onImportTree({
        name: baseName,
        planTier: 'free',
        persons: graph.persons,
        unions: graph.unions,
        unionChildren: graph.unionChildren,
      });
      setStatusMsg(`Zaimportowano drzewo GEDCOM (${graph.persons.length} osób): ${imported.name}`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Błąd odczytu pliku GEDCOM.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <SpatialModal
      open={open}
      onClose={onClose}
      title="Ustawienia, Kopia Zapasowa i Eksport"
      subtitle="Przenoś drzewo między urządzeniami, drukuj kronikę lub zarządzaj planem."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        {/* Status chmury / trybu */}
        <div className="rounded-2xl border border-[#1F1E1B]/10 bg-[#EFE9D6]/75 p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-semibold text-[#1F1E1B]">
              <Cloud className="h-4 w-4" />
              Aktywny silnik danych:
            </span>
            <span className="rounded-full bg-[#1F1E1B] px-2.5 py-0.5 text-[11px] font-medium text-[#F7F3E6]">
              {mode === 'firebase'
                ? 'Firebase Cloud (Multi-user)'
                : mode === 'emulator'
                  ? 'Firebase Emulator'
                  : 'Local Sandbox (Offline)'}
            </span>
          </div>
          {mode === 'sandbox' && (
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#57544C]">
              Dane zapisują się lokalnie w przeglądarce. Aby połączyć wielu użytkowników w chmurze na różnych laptopach, uzupełnij plik <code>.env.local</code> kluczami z Firebase Console (instrukcja w <code>README.md</code>).
            </p>
          )}
        </div>

        {/* Edycja drzewa */}
        <form onSubmit={handleSaveSettings} className="space-y-3 rounded-2xl border border-[#1F1E1B]/10 bg-[#FAF6EA] p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57544C]">
            Konfiguracja drzewa
          </h3>
          <input
            type="text"
            value={treeName}
            disabled={!isOwner}
            onChange={(e) => setTreeName(e.target.value)}
            className="w-full rounded-xl border border-[#1F1E1B]/12 bg-[#F7F3E6] px-3 py-2 text-sm text-[#1F1E1B] disabled:opacity-60"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!isOwner}
              onClick={() => setPlanTier('free')}
              className={`cursor-pointer rounded-xl border p-2.5 text-left text-xs ${
                planTier === 'free'
                  ? 'border-[#1F1E1B] bg-[#1F1E1B] text-[#F7F3E6]'
                  : 'border-[#1F1E1B]/12 bg-[#F7F3E6] text-[#1F1E1B]'
              }`}
            >
              <strong className="block">Plan Free</strong>
              <span className="text-[10px] opacity-80">Wideo do 45 s / 25 MB</span>
            </button>
            <button
              type="button"
              disabled={!isOwner}
              onClick={() => setPlanTier('plus')}
              className={`cursor-pointer rounded-xl border p-2.5 text-left text-xs ${
                planTier === 'plus'
                  ? 'border-[#1F1E1B] bg-[#1F1E1B] text-[#F7F3E6]'
                  : 'border-[#1F1E1B]/12 bg-[#F7F3E6] text-[#1F1E1B]'
              }`}
            >
              <strong className="block">Plan Plus</strong>
              <span className="text-[10px] opacity-80">Wideo do 3 min / 150 MB</span>
            </button>
          </div>
          {isOwner && (
            <div className="flex justify-end">
              <SpatialButton type="submit" variant="primary" size="sm" disabled={busy}>
                Zapisz ustawienia
              </SpatialButton>
            </div>
          )}
        </form>

        {/* Przenoszenie & GEDCOM */}
        <div className="space-y-3 rounded-2xl border border-[#1F1E1B]/10 bg-[#FAF6EA] p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57544C]">
              Kopia zapasowa i wymiana danych
            </h3>
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[#57544C]">
              <input
                type="checkbox"
                checked={redactContacts}
                onChange={(e) => setRedactContacts(e.target.checked)}
                className="accent-[#1F1E1B]"
              />
              Ukryj prywatne dane żyjących (RODO)
            </label>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <SpatialButton variant="glass" size="sm" onClick={handleExportJson}>
              <Download className="h-3.5 w-3.5" />
              Pobierz .genealo.json
            </SpatialButton>
            <label className="flex min-h-[38px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-1.5 text-xs font-medium text-[#1F1E1B] hover:bg-[#EFE9D6]">
              <Upload className="h-3.5 w-3.5" />
              Wczytaj .genealo.json
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </label>

            <SpatialButton variant="glass" size="sm" onClick={handleExportGedcom}>
              <FileCode2 className="h-3.5 w-3.5" />
              Eksportuj GEDCOM (.ged)
            </SpatialButton>
            <label className="flex min-h-[38px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-1.5 text-xs font-medium text-[#1F1E1B] hover:bg-[#EFE9D6]">
              <Upload className="h-3.5 w-3.5" />
              Importuj GEDCOM (.ged)
              <input
                type="file"
                accept=".ged,text/plain"
                onChange={handleImportGedcom}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Druk & Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SpatialButton
            variant="primary"
            size="sm"
            onClick={() => {
              onClose();
              onOpenPrint();
            }}
          >
            <Printer className="h-3.5 w-3.5" />
            Drukuj kronikę / PDF
          </SpatialButton>

          {mode === 'sandbox' && onResetSandbox && (
            <SpatialButton
              variant="ghost"
              size="sm"
              onClick={async () => {
                await onResetSandbox();
                setStatusMsg('Przywrócono fabryczne drzewo demonstracyjne.');
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Resetuj dane demo
            </SpatialButton>
          )}
        </div>

        {statusMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-[#1F1E1B]/10 bg-[#EFE9D6] px-3.5 py-2.5 text-xs font-medium text-[#1F1E1B]">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
      </div>
    </SpatialModal>
  );
}
