import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ChallengeService } from '../../core/services/challenge.service';

@Component({
  selector: 'app-level-tracker',
  standalone: true,
  imports: [],
  templateUrl: './level-tracker.component.html',
  styleUrl: './level-tracker.component.less',
})
export class LevelTrackerComponent {
  protected service = inject(ChallengeService);
  private router = inject(Router);
  readonly dots = [1, 2, 3, 4, 5, 6];

  goToShop(event: MouseEvent): void {
    // Stop the click from bubbling up to the dashboard header's cheat-code listener
    event.stopPropagation();
    this.router.navigate(['/shop']);
  }
}
