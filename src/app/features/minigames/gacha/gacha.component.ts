import { Component, OnInit, OnDestroy, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ChallengeService } from '../../../core/services/challenge.service';
import { CHALLENGES } from '../../../core/data/challenges.data';
import { Challenge } from '../../../core/models/challenge.interface';

// ── Action definitions ────────────────────────────────────────────────────────
export interface GachaAction {
  id: string;
  label: string;
  icon: string;
}

export const ALL_ACTIONS: GachaAction[] = [
  { id: 'special_summon',  label: 'Special Summon',    icon: '⭐' },
  { id: 'spell',           label: 'Spell Card',         icon: '📜' },
  { id: 'trap',            label: 'Trap Card',          icon: '⚠️' },
  { id: 'monster_effect',  label: 'Monster Effect',     icon: '⚡' },
  { id: 'search',          label: 'Deck → Hand',        icon: '🔍' },
  { id: 'extra_deck',      label: 'Extra Deck Summon',  icon: '💎' },
  { id: 'attack',          label: 'Attack',             icon: '⚔️' },
  { id: 'set',             label: 'Set a Card',         icon: '📋' },
];

// ── Scan animation (faster than shop) ────────────────────────────────────────
const FAST_STEPS   = 12;
const FAST_DELAY   = 50;
const DECEL_DELAYS = [100, 130, 170, 220, 280, 360, 450];

const LP_COST = 600;

// ── State persistence ─────────────────────────────────────────────────────────
const SAVE_KEY = 'ygo_gacha_save';

interface GachaSave {
  challengeId: number;
  phase: 'gacha' | 'playing';
  unlockedIds: string[];
}

function loadSave(): GachaSave | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? (JSON.parse(raw) as GachaSave) : null;
  } catch { return null; }
}

function writeSave(save: GachaSave): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
}

function clearSave(): void {
  localStorage.removeItem(SAVE_KEY);
}

type GachaPhase = 'rules' | 'gacha' | 'playing' | 'result';

@Component({
  selector: 'app-gacha',
  standalone: true,
  imports: [],
  templateUrl: './gacha.component.html',
  styleUrl: './gacha.component.less',
})
export class GachaComponent implements OnInit, OnDestroy {
  private route   = inject(ActivatedRoute);
  private router  = inject(Router);
  private service = inject(ChallengeService);

  // ── State ─────────────────────────────────────────────────────────────────────
  challenge    = signal<Challenge | null>(null);
  phase        = signal<GachaPhase>('rules');
  won          = signal<boolean | null>(null);

  unlockedIds  = signal<ReadonlySet<string>>(new Set());
  isScanning   = signal(false);
  highlightIdx = signal(-1);
  winnerIdx    = signal(-1);

  readonly actions = ALL_ACTIONS;
  readonly lpCost  = LP_COST;

  // ── Computed ──────────────────────────────────────────────────────────────────
  readonly availablePool = computed(() => {
    const unlocked = this.unlockedIds();
    return ALL_ACTIONS.filter(a => !unlocked.has(a.id)).map(a => a.id);
  });

  readonly allUnlocked = computed(() => this.unlockedIds().size === ALL_ACTIONS.length);
  readonly canRoll     = computed(() => !this.isScanning() && !this.allUnlocked());

  private pendingTimeouts: ReturnType<typeof setTimeout>[] = [];

