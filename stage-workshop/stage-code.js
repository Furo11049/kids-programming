import { extraMonsters } from "../extra-monsters.js";
import { boardSizeOf, boardSizes, parseCourse, tiles } from "./course.js?v=11";

const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
// Keep these slots stable if the game catalog is reordered or expanded.
const enemies = [
  "", "lion", "gorilla", "croc", "hippo", "eagle", "elephant", "polarbear", "shark",
  "triceratops", "unicorn", "trex", "phoenix", "cerberus", "seiryu", "firedrake",
  "ouryu", "rhino", "peruda", "illuyankashu", "shin", "fernigesh", "vritra",
  "kuzuryu", "leviathan", "mofumaru",
  ...extraMonsters.map(({ id }) => id),
];
const formats = new Map([
  ["M1", { size: boardSizes.normal, enemyDigits: 1 }],
  ["M2", { size: boardSizes.hard, enemyDigits: 1 }],
  ["M3", { size: boardSizes.normal, enemyDigits: 2 }],
  ["M4", { size: boardSizes.hard, enemyDigits: 2 }],
]);
export const stageCodePattern = /^M[1-4]-[0-9A-Za-z_-]{14,48}$/;

function checkDigits(payload) {
  let hash = 0;
  for (const character of payload) hash = (hash * 67 + character.charCodeAt(0)) % 4093;
  return alphabet[hash >> 6] + alphabet[hash & 63];
}

export function encodeStageCode(course) {
  const enemy = enemies.indexOf(course.enemy);
  if (!parseCourse(course) || enemy < 0 || course.theme >= 5) return null;
  const size = course.cells.length;
  const hard = boardSizeOf(course.cells) === boardSizes.hard;
  const extended = enemy >= alphabet.length;
  const prefix = "M" + (1 + Number(hard) + (extended ? 2 : 0));
  // One character stores two three-bit tile IDs. Warp endpoints follow in pairs.
  const enemyDigits = extended ? alphabet[enemy >> 6] + alphabet[enemy & 63] : alphabet[enemy];
  let payload = alphabet[course.theme] + enemyDigits;
  for (let index = 0; index < size; index += 2) {
    payload += alphabet[tiles.indexOf(course.cells[index]) * 8 + tiles.indexOf(course.cells[index + 1])];
  }
  for (const [entry, exit] of course.warps) payload += alphabet[entry] + alphabet[exit];
  return prefix + "-" + payload + checkDigits(extended ? prefix + payload : payload);
}

export function decodeStageCode(text) {
  const code = text.trim();
  if (!stageCodePattern.test(code)) return null;
  const prefix = code.slice(0, 2);
  const { size: { columns, rows }, enemyDigits } = formats.get(prefix);
  const size = columns * rows;
  const boardStart = 1 + enemyDigits;
  const boardEnd = boardStart + size / 2;
  const payload = code.slice(3, -2);
  const endpointCount = payload.length - boardEnd;
  if (endpointCount < 0 || endpointCount > size - 2 || endpointCount % 2 ||
      checkDigits(enemyDigits === 2 ? prefix + payload : payload) !== code.slice(-2)) return null;

  const numbers = Array.from(payload, character => alphabet.indexOf(character));
  const [theme, enemyHigh, enemyLow] = numbers;
  const enemyIndex = enemyDigits === 2 ? enemyHigh * alphabet.length + enemyLow : enemyHigh;
  if (theme >= 5 || enemyIndex >= enemies.length || (enemyDigits === 2 && enemyIndex < alphabet.length)) return null;
  const cells = numbers.slice(boardStart, boardEnd).flatMap(number => [tiles[number >> 3], tiles[number & 7]]);
  const warps = [];
  for (let index = boardEnd; index < numbers.length; index += 2) warps.push(numbers.slice(index, index + 2));
  const course = parseCourse({ theme, enemy: enemies[enemyIndex], cells, warps });
  return course?.enemy === enemies[enemyIndex] ? course : null;
}
