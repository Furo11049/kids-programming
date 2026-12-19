import { extraMonsters } from "./extra-monsters.js";

import { isActiveMonster } from "./roster-migration.js";

export const monsterCategories = {
  creatures: {
    label: "いきもの",
    ids: new Set(["lion", "gorilla", "rhino", "hippo", "eagle", "elephant",
      "polarbear", "shark", "triceratops", "trex"]),
  },
  dragons: {
    label: "ドラゴン",
    ids: new Set(["peruda", "illuyankashu", "shin", "fernigesh", "vritra",
      "seiryu", "firedrake", "ouryu", "kuzuryu", "leviathan"]),
  },
  beasts: {
    label: "げんじゅう",
    ids: new Set(["phoenix", "cerberus"]),
  },
  fancy: {
    label: "ファンシー",
    ids: new Set(["mofumaru"]),
  },
  heroes: {
    label: "えいゆう",
    ids: new Set(),
  },
};

for (const { id, category } of extraMonsters.filter(isActiveMonster)) monsterCategories[category].ids.add(id);

export function createMonsterTabs(container, onSelect) {
  const buttons = Object.entries(monsterCategories).map(([category, { label }]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "monster-category";
    button.textContent = label;
    button.setAttribute("aria-pressed", String(category === "creatures"));
    button.dataset.category = category;
    button.addEventListener("click", () => selectCategory(category));
    container.append(button);
    return button;
  });
  function selectCategory(category) {
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.category === category));
    onSelect(category);
  }
  return selectCategory;
}
