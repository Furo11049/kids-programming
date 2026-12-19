import { ASSETS } from "../game-assets.js";
import { MONSTERS } from "../game-catalog.js";
import { PORTRAITS } from "../monster-portraits.js";

import { boardSizeOf, boardSizes, courseKey, readCourse, resizeCourse, workshopAreas, switchPairs, gateTiles, guardTiles } from "./course.js?v=33";
import { encodeStageCode, decodeStageCode } from "./stage-code.js?v=33";
import { ENEMY_BY_STAGE, ELEM_LABEL, elemOf, atkOf, hpOf } from "./monster-rules.js?v=11";
import { goalMarker } from "./goal.js?v=11";

import { menuViews, mountGameHeader } from "../game-header.js?v=12";
import { readMainWallet } from "../main-wallet.js?v=33";
import { applyRewards, readRewards } from "./rewards.js?v=33";
import { activeMonsterId, isActiveMonster } from "../roster-migration.js";
import { createMonsterTabs, monsterCategories } from "../monster-categories.js?v=25";

mountGameHeader("../", "create");
for (const [id, view] of Object.entries(menuViews)) {
  document.getElementById(id).addEventListener("click", () => {
    if (view === "create") return;
    location.assign(view === "game" ? "../" : "../?view=" + view);
  });
}
document.getElementById("settingsBtn").addEventListener("click", () => location.assign("../?view=settings"));

async function showWallet() {
  const wallet = readMainWallet();
  const rewards = await readRewards().catch(() => []);
  applyRewards(wallet, rewards);
  document.getElementById("starBank").lastChild.textContent = " " + wallet.stars;
}
window.addEventListener("pageshow", showWallet);
showWallet();

const tools = {
  start: { label: "スタート", symbol: "▶" },
  goal: { label: "ゴール", image: "gim-flag" },
  wall: { label: "かべ", image: "gim-stump" },
  star: { label: "ほし", image: "gim-star-gold" },
  warp: { label: "ワープ", image: "gim-warp" },
  pit: { label: "おとしあな", image: "gim-hole" },
  ice: { label: "すべる氷", symbol: "❄", hint: "氷に入ると、そのまま まっすぐ すべるよ。" },
  gate: { label: "一方通行", symbol: "→", hint: "矢印の向きをえらんで置こう。その向きから だけ通れるよ。" },
  switchPair: { label: "スイッチと扉", symbol: "◆", hint: "まずスイッチ、つぎに扉。おなじ印の扉が開くよ。" },
  bridge: { label: "くずれる橋", symbol: "▤", hint: "橋から１歩 出るとくずれるよ。わたる前に寄り道をすませよう。" },
  guard: { label: "ばんにん", symbol: "♜", hint: "空いた２×２の左上を押してね。きみが１歩進むごとに、ばんにんも１マス回るよ。" },
  erase: { label: "けす", symbol: "⌫" },
};
const markers = new Set(["start", "goal"]);
const paintTools = new Set(["wall", "pit", "ice", "erase"]);
const gimmickTools = new Set(["warp", "pit", "ice", "gate", "switchPair", "bridge", "guard"]);
const gateArrows = ["↑", "→", "↓", "←"];
const gateLabels = ["うえ", "みぎ", "した", "ひだり"];
const byId = id => document.getElementById(id);
const board = byId("board");
const themePicker = byId("theme");
const enemyToggle = byId("enemyToggle");
const enemyPanel = byId("enemyPanel");
const enemyOptions = byId("enemyOptions");
const enemyPortrait = byId("enemyPortrait");
const friendCode = byId("friendCode");
const ownCode = byId("ownCode");
const codeStatus = byId("codeStatus");
const courseHistory = [];
const cells = [];

let course = readCourse();
course.enemy = activeMonsterId(course.enemy || ENEMY_BY_STAGE[course.theme * 10]);
let chosenTool = "wall";
let pendingWarp = -1;
let pendingSwitch = -1;
let gateDirection = 1;
const lastTool = { basic: "wall", gimmick: "ice" };
let stroke = null;
let suppressPaintClick = false;

