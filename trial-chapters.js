// Each fixed layout is one stage. Coordinates are zero-based.
const chapters = [
  {
    area: { name: "氷河の 洞くつ", shortName: "氷河", emoji: "❄️",
      art: new URL("./glacier.webp", import.meta.url).href, c1: "#246d95", c2: "#102634", accent: "#a5f2ff",
      cell: "#246d9556", cellAlt: "#10263496", wall: "🪨", wallArt: "rock", deco: "❄️" },
    intro: { kind: "ice", action: "こおりに のる", result: "そのまま すべる" },
    layouts: [
      ["..#*G", "S~~+.", "*.#..", "..#.."],
      ["..##S", ".~~+.", "G#*..", "#...*"],
      [".**.~", ".##..", "..#*#", "G.~~S"],
      ["..~#.*", "G..##S", "...~+.", "..#...", ".*###."],
      ["S#.#~G", "~+~..#", "...#..", "..#.#.", "#.*.*~"],
      ["*..###", "~#.~.#", "G.~+~#", "#....S", "##..*."],
      ["...~.G", "S.*##.", "##..#*", "~~~#.*", ".~...#"],
      [".~.*##", ".#.##*", "S.....", "#~~+~.", ".#..#G"],
      ["~+~#.G", "..#...", "S#.#.*", ".*~..#", "#~.##."],
      ["#.~~~S", ".~.*##", ".#.#..", "G.*...", "~.#.*#"],
    ],
  },
  {
    area: { name: "風の 遺跡", shortName: "風の遺跡", emoji: "🍃",
      art: new URL("./wind-ruins.webp", import.meta.url).href, c1: "#657043", c2: "#1e271d", accent: "#e4efa3",
      cell: "#65704356", cellAlt: "#1e271d96", wall: "🪨", wallArt: "rock", deco: "🍃" },
    intro: { kind: "gate", action: "やじるしに そって", result: "この むきだけ とおれる" },
    layouts: [
      ["..#*G", "S.>..", "*.#*.", "..#.."],
      ["S.*#.", "##v.G", ".....", "*#..*"],
      ["..#**", "#..^S", "G.#..", ".*.#."],
      [".#v##.", "*.*...", "...^.#", "..#*vG", "S#..#."],
      [".#####", "*.<...", "G.#<.S", ".#<#.*", ".#*..."],
      ["##<*#.", "...<.G", "##..*.", "..^#..", "S..#.*"],
      [".*##..", "S^..#.", ".^#..#", ".>.*.#", ".*#..G"],
      ["*<..#.", "*.#.#.", "#.<..G", ".v...#", "S*.###"],
      ["S.##.#", "....>.", ".##<.v", "*#**.G", "##...."],
      ["S<.~#.", "v.~*##", "##~~~.", ".#..>G", "**.#.#"],
    ],
  },
  {
    area: { name: "くずれ橋の 渓谷", shortName: "渓谷", emoji: "🌉",
      art: new URL("./ravine.webp", import.meta.url).href, c1: "#8a4c3a", c2: "#2b1717", accent: "#ffbd96",
      cell: "#8a4c3a56", cellAlt: "#2b171796", wall: "🪨", wallArt: "rock", deco: "🌉" },
    intro: { kind: "bridge", action: "はしを わたる", result: "あとで くずれる" },
    layouts: [
      ["..#*G", "S.=..", "*.#*.", "..#.."],
      ["S.*#.", "=*##G", ".#..=", "...*."],
      ["..#..", "#.*.G", "S*=#.", ".#.*="],
      ["G.##.S", "..#.#=", "...*..", "*.#.#.", "*.=.#."],
      [".....=", ".*###S", "*.=.#.", "G#.*.=", ".#...#"],
      ["#.#.=.", "S.*#.G", "*#.#..", "*..#.=", "##=..."],
      ["....#=", ".##*.S", "G#=.#.", "..*#.#", "=...*."],
      ["##*=.S", ".#.=#.", "##.#*#", "G...*.", ".=#..."],
      ["..*=#.", "=.....", "S###.G", "*#...*", "#...=#"],
      [".=.v**", "#.=..#", "...>#.", "G..*.#", "###^=S"],
    ],
  },
  {
    area: { name: "月夜の 砦", shortName: "月夜の砦", emoji: "🌙",
      art: new URL("./moon-fort.webp", import.meta.url).href, c1: "#5c4a91", c2: "#211837", accent: "#d6b7ff",
      cell: "#5c4a9156", cellAlt: "#21183796", wall: "🪨", wallArt: "rock", deco: "🌙" },
    intro: { kind: "guard", action: "きみが 1ぽ", result: "ばんにんも 1ぽ" },
    layouts: [
      ["#.#..", "S#01G", ".*32*", ".*..#"],
      ["#...#", "##.*.", "*.01S", "G.32*"],
      ["**#..", ".#.#*", "S.01.", "#.32G"],
      ["#.##*.", "01##..", "32.*.#", "..#...", "G*#.#S"],
      [".##*#.", "S#...G", ".*01##", "..32.#", "#..#*."],
      [".#..**", "##...#", "..#*01", "....32", "S##.#G"],
      ["#..###", "S...##", "...*01", "*#..32", ".*.#.G"],
      [".##01#", "G..32#", ".*.#..", "...#..", "**.##S"],
      ["G..*##", ".....S", "..01##", "*#32#.", "##.*.."],
      ["S..=.*", ".=##01", ".##*32", ".*#..G", "..#=##"],
    ],
  },
];

export const trialAreas = chapters.map(chapter => chapter.area);

export const trialStages = chapters.flatMap(({ intro, layouts }) => layouts.map((puzzle, index) => {
  const rows = puzzle.length, cols = puzzle[0].length;
  const stars = [], walls = [], bridges = [], guard = [];
  let start, goal;
  // ~ and + are ice (+ holds a star); arrows gate entry; = crumbles; 0–3 are guard steps.
  for (const [row, line] of puzzle.entries()) {
    for (const [col, tile] of Array.from(line).entries()) {
      const point = [row, col];
      if (tile === "S") start = point;
      else if (tile === "G") goal = point;
      else if (tile === "#") walls.push(point);
      else if (tile === "*" || tile === "+") stars.push(point);
      else if (tile === "=") bridges.push(row * cols + col);
      else if (/^[0-3]$/.test(tile)) guard[Number(tile)] = point;
    }
  }
  return { rows, cols, start, goal, stars, walls, bridges, guard, puzzle, ...(index === 0 ? { intro } : {}) };
}));
