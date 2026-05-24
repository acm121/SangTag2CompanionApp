import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ChallengeService } from '../../../core/services/challenge.service';
import { CHALLENGES } from '../../../core/data/challenges.data';
import { Challenge } from '../../../core/models/challenge.interface';

type Phase = 'rules' | 'counting' | 'pushup' | 'result';

@Component({
  selector: 'app-yugisthenics',
  standalone: true,
  imports: [],
  templateUrl: './yugisthenics.component.html',
  styleUrl: './yugisthenics.component.less',
})
export class YugisthenicsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(ChallengeService);

  challenge = signal<Challenge | null>(null);
  phase = signal<Phase>('rules');
  actionCount = signal(0);
  won = signal<boolean | null>(null);

  readonly pushupTarget = computed(() => this.actionCount());

  ngOnInit(): void {
    const id = Number(this.route.snapshot.queryParamMap.get('id'));
    const found = CHALLENGES.find(c => c.id === id) ?? null;
    if (!found || found.minigameKey !== 'yugisthenics') {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.challenge.set(found);
  }

  startCounting(): void {
    this.actionCount.set(0);
    this.phase.set('counting');
  }

  addAction(): void {
    this.actionCount.update(n => n + 1);
  }

  undoAction(): void {
    this.actionCount.update(n => Math.max(0, n - 1));
  }

  turnDone(): void {
    this.phase.set('pushup');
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
    this.router.navigate(['/dashboard']);
  }
}
