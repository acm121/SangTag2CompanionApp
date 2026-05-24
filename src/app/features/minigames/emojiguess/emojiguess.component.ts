import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ChallengeService } from '../../../core/services/challenge.service';
import { CHALLENGES } from '../../../core/data/challenges.data';
import { Challenge } from '../../../core/models/challenge.interface';

type Phase = 'rules' | 'playing' | 'result';
type WaitState = 'waiting' | 'buzzed' | 'revealed';

interface Puzzle { emojis: string; answer: string; }

export const WIN_TARGET = 3;

const ALL_PUZZLES: Puzzle[] = [
  { emojis: '🧙‍♂️ 🌑',          answer: 'Dark Magician' },
  { emojis: '🐉 🔵 👁️',         answer: 'Blue-Eyes White Dragon' },
  { emojis: '🦸‍♂️ 🏙️',          answer: 'HERO' },
  { emojis: '🤖 ⚙️ 🐉',         answer: 'Cyber Dragon' },
  { emojis: '🚪 😈',             answer: 'Dark World' },
  { emojis: '🐉 💀 🌌',         answer: 'Bystial' },
  { emojis: '📖 🕹️',            answer: 'Runick' },
  { emojis: '🐧 🗺️',            answer: 'Floowandereeze' },
  { emojis: '🧜‍♀️ 😭 🌊',       answer: 'Tearlaments' },
  { emojis: '🔴 🔒 🪐',         answer: 'Kashtira' },
  { emojis: '⚡ 👾',             answer: 'Spright' },
  { emojis: '🏰 🪓 🧱',         answer: 'Labrynth' },
  { emojis: '🐈 🍼 💖',         answer: 'Purrely' },
  { emojis: '🚫 🧙‍♂️ 🛡️',       answer: 'Superheavy Samurai' },
  { emojis: '🐉 🎭 📜',         answer: 'Branded' },
  { emojis: '🔥 🦊',            answer: 'Salamangreat' },
  { emojis: '👧 🛩️',            answer: 'Sky Striker' },
  { emojis: '🤖 🌌 🐻',         answer: 'Drytron' },
  { emojis: '🌳 🐰 🪵',         answer: 'Melffy' },
  { emojis: '🕳️ 👧 🕷️',        answer: 'Traptrix' },
  { emojis: '🎪 🎭',            answer: 'Despia' },
  { emojis: '❄️ 🛡️ 🐉',        answer: 'Ice Barrier' },
  { emojis: '⚔️ 🔥 🛡️',        answer: 'Infernoble Knight' },
  { emojis: '🌸 ❄️ 👧',         answer: 'Rikka' },
  { emojis: '🎮 🕹️ 🔥',         answer: 'Vanquish Soul' },
  { emojis: '🐉 🔴 👁️',         answer: 'Red-Eyes' },
  { emojis: '🧙‍♀️ 🛡️ 🐉',       answer: 'Voiceless Voice' },
  { emojis: '🀄 🐉 🔥',         answer: 'Tenpai Dragon' },
  { emojis: '🧜‍♂️ 🔮 🌀',       answer: 'Gishki' },
  { emojis: '👺 🏍️ 💰',         answer: 'Goblin Rider' },
  { emojis: '🤖 👧 🛡️',         answer: 'Centur-Ion' },
  { emojis: '🐱 🍦 🕹️',         answer: 'Yummy' },
  { emojis: '🥷 ⚔️',            answer: 'Six Samurai' },
  { emojis: '🃏 💻 🐰',         answer: 'Malice' },
  { emojis: '🌈 🪨 🤖',         answer: 'Crystron' },
  { emojis: '🖐️ 🦶 ⛓️',        answer: 'Exodia' },
  { emojis: '🐦‍⬛ 🥷 🌪️',       answer: 'Blackwing' },
  { emojis: '🧵 🪆 🌑',         answer: 'Shaddoll' },
  { emojis: '👑 🗺️ 🟡',         answer: 'Eldlich' },
  { emojis: '⚔️ 🐉 🌸',         answer: 'Swordsoul' },
  { emojis: '⛪ 👭 ⚔️',         answer: 'Exosister' },
  { emojis: '🔢 ➕ 🤖',         answer: 'Mathmech' },
  { emojis: '🐟 🌌 🎣',         answer: 'Ghoti' },
  { emojis: '🐕 😇 📖',         answer: 'Lightsworn' },
  { emojis: '🚇 🐉 🪨',         answer: 'Subterror' },
  { emojis: '🐕 🔥 ⛓️',        answer: 'Unchained' },
  { emojis: '🦅 🚀 💣',         answer: 'Raidraptor' },
  { emojis: '🏴‍☠️ 🚢 🛶',       answer: 'Plunder Patroll' },
  { emojis: '🦁 🦁 🌲',         answer: 'Scareclaw' },
  { emojis: '⚡ 📖 👾',         answer: 'Runick Spright' },
  { emojis: '☥ 🪦 🏜️',         answer: "Gravekeeper's" },
  { emojis: '🍰 🏰 👸',         answer: 'Madolche' },
  { emojis: '🦖 🦖 🩸',         answer: 'Dinomorphia' },
  { emojis: '🛡️ 👻 👢',        answer: 'Phantom Knights' },
  { emojis: '🧜‍♀️ 🪸 🌊',       answer: 'Marincess' },
  { emojis: '⚙️ 🏰 🤖',         answer: 'Ancient Gear' },
  { emojis: '🦅 🦊 🛡️',         answer: 'Tri-Brigade' },
  { emojis: '🛡️ ⚔️ ✨',        answer: 'Black Luster Soldier' },
  { emojis: '🔴 🔵 🟢 🤖',     answer: 'Super Quantum' },
];

