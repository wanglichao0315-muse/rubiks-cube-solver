// Two-phase search with a fixed work budget, so two runs on the same input always walk the
// same nodes and return the same answer: the budget counts search nodes, never the clock.
//
// Phase 1 solutions (IDA* over twist/flip/slice with the two pruning tables) are enumerated
// shallowest first and each is finished on the spot by phase 2 (IDA* over the three
// permutation coordinates), which may use at most (best total so far - 1 - phase 1 length)
// moves. Most phase 2 attempts then die cheaply at a shallow bound; the ones with a genuinely
// short finish are found fast. A per-attempt node cap keeps one stubborn candidate from
// eating the whole budget. Where the two phases meet on the same face, the moves merge,
// which can save one or two more.

import { applyMove } from './cube.ts';
import type { Cubie } from './cube.ts';
import {
  getTwist, getFlip, getSlice, getCPerm, getUDPerm, getSlicePerm,
  PHASE2_MOVES,
} from './tables.ts';
import type { Tables } from './tables.ts';

const FACE_OF = (m: number): number => (m / 3) | 0;
const OPPOSITE = [3, 4, 5, 0, 1, 2]; // U<->D, R<->L, F<->B
const QUARTERS = [1, 2, 3]; // quarter turns for power 0, 1, 2
const INVERSE = [2, 1, 0]; // power of the inverse move, by power

function h1(t: Tables, twist: number, flip: number, slice: number): number {
  const a = t.pruneTwistSlice[twist * 495 + slice];
  const b = t.pruneFlipSlice[flip * 495 + slice];
  return a > b ? a : b;
}

function h2(t: Tables, cp: number, ud: number, sp: number): number {
  const a = t.pruneCpSlice[cp * 24 + sp];
  const b = t.pruneUdSlice[ud * 24 + sp];
  return a > b ? a : b;
}

interface Search {
  t: Tables;
  nodes: number;
  nodeBudget: number;
}

/** Phase 2 IDA*: a shortest solution of at most `limit` moves for a cube in the subgroup, or -1.
 *  Gives up on this candidate after `callBudget` nodes (counted on the shared counter). */
function phase2(s: Search, cp0: number, ud0: number, sp0: number, limit: number, out: number[], callBudget: number): number {
  const t = s.t;
  const deadline = s.nodes + callBudget;
  const path: number[] = [];
  let found = -1;

  const dfs = (cp: number, ud: number, sp: number, depth: number, bound: number, lastFace: number): boolean => {
    if (found >= 0) return true;
    if (++s.nodes > s.nodeBudget || s.nodes > deadline) return true;
    const ha = t.pruneCpSlice[cp * 24 + sp];
    const hb = t.pruneUdSlice[ud * 24 + sp];
    const h = ha > hb ? ha : hb;
    if (h === 0) {
      found = depth;
      out.length = 0;
      out.push(...path);
      return true;
    }
    if (depth + h > bound) return false;
    for (let mi = 0; mi < 10; mi++) {
      const m = PHASE2_MOVES[mi];
      const face = FACE_OF(m);
      if (face === lastFace) continue;
      // U and D commute: keep one fixed order to cut duplicates.
      if (lastFace === 3 && face === 0) continue;
      path.push(m);
      const hit = dfs(t.cpMove[cp * 10 + mi], t.udMove[ud * 10 + mi], t.slicePermMove[sp * 10 + mi], depth + 1, bound, face);
      path.pop();
      if (hit) return true;
    }
    return false;
  };

  const sa = t.pruneCpSlice[cp0 * 24 + sp0];
  const sb = t.pruneUdSlice[ud0 * 24 + sp0];
  const startH = sa > sb ? sa : sb;
  for (let bound = startH; bound <= limit; bound++) {
    if (dfs(cp0, ud0, sp0, 0, bound, -1)) break;
    if (s.nodes > s.nodeBudget || s.nodes > deadline) break;
  }
  return found;
}

