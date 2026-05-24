import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ChallengeService } from '../../core/services/challenge.service';

export interface ShopItem {
  id: string;
  label: string;
  image: string;
  isPack: boolean;
}

const GRID_ITEMS: ShopItem[] = [
  { id: 'pack_1',        label: 'Yu-Gi-Oh! Pack',            image: 'assets/shop/yugioh_pack.jpg',                                              isPack: true  },
  { id: 'pack_2',        label: 'Yu-Gi-Oh! Pack',            image: 'assets/shop/yugioh_pack.jpg',                                              isPack: true  },
  { id: 'pack_3',        label: 'Yu-Gi-Oh! Pack',            image: 'assets/shop/yugioh_pack.jpg',                                              isPack: true  },
  { id: 'ahoj',          label: 'Ahoj-Brause Cola Mix',      image: 'assets/shop/ahoj-brause_cola_mixjpg.jpg',                                  isPack: false },
  { id: 'chips_sv',      label: 'Kesselchips Salt & Vinegar',image: 'assets/shop/edeka-herzstucke_kesselchips_salt-vinegar.jpg',                isPack: false },
  { id: 'chips_sc',      label: 'Kesselchips Sweet Chili',   image: 'assets/shop/edeka-herzstucke_kesselchips_sweet-chili.jpg',                 isPack: false },
  { id: 'cookies',       label: 'Bio Hafercookies',          image: 'assets/shop/edeka_bio_hafercookies.jpg',                                   isPack: false },
  { id: 'quark',         label: 'Mini Quarkbällchen',        image: 'assets/shop/edeka_mini_quarkballchen.jpg',                                 isPack: false },
  { id: 'eis',           label: 'Family Mix Eis',            image: 'assets/shop/family_mix_eis.jpg',                                           isPack: false },
  { id: 'windbeutel',    label: 'Mini Windbeutel',           image: 'assets/shop/gut-guenstig-mini-windbeutel-250g.jpg',                        isPack: false },
  { id: 'drachenzungen', label: 'Saure Drachenzungen',       image: 'assets/shop/hitschler-hitschies-saure-drachenzungen-berry-mix-125g.jpg',   isPack: false },
  { id: 'schokobons',    label: 'Schoko-Bons White',         image: 'assets/shop/kinder-schoko-bons-white-200g.jpg',                            isPack: false },
  { id: 'nicnacs',       label: "Lorenz NicNac's",           image: 'assets/shop/lorenz-nicnac-s-125-g.jpg',                                   isPack: false },
  { id: 'pombear',       label: 'Pom Bär Ketchup',           image: 'assets/shop/pom-baer-ketchup-style-75g.jpg',                              isPack: false },
  { id: 'pringles',      label: 'Pringles Mystery',          image: 'assets/shop/pringles-mystery-flavour-165g-no1-4420.jpg',                  isPack: false },
];

// Max wins per item: packs ×1, snacks ×2
const MAX_WINS: Record<string, number> = Object.fromEntries(
  GRID_ITEMS.map(item => [item.id, item.isPack ? 1 : 2])
);

// Base pool: weighted by desired probability
// Snacks appear twice, Nic Nacs once, packs once each → 26 entries
const BASE_POOL: string[] = [
  'pack_1', 'pack_2', 'pack_3',
  'ahoj', 'ahoj',
  'chips_sv', 'chips_sv',
  'chips_sc', 'chips_sc',
  'cookies', 'cookies',
  'quark', 'quark',
  'eis', 'eis',
  'windbeutel', 'windbeutel',
  'drachenzungen', 'drachenzungen',
  'schokobons', 'schokobons',
  'nicnacs',
  'pombear', 'pombear',
  'pringles', 'pringles',
];

const SHOP_WINS_KEY = 'ygo_shop_wins';

function loadWins(): Record<string, number> {
  try {
    const raw = localStorage.getItem(SHOP_WINS_KEY);
    if (raw) return JSON.parse(raw) as Record<string, number>;
  } catch { /* ignore */ }
  return {};
}

function saveWins(wins: Record<string, number>): void {
  localStorage.setItem(SHOP_WINS_KEY, JSON.stringify(wins));
}

