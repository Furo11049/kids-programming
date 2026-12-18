import { readCourse, toGameStage } from "./course.js?v=11";
import { decodeStageCode, encodeStageCode } from "./stage-code.js?v=16";
import { ENEMY_BY_STAGE } from "./monster-rules.js?v=11";

export function getWorkshopMode() {
  const mode = new URLSearchParams(location.search).get("workshop");
  if (mode !== "trial" && mode !== "challenge") return null;
  const isChallenge = mode === "challenge";
  const course = isChallenge ? decodeStageCode(location.hash.slice(1)) : readCourse();
  if (!course) {
    location.replace("./stage-workshop/?codeError=1");
    return { invalid: true };
  }
  if (isChallenge) window.addEventListener("hashchange", () => location.reload());

  const stage = toGameStage(course);
  // Bidirectional warp endpoints and the order of pairs do not change the course.
  const code = isChallenge ? encodeStageCode({
    ...course,
    enemy: course.enemy || ENEMY_BY_STAGE[stage.index],
    warps: course.warps.map(pair => pair.slice().sort((a, b) => a - b))
      .sort(([first], [second]) => first - second),
  }) : null;
  const prefix = isChallenge ? "kids-workshop-challenge" : "kids-workshop-play";
  const snapshot = JSON.stringify(course);
  try {
    const key = prefix + "-course";
    const previous = JSON.parse(sessionStorage.getItem(key));
    if (previous?.snapshot !== snapshot) {
      const saveKey = prefix + "-save";
      if (isChallenge) sessionStorage.removeItem(saveKey);
      else {
        const save = JSON.parse(sessionStorage.getItem(saveKey));
        if (save) {
          const commands = save.programs?.[previous?.index] ?? [];
          save.programs = { [stage.index]: commands };
          Object.assign(save, { stars: 0, wins: 0, best: {}, got: {}, goalGot: {}, battleWon: {} });
          sessionStorage.setItem(saveKey, JSON.stringify(save));
        }
      }
      sessionStorage.removeItem(prefix + "-cleared");
      sessionStorage.removeItem(prefix + "-backup");
      sessionStorage.setItem(key, JSON.stringify({ snapshot, index: stage.index }));
    }
  } catch {
    // The course can still be played with an in-memory copy of its program.
  }
  return { stage, isChallenge, prefix, code };
}