function image(asset) {
  const img = document.createElement("img");
  img.src = ASSETS[asset];
  img.alt = "";
  return img;
}

function createButton(parent, label, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", handler);
  parent.append(button);
  return button;
}

function announce(message, tone = "") {
  const status = byId("status");
  status.textContent = message;
  status.dataset.tone = tone;
}

function saveCourse() {
  try {
    localStorage.setItem(courseKey, JSON.stringify(course));
  } catch {
    // The course is still available in the current session.
  }
}

function applyTheme() {
  const area = workshopAreas[course.theme];
  document.body.style.setProperty("--arena-art", 'url("' + (area.art ?? ASSETS["board-" + area.board]) + '")');
  document.body.style.setProperty("--area-2", area.c2);
  document.body.dataset.area = course.theme;
  themePicker.value = course.theme;
}

for (const [index, area] of workshopAreas.entries()) {
  themePicker.append(new Option(area.name, index));
}
themePicker.addEventListener("change", () => {
  courseHistory.push(structuredClone(course));
  course.theme = Number(themePicker.value);
  updateCourse();
  announce("テーマを「" + workshopAreas[course.theme].name + "」にしたよ。");
});

function enemyStats(monster) {
  const stats = document.createElement("span");
  stats.className = "enemy-stats";
  const element = document.createElement("span");
  element.className = "enemy-element elem-" + elemOf(monster);
  element.textContent = ELEM_LABEL[elemOf(monster)];
  const attack = document.createElement("span");
  attack.textContent = "攻撃 " + atkOf(monster);
  const hp = document.createElement("span");
  hp.textContent = "HP " + hpOf(monster);
  const strength = document.createElement("span");
  strength.className = "enemy-strength";
  strength.append(attack, hp);
  stats.append(element, strength);
  return stats;
}

function setEnemyOptions(open) {
  enemyToggle.setAttribute("aria-expanded", String(open));
  enemyPanel.hidden = !open;
  if (open) {
    const [category] = Object.entries(monsterCategories).find(([, entry]) => entry.ids.has(course.enemy));
    selectEnemyCategory(category);
  }
}
enemyToggle.addEventListener("click", () => setEnemyOptions(enemyPanel.hidden));
byId("editor").addEventListener("keydown", event => {
  if (event.key !== "Escape" || enemyPanel.hidden) return;
  setEnemyOptions(false);
  enemyToggle.focus();
});
const enemyButtons = MONSTERS.filter(isActiveMonster).map(monster => {
  const { id, name } = monster;
  const button = createButton(enemyOptions, "", () => {
    setEnemyOptions(false);
    enemyToggle.focus();
    if (course.enemy === id) return;
    courseHistory.push(structuredClone(course));
    course.enemy = id;
    updateCourse();
    announce("てきを「" + name + "」にしたよ。");
  });
  button.dataset.enemy = id;
  const portrait = document.createElement("img");
  portrait.className = "enemy-icon";
  portrait.src = PORTRAITS[id];
  portrait.alt = "";
  portrait.loading = "lazy";
  const title = document.createElement("span");
  title.className = "enemy-option-name";
  title.textContent = name;
  button.append(portrait, title, enemyStats(monster));
  return button;
});
const selectEnemyCategory = createMonsterTabs(byId("enemyCategories"), category => {
  for (const button of enemyButtons) button.hidden = !monsterCategories[category].ids.has(button.dataset.enemy);
  enemyOptions.scrollTop = 0;
});

function showEnemyChoice() {
  byId("enemyName").textContent = MONSTERS.find(({ id }) => id === course.enemy).name;
  enemyButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.enemy === course.enemy)));
  enemyPortrait.src = PORTRAITS[course.enemy];
  enemyPortrait.hidden = false;
}

const sizeButtons = Object.values(boardSizes).map(size => {
  const { columns, rows, label } = size;
  return createButton(byId("boardSizes"), `${label} ${columns}×${rows}`, () => {
    if (stroke || boardSizeOf(course.cells) === size) return;
    const resized = resizeCourse(course, size);
    if (resized.clipped && !confirm("盤面を小さくすると、一部の道具が消えるよ。小さくする？")) return;
    courseHistory.push(course);
    course = resized.course;
    pendingWarp = pendingSwitch = -1;
    updateCourse();
    announce(`盤面を「${label}」にしたよ。`);
  });
});
function startArrow() {
  const arrow = document.createElement("span");
  arrow.className = "start-arrow";
  arrow.textContent = tools.start.symbol;
  arrow.setAttribute("aria-hidden", "true");
  return arrow;
}

