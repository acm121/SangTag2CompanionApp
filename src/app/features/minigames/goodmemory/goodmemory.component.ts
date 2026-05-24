import { Component, OnInit, OnDestroy, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ChallengeService } from '../../../core/services/challenge.service';
import { CHALLENGES } from '../../../core/data/challenges.data';
import { Challenge } from '../../../core/models/challenge.interface';

type Phase = 'rules' | 'memorize' | 'playing' | 'result';

const MEMORIZE_SECONDS = 15;

@Component({
  selector: 'app-goodmemory',
  standalone: true,
  imports: [],
  templateUrl: './goodmemory.component.html',
  styleUrl: './goodmemory.component.less',
})
export class GoodMemoryComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(ChallengeService);

  challenge = signal<Challenge | null>(null);
  phase = signal<Phase>('rules');
  timeLeft = signal(MEMORIZE_SECONDS);
  won = signal<boolean | null>(null);

  private intervalId: ReturnType<typeof setInterval> | null = null;

  readonly memorizeTotal = MEMORIZE_SECONDS;

  readonly progressPct = computed(() =>
    (this.timeLeft() / MEMORIZE_SECONDS) * 100
  );

  readonly isUrgent = computed(() => this.timeLeft() <= 5);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.queryParamMap.get('id'));
    const found = CHALLENGES.find(c => c.id === id) ?? null;
    if (!found || found.minigameKey !== 'goodmemory') {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.challenge.set(found);
  }

  ngOnDestroy(): void {
    this.clearTimer();
  }

  startMemorize(): void {
    this.timeLeft.set(MEMORIZE_SECONDS);
    this.phase.set('memorize');
    this.intervalId = setInterval(() => {
      const next = this.timeLeft() - 1;
      if (next <= 0) {
        this.timeLeft.set(0);
        this.clearTimer();
        this.phase.set('playing');
      } else {
        this.timeLeft.set(next);
      }
    }, 1000);
  }

  succeed(): void {
    const c = this.challenge();
    if (c) this.service.markComplete(c.id);
    this.won.set(true);
    this.phase.set('result');
  }

  fail(): void {
    this.won.set(false);
    this.phase.set('result');
  }

  private clearTimer(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  finish(): void {
    this.router.navigate(['/dashboard']);
  }

  goBack(): void {
    this.clearTimer();
    this.router.navigate(['/dashboard']);
  }
}
