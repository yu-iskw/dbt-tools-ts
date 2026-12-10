import { createHash } from 'node:crypto';

import { parseManifest, type Model, type WritableManifest } from 'dbt-artifacts-parser/manifest';
import * as fc from 'fast-check';
import { expect, it } from 'vitest';

import { ManifestGraph } from './graph';

type Direction = 'downstream' | 'upstream';
type History = {
  // Bit p of row c represents model p -> model c, but only when p < c.
  parentMasks: number[];
  focus: number;
  direction: Direction;
  maxDepth: number | undefined;
};
type Edge = readonly [dependency: string, dependent: string];
type Entry = { nodeId: string; depth: number };
type Traversal = {
  plain: Entry[];
  withParents: Array<Entry & { parentId: string }>;
};

const modelIdPrefix = 'model.pilot.';
const modelName = (index: number) => `model_${index}`;
const modelId = (index: number) => `${modelIdPrefix}${modelName(index)}`;
const focusId = ({ focus, parentMasks }: History) =>
  modelId(focus < 0 ? focus : focus % parentMasks.length);

function edgesFor({ parentMasks }: History): Edge[] {
  const edges: Edge[] = [];
  for (const [child, mask] of parentMasks.entries()) {
    for (let parent = 0; parent < child; parent++) {
      if ((mask & (1 << parent)) !== 0) edges.push([modelId(parent), modelId(child)]);
    }
  }
  return edges;
}

function makeModel(index: number, parents: string[]): Model {
  const name = modelName(index);
  const path = `${name}.sql`;
  const refs = parents.map((id) => ({ name: id.slice(modelIdPrefix.length) }));
  const relations = refs.map((ref, i) => `{{ ref('${ref.name}') }} as parent_${i}`);
  const rawCode = `select 1 as id${relations.length ? ` from ${relations.join(' cross join ')}` : ''}`;
  return {
    name,
    resource_type: 'model',
    unique_id: modelId(index),
    package_name: 'pilot',
    fqn: ['pilot', name],
    path,
    original_file_path: `models/${path}`,
    alias: name,
    database: 'pilot',
    schema: 'main',
    relation_name: `"pilot"."main"."${name}"`,
    checksum: { name: 'sha256', checksum: createHash('sha256').update(rawCode).digest('hex') },
    config: { enabled: true, materialized: 'view' },
    raw_code: rawCode,
    language: 'sql',
    refs,
    depends_on: { nodes: parents, macros: [] },
  };
}

function manifestFor(history: History): WritableManifest {
  const edges = edgesFor(history);
  const rows = history.parentMasks.map((_, index) => {
    const id = modelId(index);
    const parents = edges.filter(([, child]) => child === id).map(([parent]) => parent);
    const children = edges.filter(([parent]) => parent === id).map(([, child]) => child);
    return { id, model: makeModel(index, parents), parents, children };
  });
  return {
    metadata: {
      dbt_schema_version: 'https://schemas.getdbt.com/dbt/manifest/v12.json',
      dbt_version: '1.10.13',
      project_name: 'pilot',
      adapter_type: 'duckdb',
    },
    nodes: Object.fromEntries(rows.map(({ id, model }) => [id, model])),
    parent_map: Object.fromEntries(rows.map(({ id, parents }) => [id, parents])),
    child_map: Object.fromEntries(rows.map(({ id, children }) => [id, children])),
    sources: {},
    macros: {},
    docs: {},
    exposures: {},
    metrics: {},
    groups: {},
    selectors: {},
    disabled: {},
    group_map: {},
    saved_queries: {},
    semantic_models: {},
    unit_tests: {},
  };
}

function expectedTraversal(history: History) {
  const root = focusId(history);
  const edges = edgesFor(history).map(
    ([dependency, dependent]): Edge =>
      history.direction === 'downstream' ? [dependency, dependent] : [dependent, dependency],
  );
  const distances = new Map([[root, 0]]);
  // Relax every edge up to |V| - 1 times. This does not share the production BFS.
  for (let pass = 1; pass < history.parentMasks.length; pass++) {
    for (const [from, to] of edges) {
      const depth = (distances.get(from) ?? Infinity) + 1;
      if (depth < (distances.get(to) ?? Infinity)) distances.set(to, depth);
    }
  }
  const withinCap = new Map(
    [...distances].filter(([id, depth]) => id !== root && depth <= (history.maxDepth ?? Infinity)),
  );
  return { distances, edges, withinCap };
}

function observeTraversal(history: History): Traversal {
  const manifest = parseManifest({ ...manifestFor(history) });
  const graph = new ManifestGraph(manifest);
  const id = focusId(history);
  return history.direction === 'downstream'
    ? {
        plain: graph.getDownstream(id, history.maxDepth),
        withParents: graph.getDownstreamWithParents(id, history.maxDepth),
      }
    : {
        plain: graph.getUpstream(id, history.maxDepth),
        withParents: graph.getUpstreamWithParents(id, history.maxDepth),
      };
}

function entryViolation(expected: Map<string, number>, entries: Entry[]): string | undefined {
  if (!Array.isArray(entries)) return 'expected a traversal list';
  const ids = new Set(entries.map(({ nodeId }) => nodeId));
  if (ids.size !== entries.length) return 'duplicate ID';
  for (const { nodeId, depth } of entries) {
    const distance = expected.get(nodeId);
    if (distance === undefined) return `unexpected ${nodeId}`;
    if (depth !== distance) return `${nodeId} depth ${depth}, expected ${distance}`;
  }
  for (const id of expected.keys()) {
    if (!ids.has(id)) return `missing ${id}`;
  }
}

