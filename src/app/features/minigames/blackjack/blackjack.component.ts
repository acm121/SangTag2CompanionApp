import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ChallengeService } from '../../../core/services/challenge.service';
import { CHALLENGES } from '../../../core/data/challenges.data';
import { Challenge } from '../../../core/models/challenge.interface';

type Phase = 'rules' | 'setup' | 'opponent' | 'result';

@Component({
  selector: 'app-blackjack',
  standalone: true,
  imports: [],
  templateUrl: './blackjack.component.html',
  styleUrl: './blackjack.component.less',
})
export class BlackjackComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(ChallengeService);

  challenge = signal<Challenge | null>(null);
  phase = signal<Phase>('rules');
  playerTotal = signal<number>(1);
  won = signal<boolean | null>(null);

  readonly canActivate = computed(() => this.playerTotal() >= 1 && this.playerTotal() <= 21);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.queryParamMap.get('id'));
    const found = CHALLENGES.find(c => c.id === id) ?? null;
    if (!found || found.minigameKey !== 'blackjack') {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.challenge.set(found);
  }

  goToSetup(): void {
    this.phase.set('setup');
  }

  increment(): void {
    if (this.playerTotal() < 21) this.playerTotal.update(v => v + 1);
  }

  decrement(): void {
    if (this.playerTotal() > 1) this.playerTotal.update(v => v - 1);
  }

  activate(): void {
    if (this.canActivate()) this.phase.set('opponent');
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
