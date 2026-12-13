'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type EdgeTypes,
  type NodeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  PersonNode3D,
  type PersonFlowNode,
} from '@/components/canvas/PersonNode3D';
import {
  UnionNode3D,
  type UnionFlowNode,
} from '@/components/canvas/UnionNode3D';
import {
  SpatialEdge,
  type SpatialFlowEdge,
} from '@/components/canvas/SpatialEdge';
import { extractFocusSubgraph } from '@/lib/graph/engine';
import { computeFamilyLayout } from '@/lib/graph/layout';
import { calculateKinship } from '@/lib/graph/kinship';
import type { Person, Union, UnionChild } from '@/types/domain';

export type CanvasViewMode = 'focus' | 'full';

interface FamilyTreeCanvasProps {
  persons: Person[];
  unions: Union[];
  unionChildren: UnionChild[];
  egoPersonId: string;
  selectedPersonId: string | null;
  focusPersonId: string;
  viewMode: CanvasViewMode;
  kinshipHighlightPersonIds: Set<string> | null;
  kinshipHighlightUnionIds: Set<string> | null;
  cameraFocusTargetId: string | null;
  onSelectPerson: (personId: string) => void;
  onOpenAddRelative: (personId: string) => void;
}

const nodeTypes: NodeTypes = {
  person: PersonNode3D,
  union: UnionNode3D,
};

const edgeTypes: EdgeTypes = {
  spatial: SpatialEdge,
};

