// Ten-pin bowling scoring helpers (shared by the game; testable in Node).

// Where is this player in their game? Returns { frame (0-9), roll, done }.
export function analyze(rolls) {
  let i = 0;
  for (let frame = 0; frame < 9; frame++) {
    if (i >= rolls.length) return { frame, roll: 0, done: false };
    if (rolls[i] === 10) { i += 1; continue; }
    if (i + 1 >= rolls.length) return { frame, roll: 1, done: false };
    i += 2;
  }
  const t = rolls.slice(i);
  if (t.length === 0) return { frame: 9, roll: 0, done: false };
  if (t.length === 1) return { frame: 9, roll: 1, done: false };
  if (t.length === 2) {
    if (t[0] === 10 || t[0] + t[1] === 10) return { frame: 9, roll: 2, done: false };
    return { frame: 9, roll: 2, done: true };
  }
  return { frame: 9, roll: 3, done: true };
}

// Marks (X, /, -, numbers) and running totals for a scoreboard.
export function scoreCard(r) {
  const marks = [], totals = [];
  const sym = (v) => (v === 0 ? '-' : String(v));
  let i = 0, total = 0;

  for (let f = 0; f < 9; f++) {
    if (i >= r.length) { marks.push([]); totals.push(null); continue; }
    if (r[i] === 10) {
      marks.push(['', 'X']);
      if (r[i + 2] !== undefined) { total += 10 + r[i + 1] + r[i + 2]; totals.push(total); } else totals.push(null);
      i += 1; continue;
    }
    const a = r[i], b = r[i + 1];
    if (b === undefined) { marks.push([sym(a)]); totals.push(null); i += 1; continue; }
    if (a + b === 10) {
      marks.push([sym(a), '/']);
      if (r[i + 2] !== undefined) { total += 10 + r[i + 2]; totals.push(total); } else totals.push(null);
    } else {
      marks.push([sym(a), sym(b)]); total += a + b; totals.push(total);
    }
    i += 2;
  }

  // 10th frame
  const t = r.slice(i), m = [];
  for (let k = 0; k < t.length; k++) {
    let fresh;
    if (k === 0) fresh = true;
    else if (k === 1) fresh = t[0] === 10;
    else fresh = (t[0] === 10 && t[1] === 10) || (t[0] !== 10 && t[0] + t[1] === 10);
    if (fresh) m.push(t[k] === 10 ? 'X' : sym(t[k]));
    else m.push(t[k - 1] + t[k] === 10 ? '/' : sym(t[k]));
  }
  marks.push(m);
  if (analyze(r).done) { total += t.reduce((a, b) => a + b, 0); totals.push(total); } else totals.push(null);

  const known = totals.filter((v) => v !== null);
  return { marks, totals, total: known.length ? known[known.length - 1] : 0 };
}
