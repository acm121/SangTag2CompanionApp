import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ChallengeService } from '../../core/services/challenge.service';

@Component({
  selector: 'app-admin-reset',
  standalone: true,
  imports: [],
  templateUrl: './admin-reset.component.html',
  styleUrl: './admin-reset.component.less',
})
export class AdminResetComponent {
  private router = inject(Router);
  private service = inject(ChallengeService);

  confirmVisible = signal(false);

  showConfirm(): void {
    this.confirmVisible.set(true);
  }

  cancel(): void {
    this.confirmVisible.set(false);
  }

  confirm(): void {
    this.service.resetGame();
    this.confirmVisible.set(false);
    this.router.navigate(['/start']);
  }
}
