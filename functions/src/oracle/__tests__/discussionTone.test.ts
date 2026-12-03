/**
 * Follow-up tone change must never change the follow-up's judgment rules
 * (owner request, 3 Dec 2026). Only phrasing guidance was added to
 * ORACLE_DISCUSSION_PROMPT; these tests pin that the tone section is present
 * and that every rule that keeps follow-ups from re-judging is still there.
 */
import { describe, expect, it } from 'vitest';
import { ORACLE_DISCUSSION_PROMPT } from '../../prompts/oracleDiscussionPrompt';

describe('follow-up prompt tone', () => {
  it('carries the wise-elder tone section, matching the reading prompt', () => {
    expect(ORACLE_DISCUSSION_PROMPT).toContain('TONE — A WISE ELDER, NOT A JUDGE');
    expect(ORACLE_DISCUSSION_PROMPT).toContain('Do not use absolute or fatalistic phrasing');
    expect(ORACLE_DISCUSSION_PROMPT).toContain('never what the reading says');
  });

  it('has exactly one tone section, carrying both the elder tone and the conversation rules', () => {
    expect(ORACLE_DISCUSSION_PROMPT.split('TONE — A WISE ELDER, NOT A JUDGE').length - 1).toBe(1);
    expect(ORACLE_DISCUSSION_PROMPT).toContain('Carry no signature and no fixed closing line');
    expect(ORACLE_DISCUSSION_PROMPT).toContain('an invitation, never a push');
    expect(ORACLE_DISCUSSION_PROMPT).toContain('this door, not the whole path');
  });

  it('keeps every rule that stops a follow-up from re-judging', () => {
    for (const rule of [
      'You are discussing it. You are not revising it.',
      'Do not change the verdict.',
      'the answer does not change.',
      'Do not state a timing, a date or a window the brief does not give.',
      'Do not name, invent or substitute any remedy',
      'Do not answer a NEW horary question.',
      '"is_new_question"',
      '"conversation_complete"',
    ]) {
      expect(ORACLE_DISCUSSION_PROMPT, rule).toContain(rule);
    }
  });

  it('keeps the unfavourable answer unsoftened into a favourable one', () => {
    expect(ORACLE_DISCUSSION_PROMPT).toContain('never imply it might be favourable');
    expect(ORACLE_DISCUSSION_PROMPT).toContain('False comfort is a failure of the reading.');
  });
});
