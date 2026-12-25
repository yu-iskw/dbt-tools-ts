/** Web test files that call vi.mock. A shared worker would bind the first import of each mocked module. */
export const isolatedTestFiles = [
  'src/components/AnalysisWorkspace/timeline/gantt/GanttChart.test.tsx',
  'src/components/AnalysisWorkspace/timeline/gantt/GanttChartFrame.test.tsx',
  'src/components/AnalysisWorkspace/timeline/GanttLegend.test.tsx',
  'src/components/AnalysisWorkspace/timeline/TimelineView.test.tsx',
  'src/components/AnalysisWorkspace/views/AssetsView.test.tsx',
  'src/components/AnalysisWorkspace/views/inventory/InventoryView.test.tsx',
  'src/components/AnalysisWorkspace/views/runs/RunsView.test.tsx',
  'src/components/AppShell/AppWorkspaceChrome.test.tsx',
  'src/components/ArtifactLoadPanel.test.tsx',
  'src/hooks/use-analysis-page.test.tsx',
  'src/hooks/use-analysis-preload.test.tsx',
  'src/hooks/use-omnibox-results.async.test.tsx',
  'src/hooks/use-remote-artifact-poll.test.tsx',
  'src/hooks/use-resource-code.test.tsx',
  'src/server/serve.test.ts',
  'src/services/artifact-source-api.test.ts',
] as const;
