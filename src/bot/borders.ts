import { findRebalancedProfileForCountry } from './countryProfiles.ts';
import type {
  CampaignTransitBaseRef,
  Country,
  ForeignBaseRequest,
  ForeignMilitaryBase,
  WopDatabase,
} from './types.ts';

/**
 * Symmetric real-world land borders across registered WOP BOT nations.
 */
const RAW_LAND_BORDERS: Record<string, readonly string[]> = {
  iran: ['turkey', 'iraq', 'pakistan', 'afghanistan'],
  turkey: ['iran', 'iraq'],
  iraq: ['iran', 'turkey', 'saudi'],
  saudi: ['iraq', 'yemen', 'uae'],
  yemen: ['saudi'],
  uae: ['saudi'],
  israel: ['egypt'],
  egypt: ['israel'],
  afghanistan: ['iran', 'pakistan', 'tajikistan', 'china'],
  pakistan: ['iran', 'afghanistan', 'india', 'china'],
  tajikistan: ['afghanistan', 'china'],
  india: ['pakistan', 'china'],
  china: ['russia', 'afghanistan', 'tajikistan', 'pakistan', 'india', 'north_korea'],
  north_korea: ['china', 'russia', 'south_korea'],
  south_korea: ['north_korea'],
  russia: ['ukraine', 'norway', 'china', 'north_korea'],
  ukraine: ['russia'],
  norway: ['russia'],
  germany: ['france', 'belgium', 'netherlands', 'switzerland'],
  france: ['germany', 'belgium', 'switzerland', 'italy', 'spain'],
  belgium: ['france', 'germany', 'netherlands'],
  netherlands: ['belgium', 'germany'],
  switzerland: ['france', 'germany', 'italy'],
  italy: ['france', 'switzerland'],
  spain: ['france', 'portugal'],
  portugal: ['spain'],
  brazil: ['argentina'],
  argentina: ['brazil'],
  usa: [],
  uk: [],
  japan: [],
};

export const LANDLOCKED_COUNTRY_KEYS = new Set<string>([
  'afghanistan',
  'tajikistan',
  'switzerland',
]);

const SYMMETRIC_LAND_BORDERS: Map<string, Set<string>> = (() => {
  const map = new Map<string, Set<string>>();
  for (const [k, neighbors] of Object.entries(RAW_LAND_BORDERS)) {
    if (!map.has(k)) map.set(k, new Set());
    for (const n of neighbors) {
      map.get(k)!.add(n);
      if (!map.has(n)) map.set(n, new Set());
      map.get(n)!.add(k);
    }
  }
  return map;
})();

export function getCanonicalBorderKey(country: Country): string {
  const profile = findRebalancedProfileForCountry(country.id, country.name, country.flag);
  return profile?.key ?? country.id;
}

export function isLandlockedCountry(country: Country): boolean {
  return LANDLOCKED_COUNTRY_KEYS.has(getCanonicalBorderKey(country));
}

function isCountryInactiveForTransit(country: Country): boolean {
  const allDead = country.cities.every(
    (city) => city.status === 'destroyed' || Math.max(0, Math.floor(city.population ?? 0)) <= 0,
  );
  if (allDead) return true;
  return /نابود|تخریب\s*کامل|destroyed|inactive|غیرفعال/i.test(country.status || '');
}

/**
 * Computes direct land neighbors between two countries in db, taking into account
 * real-world land borders + any captured cities' original country territories.
 */
