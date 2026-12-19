import { MONSTERS, PROBLEMS } from "./game-catalog.js?v=31";

const fileFormat = "kids-programming-save";
const maximumFileSize = 128 * 1024;
const monsterIds = new Set(MONSTERS.map(monster => monster.id));
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isStage = value => isCount(value) && value < PROBLEMS.length;

export function saveFileBlob(snapshot) {
  return new Blob([JSON.stringify({ format: fileFormat, ...snapshot }, null, 2)], {
    type: "application/json"
  });
}

export async function readSaveFile(file) {
  if (!file || file.size > maximumFileSize) throw new Error("Invalid save file size");

  const snapshot = JSON.parse(await file.text());
  if (!isRecord(snapshot) || snapshot.format !== fileFormat || snapshot.v !== 1 ||
      !Array.isArray(snapshot.cleared) || !snapshot.cleared.every(isStage) ||
      !isRecord(snapshot.save)) {
    throw new Error("Invalid save file");
  }

  const { save } = snapshot;
  if (!isCount(save.stars) || !isCount(save.wins) ||
      !Array.isArray(save.owned) || !save.owned.length ||
      !save.owned.every(id => monsterIds.has(id)) || !save.owned.includes(save.selected) ||
      !isRecord(save.programs) ||
      !Object.entries(save.programs).every(([stage, commands]) =>
        /^[0-9]+$/.test(stage) && isStage(Number(stage)) &&
        Array.isArray(commands) && commands.length <= 30 &&
        commands.every(command => typeof command === "string" && /^(up|right|left|down)(:[23])?$/.test(command))
      )) {
    throw new Error("Invalid game progress");
  }

  if (![save.best, save.got, save.battleWon, save.goalGot, save.uses].every(isRecord) ||
      !Array.isArray(save.quick) || !save.quick.every(id => save.owned.includes(id)) ||
      typeof save.title !== "string" ||
      ![save.bgm, save.voice, save.sound].every(value => typeof value === "boolean") ||
      !Number.isInteger(save.speed) || save.speed < 1 || save.speed > 5 ||
      save.walletV !== 2 || save.battleStarV !== 2) {
    throw new Error("Invalid save settings");
  }

  const isStageMap = (map, validValue) => Object.entries(map).every(([stage, value]) =>
    /^[0-9]+$/.test(stage) && isStage(Number(stage)) && validValue(value)
  );
  if (!isStageMap(save.best, value => isCount(value) && value <= 3) ||
      !isStageMap(save.got, value => isCount(value) && value <= 7) ||
      !isStageMap(save.battleWon, value => typeof value === "boolean") ||
      !isStageMap(save.goalGot, value => typeof value === "boolean") ||
      !Object.entries(save.uses).every(([id, count]) => monsterIds.has(id) && isCount(count))) {
    throw new Error("Invalid stage or monster record");
  }

  return snapshot;
}
