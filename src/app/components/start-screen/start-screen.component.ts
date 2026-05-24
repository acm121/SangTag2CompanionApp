import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ChallengeService } from '../../core/services/challenge.service';

@Component({
  selector: 'app-start-screen',
  standalone: true,
  imports: [],
  templateUrl: './start-screen.component.html',
  styleUrl: './start-screen.component.less',
})
export class StartScreenComponent {
  private router = inject(Router);
  protected service = inject(ChallengeService);

  startNewGame(): void {
    this.service.startGame();
    this.router.navigate(['/dashboard']);
  }

  continueGame(): void {
    this.router.navigate(['/dashboard']);
  }

  goToAdmin(): void {
    this.router.navigate(['/admin']);
  }
}
