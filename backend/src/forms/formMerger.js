function mergeValue(current, patch) {
  if (Array.isArray(current) || Array.isArray(patch)) {
    return Array.isArray(patch) ? patch : current || [];
  }
  if (current && patch && typeof current === 'object' && typeof patch === 'object') {
    return mergeFormData(current, patch);
  }
  return patch === undefined ? current : patch;
}

export function mergeFormData(current = {}, patch = {}) {
  const merged = { ...current };
  for (const [key, value] of Object.entries(patch || {})) {
    merged[key] = mergeValue(merged[key], value);
  }
  return merged;
}
