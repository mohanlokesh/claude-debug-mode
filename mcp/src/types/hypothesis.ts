export type HypothesisStatus = 'pending' | 'confirmed' | 'refuted' | 'inconclusive';

export interface Hypothesis {
  readonly id: string;
  readonly description: string;
  readonly status: HypothesisStatus;
  readonly instrumentIds: readonly string[];
  readonly createdAt: number;
}
