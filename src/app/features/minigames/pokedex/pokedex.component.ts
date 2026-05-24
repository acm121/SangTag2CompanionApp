import { Component, OnInit, OnDestroy, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ChallengeService } from '../../../core/services/challenge.service';
import { CHALLENGES } from '../../../core/data/challenges.data';
import { Challenge } from '../../../core/models/challenge.interface';

type Phase =
  | 'rules'
  | 'loading'
  | 'p1ready'
  | 'p1playing'
  | 'p1done'
  | 'p2ready'
  | 'p2playing'
  | 'result';

interface PokemonEntry {
  id: number;
  nameDE: string;
}

export const ROUNDS_PER_PLAYER = 2;

// German names of Pokémon NOT present in the physical binder
const EXCLUDED_NAMES = new Set([
  'Turtok', 'Hornliu', 'Bibor', 'Nidorina', 'Dodri', 'Muschas', 'Austos',
  'Krabby', 'Kingler', 'Ditto', 'Kabutops', 'Mew', 'Illumise', 'Wailord',
  'Wielie', 'Armaldo', 'Isso', 'Seejong', 'Aalabyss', 'Brutalanda', 'Deoxys',
  'Algitt', 'Tandrak', 'Scampisto', 'Balgoras', 'Amagarga', 'Pumpdjinn',
  'Arktip', 'Zygarde', 'Diancie', 'Fuegro', 'Robball', 'Marikeck', 'Primarene',
  'Peppeck', 'Trompeck', 'Tukanon', 'Bidifas', 'Rameidon', 'Bollterus',
  'Impergator', 'Moterpel', 'Lusardin', 'Wiesenior', 'Kinoso', 'Aggrostella',
  'Ledyba', 'Araqua', 'Pii', 'Schlapor', 'Aranestro', 'Fluffeluff', 'Skunkapuh',
  'Skuntank', 'Fruyal', 'Wonneira', 'Typ:Null', 'Stahlos', 'Knakrack',
  'Amigento', 'Baldorfish', 'Mampfaxo', 'Miniras', 'Mediras', 'Scherox',
  'Pottrott', 'Grandiras', 'Ursaring', 'Venuflibis', 'Seedraking', 'Kapu-Kime',
  'Rihornior', 'Cosmog', 'Rabauz', 'Tangoloss', 'Cosmovum', 'Elekid', 'Magby',
  'Heiteira', 'Raikou', 'Lugia', 'Geckarbor', 'Reptain', 'Gewaldro', 'Lohgock',
  'Hydropi', 'Moorabbel', 'Schwalboss', 'Letarking', 'Krakeelo', 'Giratina',
  'Darkrai', 'Arceus', 'Serpiroyal', 'Navitaub', 'Galapaflos', 'Apoquallyp',
  'Golgantes', 'Kobalium', 'Igamaro', 'Igastarnish', 'Brigaron', 'Rutena',
  'Fennexis', 'Solgaleo', 'Lunala', 'Anego', 'Masskito', 'Schabelle',
  'Voltriant', 'Kaguron', 'Katagami', 'Schlingking', 'Necrozma', 'Marshadow',
  'Venicro', 'Agoyon', 'Muramura', 'Kopplosio', 'Memmeon', 'Phlegleon',
  'Intelleon', 'Chimstachel', 'Bellektro', 'Krawumms', 'Fatalitee', 'Dakuma',
  'Azurill', 'Mortipot', 'Wulaosu', 'Plusle', 'Brimano', 'Silembrim',
  'Gorgasonn', 'Lauchzelot', 'Pantifrost', 'Oghnatoll', 'Pokusan', 'Britzigel',
  'Lectragon', 'Lecryodon', 'Pescragon', 'Pescryodon', 'Coronospa', 'Damythir',
  'Axantor', 'Salmagnis', 'Olivaro', 'Tafforgita',
]);

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatMs(ms: number): string {
  const totalSecs = Math.floor(ms / 1000);
  const tenths = Math.floor((ms % 1000) / 100);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  if (mins > 0) {
    return `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
  }
  return `${secs}.${tenths}s`;
}

async function fetchPokemonBatch(count: number, usedIds: Set<number>): Promise<PokemonEntry[]> {
  const results: PokemonEntry[] = [];

  while (results.length < count) {
    // Fetch more than needed to account for exclusions
    const batchSize = Math.max((count - results.length) * 4, 12);
    const ids: number[] = [];
    while (ids.length < batchSize) {
      const id = Math.floor(Math.random() * 1025) + 1;
      if (!usedIds.has(id)) {
        usedIds.add(id);
        ids.push(id);
      }
    }

    type SpeciesResponse = { names: Array<{ name: string; language: { name: string } }> };
    const fetches = ids.map(id =>
      fetch(`https://pokeapi.co/api/v2/pokemon-species/${id}/`)
        .then(r => r.json() as Promise<SpeciesResponse>)
        .then(data => {
          const nameDE = data.names?.find(n => n.language?.name === 'de')?.name;
          return nameDE ? ({ id, nameDE } as PokemonEntry) : null;
        })
        .catch(() => null as PokemonEntry | null)
    );

    const batch = await Promise.all(fetches);
    for (const entry of batch) {
      if (entry && !EXCLUDED_NAMES.has(entry.nameDE) && results.length < count) {
        results.push(entry);
      }
    }
  }

  return results;
}