function buildBoard() {
  const { columns, rows } = boardSizeOf(course.cells);
  board.style.setProperty("--columns", columns);
  board.style.setProperty("--rows", rows);
  board.setAttribute("aria-label", `${columns}列${rows}行のステージ`);
  board.replaceChildren();
  cells.length = 0;
  for (let index = 0; index < course.cells.length; index++) {
    const cell = createButton(board, "", event => {
      if (event.detail && suppressPaintClick) {
        suppressPaintClick = false;
        return;
      }
      editCell(index);
    });
    cell.className = "cell";
    cell.classList.toggle("alt", (index % columns + Math.floor(index / columns)) % 2 === 1);
    cell.dataset.index = index;
    cells.push(cell);
  }
}

const toolButtons = Object.entries(tools).map(([kind, { label, image: asset }]) => {
  const button = createButton(byId(gimmickTools.has(kind) ? "gimmickTools" : "tools"), label, () => selectTool(kind));
  button.className = "tool";
  button.dataset.tool = kind;
  button.setAttribute("aria-pressed", String(kind === chosenTool));
  const icon = document.createElement("span");
  icon.className = "tool-icon";
  icon.setAttribute("aria-hidden", "true");
  if (kind === "start") {
    icon.append(startArrow());
  } else if (asset) {
    icon.append(image(asset));
  } else if (kind === "switchPair") {
    icon.append(...switchPairs[0].map(tile => renderWorkshopMark(workshopMark(tile))));
  } else {
    const tile = kind === "gate" ? gateTiles[gateDirection] : kind === "guard" ? guardTiles[0] : kind;
    const mark = workshopMark(tile);
    if (mark) icon.append(renderWorkshopMark(mark));
    else icon.textContent = tools[kind].symbol;
  }
  button.prepend(icon);
  return button;
});

const toolTabs = { basic: byId("basicToolsTab"), gimmick: byId("gimmickToolsTab") };
for (const [group, tab] of Object.entries(toolTabs)) {
  tab.addEventListener("click", () => selectTool(lastTool[group]));
  tab.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? "basic" : event.key === "End" ? "gimmick" : group === "basic" ? "gimmick" : "basic";
    selectTool(lastTool[next]);
    toolTabs[next].focus();
  });
}

const directionButtons = gateArrows.map((arrow, index) => {
  const button = createButton(byId("gateDirections"), arrow, () => {
    gateDirection = index;
    byId("gimmickTools").querySelector('[data-tool="gate"] .puzzle-gate').textContent = arrow;
    directionButtons.forEach((control, position) => control.setAttribute("aria-pressed", String(position === index)));
    announce(arrow + " " + gateLabels[index] + "向きの 一方通行を置くマスを押してね。");
  });
  button.setAttribute("aria-label", gateLabels[index]);
  button.setAttribute("aria-pressed", String(index === gateDirection));
  return button;
});

function selectTool(kind) {
  pendingWarp = pendingSwitch = -1;
  chosenTool = kind;
  const group = gimmickTools.has(kind) ? "gimmick" : "basic";
  lastTool[group] = kind;
  for (const [key, tab] of Object.entries(toolTabs)) {
    const selected = key === group;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  byId("tools").hidden = group !== "basic";
  byId("gimmickToolsPanel").hidden = group !== "gimmick";
  byId("gateDirections").hidden = kind !== "gate";
  toolButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.tool === kind)));
  drawCourse();
  if (kind === "warp") announce("ワープの入り口を置くマスを押してね。");
  else if (kind === "erase") announce("けしたいマスを押すか、なぞってね。");
  else if (tools[kind].hint) announce(tools[kind].hint);
  else if (markers.has(kind)) announce(tools[kind].label + "を動かす先のマスを押してね。");
  else announce(tools[kind].label + (paintTools.has(kind) ? "を置くマスを押すか、なぞってね。" : "を置くマスを押してね。"));
}