  // ── Lifecycle ─────────────────────────────────────────────────────────────────
  ngOnInit(): void {
    const id    = Number(this.route.snapshot.queryParamMap.get('id'));
    const found = CHALLENGES.find(c => c.id === id) ?? null;
    if (!found || found.minigameKey !== 'gacha') {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.challenge.set(found);

    // Resume saved state if available for this challenge
    const save = loadSave();
    if (save?.challengeId === id) {
      this.unlockedIds.set(new Set(save.unlockedIds));
      this.phase.set(save.phase);
    }
  }

  ngOnDestroy(): void {
    this.clearTimeouts();
  }

  // ── Navigation ────────────────────────────────────────────────────────────────
  goBack(): void {
    this.clearTimeouts();
    const p = this.phase();
    // Persist state when leaving gacha or playing phase so player can resume
    if (p === 'gacha' || p === 'playing') {
      const c = this.challenge();
      if (c) {
        writeSave({
          challengeId: c.id,
          phase: p,
          unlockedIds: Array.from(this.unlockedIds()),
        });
      }
    }
    this.router.navigate(['/dashboard']);
  }

  finish(): void {
    this.router.navigate(['/dashboard']);
  }

  // ── Phase transitions ─────────────────────────────────────────────────────────
  startGacha(): void {
    this.phase.set('gacha');
  }

  startPlaying(): void {
    this.clearTimeouts();
    this.highlightIdx.set(-1);
    this.winnerIdx.set(-1);
    // Persist that we entered the playing phase
    const c = this.challenge();
    if (c) {
      writeSave({
        challengeId: c.id,
        phase: 'playing',
        unlockedIds: Array.from(this.unlockedIds()),
      });
    }
    this.phase.set('playing');
  }

  succeed(): void {
    clearSave();
    const c = this.challenge();
    if (c) this.service.markComplete(c.id);
    this.won.set(true);
    this.phase.set('result');
  }

  failChallenge(): void {
    clearSave();
    this.won.set(false);
    this.phase.set('result');
  }

  // ── Roll ──────────────────────────────────────────────────────────────────────
  roll(): void {
    if (!this.canRoll()) return;

    const pool   = this.availablePool();
    const newId  = pool[Math.floor(Math.random() * pool.length)];
    const newIdx = ALL_ACTIONS.findIndex(a => a.id === newId);

    this.isScanning.set(true);
    this.highlightIdx.set(-1);
    this.winnerIdx.set(-1);
    this.clearTimeouts();

    const sequence = this.buildSequence(newIdx);
    let elapsed = 0;

    sequence.forEach((cellIdx, step) => {
      const delay = step < FAST_STEPS
        ? FAST_DELAY
        : DECEL_DELAYS[Math.min(step - FAST_STEPS, DECEL_DELAYS.length - 1)];
      elapsed += delay;

      const to = setTimeout(() => {
        this.highlightIdx.set(cellIdx);

        if (step === sequence.length - 1) {
          const finalTo = setTimeout(() => {
            this.winnerIdx.set(newIdx);
            this.highlightIdx.set(-1);
            this.isScanning.set(false);
            const next = new Set(this.unlockedIds());
            next.add(newId);
            this.unlockedIds.set(next);
            // Auto-save after each unlock so nothing is lost
            const c = this.challenge();
            if (c) {
              writeSave({
                challengeId: c.id,
                phase: 'gacha',
                unlockedIds: Array.from(next),
              });
            }
          }, 500);
          this.pendingTimeouts.push(finalTo);
        }
      }, elapsed);

      this.pendingTimeouts.push(to);
    });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────────
  isUnlocked(id: string): boolean {
    return this.unlockedIds().has(id);
  }

  private buildSequence(targetIdx: number): number[] {
    const count = ALL_ACTIONS.length;
    const seq: number[] = [];
    let last = -1;

    for (let i = 0; i < FAST_STEPS; i++) {
      let next: number;
      do { next = Math.floor(Math.random() * count); } while (next === last);
      seq.push(next);
      last = next;
    }

    for (let i = 0; i < DECEL_DELAYS.length - 1; i++) {
      let next: number;
      do { next = Math.floor(Math.random() * count); } while (next === targetIdx || next === last);
      seq.push(next);
      last = next;
    }

    seq.push(targetIdx);
    return seq;
  }

  private clearTimeouts(): void {
    this.pendingTimeouts.forEach(t => clearTimeout(t));
    this.pendingTimeouts = [];
  }
}