function InnerFamilyTreeCanvas({
  persons,
  unions,
  unionChildren,
  egoPersonId,
  selectedPersonId,
  focusPersonId,
  viewMode,
  kinshipHighlightPersonIds,
  kinshipHighlightUnionIds,
  cameraFocusTargetId,
  onSelectPerson,
  onOpenAddRelative,
}: FamilyTreeCanvasProps) {
  const { setCenter, fitView } = useReactFlow();
  const [expandedPersonIds, setExpandedPersonIds] = useState<Set<string>>(() => new Set());
  const [zoomLevel, setZoomLevel] = useState(1);
  const [nodes, setNodes] = useState<Array<PersonFlowNode | UnionFlowNode>>([]);
  const [edges, setEdges] = useState<SpatialFlowEdge[]>([]);

  const kinshipMode = Boolean(kinshipHighlightPersonIds && kinshipHighlightPersonIds.size > 0);
  const compact = viewMode === 'full' && zoomLevel < 0.58;

  const fullGraph = useMemo(
    () => ({ persons, unions, unionChildren }),
    [persons, unions, unionChildren]
  );

  // Precompute kinship labels from current Ego perspective
  const kinshipLabelsById = useMemo(() => {
    const map = new Map<string, string>();
    if (!egoPersonId) return map;
    for (const p of persons) {
      const res = calculateKinship(fullGraph, egoPersonId, p.id);
      if (res) map.set(p.id, res.label);
    }
    return map;
  }, [fullGraph, persons, egoPersonId]);

  const handleExpandBranch = (personId: string) => {
    setExpandedPersonIds((prev) => {
      const next = new Set(prev);
      next.add(personId);
      return next;
    });
  };

  useEffect(() => {
    let cancelled = false;

    async function buildLayout() {
      const focusSub =
        viewMode === 'focus' && !kinshipMode
          ? extractFocusSubgraph(fullGraph, focusPersonId, expandedPersonIds, 2)
          : null;

      const activePersons = focusSub
        ? persons.filter((p) => focusSub.personIds.has(p.id))
        : persons;
      const activeUnions = focusSub
        ? unions.filter((u) => focusSub.unionIds.has(u.id))
        : unions;
      const activePersonSet = new Set(activePersons.map((p) => p.id));
      const activeUnionSet = new Set(activeUnions.map((u) => u.id));
      const activeChildren = unionChildren.filter(
        (uc) => activeUnionSet.has(uc.unionId) && activePersonSet.has(uc.childId)
      );

      const layout = await computeFamilyLayout(
        {
          persons: activePersons,
          unions: activeUnions,
          unionChildren: activeChildren,
        },
        { compact }
      );
      if (cancelled) return;

      const flowNodes: Array<PersonFlowNode | UnionFlowNode> = [];

      for (const p of activePersons) {
        const pos = layout.positions.get(p.id);
        if (!pos) continue;
        flowNodes.push({
          id: p.id,
          type: 'person',
          position: { x: pos.x, y: pos.y },
          data: {
            person: p,
            kinshipLabel: kinshipLabelsById.get(p.id),
            isEgo: p.id === egoPersonId,
            isSelected: p.id === selectedPersonId,
            compact,
            hiddenBranchCount: focusSub?.hiddenCountsByPersonId.get(p.id) ?? 0,
            kinshipMode,
            isOnKinshipPath: kinshipHighlightPersonIds?.has(p.id) ?? false,
            onSelectPerson,
            onExpandBranch: handleExpandBranch,
            onOpenAddRelative,
          },
        });
      }

      for (const u of activeUnions) {
        const pos = layout.positions.get(u.id);
        if (!pos) continue;
        flowNodes.push({
          id: u.id,
          type: 'union',
          position: { x: pos.x, y: pos.y },
          draggable: false,
          selectable: false,
          data: {
            union: u,
            kinshipMode,
            isOnKinshipPath: kinshipHighlightUnionIds?.has(u.id) ?? false,
          },
        });
      }

      const flowEdges: SpatialFlowEdge[] = [];
      for (const u of activeUnions) {
        const uOnPath = kinshipHighlightUnionIds?.has(u.id) ?? false;
        for (const pid of u.partnerIds) {
          if (!activePersonSet.has(pid)) continue;
          const highlighted =
            kinshipMode && uOnPath && (kinshipHighlightPersonIds?.has(pid) ?? false);
          flowEdges.push({
            id: `edge_${pid}_${u.id}`,
            source: pid,
            target: u.id,
            type: 'spatial',
            data: {
              dashed: u.type === 'divorced',
              highlighted,
              dimmed: kinshipMode && !highlighted,
            },
          });
        }
      }

      for (const uc of activeChildren) {
        const uOnPath = kinshipHighlightUnionIds?.has(uc.unionId) ?? false;
        const cOnPath = kinshipHighlightPersonIds?.has(uc.childId) ?? false;
        const highlighted = kinshipMode && uOnPath && cOnPath;
        flowEdges.push({
          id: `edge_${uc.unionId}_${uc.childId}`,
          source: uc.unionId,
          target: uc.childId,
          type: 'spatial',
          data: {
            dashed: uc.pedigree !== 'biological',
            highlighted,
            dimmed: kinshipMode && !highlighted,
          },
        });
      }

      setNodes(flowNodes);
      setEdges(flowEdges);
    }

    buildLayout();
    return () => {
      cancelled = true;
    };
  }, [
    fullGraph,
    persons,
    unions,
    unionChildren,
    viewMode,
    focusPersonId,
    expandedPersonIds,
    compact,
    egoPersonId,
    selectedPersonId,
    kinshipLabelsById,
    kinshipMode,
    kinshipHighlightPersonIds,
    kinshipHighlightUnionIds,
    onSelectPerson,
    onOpenAddRelative,
  ]);

  // Smooth camera jump when searching or selecting a focus target
  useEffect(() => {
    if (!cameraFocusTargetId) return;
    const node = nodes.find((n) => n.id === cameraFocusTargetId);
    if (node) {
      setCenter(node.position.x + 114, node.position.y + 57, {
        zoom: 1,
        duration: 550,
      });
    }
  }, [cameraFocusTargetId, nodes, setCenter]);

  useEffect(() => {
    if (nodes.length > 0 && !cameraFocusTargetId) {
      const timer = setTimeout(() => {
        fitView({ padding: 0.22, duration: 450, maxZoom: 1.05 });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [viewMode, kinshipMode, persons.length, fitView, cameraFocusTargetId, nodes.length]);

  return (
    <div className="h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onlyRenderVisibleElements
        minZoom={0.25}
        maxZoom={1.75}
        fitView
        panOnScroll
        zoomOnPinch
        onMoveEnd={(_evt, viewport) => setZoomLevel(viewport.zoom)}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={26}
          size={1.4}
          color="rgba(87, 84, 76, 0.18)"
        />
        <Controls
          showInteractive={false}
          position="bottom-left"
          className="!mb-20 md:!mb-5 !ml-3"
        />
      </ReactFlow>
    </div>
  );
}

export function FamilyTreeCanvas(props: FamilyTreeCanvasProps) {
  return (
    <ReactFlowProvider>
      <InnerFamilyTreeCanvas {...props} />
    </ReactFlowProvider>
  );
}
