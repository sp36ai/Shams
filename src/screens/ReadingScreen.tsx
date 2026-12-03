/**
 * ReadingScreen — one Reading, and the conversation belonging to it.
 * --------------------------------------------------------------------------
 * The domain object here is a READING, not a chat. The screen shows what this
 * Reading is (title, moment, method, question), the verdict cast for that
 * moment, and every follow-up asked about it since.
 *
 * Two ways in, and the difference decides everything:
 *
 *   route.params.threadId       → OPEN an existing Reading.
 *                                 Load, restore, display. Nothing is recast
 *                                 and no context is re-derived: a Reading
 *                                 opened three days later shows the moment it
 *                                 was actually cast for.
 *
 *   no threadId (± initialQuestion)
 *                               → BEGIN a new Reading.
 *                                 The thread is created when the seeker
 *                                 SUBMITS, never when they merely open the
 *                                 composer — an abandoned composer must not
 *                                 leave an empty Reading in their history.
 *
 * Which call a send makes follows from that, rather than from a mode the
 * seeker has to choose:
 *
 *     first submit of a thread   → askWatchOracle  (casts a chart, spends a
 *                                  quota slot, renders the verdict cards)
 *     every send after it        → discussReading  (answers a follow-up about
 *                                  the standing reading, spends no quota,
 *                                  renders prose)
 *
 * A follow-up that turns out to be its own horary question is never answered
 * from this Reading and never mutates its context: the oracle flags it, and
 * the seeker can open it as a NEW Reading in one tap. Once the oracle has
 * closed a Reading's conversation, the next send is likewise a new Reading.
 *
 * A Reading asked that way continues the conversation on THIS screen (owner
 * decision 2026-10-11): it is still its own thread — its own moment, verdict,
 * requestId, quota slot and history entry — linked to the one before it by
 * previousThreadId, and drawn below it, each Reading opening on its own
 * moment chip. The composer always talks to the newest Reading; opening an
 * earlier one from history lands on the newest of its conversation.
 *
 * No chart logic lives here. Judgment happens server-side; this screen renders
 * what came back (RkpWatchCard/RemedyProtocolCard via ChatBubble) and files it
 * into the readings archive via toReadingRecord().
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/types';

import { useColors, useTheme } from '@theme/ThemeProvider';
import { useTypography } from '@theme/useTypography';
import { useTranslation, useI18n } from '@i18n/I18nProvider';
import { useSettingsStore } from '@stores/settingsStore';
import { useQuota, invalidateQuotaCache } from '@hooks/useQuota';
import { useQuotaStore } from '@stores/quotaStore';
import { useSpeechToText } from '@hooks/useSpeechToText';
import { useTextToSpeech } from '@hooks/useTextToSpeech';
import {
  useReadingThreadsStore,
  threadById,
  discussionTurnsFor,
  isDiscussionClosed,
  conversationOf,
  type MessageInputKind,
  type ReadingMessage,
  type ReadingThread,
} from '@stores/readingThreadsStore';
import { useReadingsStore } from '@stores/readingsStore';
import { askWatchOracle, newRequestId } from '../firebase/watchOracle';
import { discussReading } from '../firebase/oracleDiscussion';
import { toReadingRecord } from '../data/watchReadingRecord';
import { buildShareText, canShare } from '../data/readingShare';
import { readingTitleFor } from '../data/readingTitle';
import StarfieldBackground from '@components/StarfieldBackground';
import ChatBubble from '@components/oracle/ChatBubble';
import ChatComposer from '@components/oracle/ChatComposer';
import ReadingHeader from '@components/oracle/ReadingHeader';
import { requestRef } from '@utils/requestRef';
import { dayLabelFor, withDaySeparators, type DaySeparatorRow } from '@utils/chatTime';
import { copyText } from '@utils/clipboard';
import BrandFooter from '@components/ui/BrandFooter';
import { Glyph, SealGlyph, useReadingText } from '@components/oracle/readingDesign';
import { formatCoins, useWalletStore } from '@stores/walletStore';

/**
 * Maps a send failure to a message the seeker can act on. Firebase callable
 * errors carry the real signal in `.code` (a stable FunctionsErrorCode),
 * never in `.message` — see watchOracle.ts's own docs on why `.message`
 * alone is not a reliable branch. Exported for direct unit testing.
 */
