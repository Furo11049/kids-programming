import { stageCodePattern } from "./stage-code.js?v=16";

const emptyReward = { mask: 0, goal: false, win: false };
let database;

function openRewards() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("kids-programming-workshop", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("rewards", { keyPath: "code" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return database;
}

async function useRewards(mode, operation) {
  const db = await openRewards();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("rewards", mode);
    let result;
    transaction.oncomplete = () => resolve(result);
    transaction.onabort = () => reject(transaction.error);
    operation(transaction.objectStore("rewards"), value => { result = value; });
  });
}

export function readRewards() {
  return useRewards("readonly", (store, finish) => {
    const request = store.getAll();
    request.onsuccess = () => finish(request.result);
  });
}

export function awardRewards(code, earned, restored = emptyReward) {
  return useRewards("readwrite", (store, finish) => {
    const request = store.get(code);
    request.onsuccess = () => {
      const stored = request.result ?? emptyReward;
      const previous = {
        mask: stored.mask | restored.mask,
        goal: stored.goal || restored.goal,
        win: stored.win || restored.win,
      };
      const reward = {
        code,
        mask: previous.mask | (earned.mask ?? 0),
        goal: previous.goal || Boolean(earned.goal),
        win: previous.win || Boolean(earned.win),
      };
      const gained = rewardDifference(reward, previous);
      if (gained.board || gained.goal || gained.battle) store.put(reward);
      finish({ reward, gained });
    };
  });
}

function rewardDifference(reward, previous) {
  const mask = reward.mask & ~previous.mask;
  return {
    board: (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1),
    goal: Number(reward.goal && !previous.goal),
    battle: reward.win && !previous.win ? 2 : 0,
  };
}

// Each wallet snapshot carries the rewards already included in its balance.
export function applyRewards(wallet, rewards) {
  let added = 0;
  wallet.workshopRewards ??= {};
  for (const reward of rewards) {
    const previous = wallet.workshopRewards[reward.code] ?? emptyReward;
    const { board, goal, battle } = rewardDifference(reward, previous);
    added += board + goal + battle;
    wallet.workshopRewards[reward.code] = {
      mask: previous.mask | reward.mask,
      goal: previous.goal || reward.goal,
      win: previous.win || reward.win,
    };
  }
  wallet.stars += added;
  return added;
}

export function normalizeRewards(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([code, reward]) =>
    stageCodePattern.test(code) && reward &&
    Number.isInteger(reward.mask) && reward.mask >= 0 && reward.mask <= 7 &&
    typeof reward.goal === "boolean" && typeof reward.win === "boolean"
  ));
}