// Scan animation timings
const FAST_STEPS   = 18;
const DECEL_DELAYS = [130, 165, 210, 265, 330, 410, 510];

type ShopPhase = 'idle' | 'scanning' | 'result';

@Component({
  selector: 'app-shop',
  standalone: true,
  imports: [],
  templateUrl: './shop.component.html',
  styleUrl: './shop.component.less',
})
export class ShopComponent implements OnDestroy {
  protected readonly service = inject(ChallengeService);
  private   readonly router  = inject(Router);

  readonly items        = GRID_ITEMS;
  readonly phase        = signal<ShopPhase>('idle');
  readonly highlightIdx = signal<number>(-1);
  readonly wonItem      = signal<ShopItem | null>(null);

  // Tracks how many times each item has been won (persisted)
  readonly winsMap = signal<Record<string, number>>(loadWins());

  // IDs of items that have reached their max wins
  readonly depletedIds = computed(() => {
    const wins = this.winsMap();
    return new Set(
      GRID_ITEMS
        .filter(item => (wins[item.id] ?? 0) >= MAX_WINS[item.id])
        .map(item => item.id)
    );
  });

  // Active pool: remove entries whose item is fully depleted
  readonly activePool = computed(() => {
    const depleted = this.depletedIds();
    return BASE_POOL.filter(id => !depleted.has(id));
  });

  readonly allDepleted = computed(() => this.activePool().length === 0);

  readonly canRedeem = computed(() =>
    this.service.tokens() >= 1 &&
    this.phase() === 'idle' &&
    !this.allDepleted()
  );

  private pendingTimeouts: ReturnType<typeof setTimeout>[] = [];

  goBack(): void {
    this.router.navigate(['/dashboard']);
  }

  redeem(): void {
    if (!this.canRedeem()) return;

    const pool      = this.activePool();
    const winnerId  = pool[Math.floor(Math.random() * pool.length)];
    const winnerIdx = GRID_ITEMS.findIndex(i => i.id === winnerId);

    this.phase.set('scanning');
    this.highlightIdx.set(-1);
    this.wonItem.set(null);
    this.clearTimeouts();

    const sequence = this.buildSequence(winnerIdx);
    let elapsed = 0;

    sequence.forEach((cellIdx, step) => {
      const stepDelay = step < FAST_STEPS
        ? 75
        : DECEL_DELAYS[Math.min(step - FAST_STEPS, DECEL_DELAYS.length - 1)];
      elapsed += stepDelay;

      const to = setTimeout(() => {
        this.highlightIdx.set(cellIdx);

        if (step === sequence.length - 1) {
          const finalTo = setTimeout(() => {
            // Record the win
            const wins = { ...this.winsMap() };
            wins[winnerId] = (wins[winnerId] ?? 0) + 1;
            this.winsMap.set(wins);
            saveWins(wins);

            this.wonItem.set(GRID_ITEMS[winnerIdx]);
            this.phase.set('result');
            this.service.spendToken();
          }, 650);
          this.pendingTimeouts.push(finalTo);
        }
      }, elapsed);

      this.pendingTimeouts.push(to);
    });
  }

  resetResult(): void {
    this.phase.set('idle');
    this.highlightIdx.set(-1);
    this.wonItem.set(null);
  }

  ngOnDestroy(): void {
    this.clearTimeouts();
  }

  private buildSequence(winnerIdx: number): number[] {
    const count = GRID_ITEMS.length;
    const seq: number[] = [];
    let last = -1;

    // Fast random phase
    for (let i = 0; i < FAST_STEPS; i++) {
      let next: number;
      do { next = Math.floor(Math.random() * count); } while (next === last);
      seq.push(next);
      last = next;
    }

    // Deceleration phase — avoid landing on the winner until the final step
    for (let i = 0; i < DECEL_DELAYS.length - 1; i++) {
      let next: number;
      do { next = Math.floor(Math.random() * count); } while (next === winnerIdx || next === last);
      seq.push(next);
      last = next;
    }

    // Land on winner
    seq.push(winnerIdx);
    return seq;
  }

  private clearTimeouts(): void {
    this.pendingTimeouts.forEach(t => clearTimeout(t));
    this.pendingTimeouts = [];
  }
}