function traversalViolation(
  expected: ReturnType<typeof expectedTraversal>,
  actual: Traversal,
): string | undefined {
  const plain = entryViolation(expected.withinCap, actual.plain);
  if (plain) return `plain: ${plain}`;
  if (actual.plain.some((entry) => 'parentId' in entry)) return 'plain: unexpected parentId';
  const withParents = entryViolation(expected.withinCap, actual.withParents);
  if (withParents) return `withParents: ${withParents}`;
  for (const { nodeId, depth, parentId } of actual.withParents) {
    const edgeExists = expected.edges.some(([from, to]) => from === parentId && to === nodeId);
    if (!edgeExists || expected.distances.get(parentId) !== depth - 1) {
      return `withParents: ${parentId} is not a shortest-path predecessor of ${nodeId}`;
    }
  }
}

const shortcut: History = {
  parentMasks: [0, 1, 3, 0],
  focus: 0,
  direction: 'downstream',
  maxDepth: undefined,
};

const cappedChain: History = {
  ...shortcut,
  parentMasks: [0, 1, 2, 4],
  maxDepth: 2,
};

const midChain: History = {
  ...cappedChain,
  focus: 1,
};

const fixedHistories = {
  shortcut,
  'capped chain': cappedChain,
  'mid-chain': midChain,
  'upstream diamond': {
    parentMasks: [0, 1, 1, 6],
    focus: 3,
    direction: 'upstream',
    maxDepth: undefined,
  },
  'upstream cap': { ...cappedChain, focus: 3, direction: 'upstream' },
  'unknown focus': { ...shortcut, focus: -1 },
  'isolated focus': { ...shortcut, focus: 3 },
} satisfies Record<string, History>;

const historyArbitrary: fc.Arbitrary<History> = fc.record({
  parentMasks: fc.oneof(
    fc.array(fc.nat(63), { minLength: 1, maxLength: 7 }),
    // Dense DAGs often have shortcuts that make a depth cap irrelevant.
    fc
      .integer({ min: 3, max: 7 })
      .map((length) => Array.from({ length }, (_, index) => (index === 0 ? 0 : 1 << (index - 1)))),
  ),
  focus: fc.integer({ min: -1, max: 6 }),
  direction: fc.constantFrom<Direction>('upstream', 'downstream'),
  maxDepth: fc.oneof(fc.constant(undefined), fc.constant(1), fc.integer({ min: 2, max: 7 })),
});

const seed = 12026;
const runs = 96;

const calibrations = [
  {
    name: 'drop a transitive result',
    history: cappedChain,
    difference: 'missing model.pilot.model_2',
    corrupt: (actual: Traversal) => ({
      ...actual,
      plain: actual.plain.filter(({ depth }) => depth === 1),
    }),
  },
  {
    name: 'return the opposite direction',
    history: midChain,
    difference: 'unexpected model.pilot.model_0',
    corrupt: () => observeTraversal({ ...midChain, direction: 'upstream' }),
  },
  {
    name: 'duplicate a result',
    history: shortcut,
    difference: 'duplicate ID',
    corrupt: (actual: Traversal) => ({
      ...actual,
      withParents: [...actual.withParents, ...actual.withParents.slice(0, 1)],
    }),
  },
  {
    name: 'prefer a longer path',
    history: shortcut,
    difference: 'depth 2, expected 1',
    corrupt: (actual: Traversal) => ({
      ...actual,
      plain: actual.plain.map((row) => (row.nodeId === modelId(2) ? { ...row, depth: 2 } : row)),
    }),
  },
  {
    name: 'use a real edge off the shortest path',
    history: shortcut,
    difference: 'not a shortest-path predecessor',
    corrupt: (actual: Traversal) => ({
      ...actual,
      withParents: actual.withParents.map((row) =>
        row.nodeId === modelId(2) ? { ...row, parentId: modelId(1) } : row,
      ),
    }),
  },
] as const;

it('keeps the shorter path when a model is also reachable through another model', () => {
  const actual = observeTraversal(shortcut);
  expect(actual.plain).toHaveLength(2);
  expect(actual.plain).toContainEqual({ nodeId: modelId(2), depth: 1 });
});

it('returns both immediate parents of the diamond tip', () => {
  const { plain } = observeTraversal({ ...fixedHistories['upstream diamond'], maxDepth: 1 });
  expect(plain).toHaveLength(2);
  expect(plain).toContainEqual({ nodeId: modelId(1), depth: 1 });
  expect(plain).toContainEqual({ nodeId: modelId(2), depth: 1 });
});

it('returns each reachable node once at its shortest depth in the requested direction and cap', () => {
  fc.assert(
    fc.property(historyArbitrary, (history) => {
      expect(
        traversalViolation(expectedTraversal(history), observeTraversal(history)),
      ).toBeUndefined();
    }),
    { seed, numRuns: runs, examples: Object.values(fixedHistories).map((history) => [history]) },
  );
});

it.each(calibrations)(
  'rejects a traversal that would $name',
  ({ history, corrupt, difference }) => {
    const expected = expectedTraversal(history);
    const actual = observeTraversal(history);
    expect(traversalViolation(expected, actual)).toBeUndefined();
    expect(traversalViolation(expected, corrupt(actual))).toContain(difference);
  },
);