/** Merge same-face neighbours (only ever needed where the two phases join). */
function merged(a: readonly number[], b: readonly number[]): number[] {
  const out = [...a, ...b];
  let i = a.length - 1;
  while (i >= 0 && i + 1 < out.length && FACE_OF(out[i]) === FACE_OF(out[i + 1])) {
    const q = (QUARTERS[out[i] % 3] + QUARTERS[out[i + 1] % 3]) % 4;
    if (q === 0) {
      out.splice(i, 2);
    } else {
      out.splice(i, 2, FACE_OF(out[i]) * 3 + (q === 1 ? 0 : q === 2 ? 1 : 2));
    }
    i--;
  }
  return out;
}

const PHASE2_CALL_BUDGET = 800_000;
const MAX_PHASE1_SOLUTIONS = 20_000;
const FIRST_FINISH_SLACK = 6; // the very first finish only looks this far past the lower bound

/** Solve one cube. Returns the move list (indices into the 18 moves). */
export function solve(t: Tables, cube: Cubie, nodeBudget: number): number[] {
  const s: Search = { t, nodes: 0, nodeBudget };
  let best: number[] = [];
  let bestLen = Infinity;
  let phase1Solutions = 0;

  const twist0 = getTwist(cube);
  const flip0 = getFlip(cube);
  const slice0 = getSlice(cube);
  const path: number[] = [];
  const cur: Cubie = { cp: cube.cp.slice(), co: cube.co.slice(), ep: cube.ep.slice(), eo: cube.eo.slice() };
  const tail: number[] = [];

  const dfs1 = (twist: number, flip: number, slice: number, depth: number, bound: number, lastFace: number): void => {
    if (s.nodes > s.nodeBudget || phase1Solutions >= MAX_PHASE1_SOLUTIONS) return;
    if (++s.nodes > s.nodeBudget) return;
    const ha = t.pruneTwistSlice[twist * 495 + slice];
    const hb = t.pruneFlipSlice[flip * 495 + slice];
    const h = ha > hb ? ha : hb;
    if (depth + h > bound) return;
    if (h === 0) {
      if (depth === bound) {
        phase1Solutions++;
        const cp = getCPerm(cur);
        const ud = getUDPerm(cur);
        const sp = getSlicePerm(cur);
        const bound2 = h2(t, cp, ud, sp);
        const limit = bestLen === Infinity
          ? bound2 + FIRST_FINISH_SLACK
          : Math.min(bestLen - 1 - depth, 24);
        if (limit >= bound2 && depth + bound2 < bestLen + 1) {
          const l2 = phase2(s, cp, ud, sp, limit, tail, PHASE2_CALL_BUDGET);
          if (l2 >= 0) {
            const full = merged(path, tail);
            if (full.length < bestLen) {
              bestLen = full.length;
              best = full;
            }
          }
        }
      }
      return; // a goal state is terminal in the enumeration
    }
    if (depth === bound) return;
    for (let m = 0; m < 18; m++) {
      const face = FACE_OF(m);
      if (face === lastFace) continue;
      if (lastFace >= 0 && OPPOSITE[face] === lastFace && face < lastFace) continue;
      path.push(m);
      applyMove(cur, m);
      dfs1(t.twistMove[twist * 18 + m], t.flipMove[flip * 18 + m], t.sliceMove[slice * 18 + m], depth + 1, bound, face);
      applyMove(cur, face * 3 + INVERSE[m % 3]);
      path.pop();
      if (s.nodes > s.nodeBudget || phase1Solutions >= MAX_PHASE1_SOLUTIONS) return;
    }
  };

  const startH = h1(t, twist0, flip0, slice0);
  for (let d1 = startH; d1 <= 12 && d1 < bestLen; d1++) {
    dfs1(twist0, flip0, slice0, 0, d1, -1);
    if (s.nodes > s.nodeBudget || phase1Solutions >= MAX_PHASE1_SOLUTIONS) break;
  }
  return best;
}
