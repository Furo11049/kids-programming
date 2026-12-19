// S: start, G: goal, #: wall, *: star. A and B open the matching doors a and b.
const layouts = [
  [
    "..#*G",
    "SAa..",
    "*.#*.",
    "..#..",
  ],
  [
    "A.#.*",
    "..a.G",
    "*.#..",
    "S*#..",
  ],
  [
    "A#B#G",
    ".a.b*",
    "*#.#.",
    "S#*#.",
  ],
  [
    "..#.*G",
    "A##.#.",
    "..a...",
    "*.#.##",
    ".S#*..",
  ],
  [
    "A.#B#G",
    ".*a.#.",
    "..#.b*",
    ".##*#.",
    "S.#.#.",
  ],
  [
    "A.#.#G",
    ".*aB#.",
    "..#*#.",
    ".##.b.",
    "S.#.#*",
  ],
  [
    "..#.*G",
    ".*#b##",
    "..a..B",
    "*.#.#.",
    "SA#...",
  ],
  [
    "S..#*G",
    "#.*#b#",
    "A.a.B.",
    ".#.#..",
    ".*.#..",
  ],
  [
    "G.#..B",
    "#b.*..",
    "*##a##",
    ".A..*.",
    "#...#S",
  ],
  [
    "A.#W#G",
    ".*#.#*",
    "S.aB#b",
    "*.#.#.",
    "..#.#W",
  ],
];

export const templeArea = {
  emoji: "⚙️", name: "からくり神殿", shortName: "からくり神殿",
  art: new URL("./temple-board.webp", import.meta.url).href, wallArt: "rock", wall: "🪨",
  c1: "#805722", c2: "#1a120c", accent: "#f6ce78",
  cell: "#3f30235e", cellAlt: "#1c14129c", deco: "⚙️",
};

const glyphs = ["A", "B"];
export const templeStages = layouts.map((rows, index) => {
  const tiles = {};
  for (const [row, line] of rows.entries()) {
    for (const [col, tile] of Array.from(line).entries()) (tiles[tile] ??= []).push([row, col]);
  }
  const switches = glyphs.flatMap((symbol, group) =>
    (tiles[symbol] ?? []).map(([row, col]) => ({ row, col, group })));
  const doors = glyphs.flatMap((symbol, group) =>
    (tiles[symbol.toLowerCase()] ?? []).map(([row, col]) => ({ row, col, group })));
  return {
    rows: rows.length, cols: rows[0].length, start: tiles.S[0], goal: tiles.G[0],
    walls: tiles["#"] ?? [], stars: tiles["*"] ?? [],
    ...(index === 0 ? { intro: { group: 0, action: "スイッチを ふむ", result: "とびらが あく" } } : {}),
    extras: { switches, doors, ...(tiles.W ? { warp: [tiles.W.flat()] } : {}) },
  };
});

export function templeTile(tiles, row, col) {
  return tiles?.find(tile => tile.row === row && tile.col === col);
}

export function pressTempleSwitch(extras, opened, row, col) {
  const floorSwitch = templeTile(extras.switches, row, col);
  if (!floorSwitch || opened.has(floorSwitch.group)) return false;
  opened.add(floorSwitch.group);
  return true;
}

export function templeDoorBlocks(extras, opened, row, col) {
  const door = templeTile(extras.doors, row, col);
  return Boolean(door && !opened.has(door.group));
}
