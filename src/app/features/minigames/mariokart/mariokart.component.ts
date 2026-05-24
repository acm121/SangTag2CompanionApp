import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ChallengeService } from '../../../core/services/challenge.service';
import { CHALLENGES } from '../../../core/data/challenges.data';
import { Challenge } from '../../../core/models/challenge.interface';

type Phase = 'rules' | 'choose' | 'map' | 'outcome' | 'result';

const TRACKS = [
  'Rainbow Road', "Bowser's Castle", 'Baby Park', 'Moo Moo Meadows',
  'Coconut Mall', 'Waluigi Pinball', 'Maple Treeway', 'Koopa Cape',
  'Moonview Highway', 'Grumble Volcano', 'DK Summit',
  'Mario Circuit', 'Toad Harbor', 'Twisted Mansion', 'Shy Guy Falls',
  'Sunshine Airport', 'Dolphin Shoals', 'Electrodrome', 'Mount Wario',
  'Cloudtop Cruise', 'Bone-Dry Dunes', 'Cheep Cheep Beach', 'Royal Raceway',
  "Koopa Troopa Beach", "Toad's Turnpike", 'Yoshi Valley', 'Kalimari Desert',
  'Wario Stadium', 'Yoshi Circuit', 'Excitebike Arena', 'Dragon Driftway',
  'Mute City', "Wario's Gold Mine", 'Hyrule Circuit', 'Ninja Hideaway',
  'Sky-High Sundae', 'Tokyo Blur', 'Amsterdam Drift', 'Bangkok Rush',
  'Rome Avanti', 'Madrid Drive', 'New York Minute', 'Los Angeles Laps',
];

@Component({
  selector: 'app-mariokart',
  standalone: true,
  imports: [],
  templateUrl: './mariokart.component.html',
  styleUrl: './mariokart.component.less',
})
export class MarioKartComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(ChallengeService);

  readonly tracks = TRACKS;

  challenge = signal<Challenge | null>(null);
  phase = signal<Phase>('rules');
  selectedTrack = signal<string | null>(null);
  pickedRandomly = signal(false);
  won = signal<boolean | null>(null);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.queryParamMap.get('id'));
    const found = CHALLENGES.find(c => c.id === id) ?? null;
    if (!found || found.minigameKey !== 'mariokart') {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.challenge.set(found);
  }

  pickRandom(): void {
    const idx = Math.floor(Math.random() * TRACKS.length);
    this.selectedTrack.set(TRACKS[idx]);
    this.pickedRandomly.set(true);
    this.phase.set('map');
  }

  openChoose(): void {
    this.phase.set('choose');
  }

  selectTrack(track: string): void {
    this.selectedTrack.set(track);
    this.pickedRandomly.set(false);
    this.phase.set('map');
  }

  reroll(): void {
    const current = this.selectedTrack();
    let idx: number;
    do { idx = Math.floor(Math.random() * TRACKS.length); }
    while (TRACKS[idx] === current);
    this.selectedTrack.set(TRACKS[idx]);
  }

  startRace(): void {
    this.phase.set('outcome');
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