function drawCourse() {
  const { columns } = boardSizeOf(course.cells);
  board.classList.toggle("paintable", paintTools.has(chosenTool));
  const wallArt = workshopAreas[course.theme].wallArt ?? ["stump", "rock", "coral", "rock", "rock"][course.theme];
  const enemy = MONSTERS.find(monster => monster.id === course.enemy);
  const nextSwitchPair = switchPairs.find(([floor]) => !course.cells.includes(floor));
  const pairIcon = byId("gimmickTools").querySelector('[data-tool="switchPair"] .tool-icon');
  pairIcon.replaceChildren(...(nextSwitchPair ?? switchPairs[0]).map(tile => renderWorkshopMark(workshopMark(tile))));
  course.cells.forEach((kind, index) => {
    const cell = cells[index];
    const pending = pendingWarp === index;
    const pair = course.warps.findIndex(endpoints => endpoints.includes(index));
    cell.replaceChildren();
    cell.classList.toggle("moveable-marker", markers.has(kind));
    cell.classList.toggle("selected-marker", markers.has(kind) && kind === chosenTool);
    const gadget = workshopMark(kind);
    const tileLabel = pendingSwitch === index ? "スイッチを配置中"
      : kind === "goal" ? "ゴール　てき " + enemy.name : gadget?.label ?? tools[kind]?.label ?? "空きマス";
    cell.setAttribute("aria-label",
      `${Math.floor(index / columns) + 1}行 ${index % columns + 1}列 ${pending ? "ワープを配置中" : tileLabel}`);
    if (kind === "start") {
      const marker = document.createElement("span");
      marker.className = "start-marker";
      marker.append(startArrow(), "スタート");
      cell.append(marker);
    } else if (kind === "goal") {
      const marker = goalMarker(enemy);
      marker.setAttribute("aria-hidden", "true");
      cell.append(marker);
    } else if (pendingSwitch === index || gadget) {
      const mark = pendingSwitch === index ? workshopMark(nextSwitchPair[0]) : gadget;
      cell.append(renderWorkshopMark(mark));
    } else if (pending || kind) {
      cell.append(image(pending ? tools.warp.image : kind === "wall" ? "gim-" + wallArt : tools[kind].image));
    }
    if (pair >= 0) {
      const marker = document.createElement("span");
      marker.className = "warp-number";
      marker.textContent = pair + 1;
      marker.setAttribute("aria-hidden", "true");
      cell.append(marker);
    }
    cell.classList.toggle("warp-pending", pending || pendingSwitch === index);
  });
}

function workshopMark(kind) {
  if (kind === "ice") return { className: "puzzle-marker puzzle-ice", symbol: "❄", label: "すべる氷" };
  if (kind === "bridge") return { className: "puzzle-marker puzzle-bridge", symbol: "▤", label: "くずれる橋" };
  const direction = gateTiles.indexOf(kind);
  if (direction !== -1) return { className: "puzzle-marker puzzle-gate", symbol: gateArrows[direction], label: gateLabels[direction] + "向きの 一方通行" };
  const group = switchPairs.findIndex(pair => pair.includes(kind));
  if (group !== -1) {
    const floor = kind.startsWith("switch");
    const symbol = group === 0 ? "◆" : "●";
    return { className: "temple-marker temple-" + (floor ? "switch" : "door"), group, symbol, label: symbol + (floor ? "のスイッチ" : "の扉") };
  }
  if (guardTiles.includes(kind)) {
    const start = kind === guardTiles[0];
    return { className: "puzzle-marker puzzle-guard" + (start ? " is-guard" : ""), symbol: start ? "♜" : "👣", label: start ? "ばんにん" : "ばんにんの道" };
  }
  return null;
}

