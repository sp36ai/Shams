/**
 * The four "go deeper" chips under a reading. A tap only fills the composer
 * with the full follow-up text; the existing discussReading path answers it,
 * grounded in the stored reading. The client never invents judgment, and
 * these are English-only until the owner approves translations.
 */
export interface DeepenChip {
  readonly id: 'timing' | 'unveiling' | 'obstacles' | 'spiritual';
  readonly label: string;
  readonly question: string;
}

export const DEEPEN_CHIPS: readonly DeepenChip[] = Object.freeze([
  {
    id: 'timing',
    label: 'Explore timing',
    question: 'Can you explore the timing of this in more detail?',
  },
  {
    id: 'unveiling',
    label: 'Deeper unveiling',
    question: 'Can you take me deeper into what the chart shows here?',
  },
  {
    id: 'obstacles',
    label: 'Hidden obstacles',
    question: 'What hidden obstacles does the chart show in this matter?',
  },
  {
    id: 'spiritual',
    label: 'Spiritual guidance',
    question: 'What spiritual guidance goes with this reading?',
  },
]);
