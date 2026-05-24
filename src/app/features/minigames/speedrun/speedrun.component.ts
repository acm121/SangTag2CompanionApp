import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ChallengeService } from '../../../core/services/challenge.service';
import { CHALLENGES } from '../../../core/data/challenges.data';
import { Challenge } from '../../../core/models/challenge.interface';

type Phase = 'rules' | 'running' | 'result';

const DURATION = 30;

@Component({
  selector: 'app-speedrun',
  standalone: true,
  imports: [],
  templateUrl: './speedrun.component.html',
  styleUrl: './speedrun.component.less',
})
export class SpeedRunComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(ChallengeService);

  challenge = signal<Challenge | null>(null);
  phase = signal<Phase>('rules');
  timeLeft = signal(DURATION);
  won = signal<boolean | null>(null);

  readonly progress = computed(() => (this.timeLeft() / DURATION) * 100);
  readonly isLow = computed(() => this.timeLeft() <= 10);

  private timer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    const id = Number(this.route.snapshot.queryParamMap.get('id'));
    const found = CHALLENGES.find(c => c.id === id) ?? null;
    if (!found || found.minigameKey !== 'speedrun') {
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
    this.phase.set('running');
    this.timer = setInterval(() => {
      this.timeLeft.update(t => {
        if (t <= 1) {
          this.stopTimer();
          this.won.set(false);
          this.phase.set('result');
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  }

  onDone(): void {
    this.stopTimer();
    const c = this.challenge();
    if (c) this.service.markComplete(c.id);
    this.won.set(true);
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
