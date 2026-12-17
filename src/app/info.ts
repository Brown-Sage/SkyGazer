import { ARCHIVE, BOSSES, ENEMY_DEFS, SECTORS, type BossId, type EnemyKind, type SectorId } from '../content/enemies';
import { MISSIONS, type MissionDef } from '../content/missions';
import { SHIPS, type ShipId, type SpecSlot } from '../content/ships';
import type { ProfileService } from '../profile/profile';
import { previewStats } from '../run/planner';

export function missionThreats(mission: MissionDef): string[] {
  const kinds = new Set<string>();
  let boss: BossId | null = null;
  const addEntries = (entries: Array<{ kind: EnemyKind }>): void => {
    for (const e of entries) {
      if (e.kind === 'boss') continue;
      if (e.kind === 'dummy') continue;
      kinds.add(ENEMY_DEFS[e.kind].name.toUpperCase());
    }
  };
  for (const st of mission.stages) {
    if (st.type === 'sweep') for (const f of st.formations) addEntries(f.entries);
    else if (st.type === 'hold') for (const p of st.pulses) addEntries(p.entries);
    else if (st.type === 'link') for (const p of st.pulses) addEntries(p.entries);
    else if (st.type === 'guard') for (const p of st.pulses) addEntries(p.entries);
    else if (st.type === 'hunt') {
      addEntries(st.targets);
      for (const p of st.pulses) addEntries(p.entries);
    } else if (st.type === 'duel') boss = st.boss;
  }
  const out = Array.from(kinds);
  if (boss) out.push(BOSSES[boss].name);
  return out;
}

export function missionPrimaryText(mission: MissionDef): string {
  return mission.stages
    .map((st) => {
      switch (st.type) {
        case 'sweep':
          return `Sweep ${st.formations.length} formations`;
        case 'hold':
          return `Hold ${st.duration} s`;
        case 'link':
          return `Link ${st.nodes} nodes`;
        case 'guard':
          return `Guard the relay ${st.duration} s`;
        case 'hunt':
          return `Hunt ${st.targets.length} marked elites in ${st.timeLimit} s`;
        case 'duel':
          return `Duel ${BOSSES[st.boss].name}`;
      }
    })
    .join(' → ');
}

export function bossNameVisible(profile: ProfileService, bossId: BossId): boolean {
  return profile.hasArchive(bossId) || profile.data.preferences.revealBossNames;
}

export function bossDisplayName(profile: ProfileService, bossId: BossId): string {
  const known = bossNameVisible(profile, bossId);
  return known ? BOSSES[bossId].name : 'UNDISCOVERED BOSS';
}

export function bossDisplaySub(profile: ProfileService, bossId: BossId): string {
  return bossNameVisible(profile, bossId) ? BOSSES[bossId].subtitle : 'Undiscovered signal';
}

export function shipSummary(profile: ProfileService, shipId: ShipId): string {
  const owned = profile.ownsShip(shipId);
  const st = profile.data.fleet.ships[shipId];
  const stats = previewStats(profile, shipId);
  const refit = owned ? `${st.refits.drive.equipped}/${st.refits.systems.equipped}/${st.refits.reactor.equipped}` : 'Loan 0/0/0';
  const spec = stats.spec ? SHIPS[shipId].specs[stats.spec === 'a' ? 0 : 1].name : 'Stock';
  return `${SHIPS[shipId].name} · ${SHIPS[shipId].role} · Refit ${refit} · ${spec}`;
}

export function loadoutSummary(profile: ProfileService, shipId: ShipId, spec: SpecSlot = null): string {
  const ship = SHIPS[shipId];
  const specName = spec ? ship.specs[spec === 'a' ? 0 : 1].name : 'Stock';
  const owned = profile.ownsShip(shipId);
  const st = profile.data.fleet.ships[shipId];
  const refit = owned ? `${st.refits.drive.equipped}/${st.refits.systems.equipped}/${st.refits.reactor.equipped}` : 'Loan';
  return `${ship.name} · Refit ${refit} · ${specName}`;
}

export function sectorName(sector: SectorId): string {
  return SECTORS[sector].name;
}

export function archiveKnown(profile: ProfileService, id: string): boolean {
  return profile.hasArchive(id);
}

export function archiveEntry(id: string) {
  return ARCHIVE.find((a) => a.id === id);
}

export function missionUnlockedMissionId(profile: ProfileService, missionId: string): boolean {
  return profile.isMissionUnlocked(missionId);
}

export function missionList(): MissionDef[] {
  return MISSIONS;
}

export function easiestUnlockTargets(profile: ProfileService): string {
  const locks = MISSIONS.filter((m) => !profile.isMissionUnlocked(m.id)).map((m) => m.id);
  if (locks.length === 0) return 'All missions unlocked';
  return `${locks[0]} locked`;
}
