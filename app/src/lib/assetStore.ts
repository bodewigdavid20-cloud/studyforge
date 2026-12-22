// Inline-Asset-Cache für den mobilen Offline-Modus (eingebettete SVGs/Bilder aus Sync-Bundles)
let inlineAssets: Record<string, string> = {};

export function setInlineAssets(assets: Record<string, string> | undefined) {
  inlineAssets = assets ? { ...assets } : {};
}

export function resolveAssetUrl(moduleId: string, imagePath: string): string {
  const clean = imagePath.replace(/^\/+/, '');
  const key = `${moduleId}/${clean}`;
  if (inlineAssets[key]) {
    return inlineAssets[key];
  }
  return `/content-assets/${encodeURIComponent(moduleId)}/${clean}`;
}
