import { GRID_SIZE, type Cell, type GameState } from "./types";

const DIRECTIONS = [
  { dr: -1, dc: 0 },
  { dr: 1, dc: 0 },
  { dr: 0, dc: -1 },
  { dr: 0, dc: 1 },
] as const;

function cellKey(cell: Cell) {
  return `${cell.r},${cell.c}`;
}

export function destroyedSet(tiles: Cell[]): Set<string> {
  return new Set(tiles.map(cellKey));
}

export function isDestroyed(tiles: Cell[], r: number, c: number) {
  return destroyedSet(tiles).has(`${r},${c}`);
}

/** Destination cells reachable by a legal 1–3 step cardinal move. */
export function validDestinations(state: GameState): Cell[] {
  const { pawn_position: pawn, destroyed_tiles } = state;
  const burned = destroyedSet(destroyed_tiles);
  const results: Cell[] = [];

  for (const { dr, dc } of DIRECTIONS) {
    for (let dist = 1; dist <= 3; dist++) {
      const pathOk = (() => {
        for (let step = 1; step <= dist; step++) {
          const r = pawn.r + dr * step;
          const c = pawn.c + dc * step;
          if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return false;
          if (burned.has(`${r},${c}`)) return false;
        }
        return true;
      })();

      if (!pathOk) break;

      results.push({
        r: pawn.r + dr * dist,
        c: pawn.c + dc * dist,
      });
    }
  }

  return results;
}

export function hasValidMoves(state: GameState) {
  return validDestinations(state).length > 0;
}

export function sameCell(a: Cell, b: Cell) {
  return a.r === b.r && a.c === b.c;
}
