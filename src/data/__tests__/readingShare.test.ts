import { buildShareText } from '../readingShare';
import type { ReadingThread } from '@stores/readingThreadsStore';

function thread(verdictLabel?: {
  verdict: string;
  label: string;
  strength: string;
}): ReadingThread {
  return {
    id: 't1',
    requestId: 'req-12345678',
    readingId: 'r1',
    title: 'The job',
    question: 'Will I get the job?',
    questionLang: 'en',
    createdAt: '2026-12-03T11:22:00.000Z',
    updatedAt: '2026-12-03T11:22:00.000Z',
    status: 'complete',
    context: null,
    messages: [
      {
        id: 'o1',
        role: 'oracle',
        text: '',
        createdAt: '2026-12-03T11:22:00.000Z',
        status: 'sent',
        variant: 'reading',
        reading: {
          verdict: {},
          oracle: {
            narration: {
              rkp_finding: 'A delayed yes: it comes later.',
              interpretation: 'Patience.',
              recommended_approach: 'Keep other doors open.',
              why_this_remedy: null,
              signature: 'Steady steps.',
            },
            ...(verdictLabel !== undefined ? { verdictLabel } : {}),
          },
        } as never,
      },
    ],
  };
}

describe('buildShareText verdict', () => {
  it('shows the verdict label before the reading when present', () => {
    const text = buildShareText(
      thread({ verdict: 'DELAYED_YES', label: 'Delayed Yes', strength: 'MODERATE' }),
    );
    expect(text).toContain('THE VERDICT\n\nDelayed Yes');
    expect(text.indexOf('THE VERDICT')).toBeLessThan(text.indexOf('THE READING'));
  });

  it('omits the verdict block for a reading cast before it existed', () => {
    expect(buildShareText(thread())).not.toContain('THE VERDICT');
  });
});
