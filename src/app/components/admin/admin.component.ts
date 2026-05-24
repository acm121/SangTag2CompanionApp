import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface AdminPlayer {
  id: string;
  name: string;
  level: number;    // 1–4
  completed: number; // challenges done in current level, 0–6
}

export interface AdminMatch {
  playerIds: string[]; // length 2 or 3
}

export interface AdminRound {
  matches: AdminMatch[];
}

export interface AdminState {
  players: AdminPlayer[];
  rounds: AdminRound[]; // confirmed round history
}

// ── Persistence ───────────────────────────────────────────────────────────────

const SAVE_KEY = 'ygo_admin';

function loadAdminState(): AdminState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw) as AdminState;
  } catch { /* ignore */ }
  return defaultAdminState();
}

function saveAdminState(state: AdminState): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function defaultAdminState(): AdminState {
  return {
    players: Array.from({ length: 7 }, (_, i) => ({
      id: `p${i + 1}`,
      name: '',
      level: 1,
      completed: 0,
    })),
    rounds: [],
  };
}

// ── Score helpers ─────────────────────────────────────────────────────────────

export function calcScore(p: AdminPlayer): number {
  return (p.level - 1) * 6 + p.completed;
}

// ── Matchmaking algorithm ─────────────────────────────────────────────────────
//
// For 7 players: 1 three-way match + 2 one-v-one matches
//
// Selection of the three-way group:
//   Priority = threeWayCount × 1000 + |rank - 3.5| × 10
//   (prefer players who've had fewest 3-way duels; tiebreak: middle ranks)
//
// Pairing of remaining 4:
//   Try all 3 possible splits; score = repeatPenalty × 100 + scoreDiff
//   Pick lowest-cost split.

export function generateMatchups(players: AdminPlayer[], rounds: AdminRound[]): AdminMatch[] {
  const valid = players.filter(p => p.name.trim().length > 0);
  if (valid.length < 4) return [];

  // Build history stats
  const threeWayCount: Record<string, number> = {};
  const facedCount: Record<string, Record<string, number>> = {};

  valid.forEach(p => {
    threeWayCount[p.id] = 0;
    facedCount[p.id] = {};
    valid.forEach(q => { if (q.id !== p.id) facedCount[p.id][q.id] = 0; });
  });

  for (const round of rounds) {
    for (const match of round.matches) {
      if (match.playerIds.length >= 3) {
        match.playerIds.forEach(id => { if (id in threeWayCount) threeWayCount[id]++; });
      }
      for (let i = 0; i < match.playerIds.length - 1; i++) {
        for (let j = i + 1; j < match.playerIds.length; j++) {
          const a = match.playerIds[i], b = match.playerIds[j];
          if (facedCount[a]?.[b] !== undefined) {
            facedCount[a][b]++;
            facedCount[b][a]++;
          }
        }
      }
    }
  }

  // Sort valid players by score descending (rank 0 = best)
  const ranked = [...valid].sort((a, b) => calcScore(b) - calcScore(a));

  if (valid.length === 7) {
    // Pick 3 for the three-way match
    const withPriority = ranked.map((p, idx) => ({
      p,
      priority: threeWayCount[p.id] * 1000 + Math.abs(idx - 3) * 10,
    }));
    withPriority.sort((a, b) => a.priority - b.priority);

    const twSet = new Set(withPriority.slice(0, 3).map(x => x.p.id));
    const twGroup = ranked.filter(p => twSet.has(p.id));
    const rest    = ranked.filter(p => !twSet.has(p.id)); // exactly 4

    // Try all 3 pairings of rest[0..3]
    const pairCost = (i: number, j: number): number =>
      (facedCount[rest[i].id]?.[rest[j].id] ?? 0) * 100 +
      Math.abs(calcScore(rest[i]) - calcScore(rest[j]));

    const options = [
      { a: [0, 1], b: [2, 3] },
      { a: [0, 2], b: [1, 3] },
      { a: [0, 3], b: [1, 2] },
    ];

    const best = options
      .map(o => ({ o, cost: pairCost(o.a[0], o.a[1]) + pairCost(o.b[0], o.b[1]) }))
      .sort((x, y) => x.cost - y.cost)[0].o;

    return [
      { playerIds: twGroup.map(p => p.id) },
      { playerIds: [rest[best.a[0]].id, rest[best.a[1]].id] },
      { playerIds: [rest[best.b[0]].id, rest[best.b[1]].id] },
    ];
  }

  // Fallback for other counts: pair by adjacent rank; 3-way if odd
  const result: AdminMatch[] = [];
  let i = 0;
  if (valid.length % 2 === 1) {
    result.push({ playerIds: [ranked[0].id, ranked[1].id, ranked[2].id] });
    i = 3;
  }
  for (; i < ranked.length - 1; i += 2) {
    result.push({ playerIds: [ranked[i].id, ranked[i + 1].id] });
  }
  return result;
}

