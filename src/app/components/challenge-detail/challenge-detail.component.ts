import { Component, input, output, signal } from '@angular/core';
import { ActiveChallenge } from '../../core/models/challenge.interface';
import { FieldZoneVisualComponent } from '../field-zone-visual/field-zone-visual.component';

@Component({
  selector: 'app-challenge-detail',
  standalone: true,
  imports: [FieldZoneVisualComponent],
  templateUrl: './challenge-detail.component.html',
  styleUrl: './challenge-detail.component.less',
})
export class ChallengeDetailComponent {
  challenge = input.required<ActiveChallenge>();

  close = output<void>();
  complete = output<number>();
  startMinigame = output<ActiveChallenge>();

  justCompleted = signal(false);

  onMarkComplete(): void {
    this.justCompleted.set(true);
    this.complete.emit(this.challenge().id);
  }

  onStartMinigame(): void {
    this.startMinigame.emit(this.challenge());
  }

  onClose(): void {
    this.close.emit();
  }
}
