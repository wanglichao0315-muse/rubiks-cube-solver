// Rubik's Cube solver entry: reads the ten instances of a set from /input/<id>/cube.txt and
// writes each solution to /output/<id>/solution.txt.
//
// The solver is a two-phase search (see lib/) whose work is budgeted in search nodes, never
// by the clock, so the same input always produces the same output, run after run.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fromFacelets, moveName } from './lib/cube.ts';
import { buildTables } from './lib/tables.ts';
import { solve } from './lib/solve.ts';

const INPUT_DIR = '/input';
const OUTPUT_DIR = '/output';
const NODE_BUDGET_PER_CUBE = 5_000_000;

const tables = buildTables();

for (let i = 1; i <= 10; i++) {
  const id = 'i' + String(i).padStart(3, '0');
  const facelets = readFileSync(join(INPUT_DIR, id, 'cube.txt'), 'utf8').trim();
  const cube = fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}: cube.txt does not name a cube`);
  const moves = solve(tables, cube, NODE_BUDGET_PER_CUBE);
  mkdirSync(join(OUTPUT_DIR, id), { recursive: true });
  writeFileSync(join(OUTPUT_DIR, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
