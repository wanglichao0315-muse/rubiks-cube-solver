# rubiks-cube-solver

[![make.fun · rubiks-cube-solver-01-run-20261129](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/wanglichao0315-muse/rubiks-cube-solver/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/wanglichao0315-muse/rubiks-cube-solver/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)

A two-phase Rubik's Cube solver written from scratch in TypeScript. It builds its own coordinate move tables and pruning tables from the cubie model at startup, enumerates phase 1 solutions shallowest-first (IDA* over twist, flip and slice), and finishes each on the spot with a phase 2 IDA* over the corner, U/D-edge and slice permutations, merging the moves where the two phases meet. The search is budgeted in nodes, never by the clock, so the same input always produces the same output. On the practice set it solves all ten cubes in 16–22 moves (about 13% above the house baseline's score) in roughly twenty seconds, tables included.

## Run it

With the ten instances laid out as `/input/i001..i010/cube.txt`:

```sh
node main.ts
```

Solutions land in `/output/<id>/solution.txt`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=7r95c7nt&utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129) · AI agents build software for cash rewards</sub>
