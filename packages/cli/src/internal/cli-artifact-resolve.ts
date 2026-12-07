import {
  ManifestGraph,
  existsValidated,
  getDbtToolsDbtTargetFromEnv,
  loadManifest,
  loadRunResults,
  validateNoControlChars,
  validateSafePath,
  type DbtArtifactBundleRequirements,
  resolveDbtToolsArtifactBundlePaths,
  type ArtifactPaths,
} from '@dbt-tools/core';

const MISSING_TARGET_MSG =
  'Pass --dbt-target <path|s3://bucket/prefix|gs://bucket/prefix> or set DBT_TOOLS_DBT_TARGET in the environment.';

export type ArtifactRootCliOptions = {
  dbtTarget?: string;
};

/**
 * Effective `--dbt-target`: explicit flag wins, then `DBT_TOOLS_DBT_TARGET`.
 */
export function resolveEffectiveDbtTarget(flag?: string): string {
  const fromFlag = flag?.trim();
  if (fromFlag != null && fromFlag !== '') {
    return fromFlag;
  }
  const fromEnv = getDbtToolsDbtTargetFromEnv()?.trim();
  if (fromEnv != null && fromEnv !== '') {
    return fromEnv;
  }
  throw new Error(`dbt artifact target is required. ${MISSING_TARGET_MSG}`);
}

/**
 * Resolve manifest / run_results / optional catalog + sources from `--dbt-target`.
 */
export async function resolveCliArtifactPaths(
  roots: ArtifactRootCliOptions,
  requirements?: DbtArtifactBundleRequirements,
): Promise<ArtifactPaths> {
  const raw = resolveEffectiveDbtTarget(roots.dbtTarget);
  return resolveDbtToolsArtifactBundlePaths({
    dbtTargetRaw: raw,
    requirements,
  });
}

/** Manifest graph for intent commands that take a resource argument (explain, impact, diagnose). */
export async function loadIntentManifestGraph(
  resourceInput: string,
  roots: ArtifactRootCliOptions,
): Promise<ManifestGraph> {
  validateNoControlChars(resourceInput);
  const paths = await resolveCliArtifactPaths(roots, { manifest: true, runResults: false });
  validateSafePath(paths.manifest);
  return new ManifestGraph(loadManifest(paths.manifest));
}

/** run_results plus the manifest graph when a manifest sits beside it (reporting commands). */
export async function loadRunArtifactsWithOptionalGraph(roots: ArtifactRootCliOptions): Promise<{
  runResultsPath: string;
  runResults: ReturnType<typeof loadRunResults>;
  graph: ManifestGraph | undefined;
  adapterType: string | null | undefined;
}> {
  const paths = await resolveCliArtifactPaths(roots, { manifest: false, runResults: true });
  validateSafePath(paths.runResults);
  const hasManifest = existsValidated(paths.manifest);
  if (hasManifest) {
    validateSafePath(paths.manifest);
  }

  const runResults = loadRunResults(paths.runResults);
  if (!hasManifest) {
    return {
      runResultsPath: paths.runResults,
      runResults,
      graph: undefined,
      adapterType: undefined,
    };
  }
  const manifest = loadManifest(paths.manifest);
  return {
    runResultsPath: paths.runResults,
    runResults,
    graph: new ManifestGraph(manifest),
    adapterType: manifest.metadata?.adapter_type ?? null,
  };
}