@Component({
  selector: 'app-emojiguess',
  standalone: true,
  imports: [],
  templateUrl: './emojiguess.component.html',
  styleUrl: './emojiguess.component.less',
})
export class EmojiGuessComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(ChallengeService);

  readonly winTarget = WIN_TARGET;

  challenge = signal<Challenge | null>(null);
  phase = signal<Phase>('rules');
  waitState = signal<WaitState>('waiting');
  buzzer = signal<'p1' | 'p2' | null>(null);
  scoreP1 = signal(0);
  scoreP2 = signal(0);
  puzzleIndex = signal(0);
  shuffledPuzzles = signal<Puzzle[]>([]);
  won = signal<boolean | null>(null);

  readonly currentPuzzle = computed(() =>
    this.shuffledPuzzles()[this.puzzleIndex()] ?? null
  );

  ngOnInit(): void {
    const id = Number(this.route.snapshot.queryParamMap.get('id'));
    const found = CHALLENGES.find(c => c.id === id) ?? null;
    if (!found || found.minigameKey !== 'emojiguess') {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.challenge.set(found);
  }

  startGame(): void {
    const shuffled = [...ALL_PUZZLES].sort(() => Math.random() - 0.5);
    this.shuffledPuzzles.set(shuffled);
    this.puzzleIndex.set(0);
    this.scoreP1.set(0);
    this.scoreP2.set(0);
    this.waitState.set('waiting');
    this.buzzer.set(null);
    this.phase.set('playing');
  }

  buzz(player: 'p1' | 'p2'): void {
    if (this.waitState() !== 'waiting') return;
    this.buzzer.set(player);
    this.waitState.set('buzzed');
  }

  revealOrPass(): void {
    this.waitState.set('revealed');
  }

  onCorrect(): void {
    if (this.buzzer() === 'p1') this.scoreP1.update(n => n + 1);
    else this.scoreP2.update(n => n + 1);
    this.afterOutcome();
  }

  onWrong(): void {
    if (this.buzzer() === 'p1') this.scoreP2.update(n => n + 1);
    else this.scoreP1.update(n => n + 1);
    this.afterOutcome();
  }

  skip(): void {
    this.advancePuzzle();
  }

  private afterOutcome(): void {
    if (this.scoreP1() >= WIN_TARGET) {
      const c = this.challenge();
      if (c) this.service.markComplete(c.id);
      this.won.set(true);
      this.phase.set('result');
    } else if (this.scoreP2() >= WIN_TARGET) {
      this.won.set(false);
      this.phase.set('result');
    } else {
      this.advancePuzzle();
    }
  }

  private advancePuzzle(): void {
    const nextIdx = this.puzzleIndex() + 1;
    if (nextIdx >= this.shuffledPuzzles().length) {
      const c = this.challenge();
      const p1Won = this.scoreP1() >= this.scoreP2();
      if (p1Won && c) this.service.markComplete(c.id);
      this.won.set(p1Won);
      this.phase.set('result');
      return;
    }
    this.puzzleIndex.set(nextIdx);
    this.waitState.set('waiting');
    this.buzzer.set(null);
  }

  finish(): void {
    this.router.navigate(['/dashboard']);
  }

  goBack(): void {
    this.router.navigate(['/dashboard']);
  }
}
