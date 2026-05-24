export interface Challenge {
  id: number;
  level: number;
  title: string;
  description: string;
  type: 'simple' | 'minigame';
  /** Key used to route to the minigame component (e.g. 'blackjack'). Required when type is 'minigame'. */
  minigameKey?: string;
  /** Conditions that must be met before the minigame can be activated (shown prominently in-game). */
  activationCondition?: string;
  /** Text shown to the player when they lose a minigame challenge. */
  penalty?: string;
  /** Key for an optional inline field-zone visual shown in the challenge detail (e.g. 'lavazone'). */
  fieldVisualKey?: string;
}

export interface ActiveChallenge extends Challenge {
  completed: boolean;
}

export interface GameState {
  level: number;
  isStarted: boolean;
  activeChallenges: ActiveChallenge[];
  usedChallengeIds: number[];
  mulliganAvailable: boolean;
  /** Challenge Tokens accumulated across all levels. Never reset on level-up. */
  tokens: number;
}
