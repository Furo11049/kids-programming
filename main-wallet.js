import { MONSTERS } from "./game-catalog.js";
import { normalizeRewards } from "./stage-workshop/rewards.js?v=16";

export const mainSaveKey = "puroguramingu-save-v2";

export function ownedPriceSum(owned) {
  const ids = Array.isArray(owned) ? owned : [];
  return MONSTERS.reduce((sum, monster) => sum + (ids.includes(monster.id) ? monster.price : 0), 0);
}

export function migrateWallet(save) {
  if (!save || save.walletV === 2) return save;
  const stars = Math.max(0, Math.floor(Number(save.stars) || 0));
  save.stars = Math.max(0, stars - ownedPriceSum(save.owned));
  save.walletV = 2;
  return save;
}

export function readMainWallet() {
  try {
    const saved = JSON.parse(localStorage.getItem(mainSaveKey));
    if (saved && typeof saved.stars === "number") {
      saved.workshopRewards = normalizeRewards(saved.workshopRewards);
      return migrateWallet(saved);
    }
  } catch {
    // A new wallet is shown if the browser cannot read the save.
  }
  return { stars: 0, workshopRewards: {} };
}