function renderWorkshopMark(mark) {
  const icon = document.createElement("span");
  icon.className = mark.className;
  if (mark.group !== undefined) icon.dataset.templeGroup = mark.group;
  icon.textContent = mark.symbol;
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

function removeContents(index) {
  const pairIndex = course.warps.findIndex(pair => pair.includes(index));
  if (pairIndex >= 0) {
    const [pair] = course.warps.splice(pairIndex, 1);
    for (const endpoint of pair) course.cells[endpoint] = "";
  } else {
    const kind = course.cells[index];
    const linked = switchPairs.find(pair => pair.includes(kind)) ?? (guardTiles.includes(kind) ? guardTiles : []);
    for (const tile of linked) {
      const position = course.cells.indexOf(tile);
      if (position >= 0) course.cells[position] = "";
    }
    course.cells[index] = "";
  }
}

function placeSwitchPair(index) {
  if (index === pendingSwitch) {
    selectTool("switchPair");
    return;
  }
  const pair = switchPairs.find(([floor]) => !course.cells.includes(floor));
  if (!pair) {
    announce("スイッチと扉は２組まで。「けす」で１組ずつ消せるよ。", "warn");
    return;
  }
  if (course.cells[index]) {
    announce("何も置いていないマスをえらんでね。", "warn");
    return;
  }
  if (pendingSwitch < 0) {
    pendingSwitch = index;
    drawCourse();
    announce("つぎは、同じ印の扉を置くマスを押してね。");
    return;
  }
  courseHistory.push(structuredClone(course));
  course.cells[pendingSwitch] = pair[0];
  course.cells[index] = pair[1];
  pendingSwitch = -1;
  updateCourse();
  announce("スイッチと扉がつながったよ。");
}

function placeGuard(index) {
  const { columns, rows } = boardSizeOf(course.cells);
  const route = [index, index + 1, index + columns + 1, index + columns];
  if (course.cells.includes(guardTiles[0])) {
    announce("ばんにんは１体まで。「けす」で道ごと消せるよ。", "warn");
    return;
  }
  if (index % columns === columns - 1 || Math.floor(index / columns) >= rows - 1 ||
      route.some(cell => course.cells[cell] !== "")) {
    announce("何も置いていない２×２の左上を押してね。", "warn");
    return;
  }
  courseHistory.push(structuredClone(course));
  route.forEach((cell, step) => { course.cells[cell] = guardTiles[step]; });
  updateCourse();
  announce("ばんにんが 足あとを１マスずつ回るよ。");
}

function placeWarp(index) {
  if (pendingWarp === index) {
    pendingWarp = -1;
    drawCourse();
    announce("ワープの入り口を置くマスを押してね。");
    return;
  }
  if (course.cells[index] === "warp" || guardTiles.includes(course.cells[index]) ||
      switchPairs.some(pair => pair.includes(course.cells[index]))) {
    announce("別のマスをえらんでね。つながっている仕掛けは「けす」で一緒に消せるよ。", "warn");
    return;
  }
  if (pendingWarp < 0) {
    pendingWarp = index;
    drawCourse();
    announce("つぎは、ワープの出口を置くマスを押してね。");
    return;
  }
  courseHistory.push(structuredClone(course));
  course.cells[pendingWarp] = "warp";
  course.cells[index] = "warp";
  course.warps.push([pendingWarp, index]);
  pendingWarp = -1;
  updateCourse();
  announce("同じ番号のワープがつながったよ。");
}

function editCell(index) {
  const current = course.cells[index];
  if (markers.has(current)) {
    if (pendingSwitch >= 0) { announce("扉は、空いているマスに置こう。", "warn"); return; }
    if (pendingWarp >= 0) announce("ワープの出口は、スタートとゴール以外のマスをえらんでね。", "warn");
    else selectTool(current);
    return;
  }
  if (chosenTool === "warp") {
    placeWarp(index);
    return;
  }
  if (chosenTool === "switchPair") { placeSwitchPair(index); return; }
  if (chosenTool === "guard") { placeGuard(index); return; }
  if (markers.has(chosenTool)) {
    moveMarker(chosenTool, index);
    return;
  }
  if (chosenTool === "erase" && !current) return;
  const placedTile = chosenTool === "gate" ? gateTiles[gateDirection] : chosenTool;
  const removing = chosenTool === "erase" || current === placedTile;
  if (!removing && chosenTool === "star" && course.cells.filter(cell => cell === "star").length >= 3) {
    announce("星は３つまで。置いた星を消すと動かせるよ。", "warn");
    return;
  }
  courseHistory.push(structuredClone(course));
  removeContents(index);
  if (!removing) course.cells[index] = placedTile;
  updateCourse();
  announce(removing ? "マスを空けたよ。" : tools[chosenTool].label + "を置いたよ。");
}

function moveMarker(marker, to) {
  if (to < 0 || markers.has(course.cells[to])) return;
  if (guardTiles.includes(course.cells[to])) {
    announce("スタートとゴールは ばんにんの道に置けないよ。", "warn");
    return;
  }
  courseHistory.push(structuredClone(course));
  const from = course.cells.indexOf(marker);
  course.cells[from] = course.cells[to];
  course.cells[to] = marker;
  const pair = course.warps.find(endpoints => endpoints.includes(to));
  if (pair) pair[pair.indexOf(to)] = from;
  pendingWarp = pendingSwitch = -1;
  updateCourse();
  announce(tools[marker].label + "を動かしたよ。");
}

function paintCell(index) {
  if (stroke.visited.has(index)) return;
  stroke.visited.add(index);
  const current = course.cells[index];
  if (current === "start" || current === "goal") return;
  if (stroke.tool === "erase") {
    if (!current) return;
    removeContents(index);
  } else {
    if (current === stroke.tool || current === "star" || current === "warp" || workshopMark(current)) return;
    course.cells[index] = stroke.tool;
  }
  stroke.changes++;
}

board.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  suppressPaintClick = false;
  const cell = event.target.closest(".cell");
  if (!cell) return;
  const first = Number(cell.dataset.index);
  const marker = markers.has(course.cells[first]) ? course.cells[first] : null;
  if (!marker && !paintTools.has(chosenTool)) return;
  stroke = {
    id: event.pointerId,
    first,
    marker,
    target: -1,
    x: event.clientX,
    y: event.clientY,
    tool: chosenTool,
    visited: new Set(),
    changes: 0,
    before: structuredClone(course),
  };
});

