import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ChallengeService } from '../../../core/services/challenge.service';
import { CHALLENGES } from '../../../core/data/challenges.data';
import { Challenge } from '../../../core/models/challenge.interface';

type Phase = 'rules' | 'timer' | 'outcome' | 'result';

const DURATION = 60;

@Component({
  selector: 'app-feedthefishes',
  standalone: true,
  imports: [],
  templateUrl: './feedthefishes.component.html',
  styleUrl: './feedthefishes.component.less',
})
export class FeedTheFishesComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(ChallengeService);

  challenge = signal<Challenge | null>(null);
  phase = signal<Phase>('rules');
  timeLeft = signal(DURATION);
  won = signal<boolean | null>(null);

  readonly progress = computed(() => (this.timeLeft() / DURATION) * 100);
  readonly isLow = computed(() => this.timeLeft() <= 10);
  readonly timerDisplay = computed(() => {
    const t = this.timeLeft();
    const m = Math.floor(t / 60);
    const s = t % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  });

  private timer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    const id = Number(this.route.snapshot.queryParamMap.get('id'));
    const found = CHALLENGES.find(c => c.id === id) ?? null;
    if (!found || found.minigameKey !== 'feedthefishes') {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.challenge.set(found);
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  startTimer(): void {
    this.timeLeft.set(DURATION);
    this.phase.set('timer');
    this.timer = setInterval(() => {
      this.timeLeft.update(t => {
        if (t <= 1) {
          this.stopTimer();
          this.phase.set('outcome');
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  }

  onWon(): void {
    const c = this.challenge();
    if (c) this.service.markComplete(c.id);
    this.won.set(true);
    this.phase.set('result');
  }

  onLost(): void {
    this.won.set(false);
    this.phase.set('result');
  }

  finish(): void {
    this.router.navigate(['/dashboard']);
  }

  goBack(): void {
    this.stopTimer();
    this.router.navigate(['/dashboard']);
  }

  private stopTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
