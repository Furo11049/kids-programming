import { extraMonsters } from "../extra-monsters.js";
import { boardSizeOf, boardSizes, parseCourse, legacyTiles, tiles } from "./course.js?v=33";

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
  ["M5", { size: boardSizes.normal, enemyDigits: 2, wideTiles: true }],
  ["M6", { size: boardSizes.hard, enemyDigits: 2, wideTiles: true }],
]);
export const stageCodePattern = /^M[1-6]-[0-9A-Za-z_-]{14,59}$/;

function checkDigits(payload) {
  let hash = 0;
  for (const character of payload) hash = (hash * 67 + character.charCodeAt(0)) % 4093;
  return alphabet[hash >> 6] + alphabet[hash & 63];
}

export function encodeStageCode(course) {
  const enemy = enemies.indexOf(course.enemy);
  if (!parseCourse(course) || enemy < 0) return null;
  const size = course.cells.length;
  const hard = boardSizeOf(course.cells) === boardSizes.hard;
  const wideTiles = course.theme >= 5 || course.cells.some(tile => !legacyTiles.includes(tile));
  const extended = wideTiles || enemy >= alphabet.length;
  const prefix = "M" + ((wideTiles ? 5 : extended ? 3 : 1) + Number(hard));
  // One character stores two three-bit tile IDs. Warp endpoints follow in pairs.
  const enemyDigits = extended ? alphabet[enemy >> 6] + alphabet[enemy & 63] : alphabet[enemy];
  let payload = alphabet[course.theme] + enemyDigits;
  if (wideTiles) {
    let bits = 0, buffer = 0;
    for (const tile of course.cells) {
      buffer = (buffer << 5) | tiles.indexOf(tile);
      bits += 5;
      if (bits < 6) continue;
      bits -= 6;
      payload += alphabet[buffer >> bits];
      buffer &= (1 << bits) - 1;
    }
    if (bits) payload += alphabet[buffer << (6 - bits)];
  } else {
    for (let index = 0; index < size; index += 2) {
      payload += alphabet[legacyTiles.indexOf(course.cells[index]) * 8 + legacyTiles.indexOf(course.cells[index + 1])];
    }
  }
  for (const [entry, exit] of course.warps) payload += alphabet[entry] + alphabet[exit];
  return prefix + "-" + payload + checkDigits(extended ? prefix + payload : payload);
}

export function decodeStageCode(text) {
  const code = text.trim();
  if (!stageCodePattern.test(code)) return null;
  const prefix = code.slice(0, 2);
  const { size: { columns, rows }, enemyDigits, wideTiles } = formats.get(prefix);
  const size = columns * rows;
  const boardStart = 1 + enemyDigits;
  const boardEnd = boardStart + (wideTiles ? Math.ceil(size * 5 / 6) : size / 2);
  const payload = code.slice(3, -2);
  const endpointCount = payload.length - boardEnd;
  if (endpointCount < 0 || endpointCount > size - 2 || endpointCount % 2 ||
      checkDigits(enemyDigits === 2 ? prefix + payload : payload) !== code.slice(-2)) return null;

  const numbers = Array.from(payload, character => alphabet.indexOf(character));
  const [theme, enemyHigh, enemyLow] = numbers;
  const enemyIndex = enemyDigits === 2 ? enemyHigh * alphabet.length + enemyLow : enemyHigh;
  if (enemyIndex >= enemies.length ||
      (!wideTiles && (theme >= 5 || (enemyDigits === 2 && enemyIndex < alphabet.length)))) return null;
  const encodedTiles = numbers.slice(boardStart, boardEnd);
  const cells = [];
  if (wideTiles) {
    let bits = 0, buffer = 0;
    for (const value of encodedTiles) {
      buffer = (buffer << 6) | value;
      bits += 6;
      while (bits >= 5 && cells.length < size) {
        bits -= 5;
        cells.push(tiles[buffer >> bits]);
        buffer &= (1 << bits) - 1;
      }
    }
    if (buffer !== 0 || cells.length !== size || (theme < 5 && cells.every(tile => legacyTiles.includes(tile)))) return null;
  } else {
    cells.push(...encodedTiles.flatMap(number => [legacyTiles[number >> 3], legacyTiles[number & 7]]));
  }
  const warps = [];
  for (let index = boardEnd; index < numbers.length; index += 2) warps.push(numbers.slice(index, index + 2));
  const course = parseCourse({ theme, enemy: enemies[enemyIndex], cells, warps });
  return course?.enemy === enemies[enemyIndex] ? course : null;
}
