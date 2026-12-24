export function initials(name: string): string {
  const parts = name
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
  return `${first}${last}`.toUpperCase();
}

export function humaniseAction(action: string): string {
  const [entity, verb] = action.split(".");
  const entityLabel = entity
    ? entity.replace(/_/g, " ").replace(/^\w/, (character) => character.toUpperCase())
    : action;
  if (!verb) return entityLabel;
  const verbLabel = verb.replace(/_/g, " ").replace(/^\w/, (character) => character.toUpperCase());
  return `${entityLabel} — ${verbLabel}`;
}
