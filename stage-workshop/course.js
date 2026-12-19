import { AREAS, MONSTERS } from "../game-catalog.js";
import { templeArea } from "../temple-stages.js";
import { trialAreas } from "../trial-chapters.js";

export const workshopAreas = [...AREAS, templeArea, ...trialAreas];

export const boardSizes = {
  normal: { columns: 5, rows: 4, label: "ふつう" },
  hard: { columns: 6, rows: 5, label: "むずかしい" },
};
export const courseKey = "kids-programming-stage-workshop-v1";
// The tile order is part of the stage code format.
export const legacyTiles = ["", "start", "goal", "wall", "star", "warp", "pit"];
export const switchPairs = [["switchA", "doorA"], ["switchB", "doorB"]];
export const guardTiles = ["guard0", "guard1", "guard2", "guard3"];
export const gateTiles = ["gateUp", "gateRight", "gateDown", "gateLeft"];
export const tiles = [...legacyTiles, "ice", "bridge", ...gateTiles, ...switchPairs.flat(), ...guardTiles];

function guardRoute(cells) {
  const size = boardSizeOf(cells);
  const start = cells.indexOf(guardTiles[0]);
  if (start < 0 || start % size.columns === size.columns - 1) return null;
  const route = [start, start + 1, start + size.columns + 1, start + size.columns];
  return route.every((index, step) => cells[index] === guardTiles[step]) ? route : null;
}

export function boardSizeOf(cells) {
  return Object.values(boardSizes).find(({ columns, rows }) => columns * rows === cells.length);
}

export function parseCourse(stored) {
  const value = Array.isArray(stored) ? { cells: stored, warps: [], theme: 0 } : stored;
  if (!value || !Array.isArray(value.cells) || !boardSizeOf(value.cells) ||
      !value.cells.every(cell => tiles.includes(cell)) ||
      value.cells.filter(cell => cell === "start").length !== 1 ||
      value.cells.filter(cell => cell === "goal").length !== 1 ||
      value.cells.filter(cell => cell === "star").length > 3 ||
      !Array.isArray(value.warps) || !value.warps.every(pair => Array.isArray(pair) && pair.length === 2) ||
      !Number.isInteger(value.theme) || !workshopAreas[value.theme]) return null;

  const endpoints = value.warps.flat();
  if (!endpoints.every(index => Number.isInteger(index) && value.cells[index] === "warp") ||
      new Set(endpoints).size !== endpoints.length ||
      value.cells.filter(cell => cell === "warp").length !== endpoints.length) return null;
  for (const [floorSwitch, door] of switchPairs) {
    const switches = value.cells.filter(tile => tile === floorSwitch).length;
    if (switches > 1 || switches !== value.cells.filter(tile => tile === door).length) return null;
  }
  const guardCount = value.cells.filter(tile => guardTiles.includes(tile)).length;
  if (guardCount && (guardCount !== guardTiles.length || !guardRoute(value.cells))) return null;
  return { ...value, enemy: MONSTERS.some(monster => monster.id === value.enemy) ? value.enemy : "" };
}

export function readCourse() {
  try {
    const course = parseCourse(JSON.parse(localStorage.getItem(courseKey)));
    if (course) return course;
  } catch {
    // A sample course is available when the saved draft cannot be read.
  }
  return {
    theme: 0,
    enemy: "",
    warps: [],
    cells: [
      "wall", "wall", "star", "goal", "",
      "wall", "", "star", "wall", "",
      "", "star", "wall", "wall", "",
      "start", "wall", "wall", "", "",
    ],
  };
}