board.addEventListener("touchmove", event => {
  if (stroke && event.touches.length === 1 && event.cancelable && suppressPaintClick) {
    event.preventDefault();
  }
}, { passive: false });

function hitIndex(x, y) {
  const cell = document.elementFromPoint(x, y)?.closest(".cell");
  return cell?.parentElement === board ? Number(cell.dataset.index) : -1;
}

document.addEventListener("pointermove", event => {
  if (!stroke || event.pointerId !== stroke.id) return;
  const dx = event.clientX - stroke.x;
  const dy = event.clientY - stroke.y;
  const distance = Math.hypot(dx, dy);
  if (!suppressPaintClick && distance < 8) return;

  if (stroke.marker) {
    suppressPaintClick = true;
    cells[stroke.first].classList.add("drag-origin");
    const target = hitIndex(event.clientX, event.clientY);
    if (stroke.target >= 0) cells[stroke.target].classList.remove("drag-target");
    stroke.target = target >= 0 && !markers.has(course.cells[target]) ? target : -1;
    if (stroke.target >= 0) cells[stroke.target].classList.add("drag-target");
    return;
  }

  const previousChanges = stroke.changes;
  if (!suppressPaintClick) {
    suppressPaintClick = true;
    paintCell(stroke.first);
  }
  // Sample the line so a quick swipe also reaches cells between pointer events.
  const steps = Math.ceil(distance / 10);
  for (let step = 1; step <= steps; step++) {
    const index = hitIndex(stroke.x + dx * step / steps, stroke.y + dy * step / steps);
    if (index >= 0) paintCell(index);
  }
  stroke.x = event.clientX;
  stroke.y = event.clientY;
  if (stroke.changes !== previousChanges) drawCourse();
});

