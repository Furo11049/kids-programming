import { MONSTERS, PROBLEMS, powerOf } from "./game-catalog.js?v=31";

const legacyMonsters = MONSTERS.slice(0, 25);
const extendedMaskBits = { Z: 48, P: 56, R: 72, V: 88, N: 88 };
const wideSelectionPrefixes = new Set(["R", "V", "N"]);
const maxExactRecordLength = 81;
const compactStageLimit = 84;
const campaignStageLimit = 100;

function exactHeaderBits(prefix) {
  return prefix === "N" ? 9 : 8;
}

function exactRunLimit(prefix) {
  return prefix === "N" ? campaignStageLimit : legacyStageCount;
}
const legacyStageCount = 50;
const extendedWalletBits = 32;

var RECORD_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function recordChecksum(bytes) {
  var crc = 0xffff;
  bytes.forEach(function (b) {
    crc ^= b << 8;
    for (var i = 0; i < 8; i++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
    crc &= 0xffff;
  });
  return crc;
}
function recordHash(n) {
  var h = n ^ (n >> 32n) ^ (n >> 17n) ^ 0x9e3779b97f4a7c15n;
  h = (h ^ (h >> 29n)) * 0xbf58476d1ce4e5b9n;
  h = h ^ (h >> 32n);
  return Number(h & 1023n);
}
/* 新コード：Mクリア数-ほし数-エリアごとの記録-モンスター記録＋確認2文字。
   エリア記録は10ステージ分を、各ステージの星の数0〜5で表す。
   まだ触っていない後ろのエリアは省略し、全部パーフェクトなエリアは「0」になる。
   盤面星の位置そのものではなく数を復元する代わりに、通常の進み具合では短く、
   進んだエリアの部分だけが変わる。旧49・48・17・32・50文字コードも読める。 */
function recordBase32(value, length) {
  var out = "";
  do {
    out = RECORD_ALPHABET[value % 32] + out;
    value = Math.floor(value / 32);
  } while (value > 0);
  while (length && out.length < length) out = "0" + out;
  return out;
}
function recordValue(text) {
  var value = 0;
  for (var i = 0; i < text.length; i++) {
    var digit = RECORD_ALPHABET.indexOf(text[i]);
    if (digit < 0) return null;
    value = value * 32 + digit;
  }
  return value;
}
function recordChecksumText(text) {
  var bytes = [];
  for (var i = 0; i < text.length; i++) bytes.push(text.charCodeAt(i) & 255);
  return recordBase32(recordChecksum(bytes) % 1024, 2);
}
/* 旧コード用：ほしが減らなかった頃の価格（=POWER）で「ゲットできた」判定 */
function eligibleMonsterIds(stars) {
  /* 追加キャラ（ペルーダ以降）は旧コードでは所持扱いにしない */
  return MONSTERS.filter(function (m, i) {
    return i < 17 && powerOf(m) <= stars;
  }).map(function (m) { return m.id; });
}
function sameIdSet(a, b) {
  if (!Array.isArray(a) || a.length !== b.length) return false;
  return b.every(function (id) { return a.indexOf(id) >= 0; });
}
function semanticRecordCheck(clears, stars) {
  return (clears * 3 + stars * 7 + 4) % 10;
}
function recordCheckChar(text) {
  var bytes = [];
  for (var i = 0; i < text.length; i++) bytes.push(text.charCodeAt(i) & 255);
  return RECORD_ALPHABET[recordChecksum(bytes) % 32];
}
function recordBase32BigInt(value) {
  if (value === 0n) return "0";
  var out = "";
  while (value > 0n) {
    out = RECORD_ALPHABET[Number(value % 32n)] + out;
    value /= 32n;
  }
  return out;
}
/* 新コードはXで始まる正確な形式（所持マスク25bit＝全25体）：各ステージの
   星の数・のこりのほし・所持（自分で選んで買った分）・選択中を詰める。
   旧W（24bit）／T（19bit）／S（17bit）／M／Kコードも読める。 */
function makeExactRecordCode(scores, stars, owned, selectedId, options) {
  options = options || {};
  var L = 0, derived = 0;
  scores.forEach(function (score, i) {
    derived += score;
    if (score) L = i + 1;
  });
  var delta = Math.max(-250, Math.min(999, stars - derived));
  var sel = 0;
  MONSTERS.forEach(function (m, i) { if (m.id === selectedId) sel = i; });
  var eligible = eligibleMonsterIds(derived + delta);
  var ownedMode = options.forceMask ? 1 : (sameIdSet(owned, eligible) ? 0 : 1);
  const maskWidth = extendedMaskBits[options.prefix];
  const extended = Boolean(maskWidth);
  var mask = 0n;
  const roster = extended ? MONSTERS : legacyMonsters;
  roster.forEach(function (m, i) {
    if (Array.isArray(owned) && owned.indexOf(m.id) >= 0) mask |= 1n << BigInt(i);
  });
  if (ownedMode && !(mask & (1n << BigInt(sel)))) { sel = 0; mask |= 1n; }
  const headerBits = exactHeaderBits(options.prefix);
  const runLimit = exactRunLimit(options.prefix);
  function build(mode, scoreValue) {
    var header = L * 3 + mode;
    var meta = BigInt(header) | (BigInt(sel) << BigInt(headerBits));
    if (extended) {
      // R, V and N use a seven-bit selection.
      const walletStart = headerBits + (wideSelectionPrefixes.has(options.prefix) ? 7 : 6);
      const maskStart = walletStart + extendedWalletBits;
      meta |= BigInt(stars) << BigInt(walletStart);
      meta |= mask << BigInt(maskStart);
      const payload = recordBase32BigInt(meta | (scoreValue << BigInt(maskStart + maskWidth)));
      return options.prefix + payload + recordCheckChar(options.prefix + payload);
    }
    var bits = 13;
    if (delta !== 0) {
      meta |= 1n << 13n;
      meta |= BigInt(delta + 250) << 14n;
      bits = 25;
    } else {
      bits = 14;
    }
    meta |= BigInt(ownedMode) << BigInt(bits);
    bits += 1;
    if (ownedMode) {
      var maskBits = (options.prefix === "X" || options.prefix === "Y") ? 25 : (options.prefix === "W" ? 24 : (options.prefix === "T" ? 19 : 17));
      meta |= BigInt(mask) << BigInt(bits);
      bits += maskBits;
    }
    var payload = recordBase32BigInt(meta | (scoreValue << BigInt(bits)));
    return (options.prefix || "K") + payload +
      recordCheckChar(options.prefix === "Y" ? "Y" + payload : payload);
  }
  var candidates = [];
  if (scores.slice(0, L).every(function (score) { return score > 0; })) {
    var prefixValue = 0n;
    for (var i = L - 1; i >= 0; i--) prefixValue = prefixValue * 5n + BigInt(scores[i] - 1);
    candidates.push(build(0, prefixValue));
  }
  var generalValue = 0n;
  for (var j = L - 1; j >= 0; j--) generalValue = generalValue * 6n + BigInt(scores[j]);
  candidates.push(build(1, generalValue));
  var rleValue = 0n;
  if (L && L <= runLimit) {
    rleValue = 1n;
    var runScore = scores[0], runLength = 1;
    for (var k = 1; k <= L; k++) {
      if (k < L && scores[k] === runScore) {
        runLength++;
      } else {
        rleValue = rleValue * BigInt(6 * runLimit) + BigInt(runScore * runLimit + runLength - 1);
        if (k < L) { runScore = scores[k]; runLength = 1; }
      }
    }
  }
  if (L <= runLimit) candidates.push(build(2, rleValue));
  candidates.sort(function (a, b) { return a.length - b.length; });
  var code = candidates[0];
  if (code.length > 8) {
    var split = Math.ceil(code.length / 2);
    code = code.slice(0, split) + "-" + code.slice(split);
  }
  return code;
}
export function encodeRecordCode(scores, wallet, owned, selectedId) {
  const stars = Math.max(0, Math.min(2 ** extendedWalletBits - 1, Math.floor(wallet || 0)));
  const derived = scores.reduce((sum, score) => sum + score, 0);
  const slots = Array.isArray(owned) ? owned.map(id => MONSTERS.findIndex(mon => mon.id === id)) : [];
  const maximum = Math.max(...slots);
  const needsWideHeader = scores.slice(compactStageLimit).some(Boolean);
  const prefix = needsWideHeader ? "N"
    : maximum >= extendedMaskBits.R ? "V"
    : maximum >= extendedMaskBits.P ? "R"
    : maximum >= extendedMaskBits.Z ? "P"
    : maximum >= legacyMonsters.length || stars - derived > 999 ? "Z" : "Y";
  return makeExactRecordCode(scores, stars, owned, selectedId, { prefix, forceMask: true });
}
function recordFromScores(scores, stars, owned, selectedId, walletV, battleStarV) {
  var best = {}, got = {}, battleWon = {}, battleWins = 0;
  scores.forEach(function (score, index) {
    if (!score) return;
    var board = Math.min(3, score - 1);
    if (board) { best[index] = board; got[index] = (1 << board) - 1; }
    if (score === 5) { battleWon[index] = true; battleWins++; }
  });
  return { stars: stars, walletV: walletV || 1, battleStarV: battleStarV || 1, wins: Math.min(5, battleWins), owned: owned.slice(),
           selected: selectedId,
           cleared: scores.map(function (score) { return score > 0; }),
           best: best, got: got, battleWon: battleWon, corrected: false };
}
function parseSemanticRecordCode(text, currentMonster) {
  var match = /^M(0|[1-9]\d*)-(0|[1-9]\d*)-(\d)$/.exec(normalizeRecordText(text));
  if (!match) return null;
  var clears = Number(match[1]), stars = Number(match[2]);
  if (clears > PROBLEMS.length || stars > 1249 || stars < clears ||
      Number(match[3]) !== semanticRecordCheck(clears, stars)) return null;
  var scores = PROBLEMS.map(function () { return 0; });
  if (clears) {
    var target = Math.min(stars, clears * 5);
    var base = Math.floor(target / clears), rest = target % clears;
    for (var i = 0; i < clears; i++) scores[i] = base + (i < rest ? 1 : 0);
  }
  var owned = eligibleMonsterIds(stars);
  var selectedId = owned.indexOf(currentMonster) >= 0 ? currentMonster : owned[0];
  if (owned.indexOf(currentMonster) < 0) {
    var bestPrice = -1;
    MONSTERS.forEach(function (m) {
      if (owned.indexOf(m.id) >= 0 && powerOf(m) > bestPrice) {
        bestPrice = powerOf(m);
        selectedId = m.id;
      }
    });
  }
  return recordFromScores(scores, stars, owned, selectedId);
}
function parseExactRecordCode(text) {
  var compact = normalizeRecordText(text).replace(/-/g, "");
  if (!/^[KNPRSTVWXYZ][0-9A-Z]+$/.test(compact) || compact.length < 3 || compact.length > maxExactRecordLength) return null;
  const maskWidth = extendedMaskBits[compact[0]];
  const extended = Boolean(maskWidth);
  const roster = extended ? MONSTERS : legacyMonsters;
  var isSpend = extended || compact[0] === "S" || compact[0] === "T" || compact[0] === "W" || compact[0] === "X" || compact[0] === "Y";
  var payload = compact.slice(1, -1), check = compact.slice(-1);
  if ((payload.length > 1 && payload[0] === "0") ||
      recordCheckChar((extended || compact[0] === "Y") ? compact[0] + payload : payload) !== check) return null;
  var n = 0n;
  for (var i = 0; i < payload.length; i++) {
    var digit = RECORD_ALPHABET.indexOf(payload[i]);
    if (digit < 0) return null;
    n = n * 32n + BigInt(digit);
  }
  const headerBits = exactHeaderBits(compact[0]);
  const runLimit = exactRunLimit(compact[0]);
  var header = Number(n & ((1n << BigInt(headerBits)) - 1n)), mode = header % 3, L = Math.floor(header / 3);
  if (L > PROBLEMS.length) return null;
  const expandedSelection = wideSelectionPrefixes.has(compact[0]);
  var sel = Number((n >> BigInt(headerBits)) & (expandedSelection ? 127n : extended ? 63n : 31n));
  if (sel >= roster.length) return null;
  var bits = 13, delta = 0, mask = 0n, ownedMode = 1;
  let extendedStars = 0;
  if (extended) {
    const walletStart = headerBits + (expandedSelection ? 7 : 6);
    const maskStart = walletStart + extendedWalletBits;
    extendedStars = Number((n >> BigInt(walletStart)) & ((1n << BigInt(extendedWalletBits)) - 1n));
    mask = (n >> BigInt(maskStart)) & ((1n << BigInt(maskWidth)) - 1n);
    bits = maskStart + maskWidth;
  } else {
    if (((n >> 13n) & 1n) !== 0n) {
      delta = Number((n >> 14n) & 2047n) - 250;
      if (delta === 0 || delta < -250 || delta > 999) return null;
      bits = 25;
    } else {
      bits = 14;
    }
    ownedMode = Number((n >> BigInt(bits)) & 1n);
    bits += 1;
    if (ownedMode) {
      var maskBits = (compact[0] === "X" || compact[0] === "Y") ? 25 : (compact[0] === "W" ? 24 : (compact[0] === "T" ? 19 : 17));
      mask = (n >> BigInt(bits)) & ((1n << BigInt(maskBits)) - 1n);
      bits += maskBits;
    }
  }
  var scoreValue = n >> BigInt(bits);
  var scores = PROBLEMS.map(function () { return 0; });
  if (mode === 0 || mode === 1) {
    var base = mode === 0 ? 5n : 6n, limit = 1n;
    for (var a = 0; a < L; a++) limit *= base;
    if (scoreValue >= limit) return null;
    var value = scoreValue;
    for (var b = 0; b < L; b++) {
      scores[b] = Number(value % base) + (mode === 0 ? 1 : 0);
      value /= base;
    }
    if (value !== 0n || (mode === 1 && L && !scores[L - 1])) return null;
  } else if (!L) {
    if (scoreValue !== 0n) return null;
  } else {
    if (scoreValue <= 1n) return null;
    var runs = [], restValue = scoreValue;
    while (restValue > 1n) {
      runs.push(Number(restValue % BigInt(6 * runLimit)));
      restValue /= BigInt(6 * runLimit);
      if (runs.length > PROBLEMS.length) return null;
    }
    if (restValue !== 1n) return null;
    runs.reverse();
    var pos = 0, prev = -1;
    for (var r = 0; r < runs.length; r++) {
      var score = Math.floor(runs[r] / runLimit), length = runs[r] % runLimit + 1;
      if (score > 5 || score === prev || pos + length > L) return null;
      for (var q = 0; q < length; q++) scores[pos++] = score;
      prev = score;
    }
    if (pos !== L || !scores[L - 1]) return null;
  }
  var derived = scores.reduce(function (sum, score) { return sum + score; }, 0);
  var stars = extended ? extendedStars : derived + delta;
  if (stars < 0 || (!extended && stars > 1249)) return null;
  if (isSpend && !ownedMode) return null;
  var owned = ownedMode
    ? roster.filter((_, index) => Boolean(mask & (1n << BigInt(index))))
        .map(function (m) { return m.id; })
    : eligibleMonsterIds(stars);
  var selectedId = MONSTERS[sel].id;
  if (!owned.length || owned.indexOf(selectedId) < 0) return null;
  var reEncoded = isSpend
    ? makeExactRecordCode(scores, stars, owned, selectedId,
        { prefix: compact[0], forceMask: true })
    : makeExactRecordCode(scores, stars, owned, selectedId);
  if (reEncoded.replace(/-/g, "") !== compact) return null;
  return recordFromScores(scores, stars, owned, selectedId, isSpend ? 2 : 1, (extended || compact[0] === "Y") ? 2 : 1);
}
function parseExactRecordCodeWithCorrection(text) {
  var compact = normalizeRecordText(text).replace(/-/g, "");
  var exact = parseExactRecordCode(compact);
  if (exact) return exact;
  if (compact[0] === "M" || compact.length < 3 || compact.length > maxExactRecordLength || !/^[0-9A-Z]+$/.test(compact)) return null;
  var found = null, foundKey = "";
  for (var pos = 0; pos < compact.length; pos++) {
    for (var r = 0; r < RECORD_ALPHABET.length; r++) {
      if (RECORD_ALPHABET[r] === compact[pos]) continue;
      var rec = parseExactRecordCode(
        compact.slice(0, pos) + RECORD_ALPHABET[r] + compact.slice(pos + 1));
      if (!rec) continue;
      var key = JSON.stringify([rec.stars, rec.owned, rec.selected, rec.cleared, rec.best, rec.battleWon]);
      if (found && key !== foundKey) return null;
      found = rec;
      foundKey = key;
    }
  }
  if (found) found.corrected = true;
  return found;
}
export function normalizeRecordText(text) {
  return String(text || "").trim().toUpperCase()
    .replace(/[‐-‒–—―ー]/g, "-")
    .replace(/\s+/g, "")
    .replace(/O/g, "0").replace(/[IL]/g, "1").replace(/U/g, "V");
}
function parseNewRecordCode(text) {
  var normalized = normalizeRecordText(text);
  var match = /^M(0|[1-9]\d*)-(0|[1-9]\d*)(?:-([0-9A-Z]+(?:-[0-9A-Z]+)*))?$/.exec(normalized);
  if (!match) return null;
  var clears = Number(match[1]), stars = Number(match[2]);
  if (clears > PROBLEMS.length || stars > 999 || !match[3]) return null;
  var parts = match[3].split("-");
  if (parts.length < 1 || parts.length > 6) return null;
  var meta = parts.pop(), segments = parts;
  if (segments.length > 5 || meta.length !== 6) return null;
  if (segments.length && segments[segments.length - 1] === "1") return null;
  var payload = meta.slice(0, 4), check = meta.slice(4);
  var body = ["M" + clears, String(stars)].concat(segments, [payload]).join("-");
  if (recordChecksumText(body) !== check) return null;
  var payloadValue = recordValue(payload);
  if (payloadValue == null || payloadValue >= 1048576) return null;
  var sel = payloadValue % 32, mask = Math.floor(payloadValue / 32);
  if (sel >= MONSTERS.length) return null;
  if (sel >= 2 && !(mask & (1 << (sel - 2)))) return null;
  var owned = [MONSTERS[0].id, MONSTERS[1].id];
  MONSTERS.forEach(function (m, i) { if (i >= 2 && (mask & (1 << (i - 2)))) owned.push(m.id); });
  var scores = PROBLEMS.map(function () { return 0; });
  for (var areaIndex = 0; areaIndex < segments.length; areaIndex++) {
    var segment = segments[areaIndex], areaScores = [];
    if (segment === "0") {
      areaScores = [5, 5, 5, 5, 5, 5, 5, 5, 5, 5];
    } else {
      if (segment.length > 6 || segment[0] === "0") return null;
      var codeValue = recordValue(segment);
      if (codeValue == null || codeValue < 1) return null;
      var value = codeValue - 1;
      if (value >= 60466176 || value === 60466175) return null;
      for (var i = 0; i < 10; i++) {
        areaScores.push(value % 6);
        value = Math.floor(value / 6);
      }
      if (value !== 0) return null;
    }
    for (var j = 0; j < 10; j++) scores[areaIndex * 10 + j] = areaScores[j];
  }
  var clearedArr = scores.map(function (score) { return score > 0; });
  if (clearedArr.filter(Boolean).length !== clears) return null;
  var best = {}, got = {}, battleWon = {}, derivedStars = 0, battleWins = 0;
  scores.forEach(function (score, index) {
    if (!score) return;
    var board = Math.min(3, score - 1), battle = score === 5;
    derivedStars += score;
    if (board) { best[index] = board; got[index] = (1 << board) - 1; }
    if (battle) { battleWon[index] = true; battleWins++; }
  });
  if (stars < derivedStars) return null;
  return { stars: stars, wins: Math.min(5, battleWins), owned: owned,
           selected: MONSTERS[sel].id,
           cleared: clearedArr, best: best, got: got, battleWon: battleWon, corrected: false };
}
function parseNewRecordCodeWithCorrection(text) {
  var normalized = normalizeRecordText(text);
  var exact = parseNewRecordCode(normalized);
  if (exact) return exact;
  if (!/^M[0-9A-Z-]{8,60}$/.test(normalized)) return null;
  var found = null, foundKey = "";
  for (var pos = 1; pos < normalized.length; pos++) {
    var replacements = RECORD_ALPHABET.split("").concat(["-"]);
    for (var r = 0; r < replacements.length; r++) {
      if (replacements[r] === normalized[pos]) continue;
      var candidate = normalized.slice(0, pos) + replacements[r] + normalized.slice(pos + 1);
      var rec = parseNewRecordCode(candidate);
      if (!rec) continue;
      var key = JSON.stringify([rec.stars, rec.owned, rec.selected, rec.cleared, rec.best, rec.battleWon]);
      if (found && key !== foundKey) return null;
      found = rec;
      foundKey = key;
    }
  }
  if (found) found.corrected = true;
  return found;
}
export function gotFromBest(best) {
  var got = {};
  Object.keys(best || {}).forEach(function (k) {
    var cnt = Math.max(0, Math.min(3, Math.floor(Number(best[k]) || 0)));
    if (cnt) got[k] = (1 << cnt) - 1;
  });
  return got;
}
function parseLegacyRecordCode(text) {
  var clean = String(text || "").toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1").replace(/U/g, "V");
  if (clean.length === 50) return parseRecordCodeV1(clean);
  if (clean.length === 32) return parseRecordCodeV2(clean);
  if (clean.length === 49) return parseRecordCodeV5(clean);
  if (clean.length === 48) return parseRecordCodeV4(clean);
  if (clean.length !== 17) return null;
  var n = 0n;
  for (var i = 0; i < clean.length; i++) {
    var v = RECORD_ALPHABET.indexOf(clean[i]);
    if (v < 0) return null;
    n = n * 32n + BigInt(v);
  }
  var hash = Number(n & 31n); n >>= 5n;
  if (recordHash(n) % 32 !== hash) return null;
  var wins = Number(n % 8n); n /= 8n;
  if (wins > 5) return null;
  var stars = Number(n % 512n); n /= 512n;
  var sel = Number(n % 16n); n /= 16n;
  var mask = Number(n % 16384n); n /= 16384n;
  if (sel >= legacyMonsters.length) return null;
  if (sel >= 2 && !(mask & (1 << (sel - 2)))) return null;
  var owned = [legacyMonsters[0].id, legacyMonsters[1].id];
  legacyMonsters.forEach(function (m, i) { if (i >= 2 && (mask & (1 << (i - 2)))) owned.push(m.id); });
  var clearedArr = [];
  for (var s2 = 0; s2 < PROBLEMS.length; s2++) {
    clearedArr.push(Number(n % 2n) === 1); n /= 2n;
  }
  if (n !== 0n) return null;
  return { stars: stars, wins: wins, owned: owned,
           selected: legacyMonsters[sel].id,
           cleared: clearedArr, best: {}, got: {}, battleWon: {} };
}
export function decodeRecordCode(text, currentMonster) {
  var semantic = parseSemanticRecordCode(text, currentMonster);
  if (semantic) return semantic;
  var oldM = parseNewRecordCodeWithCorrection(text);
  if (oldM) return oldM;
  var normalized = normalizeRecordText(text);
  var compact = normalized.replace(/-/g, "");
  if (compact[0] === "S" || compact[0] === "K" || compact[0] === "T" || compact[0] === "W" || compact[0] === "X" || compact[0] === "Y" || extendedMaskBits[compact[0]]) {
    var spendOrExact = parseExactRecordCodeWithCorrection(text);
    if (spendOrExact) return spendOrExact;
  }
  if ([17, 32, 48, 49, 50].indexOf(compact.length) >= 0 && normalized.indexOf("-") < 0) {
    var legacy = parseLegacyRecordCode(text);
    if (legacy) return legacy;
  }
  var exact = parseExactRecordCodeWithCorrection(text);
  if (exact) return exact;
  return parseLegacyRecordCode(text);
}
function parseRecordCodeV5(clean) {
  var n = 0n;
  for (var i = 0; i < clean.length; i++) {
    var v = RECORD_ALPHABET.indexOf(clean[i]);
    if (v < 0) return null;
    n = n * 32n + BigInt(v);
  }
  var hash = Number(n & 31n); n >>= 5n;
  if (recordHash(n) % 32 !== hash) return null;
  var wins = Number(n % 8n); n /= 8n;
  if (wins > 5) return null;
  var stars = Number(n % 512n); n /= 512n;
  var sel = Number(n % 32n); n /= 32n;
  var mask = Number(n % 32768n); n /= 32768n;
  if (sel >= legacyMonsters.length) return null;
  if (sel >= 2 && !(mask & (1 << (sel - 2)))) return null;
  var owned = [legacyMonsters[0].id, legacyMonsters[1].id];
  legacyMonsters.forEach(function (m, i) { if (i >= 2 && (mask & (1 << (i - 2)))) owned.push(m.id); });
  var clearedArr = [], best = {}, got = {}, battleWon = {};
  for (var s2 = 0; s2 < PROBLEMS.length; s2++) {
    var state = Number(n % 17n); n /= 17n;
    clearedArr.push(state > 0);
    if (state > 0) {
      var gm = (state - 1) % 8;
      if (gm) {
        got[s2] = gm;
        best[s2] = (gm & 1) + ((gm >> 1) & 1) + ((gm >> 2) & 1);
      }
      if (state > 8) battleWon[s2] = true;
    }
  }
  if (n !== 0n) return null;
  return { stars: stars, wins: wins, owned: owned, selected: legacyMonsters[sel].id,
           cleared: clearedArr, best: best, got: got, battleWon: battleWon };
}
function parseRecordCodeV4(clean) {
  var n = 0n;
  for (var i = 0; i < clean.length; i++) {
    var v = RECORD_ALPHABET.indexOf(clean[i]);
    if (v < 0) return null;
    n = n * 32n + BigInt(v);
  }
  var hash = Number(n & 31n); n >>= 5n;
  if (recordHash(n) % 32 !== hash) return null;
  var wins = Number(n % 8n); n /= 8n;
  if (wins > 5) return null;
  var stars = Number(n % 512n); n /= 512n;
  var sel = Number(n % 16n); n /= 16n;
  var mask = Number(n % 16384n); n /= 16384n;
  if (sel >= legacyMonsters.length) return null;
  if (sel >= 2 && !(mask & (1 << (sel - 2)))) return null;
  var owned = [legacyMonsters[0].id, legacyMonsters[1].id];
  legacyMonsters.forEach(function (m, i) { if (i >= 2 && (mask & (1 << (i - 2)))) owned.push(m.id); });
  var clearedArr = [], best = {}, got = {}, battleWon = {};
  for (var s2 = 0; s2 < PROBLEMS.length; s2++) {
    var state = Number(n % 17n); n /= 17n;
    clearedArr.push(state > 0);
    if (state > 0) {
      var gm = (state - 1) % 8;
      if (gm) { got[s2] = gm; best[s2] = (gm & 1) + ((gm >> 1) & 1) + ((gm >> 2) & 1); }
      if (state > 8) battleWon[s2] = true;
    }
  }
  if (n !== 0n) return null;
  return { stars: stars, wins: wins, owned: owned,
           selected: legacyMonsters[sel].id,
           cleared: clearedArr, best: best, got: got, battleWon: battleWon };
}
function parseRecordCodeV2(clean) {
  var n = 0n;
  for (var i = 0; i < clean.length; i++) {
    var v = RECORD_ALPHABET.indexOf(clean[i]);
    if (v < 0) return null;
    n = n * 32n + BigInt(v);
  }
  var hash = Number(n & 1023n); n >>= 10n;
  if (recordHash(n) !== hash) return null;
  var stars = Number(n % 512n); n /= 512n;
  var wins = Number(n % 16n); n /= 16n;
  var mask = Number(n % 65536n); n /= 65536n;
  var sel = Number(n % 16n); n /= 16n;
  var bgm = Number(n % 2n) === 1; n /= 2n;
  if (mask === 0 || sel >= legacyMonsters.length || !(mask & (1 << sel))) return null;
  var limit = 1n;
  for (var q = 0; q < PROBLEMS.length; q++) limit *= 5n;
  if (n >= limit) return null;
  var owned = [];
  legacyMonsters.forEach(function (m, i) { if (mask & (1 << i)) owned.push(m.id); });
  var clearedArr = [], best = {};
  for (var s2 = 0; s2 < PROBLEMS.length; s2++) {
    var state = Number(n % 5n); n /= 5n;
    clearedArr.push(state > 0);
    if (state > 1) best[s2] = state - 1;
  }
  return { stars: stars, wins: wins, owned: owned,
           selected: legacyMonsters[sel].id, bgm: bgm,
           cleared: clearedArr, best: best, got: gotFromBest(best), battleWon: {} };
}
function parseRecordCodeV1(clean) {
  var bytes = [], acc = 0, bits = 0;
  for (var i = 0; i < clean.length; i++) {
    var v = RECORD_ALPHABET.indexOf(clean[i]);
    if (v < 0) return null;
    acc = (acc << 5) | v; bits += 5;
    while (bits >= 8) { bits -= 8; bytes.push((acc >>> bits) & 255); }
    acc &= (1 << bits) - 1;
  }
  if (bytes.length !== 31 || acc !== 0) return null;
  var crc = recordChecksum(bytes.slice(0, 29));
  if (bytes[29] !== (crc >> 8) || bytes[30] !== (crc & 255)) return null;
  if (bytes[0] !== 1) return null;
  function read(off, n) { var v = 0; for (var i = 0; i < n; i++) v = v * 256 + bytes[off + i]; return v; }
  var mask = read(6, 2), selByte = bytes[8], sel = selByte & 127;
  if (mask === 0 || sel >= legacyMonsters.length || !(mask & (1 << sel))) return null;
  var owned = [];
  legacyMonsters.forEach(function (m, i) { if (mask & (1 << i)) owned.push(m.id); });
  var clearedArr = [], best = {};
  for (var s = 0; s < legacyStageCount; s++) {
    clearedArr.push(!!(bytes[9 + Math.floor(s / 8)] & (1 << (7 - (s % 8)))));
    var bv = (bytes[16 + Math.floor(s / 4)] >> (6 - (s % 4) * 2)) & 3;
    if (bv) best[s] = bv;
  }
  while (clearedArr.length < PROBLEMS.length) clearedArr.push(false);
  return { stars: read(1, 3), wins: read(4, 2), owned: owned,
           selected: legacyMonsters[sel].id, bgm: !!(selByte & 128),
           cleared: clearedArr, best: best, got: gotFromBest(best), battleWon: {} };
}
