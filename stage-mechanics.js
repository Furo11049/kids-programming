// A command may cross several ice tiles, but a guard advances once per command.
const directions = { up: [-1,0], right: [0,1], down: [1,0], left: [0,-1] };
const entryDirection = { "^": "up", ">": "right", "v": "down", "<": "left" };

export function puzzleState() {
  return { spent: 0, turn: 0, opened: 0 };
}

export function puzzleTile(problem, row, col) {
  return problem.puzzle?.[row]?.[col];
}

export function bridgeBit(problem, row, col) {
  return 1 << problem.bridges.indexOf(row * problem.cols + col);
}

export function advancePuzzle(problem, position, direction, state) {
  const [dr, dc] = directions[direction];
  const path = [];
  let { row, col } = position;
  let { spent, opened } = state;
  const guard = problem.guard;
  const previousGuard = guard[state.turn];
  let turn = state.turn;

  function result(error) {
    return { path, state: { spent, turn, opened }, error };
  }

  for (;;) {
    const nr = row + dr, nc = col + dc;
    const tile = puzzleTile(problem, nr, nc);
    let error = "";
    if (!tile || tile === "#") error = "かべに ぶつかった！";
    else if (entryDirection[tile] && entryDirection[tile] !== direction) error = "やじるしの むきから はいろう！";
    else if (tile === "=" && (spent & bridgeBit(problem, nr, nc))) error = "はしが くずれていて わたれない！";
    else if ((tile === "a" || tile === "b") && !(opened & (1 << (tile === "a" ? 0 : 1)))) {
      error = "とびらが しまっている！ スイッチを さがそう";
    }
    if (error) {
      if (path.length) break;
      return result(error);
    }

    if (puzzleTile(problem, row, col) === "=") spent |= bridgeBit(problem, row, col);
    row = nr;
    col = nc;
    if (tile === "A" || tile === "B") opened |= 1 << (tile === "A" ? 0 : 1);
    path.push({ row, col, spent, opened });
    if (tile === "!") return result("おとしあなに おちた！");
    if (tile === "W") {
      for (const [r1, c1, r2, c2] of problem.extras?.warp ?? []) {
        if (row === r1 && col === c1) [row, col] = [r2, c2];
        else if (row === r2 && col === c2) [row, col] = [r1, c1];
        else continue;
        path.push({ row, col, spent, opened, warped: true });
        break;
      }
    }
    if (previousGuard?.[0] === row && previousGuard[1] === col) return result("ばんにんに みつかった！");
    if (tile !== "~" && tile !== "+") break;
  }

  if (guard.length) {
    turn = (turn + 1) % guard.length;
    const [gr, gc] = guard[turn];
    if (gr === row && gc === col) return result("ばんにんに みつかった！");
  }
  return result("");
}
