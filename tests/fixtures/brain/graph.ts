/**
 * Minimal world graph — spec §7, E3a scope: derive entities and edges from
 * records plus an optional workspace scan, answer neighbour queries, and stay
 * cycle-safe with hard caps. No visualisation in this phase.
 */

import type { BrainRecord } from '../../../src/brain/types';

export type EntityKind = 'project' | 'file' | 'module' | 'decision' | 'failure' | 'tool' | 'provider';

export type Relation =
  | 'decided-in'
  | 'caused-by'
  | 'fixed-by'
  | 'depends-on'
  | 'supersedes';

export interface GraphNode {
  id: string;
  kind: EntityKind;
  label: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  relation: Relation;
}

export interface WorkspaceScan {
  files?: string[];
  modules?: { name: string; files?: string[] }[];
  tools?: string[];
  providers?: string[];
}

export interface WorldGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** Set when a cap stopped the graph from describing everything it saw. */
  truncated: boolean;
}

export const MAX_NODES = 2000;
export const MAX_EDGES = 8000;

const fileId = (path: string) => `file:${path}`;
const moduleId = (name: string) => `module:${name}`;

export function buildGraph(records: BrainRecord[], scan: WorkspaceScan = {}): WorldGraph {
  const nodes = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];
  let truncated = false;

  const addNode = (id: string, kind: EntityKind, label: string) => {
    if (nodes.has(id)) return true;
    if (nodes.size >= MAX_NODES) {
      truncated = true;
      return false;
    }
    nodes.set(id, { id, kind, label });
    return true;
  };
  const addEdge = (from: string, to: string, relation: Relation) => {
    if (edges.length >= MAX_EDGES) {
      truncated = true;
      return;
    }
    if (from === to) return;
    if (edges.some((e) => e.from === from && e.to === to && e.relation === relation)) return;
    edges.push({ from, to, relation });
  };

  const projects = new Set(records.map((r) => r.workspace).filter((w) => w && w !== 'global'));
  for (const project of projects) addNode(project, 'project', project.split('/').pop() || project);

  for (const record of records) {
    if (record.status === 'retracted') continue;
    const isDecision = record.kind === 'decision';
    addNode(record.id, isDecision ? 'decision' : record.kind === 'failure' ? 'failure' : 'module', record.title);
    if (record.workspace && record.workspace !== 'global') {
      addEdge(record.id, record.workspace, isDecision ? 'decided-in' : 'depends-on');
    }
    if (record.scope.startsWith('file:')) {
      const path = record.scope.slice(5);
      addNode(fileId(path), 'file', path);
      addEdge(record.id, fileId(path), isDecision ? 'decided-in' : 'depends-on');
    } else if (record.scope.startsWith('module:')) {
      const name = record.scope.slice(7);
      addNode(moduleId(name), 'module', name);
      addEdge(record.id, moduleId(name), 'depends-on');
    }
    if (record.supersedes) {
      addNode(record.supersedes, isDecision ? 'decision' : 'failure', record.supersedes);
      addEdge(record.id, record.supersedes, 'supersedes');
    }
    if (record.kind === 'failure') {
      // A failure names the decision it belongs to, when known.
      if (record.source && record.source.startsWith('dec-')) {
        addNode(record.source, 'decision', record.source);
        addEdge(record.id, record.source, 'caused-by');
        addEdge(record.source, record.id, 'fixed-by');
      }
    }
  }

  for (const path of scan.files ?? []) {
    addNode(fileId(path), 'file', path);
    const module = path.includes('/') ? path.split('/')[0] : null;
    if (module) {
      addNode(moduleId(module), 'module', module);
      addEdge(fileId(path), moduleId(module), 'depends-on');
    }
  }
  for (const mod of scan.modules ?? []) {
    addNode(moduleId(mod.name), 'module', mod.name);
    for (const path of mod.files ?? []) {
      addNode(fileId(path), 'file', path);
      addEdge(moduleId(mod.name), fileId(path), 'depends-on');
    }
  }
  for (const tool of scan.tools ?? []) addNode(`tool:${tool}`, 'tool', tool);
  for (const provider of scan.providers ?? []) addNode(`provider:${provider}`, 'provider', provider);

  return {
    nodes: [...nodes.values()].sort((a, b) => a.id.localeCompare(b.id)),
    edges: edges.sort((a, b) =>
      a.from === b.from ? (a.to === b.to ? a.relation.localeCompare(b.relation) : a.to.localeCompare(b.to)) : a.from.localeCompare(b.from),
    ),
    truncated,
  };
}

export interface Neighbour {
  edge: GraphEdge;
  node: GraphNode | undefined;
  direction: 'out' | 'in';
}

/** Cycle-safe neighbour query. `depth` is capped so a huge graph cannot hang a UI. */
export function neighbours(
  graph: WorldGraph,
  id: string,
  opts: { relation?: Relation; depth?: number } = {},
): Neighbour[] {
  const depth = Math.min(opts.depth ?? 1, 3);
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const out: Neighbour[] = [];
  const seen = new Set<string>([`${id}|0`]);
  const queue: { id: string; level: number }[] = [{ id, level: 0 }];

  while (queue.length) {
    const current = queue.shift()!;
    if (current.level >= depth) continue;
    for (const edge of graph.edges) {
      if (opts.relation && edge.relation !== opts.relation) continue;
      let next: string | null = null;
      let direction: 'out' | 'in' = 'out';
      if (edge.from === current.id) next = edge.to;
      else if (edge.to === current.id) {
        next = edge.from;
        direction = 'in';
      }
      if (!next) continue;
      const key = `${next}|${current.level + 1}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ edge, node: byId.get(next), direction });
      queue.push({ id: next, level: current.level + 1 });
    }
  }
  return out;
}

/** Forget cascade: drop every edge that mentions the id, and the node itself. */
export function removeNode(graph: WorldGraph, id: string): WorldGraph {
  return {
    nodes: graph.nodes.filter((n) => n.id !== id),
    edges: graph.edges.filter((e) => e.from !== id && e.to !== id),
    truncated: graph.truncated,
  };
}
