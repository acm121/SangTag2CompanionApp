import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ChallengeService } from '../../core/services/challenge.service';
import { ActiveChallenge } from '../../core/models/challenge.interface';
import { ChallengeCardComponent, DashboardMode } from '../challenge-card/challenge-card.component';
import { ChallengeDetailComponent } from '../challenge-detail/challenge-detail.component';
import { LevelTrackerComponent } from '../level-tracker/level-tracker.component';
import { AdminResetComponent } from '../admin-reset/admin-reset.component';

// Cheat code: 3× left, 3× right, 2× left, 2× right, 1× left, 1× right (header taps)
const CHEAT_SEQUENCE = ['L','L','L','R','R','R','L','L','R','R','L','R'] as const;
type CheatSide = 'L' | 'R';

@Component({
  selector: 'app-challenge-dashboard',
  standalone: true,
  imports: [
    ChallengeCardComponent,
    ChallengeDetailComponent,
    LevelTrackerComponent,
    AdminResetComponent,
  ],
  templateUrl: './challenge-dashboard.component.html',
  styleUrl: './challenge-dashboard.component.less',
})
export class ChallengeDashboardComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  protected service = inject(ChallengeService);

  mode = signal<DashboardMode>('normal');
  selectedIds = signal<number[]>([]);
  detailChallenge = signal<ActiveChallenge | null>(null);
  showLevelUpModal = signal(false);
  prizeToast = signal(false);
  cheatToast = signal(false);
  private prizeTimer: ReturnType<typeof setTimeout> | null = null;
  private cheatTimer: ReturnType<typeof setTimeout> | null = null;
  private cheatBuffer: CheatSide[] = [];

  readonly incompleteCount = computed(
    () => this.service.activeChallenges().filter(c => !c.completed).length
  );

  /** Level 1–3: can complete 2 via victory button. Level 4+: only 1. */
  readonly victoryLimit = computed(() => (this.service.level() >= 4 ? 1 : 2));

  readonly maxSelectionReached = computed(
    () => this.mode() === 'victory' && this.selectedIds().length >= this.victoryLimit()
  );

  ngOnInit(): void {
    if (!this.service.isStarted()) {
      this.router.navigate(['/start']);
      return;
    }
    if (this.service.allCompleted()) {
      this.showLevelUpModal.set(true);
    }
  }

  ngOnDestroy(): void {
    if (this.prizeTimer) clearTimeout(this.prizeTimer);
    if (this.cheatTimer) clearTimeout(this.cheatTimer);
  }

  onCardClick(challenge: ActiveChallenge): void {
    const m = this.mode();
    if (m === 'normal') {
      this.detailChallenge.set(challenge);
      return;
    }
    if (m === 'mulligan') {
      this.toggleId(challenge.id);
      return;
    }
    if (m === 'victory') {
      if (challenge.completed) return;
      const ids = this.selectedIds();
      if (ids.includes(challenge.id)) {
        this.selectedIds.update(list => list.filter(i => i !== challenge.id));
      } else if (ids.length < this.victoryLimit()) {
        this.selectedIds.update(list => [...list, challenge.id]);
      }
    }
  }

  private toggleId(id: number): void {
    this.selectedIds.update(ids =>
      ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id]
    );
  }

  enterMulliganMode(): void {
    this.mode.set('mulligan');
    this.selectedIds.set([]);
  }

  confirmMulligan(): void {
    this.service.mulligan(this.selectedIds());
    this.exitMode();
  }

  onVictoryClick(): void {
    const incomplete = this.service.activeChallenges().filter(c => !c.completed);
    if (incomplete.length === 0) return;

    if (incomplete.length === 1) {
      this.service.victoryComplete([incomplete[0].id]);
      this.afterCompletion();
    } else {
      this.mode.set('victory');
      this.selectedIds.set([]);
    }
  }

  confirmVictory(): void {
    this.service.victoryComplete(this.selectedIds());
    this.exitMode();
    this.afterCompletion();
  }

  cancelMode(): void {
    this.exitMode();
  }

  onChallengeComplete(id: number): void {
    this.service.markComplete(id);
    if (this.service.allCompleted()) {
      this.detailChallenge.set(null);
      this.showLevelUpModal.set(true);
    }
  }

  closeDetail(): void {
    this.detailChallenge.set(null);
  }

  onStartMinigame(challenge: ActiveChallenge): void {
    this.detailChallenge.set(null);
    this.router.navigate(['/minigame', challenge.minigameKey], {
      queryParams: { id: challenge.id },
    });
  }

  advanceLevel(): void {
    this.showLevelUpModal.set(false);
    if (this.service.hasNextLevel()) {
      this.service.levelUp();
    } else {
      this.service.resetGame();
      this.router.navigate(['/start']);
    }
  }

  isSelected(id: number): boolean {
    return this.selectedIds().includes(id);
  }

  private exitMode(): void {
    this.mode.set('normal');
    this.selectedIds.set([]);
  }

  private afterCompletion(): void {
    if (this.service.allCompleted()) {
      this.showLevelUpModal.set(true);
    } else {
      this.triggerPrizeToast();
    }
  }

  // ── Easter-egg cheat code ────────────────────────────────────────────────

  onHeaderTap(event: MouseEvent): void {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const side: CheatSide = event.clientX < rect.left + rect.width / 2 ? 'L' : 'R';

    this.cheatBuffer.push(side);
    if (this.cheatBuffer.length > CHEAT_SEQUENCE.length) {
      this.cheatBuffer.shift();
    }

    if (this.cheatBuffer.join('') === CHEAT_SEQUENCE.join('')) {
      this.cheatBuffer = [];
      this.activateCheat();
    }
  }

  private activateCheat(): void {
    if (this.service.mulliganAvailable()) return;
    this.service.unlockMulligan();
    if (this.cheatTimer) clearTimeout(this.cheatTimer);
    this.cheatToast.set(true);
    this.cheatTimer = setTimeout(() => this.cheatToast.set(false), 3500);
  }

  private triggerPrizeToast(): void {
    if (this.prizeTimer) clearTimeout(this.prizeTimer);
    this.prizeToast.set(true);
    this.prizeTimer = setTimeout(() => this.prizeToast.set(false), 3000);
  }
}
