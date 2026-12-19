import { ASSETS } from "../game-assets.js";
import { AREAS, MONSTERS } from "../game-catalog.js";
import { PORTRAITS } from "../monster-portraits.js";

import { boardSizeOf, boardSizes, courseKey, readCourse, resizeCourse } from "./course.js?v=11";
import { encodeStageCode, decodeStageCode } from "./stage-code.js?v=16";
import { ENEMY_BY_STAGE, ELEM_LABEL, elemOf, atkOf, hpOf } from "./monster-rules.js?v=11";
import { goalMarker } from "./goal.js?v=11";

import { menuViews, mountGameHeader } from "../game-header.js?v=12";
import { readMainWallet } from "../main-wallet.js?v=16";
import { applyRewards, readRewards } from "./rewards.js?v=16";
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
  erase: { label: "けす" },
};
const markers = new Set(["start", "goal"]);
const paintTools = new Set(["wall", "pit", "erase"]);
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
  const area = AREAS[course.theme];
  document.body.style.setProperty("--arena-art", 'url("' + ASSETS["board-" + area.board] + '")');
  document.body.style.setProperty("--area-2", area.c2);
  document.body.dataset.area = course.theme;
  themePicker.value = course.theme;
}

for (const [index, area] of AREAS.entries()) {
  themePicker.append(new Option(area.name, index));
}
themePicker.addEventListener("change", () => {
  courseHistory.push(structuredClone(course));
  course.theme = Number(themePicker.value);
  updateCourse();
  announce("テーマを「" + AREAS[course.theme].name + "」にしたよ。");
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
    pendingWarp = -1;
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
  const button = createButton(byId("tools"), label, () => selectTool(kind));
  button.className = "tool";
  button.dataset.tool = kind;
  button.setAttribute("aria-pressed", String(kind === chosenTool));
  if (kind === "start") {
    button.prepend(startArrow());
  } else if (asset) {
    button.prepend(image(asset));
  } else {
    const mark = document.createElement("span");
    mark.className = "eraser";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "⌫";
    button.prepend(mark);
  }
  return button;
});

function selectTool(kind) {
  pendingWarp = -1;
  chosenTool = kind;
  toolButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.tool === kind)));
  drawCourse();
  if (kind === "warp") announce("ワープの入り口を置くマスを押してね。");
  else if (kind === "erase") announce("けしたいマスを押すか、なぞってね。");
  else if (markers.has(kind)) announce(tools[kind].label + "を動かす先のマスを押してね。");
  else announce(tools[kind].label + (paintTools.has(kind) ? "を置くマスを押すか、なぞってね。" : "を置くマスを押してね。"));
}

function drawCourse() {
  const { columns } = boardSizeOf(course.cells);
  board.classList.toggle("paintable", paintTools.has(chosenTool));
  const wallArt = ["stump", "rock", "coral", "rock", "rock"][course.theme];
  const enemy = MONSTERS.find(monster => monster.id === course.enemy);
  course.cells.forEach((kind, index) => {
    const cell = cells[index];
    const pending = pendingWarp === index;
    const pair = course.warps.findIndex(endpoints => endpoints.includes(index));
    cell.replaceChildren();
    cell.classList.toggle("moveable-marker", markers.has(kind));
    cell.classList.toggle("selected-marker", markers.has(kind) && kind === chosenTool);
    const tileLabel = kind === "goal" ? "ゴール　てき " + enemy.name : tools[kind]?.label ?? "空きマス";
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
    cell.classList.toggle("warp-pending", pending);
  });
}

function removeContents(index) {
  const pairIndex = course.warps.findIndex(pair => pair.includes(index));
  if (pairIndex >= 0) {
    const [pair] = course.warps.splice(pairIndex, 1);
    for (const endpoint of pair) course.cells[endpoint] = "";
  } else {
    course.cells[index] = "";
  }
}

function placeWarp(index) {
  if (pendingWarp === index) {
    pendingWarp = -1;
    drawCourse();
    announce("ワープの入り口を置くマスを押してね。");
    return;
  }
  if (course.cells[index] === "warp") {
    announce("別のマスをえらんでね。置いたワープは「けす」で２つとも消せるよ。", "warn");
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
    if (pendingWarp >= 0) announce("ワープの出口は、スタートとゴール以外のマスをえらんでね。", "warn");
    else selectTool(current);
    return;
  }
  if (chosenTool === "warp") {
    placeWarp(index);
    return;
  }
  if (markers.has(chosenTool)) {
    moveMarker(chosenTool, index);
    return;
  }
  if (chosenTool === "erase" && !current) return;
  const removing = chosenTool === "erase" || current === chosenTool;
  if (!removing && chosenTool === "star" && course.cells.filter(cell => cell === "star").length >= 3) {
    announce("星は３つまで。置いた星を消すと動かせるよ。", "warn");
    return;
  }
  courseHistory.push(structuredClone(course));
  removeContents(index);
  if (!removing) course.cells[index] = chosenTool;
  updateCourse();
  announce(removing ? "マスを空けたよ。" : tools[chosenTool].label + "を置いたよ。");
}

function moveMarker(marker, to) {
  if (to < 0 || markers.has(course.cells[to])) return;
  courseHistory.push(structuredClone(course));
  const from = course.cells.indexOf(marker);
  course.cells[from] = course.cells[to];
  course.cells[to] = marker;
  const pair = course.warps.find(endpoints => endpoints.includes(to));
  if (pair) pair[pair.indexOf(to)] = from;
  pendingWarp = -1;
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
    if (current === stroke.tool || current === "star" || current === "warp") return;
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
  pendingWarp = -1;
  course = courseHistory.pop();
  updateCourse();
  announce("ひとつ前の盤面にもどしたよ。");
});
byId("clearCourse").addEventListener("click", () => {
  courseHistory.push(structuredClone(course));
  pendingWarp = -1;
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
