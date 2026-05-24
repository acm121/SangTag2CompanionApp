import { Component, OnInit, OnDestroy, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ChallengeService } from '../../../core/services/challenge.service';
import { CHALLENGES } from '../../../core/data/challenges.data';
import { Challenge } from '../../../core/models/challenge.interface';

type Phase = 'rules' | 'opponent' | 'banish' | 'challenger' | 'result';

const DICE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

function randomDie(): number { return Math.floor(Math.random() * 6) + 1; }

@Component({
  selector: 'app-runickdice',
  standalone: true,
  imports: [],
  templateUrl: './runickdice.component.html',
  styleUrl: './runickdice.component.less',
})
export class RunickDiceComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(ChallengeService);

  challenge = signal<Challenge | null>(null);
  phase = signal<Phase>('rules');

  // ── Opponent state ─────────────────────────────────────────────────────────
  opponentDice = signal<number[]>([]);
  opponentRolled = signal(false);
  selectedDie = signal<number | null>(null);  // index of die chosen for reroll
  rerollUsed = signal(false);

  // ── Challenger state ───────────────────────────────────────────────────────
  banishedCards = signal(0);   // always a multiple of 2
  challengerDice = signal<number[]>([]);
  challengerRolled = signal(false);

  isRolling = signal(false);
  won = signal<boolean | null>(null);

  private animInterval: ReturnType<typeof setInterval> | null = null;

  // ── Computed ───────────────────────────────────────────────────────────────

  readonly opponentTotal = computed(() =>
    this.opponentDice().reduce((a, b) => a + b, 0)
  );
  readonly challengerDiceCount = computed(() =>
    Math.floor(this.banishedCards() / 2)
  );
  readonly challengerTotal = computed(() =>
    this.challengerDice().reduce((a, b) => a + b, 0)
  );
  readonly challengerPlaceholders = computed(() =>
    Array.from({ length: this.challengerDiceCount() })
  );
  readonly challengerBeatsOpponent = computed(() =>
    this.challengerTotal() > this.opponentTotal()
  );

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  ngOnInit(): void {
    const id = Number(this.route.snapshot.queryParamMap.get('id'));
    const found = CHALLENGES.find(c => c.id === id) ?? null;
    if (!found || found.minigameKey !== 'runickdice') {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.challenge.set(found);
  }

  ngOnDestroy(): void {
    this.clearAnim();
  }

  // ── Rules → Start ──────────────────────────────────────────────────────────

  startGame(): void {
    this.opponentDice.set([]);
    this.opponentRolled.set(false);
    this.selectedDie.set(null);
    this.rerollUsed.set(false);
    this.banishedCards.set(0);
    this.challengerDice.set([]);
    this.challengerRolled.set(false);
    this.won.set(null);
    this.phase.set('opponent');
  }

  // ── Opponent phase ─────────────────────────────────────────────────────────

  rollOpponent(): void {
    this.selectedDie.set(null);
    this.animateRoll(3, null, [], vals => this.opponentDice.set(vals), final => {
      this.opponentDice.set(final);
      this.opponentRolled.set(true);
    });
  }

  selectDie(index: number): void {
    if (this.rerollUsed() || this.isRolling()) return;
    // Toggle selection: tap same die again to deselect
    this.selectedDie.set(this.selectedDie() === index ? null : index);
  }

  rerollSelected(): void {
    const idx = this.selectedDie();
    if (idx === null || this.rerollUsed() || this.isRolling()) return;
    const base = [...this.opponentDice()];
    this.animateRoll(3, idx, base, vals => this.opponentDice.set(vals), final => {
      this.opponentDice.set(final);
      this.rerollUsed.set(true);
      this.selectedDie.set(null);
    });
  }

  skipReroll(): void {
    this.selectedDie.set(null);
    this.rerollUsed.set(true); // mark as "used / skipped"
    this.phase.set('banish');
  }

  finishOpponent(): void {
    this.selectedDie.set(null);
    this.phase.set('banish');
  }

  // ── Banish phase ───────────────────────────────────────────────────────────

  addCards(): void {
    this.banishedCards.update(n => n + 2);
  }

  removeCards(): void {
    this.banishedCards.update(n => Math.max(0, n - 2));
  }

  startChallengerRoll(): void {
    if (this.challengerDiceCount() === 0) {
      // No dice → instant loss
      this.challengerDice.set([]);
      this.challengerRolled.set(true);
      this.won.set(false);
      this.phase.set('result');
      return;
    }
    this.phase.set('challenger');
  }

  // ── Challenger phase ───────────────────────────────────────────────────────

  rollChallenger(): void {
    const count = this.challengerDiceCount();
    this.animateRoll(count, null, [], vals => this.challengerDice.set(vals), final => {
      this.challengerDice.set(final);
      this.challengerRolled.set(true);
    });
  }

  proceed(): void {
    const wins = this.challengerBeatsOpponent();
    this.won.set(wins);
    if (wins) {
      const c = this.challenge();
      if (c) this.service.markComplete(c.id);
    }
    this.phase.set('result');
  }

  // ── Animation ─────────────────────────────────────────────────────────────

  /**
   * Animates a dice roll for `count` dice.
   * @param rerollIndex  null = roll all; number = keep all EXCEPT that index fixed
   * @param baseValues   current values for fixed dice (ignored when rerollIndex is null)
   * @param displaySetter  called each tick with intermediate random values
   * @param onComplete     called once with the final settled values
   */
  private animateRoll(
    count: number,
    rerollIndex: number | null,
    baseValues: number[],
    displaySetter: (vals: number[]) => void,
    onComplete: (final: number[]) => void
  ): void {
    this.isRolling.set(true);
    const DURATION = 700;
    const STEP = 75;
    let elapsed = 0;

    this.clearAnim();
    this.animInterval = setInterval(() => {
      elapsed += STEP;

      const roll = () => Array.from({ length: count }, (_, i) =>
        rerollIndex !== null && i !== rerollIndex ? baseValues[i] : randomDie()
      );

      if (elapsed >= DURATION) {
        this.clearAnim();
        this.isRolling.set(false);
        onComplete(roll());
      } else {
        displaySetter(roll());
      }
    }, STEP);
  }

  private clearAnim(): void {
    if (this.animInterval !== null) {
      clearInterval(this.animInterval);
      this.animInterval = null;
    }
  }

  // ── Utilities ──────────────────────────────────────────────────────────────

  diceFace(n: number): string {
    return DICE_FACES[n - 1] ?? '⚀';
  }

  finish(): void {
    this.router.navigate(['/dashboard']);
  }

  goBack(): void {
    this.clearAnim();
    this.router.navigate(['/dashboard']);
  }
}