export function resizeCourse(course, { columns, rows }) {
  const from = boardSizeOf(course.cells);
  const cells = Array(columns * rows).fill("");
  // The top-left corner stays anchored when rows or columns are added or removed.
  const remap = course.cells.map((_, index) => {
    const col = index % from.columns;
    const row = Math.floor(index / from.columns);
    return col < columns && row < rows ? row * columns + col : -1;
  });
  let clipped = false;
  course.cells.forEach((tile, index) => {
    if (tile === "warp") return;
    if (remap[index] >= 0) cells[remap[index]] = tile;
    else if (tile && tile !== "start" && tile !== "goal") clipped = true;
  });

  const warps = [];
  for (const pair of course.warps) {
    const [entry, exit] = pair.map(index => remap[index]);
    if (entry < 0 || exit < 0) {
      clipped = true;
      continue;
    }
    cells[entry] = cells[exit] = "warp";
    warps.push([entry, exit]);
  }

  for (const marker of ["start", "goal"]) {
    if (cells.includes(marker)) continue;
    const original = course.cells.indexOf(marker);
    const col = original % from.columns;
    const row = Math.floor(original / from.columns);
    const distance = index => Math.abs(col - index % columns) + Math.abs(row - Math.floor(index / columns));
    // Prefer an empty cell, then the closest cell whose contents can be replaced.
    const candidates = cells.map((tile, index) => ({ tile, index }))
      .filter(({ tile }) => tile !== "start" && tile !== "goal");
    const nearest = candidates.sort((a, b) => Number(Boolean(a.tile)) - Number(Boolean(b.tile))
      || distance(a.index) - distance(b.index))[0];
    if (nearest.tile) clipped = true;
    if (nearest.tile === "warp") {
      const pair = warps.findIndex(endpoints => endpoints.includes(nearest.index));
      for (const endpoint of warps.splice(pair, 1)[0]) cells[endpoint] = "";
    }
    cells[nearest.index] = marker;
  }
  for (const pair of switchPairs) {
    if (pair.filter(tile => cells.includes(tile)).length !== 1) continue;
    clipped = true;
    for (const tile of pair) {
      const index = cells.indexOf(tile);
      if (index >= 0) cells[index] = "";
    }
  }
  if (cells.some(tile => guardTiles.includes(tile)) && !guardRoute(cells)) {
    clipped = true;
    for (const [index, tile] of cells.entries()) {
      if (guardTiles.includes(tile)) cells[index] = "";
    }
  }
  return { course: { ...course, cells, warps }, clipped };
}

export function toGameStage(course) {
  const { columns, rows } = boardSizeOf(course.cells);
  const coordinates = index => [Math.floor(index / columns), index % columns];
  const positions = tile => course.cells.flatMap((cell, index) => cell === tile ? [coordinates(index)] : []);
  const extras = {};
  const pits = positions("pit");
  if (pits.length) extras.pits = pits;
  if (course.warps.length) extras.warp = course.warps.map(pair => pair.flatMap(coordinates));
  const withNewTools = course.cells.some(tile => !legacyTiles.includes(tile));
  const glyphs = { wall: "#", pit: "!", warp: "W", ice: "~", bridge: "=" };
  gateTiles.forEach((tile, index) => { glyphs[tile] = "^>v<"[index]; });
  guardTiles.forEach((tile, index) => { glyphs[tile] = String(index); });
  switchPairs.forEach(([floorSwitch, door], group) => {
    const [position] = positions(floorSwitch);
    if (!position) return;
    const [row, col] = position;
    const [[doorRow, doorCol]] = positions(door);
    (extras.switches ??= []).push({ row, col, group });
    (extras.doors ??= []).push({ row: doorRow, col: doorCol, group });
    glyphs[floorSwitch] = "AB"[group];
    glyphs[door] = "ab"[group];
  });
  const puzzle = withNewTools ? Array.from({ length: rows }, (_, row) =>
    course.cells.slice(row * columns, (row + 1) * columns).map(tile => glyphs[tile] ?? ".").join("")) : null;
  const guard = guardRoute(course.cells)?.map(coordinates) ?? [];
  return {
    index: course.theme * 10,
    enemy: course.enemy,
    problem: {
      cols: columns,
      rows,
      start: positions("start")[0],
      goal: positions("goal")[0],
      walls: positions("wall"),
      ...(puzzle ? {
        puzzle, guard, extras,
        bridges: course.cells.flatMap((tile, index) => tile === "bridge" ? [index] : []),
      } : {}),
    },
    stars: positions("star"),
    extras,
  };
}
