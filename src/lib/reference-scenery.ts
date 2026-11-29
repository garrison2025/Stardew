import type {FarmMap, Terrain} from './map-model.ts';

const scenery = new WeakMap<FarmMap, FarmMap>();
const neighbors = [[-1,0],[1,0],[0,-1],[0,1]] as const;

// These layers are presentation only. Placement still reads the original reference mask.
export function referenceScenery(map: FarmMap): FarmMap {
  const rules = map.restrictions;
  if (rules?.source !== 'local-restriction-mask' || !/^local-starplan-[0-7]$/.test(map.id)) return map;
  const cached = scenery.get(map);
  if (cached) return cached;

  const {w, h} = map;
  const inside = (x: number, y: number) => x >= 0 && x < w && y >= 0 && y < h;
  const blocked = (x: number, y: number) => !inside(x, y) || rules.access[y * w + x] === 'N';
  const tiles: Terrain[] = map.tiles.map((_, i) => {
    const x = i % w, y = Math.floor(i / w);
    if (!blocked(x, y)) {
      if (rules.till[i] === 'T' || rules.till[i] === 'D') return 'soil';
      // The road paint here is a sandy color, with no road or placement rule.
      return map.id === 'local-starplan-6' ? 'road' : 'grass';
    }
    const river = map.id === 'local-starplan-1' && y >= 17;
    const coast = map.id === 'local-starplan-6' && y >= 20
      && (x < w * .14 || x >= w * .69 || y >= h * .67);
    if (river || coast) return 'water';
    if (neighbors.some(([dx, dy]) => !blocked(x + dx, y + dy))) return 'cliff';
    return 'forest';
  });

  // Standard's two enclosed obstacles get illustrated ponds. Do not paint
  // decorative water outside their blocked regions or infer water for other farms.
  if (map.id === 'local-starplan-0') {
    const seen = new Set<number>();
    for (const [x, y] of [[73, 31], [40, 53]]) {
      const first = y * w + x;
      if (!inside(x, y) || !blocked(x, y) || seen.has(first)) continue;
      const region = [first];
      seen.add(first);
      let touchesEdge = false;
      for (const i of region) {
        const xx = i % w, yy = Math.floor(i / w);
        for (const [dx, dy] of neighbors) {
          const nx = xx + dx, ny = yy + dy;
          if (!inside(nx, ny)) { touchesEdge = true; continue; }
          const next = ny * w + nx;
          if (!blocked(nx, ny) || seen.has(next)) continue;
          seen.add(next);
          region.push(next);
        }
      }
      if (!touchesEdge) for (const i of region) tiles[i] = 'water';
    }
  }

  for (let i = 0; i < tiles.length; i++) {
    const referenceTile = rules.till[i] === 'T' ? 'soil' : 'grass';
    if (map.tiles[i] !== referenceTile) tiles[i] = map.tiles[i];
  }

  const painted = {...map, tiles};
  scenery.set(map, painted);
  return painted;
}