export function getDirectLandNeighborCountryIds(db: WopDatabase, country: Country): string[] {
  const countryByKey = new Map<string, Country[]>();
  const countryById = new Map<string, Country>();
  for (const c of db.countries) {
    countryById.set(c.id, c);
    const ck = getCanonicalBorderKey(c);
    const arr = countryByKey.get(ck) ?? [];
    arr.push(c);
    countryByKey.set(ck, arr);
  }

  // Gather canonical territory keys controlled by `country` (homeland + captured enemy cities)
  const ownedTerritoryKeys = new Set<string>([getCanonicalBorderKey(country)]);
  for (const city of country.cities) {
    const origId = city.capturedFromCountryId || city.originalCountryId;
    if (!origId || origId === country.id) continue;
    const origCountry = countryById.get(origId);
    if (origCountry) {
      ownedTerritoryKeys.add(getCanonicalBorderKey(origCountry));
    }
  }

  const neighborIds = new Set<string>();
  for (const tKey of ownedTerritoryKeys) {
    const directKeys = SYMMETRIC_LAND_BORDERS.get(tKey);
    if (!directKeys) continue;
    for (const nk of directKeys) {
      for (const peer of countryByKey.get(nk) ?? []) {
        if (peer.id !== country.id) {
          neighborIds.add(peer.id);
        }
      }
    }
  }
  return Array.from(neighborIds);
}

function toTransitBaseRef(base: ForeignMilitaryBase): CampaignTransitBaseRef {
  return {
    baseId: base.id,
    baseName: base.baseName,
    hostCountryId: base.hostCountryId,
    hostCountryName: base.hostCountryName,
    hostCityId: base.hostCityId,
    hostCityName: base.hostCityName,
  };
}

export function getActiveForeignBaseInCountry(
  db: WopDatabase,
  ownerCountryId: string,
  hostCountryId: string,
): ForeignMilitaryBase | undefined {
  const hostCountry = db.countries.find((c) => c.id === hostCountryId);
  return (db.foreignMilitaryBases ?? []).find((b) => {
    if (b.status !== 'active' || b.ownerCountryId !== ownerCountryId || b.hostCountryId !== hostCountryId) {
      return false;
    }
    if (hostCountry) {
      const hostCity = hostCountry.cities.find((c) => c.id === b.hostCityId);
      if (hostCity && (hostCity.status === 'destroyed' || Math.max(0, Math.floor(hostCity.population ?? 0)) <= 0)) {
        return false;
      }
    }
    return true;
  });
}

export function hasActiveForeignBaseInside(
  db: WopDatabase,
  ownerCountryId: string,
  hostCountryId: string,
): boolean {
  return Boolean(getActiveForeignBaseInCountry(db, ownerCountryId, hostCountryId));
}

export function getTransitCountryBaseState(
  db: WopDatabase,
  requesterCountryId: string,
  hostCountryId: string,
):
  | { status: 'approved'; base: ForeignMilitaryBase; ref: CampaignTransitBaseRef }
  | { status: 'pending'; request: ForeignBaseRequest }
  | { status: 'rejected' }
  | { status: 'missing' } {
  const activeBase = getActiveForeignBaseInCountry(db, requesterCountryId, hostCountryId);
  if (activeBase) {
    return { status: 'approved', base: activeBase, ref: toTransitBaseRef(activeBase) };
  }
  const pendingReq = (db.foreignBaseRequests ?? []).find(
    (r) =>
      r.status === 'pending' &&
      r.requestingCountryId === requesterCountryId &&
      r.hostCountryId === hostCountryId,
  );
  if (pendingReq) {
    return { status: 'pending', request: pendingReq };
  }
  const hasRejected = (db.foreignBaseRequests ?? []).some(
    (r) =>
      r.status === 'rejected' &&
      r.requestingCountryId === requesterCountryId &&
      r.hostCountryId === hostCountryId,
  );
  if (hasRejected) {
    return { status: 'rejected' };
  }
  return { status: 'missing' };
}

export type ExpeditionBorderEvaluation =
  | {
      mode: 'direct_border';
      reason: 'land_border' | 'captured_border' | 'staging_base_inside_target';
      stagingBaseRef?: CampaignTransitBaseRef;
    }
  | {
      mode: 'approved_transit';
      pathCountryIds: string[];
      transitCountryIds: string[];
      transitBaseRefs: CampaignTransitBaseRef[];
    }
  | {
      mode: 'needs_transit';
      pathCountryIds: string[];
      transitCountryIds: string[];
      missingTransitCountryIds: string[];
      pendingTransitCountryIds: string[];
      rejectedTransitCountryIds: string[];
      approvedTransitBaseRefs: CampaignTransitBaseRef[];
    }
  | {
      mode: 'no_land_route';
      reason: string;
    };