export function errorMessageFor(
  err: unknown,
  t: ReturnType<typeof useTranslation>,
  call: 'ask' | 'discuss' = 'ask',
): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  // The coin economy's refusals carry their reason (and the numbers to show)
  // in the callable error's `details` — see functions/src/utils/quotaSlots.ts
  // and discussReading.ts.
  const details =
    typeof err === 'object' && err !== null && 'details' in err
      ? ((err as { details: unknown }).details as Record<string, unknown> | null)
      : null;
  const reason = typeof details?.reason === 'string' ? details.reason : null;
  const coins = (milli: unknown): string => (typeof milli === 'number' ? formatCoins(milli) : '—');

  if (reason === 'out_of_scope') {
    return t('oracleChat.outOfScope');
  }
  if (reason === 'free_used') {
    return t('wallet.freeQuestionUsed', {
      cost: coins(details?.questionCostMilli),
      balance: coins(details?.balanceMilli),
    });
  }
  if (reason === 'fair_use') {
    return t('wallet.fairUseReached', {
      limit: typeof details?.limit === 'number' ? String(details.limit) : '—',
    });
  }
  if (reason === 'insufficient_coins') {
    return t('wallet.discussionNeedsCoins', {
      balance: coins(details?.balanceMilli),
      min: coins(details?.minBalanceMilli),
    });
  }

  if (call === 'discuss' && code === 'resource-exhausted') {
    // discussReading's limit is per Reading (DISCUSSION_TURN_LIMIT), not the
    // daily quota: telling the seeker to come back tomorrow or upgrade would
    // be wrong on both counts. Only a new Reading continues from here.
    return t('oracleChat.discussionLimitReached');
  }

  if (code === 'deadline-exceeded') {
    return t('oracleChat.errorTimeout');
  }
  if (code === 'unauthenticated') {
    return t('oracleChat.errorSignIn');
  }
  if (code === 'resource-exhausted') {
    return t('oracleChat.quotaExhausted');
  }
  if (code === 'aborted') {
    // The server holds a claim on this exact submission: an earlier attempt
    // may still be about to succeed, so retrying now is the one thing that
    // could duplicate it. See functions/src/utils/idempotency.ts.
    return t('oracleChat.errorAlreadyRunning');
  }
  if (code === 'unavailable') {
    return t('oracleChat.discussionUnavailable');
  }
  if (code === 'not-found') {
    return t('oracleChat.discussionReadingGone');
  }
  return t('oracleChat.failedGeneric');
}

/**
 * Whether askWatchOracle declined the question as not about the seeker's own
 * life (functions/src/oracle/questionScope.ts). Nothing was charged; the
 * seeker only needs to ask something else. Exported for direct unit testing.
 */
export function isOutOfScopeError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null || !('details' in err)) {
    return false;
  }
  const details = (err as { details: unknown }).details;
  return (
    typeof details === 'object' &&
    details !== null &&
    (details as { reason?: unknown }).reason === 'out_of_scope'
  );
}

/** One row of the conversation: a day chip, a Reading's moment chip, or a message. */
type ChatItem =
  | DaySeparatorRow
  | { kind: 'moment'; key: string; thread: ReadingThread }
  | { kind: 'message'; key: string; message: ReadingMessage; thread: ReadingThread };

/** When a row happened, for day separators. A day chip itself has no time. */
function chatItemTime(item: ChatItem): string | undefined {
  switch (item.kind) {
    case 'moment':
      return item.thread.createdAt;
    case 'message':
      return item.message.createdAt;
    default:
      return undefined;
  }
}

/**
 * One Reading as chat bubbles: the question that opened it is the seeker's
 * first bubble, the verdict the Oracle's reply, every follow-up after that.
 * A Reading filed without its opening turn (one carried over from the older
 * readings archive) still opens on the seeker's question.
 */
function readingMessagesOf(thread: ReadingThread): ReadingMessage[] {
  if (thread.messages[0]?.role === 'user') {
    return thread.messages;
  }
  return [
    {
      id: `${thread.id}-question`,
      role: 'user',
      text: thread.question,
      createdAt: thread.createdAt,
      status: 'sent',
    },
    ...thread.messages,
  ];
}

/**
 * What a Reading hands to the next one asked from it: its own reading id and
 * its lineage, so the next can be compared against them in discussion — see
 * ReadingThread.relatedReadingIds.
 */
function lineageOf(thread: ReadingThread): string[] {
  return [
    ...(thread.readingId !== null ? [thread.readingId] : []),
    ...(thread.relatedReadingIds ?? []),
  ].slice(0, 4);
}

