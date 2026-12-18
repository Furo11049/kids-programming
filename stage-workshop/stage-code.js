import { boardSizeOf, boardSizes, parseCourse, tiles } from "./course.js?v=11";

const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
// Keep these slots stable if the game catalog is reordered or expanded.
const enemies = [
  "", "lion", "gorilla", "croc", "hippo", "eagle", "elephant", "polarbear", "shark",
  "triceratops", "unicorn", "trex", "phoenix", "cerberus", "seiryu", "firedrake",
  "ouryu", "rhino", "peruda", "illuyankashu", "shin", "fernigesh", "vritra",
  "kuzuryu", "leviathan", "mofumaru",
];
const formats = new Map([["M1", boardSizes.normal], ["M2", boardSizes.hard]]);

function checkDigits(payload) {
  let hash = 0;
  for (const character of payload) hash = (hash * 67 + character.charCodeAt(0)) % 4093;
  return alphabet[hash >> 6] + alphabet[hash & 63];
}

export function encodeStageCode(course) {
  const enemy = enemies.indexOf(course.enemy);
  if (!parseCourse(course) || enemy < 0 || course.theme >= 5) return null;
  const size = course.cells.length;
  const prefix = boardSizeOf(course.cells) === boardSizes.hard ? "M2" : "M1";
  // One character stores two three-bit tile IDs. Warp endpoints follow in pairs.
  let payload = alphabet[course.theme] + alphabet[enemy];
  for (let index = 0; index < size; index += 2) {
    payload += alphabet[tiles.indexOf(course.cells[index]) * 8 + tiles.indexOf(course.cells[index + 1])];
  }
  for (const [entry, exit] of course.warps) payload += alphabet[entry] + alphabet[exit];
  return prefix + "-" + payload + checkDigits(payload);
}

export function decodeStageCode(text) {
  const code = text.trim();
  if (!/^M[12]-[0-9A-Za-z_-]{14,47}$/.test(code)) return null;
  const { columns, rows } = formats.get(code.slice(0, 2));
  const size = columns * rows;
  const boardEnd = 2 + size / 2;
  const payload = code.slice(3, -2);
  const endpointCount = payload.length - boardEnd;
  if (endpointCount < 0 || endpointCount > size - 2 || endpointCount % 2 ||
      checkDigits(payload) !== code.slice(-2)) return null;

  const numbers = Array.from(payload, character => alphabet.indexOf(character));
  const [theme, enemyIndex] = numbers;
  if (theme >= 5 || enemyIndex >= enemies.length) return null;
  const cells = numbers.slice(2, boardEnd).flatMap(number => [tiles[number >> 3], tiles[number & 7]]);
  const warps = [];
  for (let index = boardEnd; index < numbers.length; index += 2) warps.push(numbers.slice(index, index + 2));
  const course = parseCourse({ theme, enemy: enemies[enemyIndex], cells, warps });
  return course?.enemy === enemies[enemyIndex] ? course : null;
}
