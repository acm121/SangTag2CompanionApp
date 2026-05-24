import { Component, computed, input, output } from '@angular/core';
import { ActiveChallenge } from '../../core/models/challenge.interface';

export type DashboardMode = 'normal' | 'mulligan' | 'victory';

@Component({
  selector: 'app-challenge-card',
  standalone: true,
  imports: [],
  templateUrl: './challenge-card.component.html',
  styleUrl: './challenge-card.component.less',
})
export class ChallengeCardComponent {
  challenge = input.required<ActiveChallenge>();
  mode = input<DashboardMode>('normal');
  selected = input<boolean>(false);
  maxSelectionReached = input<boolean>(false);

  cardClick = output<ActiveChallenge>();

  readonly isDisabled = computed(() => {
    const m = this.mode();
    if (m === 'victory') {
      if (this.challenge().completed) return true;
      if (this.maxSelectionReached() && !this.selected()) return true;
    }
    return false;
  });

  onClick(): void {
    if (!this.isDisabled()) {
      this.cardClick.emit(this.challenge());
    }
  }
}