/**
 * Evaluates whether `attackerId` can launch a land campaign against `targetId`:
 * 1) Active foreign military base stationed inside the target country -> immediate access
 * 2) Direct real-world land border (or adjacent captured territory) -> immediate access
 * 3) Indirect overland path via intermediate countries -> requires an active Foreign Military Base
 *    approved via the existing Military Base Request system in every transit country along the path
 * 4) Island/overseas without a staging base or no overland path -> denied cleanly
 */
export function evaluateExpeditionAccess(
  db: WopDatabase,
  attackerId: string,
  targetId: string,
): ExpeditionBorderEvaluation {
  const attacker = db.countries.find((c) => c.id === attackerId);
  const target = db.countries.find((c) => c.id === targetId);
  if (!attacker || !target || attacker.id === target.id) {
    return {
      mode: 'no_land_route',
      reason: 'کشور مبدا یا مقصد معتبر نیست.',
    };
  }

  // 1) Active foreign military base stationed directly inside the target country
  const stagingBase = getActiveForeignBaseInCountry(db, attacker.id, target.id);
  if (stagingBase) {
    return {
      mode: 'direct_border',
      reason: 'staging_base_inside_target',
      stagingBaseRef: toTransitBaseRef(stagingBase),
    };
  }

  // 2) Direct real-world land border (or adjacent captured territory)
  const directNeighbors = getDirectLandNeighborCountryIds(db, attacker);
  if (directNeighbors.includes(target.id)) {
    const ownProfileKey = getCanonicalBorderKey(attacker);
    const targetKey = getCanonicalBorderKey(target);
    const isNativeBorder = SYMMETRIC_LAND_BORDERS.get(ownProfileKey)?.has(targetKey) ?? false;
    return {
      mode: 'direct_border',
      reason: isNativeBorder ? 'land_border' : 'captured_border',
    };
  }

  // 3) BFS overland paths from attacker first; only fall back to overseas active foreign-base
  // hubs when no contiguous overland path exists from the attacker's homeland continent.
  const countryMap = new Map(db.countries.map((c) => [c.id, c]));
  const adjCache = new Map<string, string[]>();
  const neighborsOf = (cid: string): string[] => {
    if (!adjCache.has(cid)) {
      const c = countryMap.get(cid);
      adjCache.set(cid, c ? getDirectLandNeighborCountryIds(db, c) : []);
    }
    return adjCache.get(cid)!;
  };

  const MAX_DEPTH = 6;
  const runBfs = (initialQueues: Array<{ path: string[] }>): string[][] => {
    const found: string[][] = [];
    const q = [...initialQueues];
    while (q.length > 0 && found.length < 40) {
      const { path } = q.shift()!;
      const currentId = path[path.length - 1]!;
      if (path.length >= MAX_DEPTH) continue;

      for (const nextId of neighborsOf(currentId)) {
        if (path.includes(nextId)) continue;
        if (nextId === target.id) {
          found.push([...path, target.id]);
          continue;
        }
        const nextCountry = countryMap.get(nextId);
        if (!nextCountry || isCountryInactiveForTransit(nextCountry)) continue;
        q.push({ path: [...path, nextId] });
      }
    }
    return found;
  };

  let allRoutes = runBfs([{ path: [attacker.id] }]);
  if (allRoutes.length === 0) {
    const overseasQueues: Array<{ path: string[] }> = [];
    const seenHubs = new Set<string>();
    for (const base of db.foreignMilitaryBases ?? []) {
      if (
        base.status === 'active' &&
        base.ownerCountryId === attacker.id &&
        base.hostCountryId !== attacker.id &&
        base.hostCountryId !== target.id &&
        !seenHubs.has(base.hostCountryId) &&
        getActiveForeignBaseInCountry(db, attacker.id, base.hostCountryId)
      ) {
        seenHubs.add(base.hostCountryId);
        overseasQueues.push({ path: [attacker.id, base.hostCountryId] });
      }
    }
    if (overseasQueues.length > 0) {
      allRoutes = runBfs(overseasQueues);
    }
  }

  if (allRoutes.length === 0) {
    return {
      mode: 'no_land_route',
      reason: `کشور ${attacker.name} مرز زمینی مستقیم یا مسیر زمینی پیوسته‌ای به ${target.name} ندارد (برای حمله از مسیر کشورهای دیگر باید پایگاه نظامی یا مرز پیوسته در آن قاره داشته باشید).`,
    };
  }

  // Score candidate routes:
  // 1) Completely approved active military bases in every transit country wins immediately
  // 2) Prefer routes without rejected base requests, connected Telegram groups, fewest hops, fewest missing bases
  interface ScoredRoute {
    path: string[];
    transitIds: string[];
    approvedBaseRefs: CampaignTransitBaseRef[];
    pendingIds: string[];
    missingIds: string[];
    rejectedIds: string[];
    groupPenalty: number;
  }
  const candidateRoutes: ScoredRoute[] = [];

  for (const path of allRoutes) {
    const transitIds = path.slice(1, -1);
    const approvedBaseRefs: CampaignTransitBaseRef[] = [];
    const pendingIds: string[] = [];
    const missingIds: string[] = [];
    const rejectedIds: string[] = [];
    let groupPenalty = 0;

    for (const tid of transitIds) {
      const baseState = getTransitCountryBaseState(db, attacker.id, tid);
      if (baseState.status === 'approved') {
        approvedBaseRefs.push(baseState.ref);
      } else if (baseState.status === 'pending') {
        pendingIds.push(tid);
      } else if (baseState.status === 'rejected') {
        rejectedIds.push(tid);
        missingIds.push(tid);
      } else {
        missingIds.push(tid);
      }
      const tc = countryMap.get(tid);
      if (baseState.status !== 'approved' && (!tc || tc.groupId === null)) {
        groupPenalty += 100;
      }
    }

    candidateRoutes.push({
      path,
      transitIds,
      approvedBaseRefs,
      pendingIds,
      missingIds,
      rejectedIds,
      groupPenalty,
    });
  }

  candidateRoutes.sort((a, b) => {
    const aUnapproved = a.missingIds.length + a.pendingIds.length;
    const bUnapproved = b.missingIds.length + b.pendingIds.length;
    if (aUnapproved === 0 && bUnapproved > 0) return -1;
    if (bUnapproved === 0 && aUnapproved > 0) return 1;
    if (a.rejectedIds.length !== b.rejectedIds.length) return a.rejectedIds.length - b.rejectedIds.length;
    if (a.groupPenalty !== b.groupPenalty) return a.groupPenalty - b.groupPenalty;
    if (a.transitIds.length !== b.transitIds.length) return a.transitIds.length - b.transitIds.length;
    return a.missingIds.length - b.missingIds.length;
  });

  const best = candidateRoutes[0]!;
  if (best.missingIds.length === 0 && best.pendingIds.length === 0) {
    return {
      mode: 'approved_transit',
      pathCountryIds: best.path,
      transitCountryIds: best.transitIds,
      transitBaseRefs: best.approvedBaseRefs,
    };
  }

  return {
    mode: 'needs_transit',
    pathCountryIds: best.path,
    transitCountryIds: best.transitIds,
    missingTransitCountryIds: best.missingIds,
    pendingTransitCountryIds: best.pendingIds,
    rejectedTransitCountryIds: best.rejectedIds,
    approvedTransitBaseRefs: best.approvedBaseRefs,
  };
}
