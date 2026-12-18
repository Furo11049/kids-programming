// The catalog retains these slots so earlier record and stage codes remain readable.
const replacements = new Map([
  ["croc", "eagle"], ["unicorn", "starbookbat"],
  ["cinderhorn", "leviathan"], ["glacierdrake", "kuzuryu"],
  ["obsidiandrake", "cerberus"], ["tempestrayu", "phoenix"],
]);

export function activeMonsterId(id) {
  return replacements.get(id) ?? id;
}

export function rosterIds(ids) {
  return [...new Set(ids.map(activeMonsterId))];
}

export function isActiveMonster({ id }) {
  return !replacements.has(id);
}
