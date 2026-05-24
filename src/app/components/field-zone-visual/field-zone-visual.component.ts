import { Component, computed, input } from '@angular/core';

export type ZoneState = 'active' | 'lava' | 'empty';

export interface ZoneCell {
  state: ZoneState;
  label: string;
  isExtra?: boolean;
}

// Each entry is [EMZ row, Monster row, ST row] × 5 columns
const LAYOUTS: Record<string, ZoneCell[][]> = {
  lavazone: [
    // EMZ row — only cols 1 and 3 are occupied
    [
      { state: 'empty',  label: ''    },
      { state: 'active', label: 'EMZ', isExtra: true },
      { state: 'empty',  label: ''    },
      { state: 'active', label: 'EMZ', isExtra: true },
      { state: 'empty',  label: ''    },
    ],
    // Main Monster Zone row
    [
      { state: 'lava',   label: 'M' },
      { state: 'active', label: 'M' },
      { state: 'lava',   label: 'M' },
      { state: 'active', label: 'M' },
      { state: 'lava',   label: 'M' },
    ],
    // Spell / Trap Zone row
    [
      { state: 'lava',   label: 'S/T' },
      { state: 'active', label: 'S/T' },
      { state: 'lava',   label: 'S/T' },
      { state: 'active', label: 'S/T' },
      { state: 'lava',   label: 'S/T' },
    ],
  ],
};

@Component({
  selector: 'app-field-zone-visual',
  standalone: true,
  imports: [],
  templateUrl: './field-zone-visual.component.html',
  styleUrl: './field-zone-visual.component.less',
})
export class FieldZoneVisualComponent {
  readonly visualKey = input.required<string>();

  readonly rows = computed(() => LAYOUTS[this.visualKey()] ?? []);
}
