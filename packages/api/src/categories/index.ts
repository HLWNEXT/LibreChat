import type { TCategoryConfig } from 'librechat-data-provider';

/**
 * Returns the configured category list when one is set, otherwise the built-in defaults.
 * A repeated `value` keeps its first entry, so a config typo cannot produce duplicate picker items.
 */
export function resolveCategories(
  defaults: readonly TCategoryConfig[],
  configured?: readonly TCategoryConfig[],
): TCategoryConfig[] {
  if (!configured || configured.length === 0) {
    return [...defaults];
  }
  const seen = new Set<string>();
  const result: TCategoryConfig[] = [];
  for (const category of configured) {
    if (seen.has(category.value)) {
      continue;
    }
    seen.add(category.value);
    result.push({ value: category.value, label: category.label });
  }
  return result;
}