function endStroke(event) {
  if (!stroke || event.pointerId !== stroke.id) return;
  if (stroke.marker) {
    cells[stroke.first].classList.remove("drag-origin");
    if (stroke.target >= 0) cells[stroke.target].classList.remove("drag-target");
    if (suppressPaintClick && event.type === "pointerup") {
      moveMarker(stroke.marker, hitIndex(event.clientX, event.clientY));
    }
  } else if (stroke.changes) {
    courseHistory.push(stroke.before);
    updateCourse();
    announce(stroke.tool === "erase" ? "なぞったマスを消したよ。" : tools[stroke.tool].label + "を置いたよ。");
  }
  stroke = null;
}
document.addEventListener("pointerup", endStroke);
document.addEventListener("pointercancel", endStroke);

function updateCourse() {
  if (cells.length !== course.cells.length) buildBoard();
  sizeButtons.forEach((button, index) => button.setAttribute("aria-pressed",
    String(Object.values(boardSizes)[index] === boardSizeOf(course.cells))));
  applyTheme();
  showEnemyChoice();
  drawCourse();
  saveCourse();
  showOwnCode();
  if (!friendCode.hasAttribute("aria-invalid")) codeStatus.textContent = "";
  byId("undoEdit").disabled = courseHistory.length === 0;
  byId("clearCourse").disabled = !course.cells.some(kind => kind && kind !== "start" && kind !== "goal");
}

byId("tryCourse").addEventListener("click", () => {
  if (pendingWarp >= 0) {
    announce("ワープの出口を置くか、入り口をもう１回押して取り消してね。", "warn");
    return;
  }
  if (pendingSwitch >= 0) {
    announce("扉を置くか、スイッチをもう１回押して取り消してね。", "warn");
    return;
  }
  saveCourse();
  location.assign("../?workshop=trial");
});
function showOwnCode() {
  const code = encodeStageCode(course);
  const groups = code?.slice(3).match(/.{1,4}/g) ?? [];
  ownCode.textContent = code ? code.slice(0, 3) + groups.join(" ") : "";
}

byId("copyCode").addEventListener("click", async () => {
  if (pendingWarp >= 0) {
    codeStatus.textContent = "ワープの出口を置いてからコピーしてね。";
    return;
  }
  if (pendingSwitch >= 0) {
    codeStatus.textContent = "扉を置いてからコピーしてね。";
    return;
  }
  const code = encodeStageCode(course);
  if (!code) {
    codeStatus.textContent = "ステージコードをつくれなかったよ。";
    return;
  }
  try {
    await navigator.clipboard.writeText(code);
    codeStatus.textContent = "コピーしたよ。ともだちに つたえてね。";
  } catch {
    ownCode.focus();
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(ownCode);
    selection.removeAllRanges();
    selection.addRange(range);
    codeStatus.textContent = "このコードをコピーしてね。";
  }
});
friendCode.addEventListener("input", () => {
  friendCode.removeAttribute("aria-invalid");
  codeStatus.textContent = "";
});
byId("challengeForm").addEventListener("submit", event => {
  event.preventDefault();
  const code = friendCode.value.replace(/\s/g, "");
  if (!decodeStageCode(code)) {
    friendCode.setAttribute("aria-invalid", "true");
    codeStatus.textContent = code ? "コードを読み込めなかったよ。もう一度たしかめてね。" : "ともだちのコードをいれてね。";
    friendCode.focus();
    return;
  }
  location.assign("../?workshop=challenge#" + code);
});
byId("undoEdit").addEventListener("click", () => {
  if (stroke) return;
  pendingWarp = pendingSwitch = -1;
  course = courseHistory.pop();
  updateCourse();
  announce("ひとつ前の盤面にもどしたよ。");
});
byId("clearCourse").addEventListener("click", () => {
  courseHistory.push(structuredClone(course));
  pendingWarp = pendingSwitch = -1;
  course.cells = course.cells.map(kind => kind === "start" || kind === "goal" ? kind : "");
  course.warps = [];
  updateCourse();
  announce("置いたものを消したよ。スタートとゴールは動かせるよ。");
});

updateCourse();
announce("道具をえらんで置く。スタートとゴールはつかんで動かせるよ。");
if (new URLSearchParams(location.search).has("codeError")) {
  codeStatus.textContent = "コードを読み込めなかったよ。もう一度コピーしてね。";
  friendCode.focus();
  history.replaceState(null, "", location.pathname);
}