// ── Component ─────────────────────────────────────────────────────────────────

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.less',
})
export class AdminComponent {
  private router = inject(Router);

  // ── Persisted state ─────────────────────────────────────────────────────────
  state = signal<AdminState>(loadAdminState());

  // ── Ephemeral UI state ──────────────────────────────────────────────────────
  pendingMatches = signal<AdminMatch[] | null>(null);
  showHistory    = signal(false);

  // ── Computed views ──────────────────────────────────────────────────────────
  readonly leaderboard = computed(() =>
    [...this.state().players]
      .filter(p => p.name.trim().length > 0)
      .sort((a, b) => calcScore(b) - calcScore(a))
      .map((p, i) => ({ ...p, score: calcScore(p), rank: i + 1 }))
  );

  readonly rounds = computed(() => this.state().rounds);

  readonly canGenerate = computed(() =>
    this.state().players.filter(p => p.name.trim().length > 0).length >= 4
  );

  readonly canConfirm = computed(() => (this.pendingMatches()?.length ?? 0) > 0);

  readonly levelOptions = [1, 2, 3, 4];
  readonly completedOptions = [0, 1, 2, 3, 4, 5, 6];

  // ── Player helpers ──────────────────────────────────────────────────────────
  get players(): AdminPlayer[] { return this.state().players; }

  updatePlayers(players: AdminPlayer[]): void {
    const next = { ...this.state(), players };
    this.state.set(next);
    saveAdminState(next);
    this.pendingMatches.set(null); // stale pairings after edit
  }

  onPlayerChange(): void {
    const next = { ...this.state() };
    this.state.set({ ...next });
    saveAdminState(next);
    this.pendingMatches.set(null);
  }

  trackById(_: number, p: AdminPlayer): string { return p.id; }

  playerName(id: string): string {
    return this.state().players.find(p => p.id === id)?.name ?? id;
  }

  matchLabel(ids: string[], sep: string): string {
    return ids.map(id => this.playerName(id)).join(sep);
  }

  // ── Matchmaking ─────────────────────────────────────────────────────────────
  generatePairings(): void {
    const matches = generateMatchups(this.state().players, this.state().rounds);
    this.pendingMatches.set(matches.length > 0 ? matches : null);
  }

  confirmRound(): void {
    const matches = this.pendingMatches();
    if (!matches) return;
    const next: AdminState = {
      ...this.state(),
      rounds: [...this.state().rounds, { matches }],
    };
    this.state.set(next);
    saveAdminState(next);
    this.pendingMatches.set(null);
  }

  clearHistory(): void {
    if (!confirm('Gesamte Runden-History löschen?')) return;
    const next: AdminState = { ...this.state(), rounds: [] };
    this.state.set(next);
    saveAdminState(next);
    this.pendingMatches.set(null);
  }

  resetAll(): void {
    if (!confirm('Alle Daten zurücksetzen (Spieler + History)?')) return;
    const next = defaultAdminState();
    this.state.set(next);
    saveAdminState(next);
    this.pendingMatches.set(null);
  }

  // ── Per-player stats for display ────────────────────────────────────────────
  threeWayCount(id: string): number {
    return this.state().rounds.reduce((sum, r) =>
      sum + r.matches.filter(m => m.playerIds.length >= 3 && m.playerIds.includes(id)).length, 0);
  }

  facedCount(id: string): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const round of this.state().rounds) {
      for (const match of round.matches) {
        if (!match.playerIds.includes(id)) continue;
        for (const opp of match.playerIds) {
          if (opp !== id) counts[opp] = (counts[opp] ?? 0) + 1;
        }
      }
    }
    return counts;
  }

  // ── Navigation ──────────────────────────────────────────────────────────────
  goBack(): void {
    this.router.navigate(['/start']);
  }
}