/**
 * A day chip between messages from different days — "Today", "Yesterday",
 * or the date. A Reading can be discussed over several days; this keeps a
 * reply from three days later from reading as if it came a minute after the
 * verdict.
 */
const DaySeparator: React.FC<{ iso: string; lang: 'en' | 'ur' | 'hi' }> = ({ iso, lang }) => {
  const colors = useColors();
  const readingText = useReadingText();
  const t = useTranslation();
  const label = dayLabelFor(iso, new Date(), lang);
  if (label === null) {
    return null;
  }
  const text =
    label.kind === 'today'
      ? t('oracleChat.dayToday')
      : label.kind === 'yesterday'
        ? t('oracleChat.dayYesterday')
        : label.text;
  return (
    <View style={styles.daySeparatorRow} testID="chat-day-separator">
      <Text
        style={[
          readingText.meta,
          styles.daySeparatorChip,
          { color: colors.textMuted, backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {text}
      </Text>
    </View>
  );
};

/** Shown before the first question of a new Reading. */
const EmptyState: React.FC = () => {
  const colors = useColors();
  const typography = useTypography();
  const t = useTranslation();
  return (
    <View style={styles.emptyWrap}>
      <View style={styles.emptySeal}>
        <SealGlyph size={84} color={colors.brass} hiColor={colors.accent} fillColor="transparent" />
      </View>
      <Text style={[typography('title'), { color: colors.goldBright, textAlign: 'center' }]}>
        {t('oracleChat.emptyTitle')}
      </Text>
      <Text
        style={[
          typography('body'),
          { color: colors.textMuted, textAlign: 'center', marginTop: 10, lineHeight: 22 },
        ]}
      >
        {t('oracleChat.emptyBody')}
      </Text>
    </View>
  );
};

type ReadingRoute = RouteProp<RootStackParamList, 'Reading'>;

const ReadingScreen: React.FC = () => {
  const { theme } = useTheme();
  const colors = useColors();
  const typography = useTypography();
  const readingText = useReadingText();
  const t = useTranslation();
  const { lang } = useI18n();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<ReadingRoute>();

  const seekerProfile = useSettingsStore(
    (s: ReturnType<typeof useSettingsStore.getState>) => s.seekerProfile,
  );
  const { canAsk, consumeOne } = useQuota();
  const addReading = useReadingsStore(
    (s: ReturnType<typeof useReadingsStore.getState>) => s.addReading,
  );

  const threads = useReadingThreadsStore(s => s.threads);
  const createThread = useReadingThreadsStore(s => s.createThread);
  const addMessage = useReadingThreadsStore(s => s.addMessage);
  const updateMessage = useReadingThreadsStore(s => s.updateMessage);
  const attachReading = useReadingThreadsStore(s => s.attachReading);
  const restateQuestion = useReadingThreadsStore(s => s.restateQuestion);
  const setThreadStatus = useReadingThreadsStore(s => s.setThreadStatus);

  // The recognizer can end listening by itself (Android does as soon as the
  // speaker pauses). That transcript is sent like any other voice question —
  // see handleVoiceTranscript below. Routed through a ref because the hook is
  // called before sendMessage exists.
  const voiceTranscriptRef = useRef<(text: string) => void>(() => undefined);
  const stt = useSpeechToText(lang, text => voiceTranscriptRef.current(text));
  const tts = useTextToSpeech();

  /**
   * Which Reading is on screen. Seeded from the route when opening an existing
   * one, and set once the seeker's first question creates a thread. Held in
   * state rather than read from the route every render so the screen keeps
   * working after that first submit without a navigation round trip.
   */
  const [threadId, setThreadId] = useState<string | null>(route.params?.threadId ?? null);

  /*
   * Follow the route.
   *
   * `threadId` is seeded from the params and then owned by this screen, which
   * is what lets the first submit of a new Reading bind its thread without a
   * navigation round trip. The cost is that a screen INSTANCE reused for a
   * different Reading — which React Navigation does whenever a route already
   * on the stack is navigated to again — would keep rendering the old one:
   * the seeker taps a Reading in the list and is shown a different Reading's
   * verdict. Every call site now uses push(), so this should not arise; this
   * makes it structurally impossible rather than merely unlikely.
   */
  //
  // Only a CHANGE of the route's thread moves the screen: the screen also
  // moves itself — to the latest Reading of a conversation, or to a new
  // question asked from inside one — and must not be pulled back.
  const routeThreadId = route.params?.threadId;
  const followedRouteThreadId = useRef(routeThreadId);
  useEffect(() => {
    if (routeThreadId !== undefined && routeThreadId !== followedRouteThreadId.current) {
      followedRouteThreadId.current = routeThreadId;
      setThreadId(routeThreadId);
    }
  }, [routeThreadId]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const listRef = useRef<FlatList | null>(null);

  const thread = useMemo(() => threadById(threads, threadId ?? undefined), [threads, threadId]);

  /**
   * Every Reading of this conversation, oldest first (owner decision
   * 2026-10-11): a new question asked from inside a Reading's chat is its own
   * Reading, shown below the one before it on this same screen.
   */
  const conversation = useMemo(
    () => (thread === null ? [] : conversationOf(threads, thread)),
    [threads, thread],
  );
  // The composer always talks to the newest Reading: opening an earlier one
  // of a conversation lands on its latest.
  const latestThreadId = conversation[conversation.length - 1]?.id;
  useEffect(() => {
    if (latestThreadId !== undefined && latestThreadId !== threadId) {
      setThreadId(latestThreadId);
    }
  }, [latestThreadId, threadId]);

  /**
   * The conversation, as a chat thread: the question that opened the Reading
   * is the seeker's first bubble, the verdict the Oracle's reply to it, and
   * every follow-up after that in order.
   */
  const items = useMemo((): ChatItem[] => {
    const out: ChatItem[] = [];
    conversation.forEach((reading, index) => {
      // Each later Reading opens on its own moment chip, as the first one
      // does in the list header.
      if (index > 0) {
        out.push({ kind: 'moment', key: `${reading.id}-moment`, thread: reading });
      }
      for (const message of readingMessagesOf(reading)) {
        out.push({ kind: 'message', key: message.id, message, thread: reading });
      }
    });
    return withDaySeparators(out, chatItemTime);
  }, [conversation]);

  // ── The two send paths ────────────────────────────────────────────────────
  //
  // PHASE 2B NOTE: this file used to also fire a second, non-blocking round
  // trip here (runGuidanceSelection) that called the `selectRemedies` Cloud
  // Function — an LLM picking 1-3 entries from a second, separately-tagged
  // remedy library (src/data/remedyLibrary.ts) and rendering them in a
  // GuidanceCard alongside the RKP engine's own authoritative
  // RemedyProtocolCard. That was a second, independent remedy-selection
  // authority running in parallel with the deterministic one
  // (oracle/remedySelection.ts, server-side) — see
  // docs/audit/REMEDY_MIGRATION_PLAN.md and
  // docs/audit/PHASE_2B_ENGINE_MIGRATION.md for the full trace and the
  // reasoning for disconnecting it here. Path A (the RKP-diagnosis-driven
  // protocol already inside `reading.oracle.protocol`, rendered by
  // RemedyProtocolCard) is the sole remedy authority a reading produces.
  // src/data/{remedySelector,rankCandidates,remedyLibrary,remedyRenderer}.ts,
  // src/components/oracle/GuidanceCard.tsx, and
  // functions/src/functions/selectRemedies.ts — proven to have zero
  // remaining callers — were deleted outright in the Phase 2B-F cleanup
  // pass; see the migration doc's final cleanup section.

  /** Cast the chart for a thread's opening question. Spends a quota slot. */
  const runAsk = useCallback(
    async (
      targetThreadId: string,
      oracleMessageId: string,
      question: string,
      requestId: string,
    ): Promise<void> => {
      if (!canAsk || !consumeOne()) {
        updateMessage(targetThreadId, oracleMessageId, {
          status: 'failed',
          errorMessage: t('oracleChat.quotaExhausted'),
        });
        setThreadStatus(targetThreadId, 'error');
        return;
      }

      try {
        const result = await askWatchOracle({
          question,
          questionLang: lang,
          // The thread's own id, so a retry — including one after the app was
          // killed mid-call — replays that reading rather than casting and
          // charging for a second one.
          requestId,
          ...(seekerProfile !== null ? { seekerProfile } : {}),
        });
        updateMessage(targetThreadId, oracleMessageId, {
          status: 'sent',
          reading: result.reading,
        });
        // The response already carries the server's own post-charge
        // quotaRemaining — the one number that can never drift from the
        // Firestore ledger claimQuotaSlot() just wrote, unlike the local
        // optimistic counter consumeOne() above updated (device-only,
        // never reconciled against a second device or a prior failed
        // attempt whose refund path took a different route). Invalidating
        // here, rather than trusting useQuota's own ≤60s cache, means the
        // next screen that consults it (same convention authStore.ts
        // already uses on sign-out) fetches fresh instead of serving a
        // stale pre-ask figure.
        invalidateQuotaCache();
        // Binds the server's reading id and freezes this Reading's moment.
        attachReading(targetThreadId, result.reading);

        await addReading(
          toReadingRecord({
            id: result.reading.readingId,
            question,
            questionLang: lang,
            createdAt: result.reading.computedAt,
            reading: result.reading,
          }),
        );
      } catch (err) {
        // consumeOne() already charged the local quota counter before the
        // network call — give it back on failure, same reasoning as the
        // server-side refund for a reading that never landed.
        useQuotaStore.getState().refundOne();
        updateMessage(targetThreadId, oracleMessageId, {
          status: 'failed',
          errorMessage: errorMessageFor(err, t),
          ...(isOutOfScopeError(err) ? { declined: true } : {}),
        });
        setThreadStatus(targetThreadId, 'error');
      }
    },
    [
      canAsk,
      consumeOne,
      lang,
      seekerProfile,
      updateMessage,
      attachReading,
      setThreadStatus,
      addReading,
      t,
    ],
  );

  /**
   * Answer a follow-up about the reading this thread already carries.
   *
   * Spends no quota — the reading was the charged unit, and understanding it
   * is part of what was bought; the server bounds the conversation instead.
   * Only the reading id and the turns since it travel: the verdict itself is
   * loaded server-side, so the oracle can only discuss a reading it gave.
   */
  const runDiscuss = useCallback(
    async (
      targetThreadId: string,
      oracleMessageId: string,
      userMessageId: string,
      message: string,
      readingId: string,
      requestId: string,
    ): Promise<void> => {
      const current = threadById(useReadingThreadsStore.getState().threads, targetThreadId);
      try {
        const result = await discussReading({
          readingId,
          message,
          lang,
          compareReadingIds: current?.relatedReadingIds,
          turns: current === null ? [] : discussionTurnsFor(current, userMessageId),
          // Carried on the oracle message, so a retry — including one after
          // the app was killed — replays this answer rather than spending a
          // second turn from the reading's budget.
          requestId,
        });
        updateMessage(targetThreadId, oracleMessageId, {
          status: 'sent',
          text: result.answer,
          suggestsNewQuestion: result.isNewQuestion,
          closesDiscussion: result.conversationComplete,
          ...(result.coinsChargedMilli !== undefined
            ? { coinsChargedMilli: result.coinsChargedMilli }
            : {}),
        });
        if (result.balanceMilli !== undefined) {
          // Coins mode: the server charged this reply; show the new balance.
          useWalletStore.getState().update({ balanceMilli: result.balanceMilli });
        }
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        if (code === 'resource-exhausted') {
          // The conversation was already closed (or reached its cost
          // ceiling) — say so as a close, not as a failure to retry.
          updateMessage(targetThreadId, oracleMessageId, {
            status: 'sent',
            text: t('oracleChat.discussionLimitReached'),
            closesDiscussion: true,
          });
          return;
        }
        updateMessage(targetThreadId, oracleMessageId, {
          status: 'failed',
          errorMessage: errorMessageFor(err, t, 'discuss'),
        });
      }
    },
    [lang, updateMessage, t],
  );

  // ── The ONE path every send funnels into ─────────────────────────────────

  const sendMessage = useCallback(
    (text: string, kind: MessageInputKind, continueFrom?: ReadingThread) => {
      const trimmed = text.trim();
      if (trimmed.length === 0 || sendingRef.current) {
        return;
      }
      sendingRef.current = true;
      setSending(true);

      const now = new Date().toISOString();
      const userId = `u_${Date.now()}`;
      const oracleId = `o_${Date.now()}`;

      // A thread exists only once a question has been submitted — this is
      // that moment for a new Reading.
      const current = threadById(useReadingThreadsStore.getState().threads, threadId ?? undefined);
      // A new question asked from inside a Reading — handed over by "Start a
      // new Reading for this", or typed once the oracle has closed this
      // Reading's conversation — is its own Reading, cast for its own moment,
      // continuing this one on the same screen.
      const continuing =
        continueFrom ??
        (current !== null && current.readingId !== null && isDiscussionClosed(current)
          ? current
          : null);
      const existing = continuing !== null ? null : current;
      const target =
        existing ??
        createThread({
          id: `t_${Date.now()}`,
          requestId: newRequestId(),
          question: trimmed,
          questionLang: lang,
          relatedReadingIds:
            continuing !== null ? lineageOf(continuing) : route.params?.relatedReadingIds,
          ...(continuing !== null ? { previousThreadId: continuing.id } : {}),
        });
      if (existing === null) {
        setThreadId(target.id);
      }

      // The reading is what a follow-up is about; without one, this send is
      // the thread's opening cast whatever else is on screen.
      const readingId = target.readingId;
      const isFollowUp = readingId !== null;

      // A send into a Reading whose chart never landed, with different words:
      // the seeker is re-asking, not retrying. Two things have to move with
      // the question — the title, or the header would name a matter this
      // Reading is no longer about, and the requestId, because a different
      // question is a different act of asking. Reusing the old id here would
      // be the one way to get the wrong verdict: if the earlier cast actually
      // succeeded server-side and only its response was lost, the server would
      // replay THAT reading as the answer to these new words.
      const isRestatement = !isFollowUp && existing !== null && trimmed !== existing.question;
      const askRequestId = isRestatement ? newRequestId() : target.requestId;
      if (isRestatement) {
        restateQuestion(target.id, trimmed, askRequestId);
      }

      addMessage(target.id, {
        id: userId,
        role: 'user',
        text: trimmed,
        kind,
        createdAt: now,
        status: 'sent',
      });
      // A follow-up gets its own id; the thread's own id belongs to the cast.
      const followUpRequestId = isFollowUp ? newRequestId() : undefined;

      addMessage(target.id, {
        id: oracleId,
        role: 'oracle',
        text: '',
        createdAt: now,
        status: 'sending',
        replyToId: userId,
        variant: isFollowUp ? 'discussion' : 'reading',
        ...(followUpRequestId !== undefined ? { requestId: followUpRequestId } : {}),
      });
      setInputText('');

      const run =
        isFollowUp && followUpRequestId !== undefined
          ? runDiscuss(target.id, oracleId, userId, trimmed, readingId, followUpRequestId)
          : runAsk(target.id, oracleId, trimmed, askRequestId);

      run.finally(() => {
        sendingRef.current = false;
        setSending(false);
      });
    },
    [threadId, lang, createThread, restateQuestion, addMessage, runAsk, runDiscuss, route],
  );

  const handleSend = useCallback(() => {
    sendMessage(inputText, 'text');
  }, [inputText, sendMessage]);

  /**
   * A question handed over from Home. Submitted once, on mount: Home owns the
   * composer that starts a Reading, this screen owns the Reading itself.
   *
   * The submission happens in an effect, which runs after the first commit —
   * so for one frame there is a question in flight and no thread yet. That
   * frame renders the provisional header below rather than the empty state:
   * arriving from Home must land on the seeker's question, never on a blank
   * "New Reading" that their words then appear in.
   */
  const initialQuestion = route.params?.initialQuestion;
  const initialQuestionKind = route.params?.initialQuestionKind ?? 'text';
  const initialSentRef = useRef(false);
  useEffect(() => {
    if (initialSentRef.current || initialQuestion === undefined) {
      return;
    }
    initialSentRef.current = true;
    sendMessage(initialQuestion, initialQuestionKind);
  }, [initialQuestion, initialQuestionKind, sendMessage]);

  const handleRetry = useCallback(
    (userMessageId: string) => {
      // The Reading this turn belongs to — any Reading of the conversation.
      const owner = conversation.find(r => r.messages.some(m => m.id === userMessageId));
      if (sendingRef.current || owner === undefined) {
        return;
      }
      const userMsg = owner.messages.find(m => m.id === userMessageId);
      const oracleMsg = owner.messages.find(
        m => m.role === 'oracle' && m.replyToId === userMessageId,
      );
      if (userMsg === undefined || oracleMsg === undefined) {
        return;
      }
      sendingRef.current = true;
      setSending(true);
      updateMessage(owner.id, oracleMsg.id, { status: 'sending', errorMessage: undefined });

      // Retry the call this turn actually was, against the SAME thread — a
      // failed follow-up retried as a reading would silently cast a chart and
      // charge for it, and a retried cast must not open a second Reading.
      const run =
        oracleMsg.variant === 'discussion' &&
        owner.readingId !== null &&
        oracleMsg.requestId !== undefined
          ? runDiscuss(
              owner.id,
              oracleMsg.id,
              userMsg.id,
              userMsg.text,
              owner.readingId,
              oracleMsg.requestId,
            )
          : runAsk(owner.id, oracleMsg.id, userMsg.text, owner.requestId);

      run.finally(() => {
        sendingRef.current = false;
        setSending(false);
      });
    },
    [conversation, runAsk, runDiscuss, updateMessage],
  );

  /**
   * The oracle declined a follow-up because it is really its own question.
   * That question gets its own Reading, cast for its own moment — this
   * Reading's context is never reused for it.
   */
  const handleAskAsNewReading = useCallback(
    (userMessageId: string) => {
      const userMsg = conversation.flatMap(r => r.messages).find(m => m.id === userMessageId);
      if (userMsg !== undefined && thread !== null) {
        // Continues from the newest Reading, so the conversation stays one line.
        sendMessage(userMsg.text, 'text', thread);
      }
    },
    [conversation, thread, sendMessage],
  );

  const handleShare = useCallback(() => {
    if (thread === null || !canShare(thread)) {
      return;
    }
    void Share.share({ message: buildShareText(thread, t('app.name')) });
  }, [thread, t]);

  // ── Voice input — mic toggles STT; the transcript funnels into sendMessage ─

  const handleMicPress = useCallback(() => {
    if (stt.isListening) {
      stt.stop().then(finalText => {
        // Nothing heard — leave whatever partial text is already in the
        // composer (mirrored by the effect below) for the seeker to edit.
        if (finalText.trim().length > 0) {
          sendMessage(finalText, 'voice');
        }
      });
      return;
    }
    void stt.start();
  }, [stt, sendMessage]);

  // The recognizer ended by itself: send what it heard, through the same
  // sendMessage path as a typed question. The text goes into the composer
  // first, so if a send is already in flight (sendMessage then ignores this
  // one) the seeker's words are still there to send by hand.
  useEffect(() => {
    voiceTranscriptRef.current = (text: string): void => {
      // Nothing heard: leave whatever partial text is in the composer.
      if (text.trim().length === 0) {
        return;
      }
      setInputText(text);
      sendMessage(text, 'voice');
    };
  }, [sendMessage]);

  // Mirror the live partial transcript into the composer while listening, so
  // the seeker sees their words land in real time (still editable once
  // listening stops, before Send is pressed).
  useEffect(() => {
    if (stt.isListening) {
      setInputText(stt.partialText);
    }
  }, [stt.isListening, stt.partialText]);

  const micErrorText =
    stt.error === 'unavailable'
      ? t('oracleChat.voiceUnavailable')
      : stt.error === 'permission-denied'
        ? t('oracleChat.micPermissionDenied')
        : stt.error === 'no-speech'
          ? t('oracleChat.noSpeechDetected')
          : null;

  // ── Scroll to the newest message whenever the list grows ──────────────────
  useEffect(() => {
    if (items.length > 0) {
      listRef.current?.scrollToEnd({ animated: true });
    }
  }, [items.length]);

  const handleCopyText = useCallback((text: string) => copyText(text, t('oracleChat.copied')), [t]);

  const renderItem = useCallback(
    ({ item }: { item: ChatItem }) =>
      item.kind === 'day' ? (
        <DaySeparator iso={item.iso} lang={lang} />
      ) : item.kind === 'moment' ? (
        <ReadingHeader thread={item.thread} />
      ) : (
        <ChatBubble
          message={item.message}
          questionLang={lang}
          readingLang={item.thread.questionLang}
          onRetry={handleRetry}
          failureRef={requestRef(item.message.requestId ?? item.thread.requestId)}
          onAskAsNewQuestion={handleAskAsNewReading}
          ttsStatus={tts.status}
          ttsActiveMessageId={tts.activeMessageId}
          onToggleSpeech={tts.toggle}
          onSelectSuggestedQuestion={setInputText}
          onCopyText={handleCopyText}
          ttsProgress={tts.progress}
        />
      ),
    [
      lang,
      handleRetry,
      handleAskAsNewReading,
      tts.status,
      tts.activeMessageId,
      tts.toggle,
      tts.progress,
      setInputText,
      handleCopyText,
    ],
  );

  const shareable = thread !== null && canShare(thread);

  /**
   * What the header shows while a handed-over question is still being filed.
   * Same shape as a real thread, built from the question alone — the moment
   * and the verdict are not known yet and are simply absent, never faked.
   */
  const provisionalThread: ReadingThread | null =
    thread === null && initialQuestion !== undefined
      ? {
          id: 'provisional',
          requestId: '',
          readingId: null,
          title: readingTitleFor(initialQuestion),
          question: initialQuestion,
          questionLang: lang,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          status: 'pending',
          context: null,
          messages: [],
        }
      : null;
  const headerThread = thread ?? provisionalThread;
  // Until the handed-over question is filed, it is shown as the seeker's
  // bubble straight away — the thread's own copy replaces it once it exists.
  const listData: ChatItem[] =
    provisionalThread !== null && initialQuestion !== undefined
      ? [
          {
            kind: 'message',
            key: 'provisional-question',
            thread: provisionalThread,
            message: {
              id: 'provisional-question',
              role: 'user',
              text: initialQuestion,
              kind: initialQuestionKind,
              createdAt: provisionalThread.createdAt,
              status: 'sent',
            },
          },
        ]
      : items;
  // A conversation is known by the Reading that opened it.
  const firstThread = conversation[0] ?? headerThread;
  // Once a reading stands, every send in this Reading is a follow-up.
  const isDiscussMode = thread !== null && thread.readingId !== null;
  // Closed by the oracle: the composer asks the next question instead.
  const isDiscussionDone = isDiscussMode && isDiscussionClosed(thread);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.bg }]} edges={['top']}>
      <StarfieldBackground
        starColor={colors.starfield}
        nebula1={colors.nebula1}
        nebula2={colors.nebula2}
        nebula3={colors.nebula3}
      />

      <View
        style={[styles.header, { borderColor: colors.border, backgroundColor: colors.surface }]}
      >
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.headerBtn}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <Glyph name="back" color={colors.goldBright} size={22} />
        </Pressable>
        <Text
          style={[readingText.title, styles.headerTitle, { color: colors.goldBright }]}
          numberOfLines={1}
        >
          {firstThread?.title ?? t('reading.newReading')}
        </Text>
        {shareable ? (
          <Pressable
            onPress={handleShare}
            style={styles.headerBtn}
            accessibilityRole="button"
            accessibilityLabel={t('reading.shareReading')}
            testID="reading-share-btn"
          >
            <Glyph name="share" color={colors.goldBright} size={19} />
          </Pressable>
        ) : (
          <View style={styles.headerBtn} />
        )}
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {headerThread === null ? (
          <EmptyState />
        ) : (
          <FlatList
            ref={listRef}
            data={listData}
            keyExtractor={item => item.key}
            renderItem={renderItem}
            ListHeaderComponent={<ReadingHeader thread={firstThread ?? headerThread} />}
            contentContainerStyle={styles.listContent}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          />
        )}

        {micErrorText !== null && (
          <View style={[styles.micErrorBanner, { backgroundColor: colors.negative + '18' }]}>
            <Text style={[typography('caption'), { color: colors.negative }]}>{micErrorText}</Text>
          </View>
        )}

        {/*
         * A composer placeholder alone is easy to miss — it's unfocused
         * gray text at the bottom of what can be a long scrolling thread,
         * while attention is naturally on the verdict above. This label
         * sits directly over the input the moment the mode actually
         * changes, so the seeker sees "you can keep talking" without
         * having to notice the placeholder swap first.
         */}
        <ChatComposer
          value={inputText}
          onChangeText={setInputText}
          onSend={handleSend}
          sending={sending}
          isListening={stt.isListening}
          onMicPress={handleMicPress}
          micDisabled={sending}
          micAvailable={stt.isAvailable}
          // Once a reading stands, every send in this Reading is a follow-up.
          mode={isDiscussMode && !isDiscussionDone ? 'discuss' : 'ask'}
          hint={
            isDiscussionDone
              ? t('oracleChat.discussionClosedHint')
              : isDiscussMode
                ? t('oracleChat.modeDiscuss')
                : undefined
          }
        />
      </KeyboardAvoidingView>
      <BrandFooter />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
  },
  listContent: {
    paddingVertical: 12,
    flexGrow: 1,
  },
  daySeparatorRow: {
    alignItems: 'center',
    marginVertical: 8,
  },
  daySeparatorChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptySeal: {
    marginBottom: 18,
  },
  micErrorBanner: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
});

export default ReadingScreen;
