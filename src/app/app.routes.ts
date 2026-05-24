import { Routes } from '@angular/router';
import { StartScreenComponent } from './components/start-screen/start-screen.component';
import { ChallengeDashboardComponent } from './components/challenge-dashboard/challenge-dashboard.component';

export const routes: Routes = [
  { path: '', redirectTo: 'start', pathMatch: 'full' },
  { path: 'start', component: StartScreenComponent },
  { path: 'dashboard', component: ChallengeDashboardComponent },
  {
    path: 'minigame/blackjack',
    loadComponent: () =>
      import('./features/minigames/blackjack/blackjack.component').then(
        m => m.BlackjackComponent
      ),
  },
  {
    path: 'minigame/speedrun',
    loadComponent: () =>
      import('./features/minigames/speedrun/speedrun.component').then(
        m => m.SpeedRunComponent
      ),
  },
  {
    path: 'minigame/yugisthenics',
    loadComponent: () =>
      import('./features/minigames/yugisthenics/yugisthenics.component').then(
        m => m.YugisthenicsComponent
      ),
  },
  {
    path: 'minigame/mariokart',
    loadComponent: () =>
      import('./features/minigames/mariokart/mariokart.component').then(
        m => m.MarioKartComponent
      ),
  },
  {
    path: 'minigame/feedthefishes',
    loadComponent: () =>
      import('./features/minigames/feedthefishes/feedthefishes.component').then(
        m => m.FeedTheFishesComponent
      ),
  },
  {
    path: 'minigame/emojiguess',
    loadComponent: () =>
      import('./features/minigames/emojiguess/emojiguess.component').then(
        m => m.EmojiGuessComponent
      ),
  },
  {
    path: 'minigame/runickdice',
    loadComponent: () =>
      import('./features/minigames/runickdice/runickdice.component').then(
        m => m.RunickDiceComponent
      ),
  },
  {
    path: 'minigame/goodmemory',
    loadComponent: () =>
      import('./features/minigames/goodmemory/goodmemory.component').then(
        m => m.GoodMemoryComponent
      ),
  },
  {
    path: 'minigame/pokedex',
    loadComponent: () =>
      import('./features/minigames/pokedex/pokedex.component').then(
        m => m.PokedexComponent
      ),
  },
  {
    path: 'minigame/gacha',
    loadComponent: () =>
      import('./features/minigames/gacha/gacha.component').then(
        m => m.GachaComponent
      ),
  },
  // Add future minigames here: { path: 'minigame/airhockey', loadComponent: () => ... }
  {
    path: 'shop',
    loadComponent: () =>
      import('./features/shop/shop.component').then(m => m.ShopComponent),
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('./components/admin/admin.component').then(m => m.AdminComponent),
  },
  { path: '**', redirectTo: 'start' },
];
