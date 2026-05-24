import { Injectable, computed, signal } from '@angular/core';
import { ActiveChallenge, GameState } from '../models/challenge.interface';
import { CHALLENGES } from '../data/challenges.data';

const STORAGE_KEY = 'ygo_sang_tag_state';

@Injectable({ providedIn: 'root' })
export class ChallengeService {
  private readonly _state = signal<GameState>(this.loadState());

  readonly level = computed(() => this._state().level);
  readonly isStarted = computed(() => this._state().isStarted);
  readonly activeChallenges = computed(() => this._state().activeChallenges);
  readonly mulliganAvailable = computed(() => this._state().mulliganAvailable);
  readonly tokens = computed(() => this._state().tokens);
  readonly completedCount = computed(
    () => this._state().activeChallenges.filter(c => c.completed).length
  );
  readonly allCompleted = computed(
    () =>
      this._state().activeChallenges.length === 6 &&
      this._state().activeChallenges.every(c => c.completed)
  );
  readonly hasNextLevel = computed(() =>
    CHALLENGES.some(c => c.level === this._state().level + 1)
  );

  startGame(): void {
    const result = this.rollChallenges(1, []);
    this.setState({
      level: 1,
      isStarted: true,
      activeChallenges: result.active,
      usedChallengeIds: result.usedIds,
      mulliganAvailable: 1 < 4,
      tokens: 0,
    });
  }

  /**
   * Re-rolls challenges with the given IDs. Only usable once per level.
   * Replacements are drawn from the remaining pool (excluding already-used IDs).
   * If the pool is exhausted, the original challenge is kept.
   */
  mulligan(selectedIds: number[]): void {
    const state = this._state();
    if (!state.mulliganAvailable || selectedIds.length === 0) return;

    const remainingPool = CHALLENGES.filter(
      c => c.level === state.level && !state.usedChallengeIds.includes(c.id)
    );
    const shuffled = [...remainingPool].sort(() => Math.random() - 0.5);
    const newUsedIds = [...state.usedChallengeIds];

    const newActive = state.activeChallenges.map(c => {
      if (!selectedIds.includes(c.id)) return c;
      const replacement = shuffled.shift();
      if (!replacement) return c;
      newUsedIds.push(replacement.id);
      return { ...replacement, completed: false };
    });

    this.setState({
      ...state,
      activeChallenges: newActive,
      usedChallengeIds: newUsedIds,
      mulliganAvailable: false,
    });
  }

  markComplete(id: number): void {
    const state = this._state();
    const alreadyDone = state.activeChallenges.find(c => c.id === id)?.completed ?? false;
    const newActive = state.activeChallenges.map(c =>
      c.id === id ? { ...c, completed: true } : c
    );
    this.setState({
      ...state,
      activeChallenges: newActive,
      mulliganAvailable: false,
      tokens: alreadyDone ? state.tokens : state.tokens + 1,
    });
  }

  /**
   * Victory button: completes the provided IDs.
   * Level 1–3: up to 2. Level 4+: only 1.
   * If fewer remain than the limit, completes all of them.
   */
  victoryComplete(selectedIds: number[]): void {
    const state = this._state();
    const limit = state.level >= 4 ? 1 : 2;
    const incomplete = state.activeChallenges.filter(c => !c.completed);
    const toCompleteIds =
      incomplete.length <= limit
        ? incomplete.map(c => c.id)
        : selectedIds.slice(0, limit);

    const newActive = state.activeChallenges.map(c =>
      toCompleteIds.includes(c.id) ? { ...c, completed: true } : c
    );
    this.setState({
      ...state,
      activeChallenges: newActive,
      mulliganAvailable: false,
      tokens: state.tokens + toCompleteIds.length,
    });
  }

  levelUp(): void {
    const state = this._state();
    const nextLevel = state.level + 1;
    const result = this.rollChallenges(nextLevel, []);
    this.setState({
      level: nextLevel,
      isStarted: true,
      activeChallenges: result.active,
      usedChallengeIds: result.usedIds,
      mulliganAvailable: nextLevel < 4,
      tokens: state.tokens, // preserved across levels
    });
  }

  /** Spend one token (used by the shop). No-op if tokens === 0. */
  spendToken(): void {
    const state = this._state();
    if (state.tokens < 1) return;
    this.setState({ ...state, tokens: state.tokens - 1 });
  }

  /** Easter-egg cheat: force-enable the mulligan regardless of level. */
  unlockMulligan(): void {
    const state = this._state();
    if (state.mulliganAvailable) return;
    this.setState({ ...state, mulliganAvailable: true });
  }

  resetGame(): void {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('ygo_shop_wins');
    localStorage.removeItem('ygo_gacha_save');
    this.setState(this.defaultState());
  }

  private rollChallenges(
    level: number,
    excludeIds: number[]
  ): { active: ActiveChallenge[]; usedIds: number[] } {
    const pool = CHALLENGES.filter(
      c => c.level === level && !excludeIds.includes(c.id)
    );
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const picked = shuffled.slice(0, 6);
    return {
      active: picked.map(c => ({ ...c, completed: false })),
      usedIds: [...excludeIds, ...picked.map(c => c.id)],
    };
  }

  private setState(state: GameState): void {
    this._state.set(state);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  private loadState(): GameState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<GameState>;
        return { ...this.defaultState(), ...parsed };
      }
    } catch {
      // fall through to default
    }
    return this.defaultState();
  }

  private defaultState(): GameState {
    return {
      level: 1,
      isStarted: false,
      activeChallenges: [],
      usedChallengeIds: [],
      mulliganAvailable: false,
      tokens: 0,
    };
  }
}
