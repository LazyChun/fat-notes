export const COLLECTION_MEMBER_TYPES = [
  "app",
  "bespokePlugin",
  "skill",
  "func",
  "workFlow",
  "mcpTool",
  "mcpServer",
] as const;

export const COLLECTION_INSTALL_TYPES = [
  "collection",
  ...COLLECTION_MEMBER_TYPES,
];

export interface CollectionInstallResult {
  success?: boolean;
  complete?: boolean;
  installed?: number;
  failed?: number;
  results?: Array<{
    id?: string;
    name?: string;
    ok?: boolean;
    error?: string;
  }>;
}

export function describeCollectionInstall(
  text: (id: string, params?: Record<string, string>) => string,
  data: CollectionInstallResult | null | undefined,
): { level: "success" | "warning" | "error"; text: string } {
  const installed = Number(data?.installed || 0);
  const failed = Number(data?.failed || 0);
  const results = Array.isArray(data?.results) ? data.results : [];
  if (installed <= 0) {
    const first = results.find((item) => item && item.ok === false);
    return {
      level: "error",
      text:
        String(first?.error || "").trim() ||
        text("extensions.fatHub.collections.install.failed"),
    };
  }
  if (!data?.complete) {
    const names = results
      .filter((item) => item && item.ok === false)
      .map((item) => String(item.name || item.id || "").trim())
      .filter(Boolean)
      .join("、");
    return {
      level: "warning",
      text: text("extensions.fatHub.collections.install.partial", {
        installed: String(installed),
        failed: String(failed),
        names,
      }),
    };
  }
  return {
    level: "success",
    text: text("extensions.fatHub.collections.install.success", {
      count: String(installed),
    }),
  };
}
