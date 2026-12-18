import { ASSETS } from "../game-assets.js";
import { elemOf } from "./monster-rules.js?v=11";

export function goalMarker(enemy) {
  const marker = document.createElement("span");
  marker.className = "enemy-goal elem-" + elemOf(enemy);
  marker.dataset.monster = enemy.id;
  marker.setAttribute("role", "img");
  marker.setAttribute("aria-label", "ゴール　てき " + enemy.name);
  const sprite = document.createElement("img");
  sprite.src = ASSETS["mon-" + enemy.id];
  sprite.alt = "";
  const label = document.createElement("span");
  label.textContent = "ゴール";
  marker.append(sprite, label);
  return marker;
}
