'use client';

import React from 'react';
import { CreateTreeModal } from '@/components/auth/CreateTreeModal';
import { AddRelativeModal } from '@/components/canvas/AddRelativeModal';
import { AnniversariesModal } from '@/components/profile/AnniversariesModal';
import { PrintChronicleModal } from '@/components/profile/PrintChronicleModal';
import { ProposalsInboxModal } from '@/components/profile/ProposalsInboxModal';
import { TreeSettingsModal } from '@/components/profile/TreeSettingsModal';
import { FamilyStatsModal } from '@/components/kinship/FamilyStatsModal';
import { FamilyTimelineModal } from '@/components/kinship/FamilyTimelineModal';
import { KinshipExplorerModal } from '@/components/kinship/KinshipExplorerModal';
import type { KinshipResult } from '@/lib/graph/kinship';
import type {
  AddRelativeInput,
  CreateTreeInput,
  ImportTreePayload,
} from '@/services/repository';
import type {
  Person,
  PlanTier,
  Tree,
  TreeSnapshot,
  UserIdentity,
} from '@/types/domain';

interface GenealoModalsProps {
  repoMode: 'firebase' | 'emulator' | 'sandbox';
  snapshot: TreeSnapshot;
  user: UserIdentity;
  egoPersonId: string;
  createTreeOpen: boolean;
  addRelativeAnchor: Person | null;
  kinshipModalOpen: boolean;
  statsModalOpen: boolean;
  timelineModalOpen: boolean;
  settingsModalOpen: boolean;
  printModalOpen: boolean;
  proposalsModalOpen: boolean;
  anniversariesModalOpen: boolean;
  hasResetSandbox: boolean;
  onCloseCreateTree: () => void;
  onCloseAddRelative: () => void;
  onCloseKinship: () => void;
  onCloseStats: () => void;
  onCloseTimeline: () => void;
  onCloseSettings: () => void;
  onClosePrint: () => void;
  onCloseProposals: () => void;
  onCloseAnniversaries: () => void;
  onOpenPrint: () => void;
  onCreateTree: (input: CreateTreeInput) => Promise<void>;
  onAddRelative: (input: AddRelativeInput) => Promise<void>;
  onHighlightPath: (res: KinshipResult | null) => void;
  onResolveProposal: (id: string, decision: 'approved' | 'rejected') => Promise<void>;
  onUpdateSettings: (patch: { name?: string; planTier?: PlanTier }) => Promise<void>;
  onImportTree: (payload: ImportTreePayload) => Promise<Tree>;
  onResetSandbox?: () => Promise<void>;
  onJumpToPerson: (personId: string) => void;
}

export function GenealoModals({
  repoMode,
  snapshot,
  user,
  egoPersonId,
  createTreeOpen,
  addRelativeAnchor,
  kinshipModalOpen,
  statsModalOpen,
  timelineModalOpen,
  settingsModalOpen,
  printModalOpen,
  proposalsModalOpen,
  anniversariesModalOpen,
  hasResetSandbox,
  onCloseCreateTree,
  onCloseAddRelative,
  onCloseKinship,
  onCloseStats,
  onCloseTimeline,
  onCloseSettings,
  onClosePrint,
  onCloseProposals,
  onCloseAnniversaries,
  onOpenPrint,
  onCreateTree,
  onAddRelative,
  onHighlightPath,
  onResolveProposal,
  onUpdateSettings,
  onImportTree,
  onResetSandbox,
  onJumpToPerson,
}: GenealoModalsProps) {
  return (
    <>
      <CreateTreeModal
        open={createTreeOpen}
        onClose={onCloseCreateTree}
        onCreate={onCreateTree}
        defaultName={user.displayName}
      />
      <AddRelativeModal
        open={Boolean(addRelativeAnchor)}
        anchorPerson={addRelativeAnchor}
        unions={snapshot.unions}
        persons={snapshot.persons}
        onClose={onCloseAddRelative}
        onAdd={onAddRelative}
      />
      <KinshipExplorerModal
        open={kinshipModalOpen}
        onClose={onCloseKinship}
        persons={snapshot.persons}
        unions={snapshot.unions}
        unionChildren={snapshot.unionChildren}
        defaultFromId={egoPersonId}
        onHighlightPath={onHighlightPath}
      />
      <FamilyStatsModal
        open={statsModalOpen}
        onClose={onCloseStats}
        persons={snapshot.persons}
        unions={snapshot.unions}
        unionChildren={snapshot.unionChildren}
        entries={snapshot.entries}
        media={snapshot.media}
        egoPersonId={egoPersonId}
      />
      <ProposalsInboxModal
        open={proposalsModalOpen}
        onClose={onCloseProposals}
        proposals={snapshot.proposals}
        persons={snapshot.persons}
        currentUserUid={user.uid}
        treeOwnerUid={snapshot.tree.ownerUid}
        onResolve={onResolveProposal}
        onJumpToPerson={onJumpToPerson}
      />
      <AnniversariesModal
        open={anniversariesModalOpen}
        onClose={onCloseAnniversaries}
        entries={snapshot.entries}
        persons={snapshot.persons}
        onSelectPerson={onJumpToPerson}
      />
      <FamilyTimelineModal
        open={timelineModalOpen}
        onClose={onCloseTimeline}
        persons={snapshot.persons}
        unions={snapshot.unions}
        entries={snapshot.entries}
        onJumpToPerson={onJumpToPerson}
      />
      <TreeSettingsModal
        open={settingsModalOpen}
        onClose={onCloseSettings}
        mode={repoMode}
        snapshot={snapshot}
        currentUser={user}
        onUpdateSettings={onUpdateSettings}
        onImportTree={onImportTree}
        onOpenPrint={onOpenPrint}
        onResetSandbox={hasResetSandbox ? onResetSandbox : undefined}
      />
      <PrintChronicleModal
        open={printModalOpen}
        onClose={onClosePrint}
        tree={snapshot.tree}
        persons={snapshot.persons}
        unions={snapshot.unions}
        entries={snapshot.entries}
      />
    </>
  );
}
