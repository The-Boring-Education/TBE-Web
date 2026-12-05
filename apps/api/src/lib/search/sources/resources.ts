import {
  type ResourceManifestEntry,
  RESOURCES_SEARCH_MANIFEST,
} from "../generated/resourcesManifest";
import { toPlainExcerpt } from "../text";
import type { IndexedSearchEntry, SearchSource } from "../types";

export const toResourceEntry = (
  resource: ResourceManifestEntry,
): IndexedSearchEntry => ({
  id: `resource:${resource.slug}`,
  kind: "resource",
  title: resource.title,
  subtitle: toPlainExcerpt(resource.description),
  description: toPlainExcerpt(resource.description, 1000),
  app: "resources",
  path: `/resources/${encodeURIComponent(resource.slug)}`,
  isPremium: false,
  keywords: [...resource.keywords, ...resource.tags],
});

export const resourcesSource: SearchSource = {
  name: "resources",
  load: async () => RESOURCES_SEARCH_MANIFEST.map(toResourceEntry),
};
