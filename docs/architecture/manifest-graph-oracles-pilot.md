# ManifestGraph Oracles pilot

The pilot asked whether TanStack Oracles improves confidence in `ManifestGraph` refactors. Keep the fast-check property in core. Keep the Oracles experiment replayable, but do not add Oracles to the workspace or make mutation testing a gate. Both runners found the same planted traversal fault. Oracles found a weakness in the test and made the remaining mutation gaps easier to inspect. The pilot confirmed no production defect within the tested contract.

## What the property promises

For model-only dbt DAGs with a positive integer or omitted depth cap:

- Upstream follows dependencies. Downstream follows dependents. Both return all and only reachable IDs within the cap. Neither returns the focus ID or any duplicate.
- Depth is the shortest directed distance in edges. With a cap of 1, only immediate neighbors appear. An unknown or isolated focus returns an empty list.
- Plain results omit `parentId`. Each `WithParents` entry names an adjacent predecessor one step closer to the focus on a shortest path. Any valid predecessor wins a tie. Array order and tie-breaking are not asserted.

The authority is the [core API table](../../packages/core/README.md#manifestgraph), the [traversal JSDoc](../../packages/core/src/analysis/manifest/graph.ts), the [existing graph tests](../../packages/core/src/analysis/manifest/graph.test.ts), and the [positive-integer dependency query contract](../../packages/core/src/contracts/dependency-query-input.ts). The [property](../../packages/core/src/analysis/manifest/graph-traversal.test.ts) generates DAGs with up to seven models. It builds consistent `refs`, `depends_on`, `parent_map`, and `child_map`, calls the artifact parser, then calls the four public graph methods. Its reference model uses edge relaxation, not the production BFS or Graphology. The 96 seed-12026 samples and seven fixed fixtures passed the [official dbt 1.10.13 v12 JSON Schema](https://github.com/dbt-labs/dbt-core/blob/v1.10.13/schemas/dbt/manifest/v12.json).

The first generator sample had no binding caps. Dense graphs can hide depth-limit faults because shortcuts keep every reachable node within the cap. The revised generator mixes arbitrary DAGs with chains and samples cap 1 directly. At the same seed, eight of 96 sampled histories clipped a reachable node, including two upstream histories. Fixed witnesses cover both directions regardless of the sample.

The fixture builder and reference model share the mask decoder. A separate diamond test names both immediate parents explicitly, so the suite catches a decoder that keeps only the first parent even when the model would agree.

The raw core API accepts `number`, although the query contract accepts positive integers only. On `model_0 → model_1 → model_2 → model_3`, caps `0` and `-1` returned `model_1` at depth 1. Cap `1.5` returned `model_1` and `model_2` at depths 1 and 2. On the smaller `model_0 → model_1` graph, `getDownstream(model_0, 0)` still returned `model_1` at depth 1. That conflicts with a literal reading of “depth limit,” but the raw API does not specify whether to reject, round, or return an empty list for these arguments. The property does not codify the observed behavior. Cycles, other resource types, inconsistent dependency metadata, catalog augmentation, subgraphs, and build order remain unchecked by this pilot.

Separate README drift surfaced during the API check. `getSummary()` returns `nodes_by_type`, not `node_counts_by_type`. The `DependencyService` table lists `getUpstreamBuildOrder` and `getDependencyTree`, but the first is a `ManifestGraph` method and the service calls a private `getDependenciesTree` through `getDependencies`. The pilot follows code and leaves these unrelated entries alone.

## Compatibility

Reviewed the official [adoption guide](https://github.com/TanStack/oracles/blob/ad0a086c07d276fa592d0264b3edf1b23e547c13/packages/oracles/docs/guides/adopt-oracles.md), [gap check and replay reference](https://github.com/TanStack/oracles/blob/ad0a086c07d276fa592d0264b3edf1b23e547c13/packages/oracles/docs/reference/gap-check-and-replay.md), and [oracles-explore skill](https://github.com/TanStack/oracles/blob/ad0a086c07d276fa592d0264b3edf1b23e547c13/packages/oracles/skills/oracles-explore/SKILL.md) pinned to the GitHub-verified [release source commit](https://github.com/TanStack/oracles/commit/ad0a086c07d276fa592d0264b3edf1b23e547c13) named in the [npm provenance](https://registry.npmjs.org/-/npm/v1/attestations/@tanstack%2foracles@0.0.5). The newer [upstream skill](https://github.com/TanStack/oracles/blob/2d4ec8ed98e6c252482203d5e8efd292786a730b/packages/oracles/skills/oracles-explore/SKILL.md) recommends `--gaps-of`. The released CLI does not have that flag. Use `--only` for targeted reruns on 0.0.5.

| Area                               | Result                                                                                                                                                                                                                                                                                         |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pnpm 11.0.5                        | Frozen install passed with `fast-check@4.11.0`. The seven-day policy rejected `@tanstack/oracles@0.0.5` with `ERR_PNPM_NO_MATURE_MATCHING_VERSION`. The experiment used an exact exception in a disposable worktree only.                                                                      |
| Node 24.22.1 and Vitest 5.0.5      | Both runners passed on the pinned Node version. Oracles resolved both peer dependencies. Existing unrelated peer warnings were unchanged.                                                                                                                                                      |
| TypeScript 6.0.3 and ESLint 10.3.0 | The preview's main export is ESM-only. The experiment used a `.test.mts` file and a focused typecheck. It passed under core's existing `Node16` settings and existing ESLint test rules. The workspace's unfiltered core test-source typecheck has pre-existing diagnostics outside the pilot. |
| Vitest and gap CLI                 | Normal test discovery needed the `.oracle.test.mts` suffix added in the experiment. `oracle-gaps` ran against core's package-local Vitest config. It refused a config path outside that package.                                                                                               |
| Package boundary                   | Both core tarballs had identical file lists and byte-identical `dist` contents. Neither contained the pilot or a new runtime dependency. Packed `package.json` listed the test packages only as dev dependencies. The delivered build and exports are unchanged.                               |

## What the mutation check found

Both runners rejected five deliberately wrong observations: a missing transitive dependency, reversed direction, a duplicate ID, a longer path, and an adjacent predecessor off the shortest path. The first automatic mutation run reported eight crashes when a mutant returned `undefined` instead of an array. The checker had dereferenced the result before returning a verdict. Adding the explicit list check converted all eight crashes into law violations without changing production.

The final cold run inspected one production file with four traversal methods declared as owners. It generated 524 mutants. Of the 70 owned mutants, 66 were killed on reproducible routes and four survived. It did not judge the other 454 mutants, which include constructor and edge-ingestion logic.

- `M330` and `M339` remove `includeParents: false`. Omission is also falsy, and the public wrappers still project the same output. There is no public behavior to assert for these changes.
- `M331` and `M340` set `includeParents: true` before the wrappers discard the predecessor. Output stays the same, but the tool counts extra work. The property does not pin an internal work count without a performance requirement.

The counts do not measure correctness of unowned code or prove the absence of other faults. The experiment does not validate multi-file mutation, complex resource types, or a workspace-wide CI workflow.

### Replay evidence

For off-by-one mutant `M158`, `depth < options.maxDepth` becomes `depth <= options.maxDepth`. On the fixed chain `[0, 1, 2, 4]` with downstream focus `0` and cap `2`, the mutant incorrectly returns `model_3` at depth 3. The retained suite fails on this fixed history with seed `12026` and path `1`.

In the generated-only comparison, fast-check (with `examples` temporarily removed) and Oracles (`-t 'fixed seed 12026: generated'`) both failed with seed `12026`, path `8:3:6:12`, and the same shrunk history. A parent-mask row's bit `p` represents an edge from model `p` to the row's model only when `p` precedes that row. Here the upstream path from `model_4` is `model_4 → model_2 → model_1 → model_0`. The mutant incorrectly includes `model_0` at depth 3. The final gap run also killed `M158` through the generated unit.

```json
{ "parentMasks": [0, 9, 10, 0, 20], "focus": 4, "direction": "upstream", "maxDepth": 2 }
```

Run the retained property from the repository root:

```sh
pnpm exec vitest run --project @dbt-tools/core graph-traversal.test.ts
```

To reproduce the Oracles experiment, apply the [snapshot patch](manifest-graph-oracles-pilot.patch) to the pilot's base commit on `main`. The patch contains the preview test, configuration, and locked development dependencies. It does not need the pilot branch's commits. Run from the repository root:

```sh
(
  set -e
  patch="$PWD/docs/architecture/manifest-graph-oracles-pilot.patch"
  revision=7d3d03a92a2287f90bc46d6cf47d53043d9861b0
  if ! git cat-file -e "$revision^{commit}" 2>/dev/null; then
    git fetch --depth 1 https://github.com/yu-iskw/dbt-tools-ts "$revision"
  fi
  replay=$(mktemp -d)
  git worktree add --detach "$replay" "$revision"
  cd "$replay"
  git apply "$patch"
  pnpm install --frozen-lockfile
  pnpm --filter @dbt-tools/core exec tsc --noEmit -p tsconfig.oracle-pilot.json
  pnpm exec eslint packages/core/src/analysis/manifest/graph-traversal.oracle.test.mts
  pnpm --filter @dbt-tools/core exec oracle-gaps --package . \
    --source src/analysis/manifest/graph.ts --config vitest.config.ts \
    --tsconfig tsconfig.oracle-pilot.json --contexts 2 --seed 12026 --no-store
)
```

Append `--only analysis/manifest/graph.ts:M158` to reproduce the automatic mutation. A successful CLI exit means the run completed, not that no gaps remain.

The snapshot runs Oracles without the retained fast-check test file. The original run included that file in the ordinary-test baseline. The Oracles-only replay reproduced the same 66 kills, four gaps, and 454 unowned mutants.

The original run used a disposable `minimumReleaseAgeExclude` entry so `pnpm add` could create the lockfile. The snapshot replays that lockfile with a frozen install. It does not change the workspace's release-age policy.

## Execution cost and recommendation

Five alternating single-file runs passed in each runner on the same VM. Vitest reported a median of 158 ms for fast-check (155–183 ms) and 182 ms for Oracles (180–204 ms). These are workflow costs, not a per-history benchmark. Oracles runs a second campaign and determinism checks in addition to the shared laws, fixed histories, and calibrations. Import and transform account for much of the single-file duration. The cold gap run took 12.0 s wall time. It reported 2.9 s of mutant evaluation.

Use the fast-check property for routine refactors. Revisit opt-in Oracles when a more complex behavior needs systematic mutation discovery or reproducible failure routing. This pilot earned the laws and the fixed witnesses. It did not earn a new required test framework or CI job.