function preloadImages(entries: PokemonEntry[]): void {
  // Fire-and-forget — browser caches them so they appear instantly during gameplay
  entries.forEach(p => {
    const img = new Image();
    img.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.id}.png`;
  });
}

// ── Component ─────────────────────────────────────────────────────────────────

@Component({
  selector: 'app-pokedex',
  standalone: true,
  imports: [],
  templateUrl: './pokedex.component.html',
  styleUrl: './pokedex.component.less',
})
export class PokedexComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(ChallengeService);

  readonly roundsPerPlayer = ROUNDS_PER_PLAYER;

  challenge = signal<Challenge | null>(null);
  phase = signal<Phase>('rules');
  loadError = signal(false);

  p1Pokemon = signal<PokemonEntry[]>([]);
  p2Pokemon = signal<PokemonEntry[]>([]);
  p1Times = signal<number[]>([]);
  p2Times = signal<number[]>([]);

  currentRound = signal(0);
  stopwatchMs = signal(0);

  private intervalId: ReturnType<typeof setInterval> | null = null;
  private timerStart = 0;

  // ── Computed ──────────────────────────────────────────────────────────────

  readonly currentPokemon = computed<PokemonEntry | null>(() => {
    const ph = this.phase();
    const r = this.currentRound();
    if (ph === 'p1playing') return this.p1Pokemon()[r] ?? null;
    if (ph === 'p2playing') return this.p2Pokemon()[r] ?? null;
    return null;
  });

  readonly spriteUrl = computed(() => {
    const p = this.currentPokemon();
    if (!p) return '';
    return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.id}.png`;
  });

  readonly stopwatchDisplay = computed(() => {
    const ms = this.stopwatchMs();
    const totalSecs = Math.floor(ms / 1000);
    const tenths = Math.floor((ms % 1000) / 100);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    if (mins > 0) {
      return `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
    }
    return `${secs.toString().padStart(2, '0')}.${tenths}`;
  });

  readonly p1Total = computed(() => this.p1Times().reduce((a, b) => a + b, 0));
  readonly p2Total = computed(() => this.p2Times().reduce((a, b) => a + b, 0));
  readonly p1TotalDisplay = computed(() => formatMs(this.p1Total()));
  readonly p2TotalDisplay = computed(() => formatMs(this.p2Total()));
  readonly p1Won = computed(() => this.p1Total() <= this.p2Total());

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  ngOnInit(): void {
    const id = Number(this.route.snapshot.queryParamMap.get('id'));
    const found = CHALLENGES.find(c => c.id === id) ?? null;
    if (!found || found.minigameKey !== 'pokedex') {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.challenge.set(found);
  }

  ngOnDestroy(): void {
    this.clearTimer();
  }

  // ── Loading ───────────────────────────────────────────────────────────────

  async startLoading(): Promise<void> {
    this.phase.set('loading');
    this.loadError.set(false);
    try {
      const usedIds = new Set<number>();
      const [p1, p2] = await Promise.all([
        fetchPokemonBatch(ROUNDS_PER_PLAYER, usedIds),
        fetchPokemonBatch(ROUNDS_PER_PLAYER, usedIds),
      ]);
      // Kick off image preloads in the background
      preloadImages([...p1, ...p2]);

      this.p1Pokemon.set(p1);
      this.p2Pokemon.set(p2);
      this.p1Times.set([]);
      this.p2Times.set([]);
      this.currentRound.set(0);
      this.phase.set('p1ready');
    } catch {
      this.loadError.set(true);
      this.phase.set('rules');
    }
  }

  // ── Gameplay ──────────────────────────────────────────────────────────────

  beginP1(): void {
    this.currentRound.set(0);
    this.resetTimer();
    this.startTimer();
    this.phase.set('p1playing');
  }

  beginP2(): void {
    this.currentRound.set(0);
    this.resetTimer();
    this.startTimer();
    this.phase.set('p2playing');
  }

  goToP2Ready(): void {
    this.phase.set('p2ready');
  }

  found(): void {
    const elapsed = this.stopwatchMs();
    this.clearTimer();

    const phase = this.phase();
    if (phase === 'p1playing') {
      this.p1Times.update(t => [...t, elapsed]);
      const next = this.currentRound() + 1;
      if (next >= ROUNDS_PER_PLAYER) {
        this.phase.set('p1done');
      } else {
        this.currentRound.set(next);
        this.resetTimer();
        this.startTimer();
      }
    } else if (phase === 'p2playing') {
      this.p2Times.update(t => [...t, elapsed]);
      const next = this.currentRound() + 1;
      if (next >= ROUNDS_PER_PLAYER) {
        const c = this.challenge();
        if (c && this.p1Won()) this.service.markComplete(c.id);
        this.phase.set('result');
      } else {
        this.currentRound.set(next);
        this.resetTimer();
        this.startTimer();
      }
    }
  }

  // ── Timer ─────────────────────────────────────────────────────────────────

  private startTimer(): void {
    this.timerStart = Date.now() - this.stopwatchMs();
    this.intervalId = setInterval(() => {
      this.stopwatchMs.set(Date.now() - this.timerStart);
    }, 100);
  }

  private clearTimer(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  private resetTimer(): void {
    this.clearTimer();
    this.stopwatchMs.set(0);
  }

  // ── Utilities ─────────────────────────────────────────────────────────────

  formatMs(ms: number): string {
    return formatMs(ms);
  }

  finish(): void {
    this.router.navigate(['/dashboard']);
  }

  goBack(): void {
    this.clearTimer();
    this.router.navigate(['/dashboard']);
  }
}
