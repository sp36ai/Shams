/**
 * RkpWatchCard — renders a Digital Watch Oracle verdict.
 * --------------------------------------------------------------------------
 * Backed by the watch engine in `src/astrology/rkp/`; takes a
 * `DisplayWatchVerdict` exactly as it arrives from askWatchOracle.
 *
 * The card is presentation only. Every value shown is read straight off the
 * verdict; nothing is recomputed here, so what the user sees is exactly what
 * the engine judged.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useColors } from '@theme/ThemeProvider';
import { useTypography } from '@theme/useTypography';
import { ELEVATION, RADIUS, SPACING } from '@theme/themes';
import {
  HOUSE_META,
  LEGACY_NODE_NAMES,
  PLANET_NAME,
  displayPlanetName,
  gharLabel,
  modernizeNodeNames,
} from '@astrology/rkp/nomenclature';
import type { DisplayWatchVerdict, WatchState } from '@astrology/rkp/watchJudgment';
import type { DirectionalFocus } from '../../data/watchRemedyContext';
import { SectionEyebrow } from './readingDesign';

/* -------------------------------------------------------------------------- */
/*  Presentation tables                                                       */
/* -------------------------------------------------------------------------- */

/** Plain-language heading for each state — the answer, before the reasoning. */
export const STATE_HEADLINE: Readonly<Record<WatchState, string>> = Object.freeze({
  FULFILLED: 'The matter completes',
  MOVING: 'The matter is moving',
  DELAYED: 'It stands, but slowly',
  BLOCKED: 'The way is closed',
  REVERSING: 'Expect it to turn back',
  UNFORMED: 'The chart has not settled',
});

/**
 * Which of the theme's semantic colours each state carries. The palette's own
 * vocabulary is used: maqbool (accepted) for favourable, mardood (rejected) for
 * closed, caution for the states that stand but resist.
 */
export type ToneKey = 'maqbool' | 'caution' | 'mardood' | 'muted';

export const STATE_TONE: Readonly<Record<WatchState, ToneKey>> = Object.freeze({
  FULFILLED: 'maqbool',
  MOVING: 'maqbool',
  DELAYED: 'caution',
  REVERSING: 'caution',
  BLOCKED: 'mardood',
  UNFORMED: 'muted',
});

/**
 * How an obstruction should read in a sentence. Qamar's disagreement is a state
 * of mind rather than an agent standing in the way, so it is worded differently.
 *
 * `verdict.obstruction` is already boundary-mapped for the shadow nodes (see
 * DisplayWatchVerdict above), so it is either a display name straight from
 * the server (Ras/Dhanab, shown as Rahu/Ketu) or an internal Planet key for
 * the other seven — PLANET_NAME resolves those, and unresolved values
 * (already display-ready) pass through as-is.
 */
export function obstructionLabel(verdict: DisplayWatchVerdict): string | null {
  if (verdict.obstruction === 'None') {
    return null;
  }
  if (verdict.obstruction === 'MoonDisagreement') {
    return 'Qamar disagrees — the mind behind the question is unsettled';
  }
  const name = displayPlanetName(verdict.obstruction);
  return PLANET_NAME[name as keyof typeof PLANET_NAME] ?? name;
}

export function timingLabel(verdict: DisplayWatchVerdict): string {
  if (verdict.timing === null) {
    return 'Unclear';
  }
  // The engine's own window, exactly. Rounding to weeks or months widened
  // it (15–32 days read "2–5 weeks", i.e. 14–35) and disagreed with the
  // interpretation, which gives the days (owner decision 2026-10-11).
  const { minDays, maxDays } = verdict.timing;
  if (minDays === maxDays) {
    return `${maxDays} ${maxDays === 1 ? 'day' : 'days'}`;
  }
  return `${minDays}–${maxDays} days`;
}

/**
 * The "Ruled by" row. When the matter's Ghar is the querent's own (every
 * 1st-Ghar question), the two rulers are the same planet and "X, which your
 * ruler X counts friend" is a planet judging itself — say what it is instead.
 */
export function rulerRowValue(verdict: DisplayWatchVerdict, lagnaRulerName: string): string {
  if (verdict.targetRuler === verdict.lagnaRuler) {
    return `${verdict.targetRulerName} — your own ruler`;
  }
  const relation =
    typeof verdict.rulerRelation === 'string' ? verdict.rulerRelation.toLowerCase() : 'unrecorded';
  return `${verdict.targetRulerName}, which your ruler ${lagnaRulerName} counts ${relation}`;
}

/**
 * The engine's factor lines name a ruler's dignity by its type token
 * ("is OwnSign in Meezan"). Say it in words. Applied at display so readings
 * already stored in history read the same; the factor text itself is
 * unchanged.
 */
const DIGNITY_PHRASE: Readonly<Record<string, (sign: string) => string>> = Object.freeze({
  Exalted: (sign: string) => `is exalted in ${sign}`,
  OwnSign: (sign: string) => `is in its own sign, ${sign}`,
  FriendlySign: (sign: string) => `is in ${sign}, a friendly sign`,
  NeutralSign: (sign: string) => `is in ${sign}, a neutral sign`,
  EnemySign: (sign: string) => `is in ${sign}, an enemy's sign`,
  Debilitated: (sign: string) => `is debilitated in ${sign}`,
});

const DIGNITY_CLAIM =
  /\bis (Exalted|OwnSign|FriendlySign|NeutralSign|EnemySign|Debilitated) in ([A-Z][\w'-]*)/g;

export function factorLabel(factor: string): string {
  return factor.replace(
    DIGNITY_CLAIM,
    (match, dignity: string, sign: string) => DIGNITY_PHRASE[dignity]?.(sign) ?? match,
  );
}

/**
 * Planets acting on the same Ghar in the same way are one line on the card:
 * "Rahu, Mirrikh and Ketu weigh on the 11th Ghar —
 * fulfilment itself is obstructed." rather than that sentence three times.
 * Display only: the engine's factors are unchanged, and a line in any other
 * form is shown as it is. A group keeps the place of its first line.
 */
const PLURAL_VERB: Readonly<Record<string, string>> = Object.freeze({
  'weighs on': 'weigh on',
  supports: 'support',
  'sits in': 'sit in',
  'casts its gaze on': 'cast their gaze on',
});

// Readings stored before the Rahu/Ketu display rename keep the old names in
// their factor lines; they must still group, so the legacy forms are matched too.
const PLANET_NAMES = [...Object.values(PLANET_NAME), ...Object.keys(LEGACY_NODE_NAMES)]
  .slice()
  .sort((a, b) => b.length - a.length);

const SHARED_FACTOR = new RegExp(
  `^(${PLANET_NAMES.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')}) (${Object.keys(
    PLURAL_VERB,
  ).join('|')}) (.+)$`,
);

function joinNames(names: readonly string[]): string {
  const last = names[names.length - 1] ?? '';
  return names.length <= 1 ? last : `${names.slice(0, -1).join(', ')} and ${last}`;
}

export function groupFactors(factors: readonly string[]): string[] {
  const groups: {
    key: string | null;
    verb: string;
    rest: string;
    names: string[];
    text: string;
  }[] = [];
  for (const factor of factors) {
    const [, name, verb, rest] = SHARED_FACTOR.exec(factor) ?? [];
    if (name === undefined || verb === undefined || rest === undefined) {
      groups.push({ key: null, verb: '', rest: '', names: [], text: factor });
      continue;
    }
    const key = `${verb} ${rest}`;
    const group = groups.find(g => g.key === key);
    if (group === undefined) {
      groups.push({ key, verb, rest, names: [name], text: factor });
    } else if (!group.names.includes(name)) {
      group.names.push(name);
    }
  }
  return groups.map(g =>
    g.key === null || g.names.length === 1
      ? g.text
      : `${joinNames(g.names)} ${PLURAL_VERB[g.verb]} ${g.rest}`,
  );
}

/**
 * Heading for the physical-correspondence box. Its direction is where the
 * obstruction sits, not the matter's own Direction row above it, so it says
 * whose it is rather than reading as a second, conflicting direction.
 */
export function focusHeading(focus: DirectionalFocus, obstruction: string | null): string {
  const where = focus.direction.toLowerCase();
  return obstruction === null
    ? `Attend to the ${where}, where the obstruction sits`
    : `Attend to the ${where}, where ${obstruction} sits`;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/* -------------------------------------------------------------------------- */
/*  Card                                                                      */
/* -------------------------------------------------------------------------- */

export interface RkpWatchCardProps {
  /** The 5-minute bracket the question fell in. */
  window: { readonly startMinute: number; readonly endMinute: number };
  /** e.g. "Burj Jauza" — the sign on the 1st Ghar. */
  lagnaSignName: string;
  /** e.g. "Utarid" — classical name of the querent's own ruler. */
  lagnaRulerName: string;
  verdict: DisplayWatchVerdict;
  /** Optional physical correspondence, from data/watchRemedyContext.ts. */
  directionalFocus?: DirectionalFocus | null;
  /**
   * False when a VerdictSeal above already states the verdict: the card then
   * opens on what was judged, without restating the answer.
   */
  showVerdict?: boolean;
  /**
   * Drawn as a section inside the Oracle's message card (the Reading
   * design): no card border, fill, glass or shadow of its own — a hairline
   * above it and a section eyebrow instead. Content is identical either way.
   */
  flush?: boolean;
}

const RkpWatchCard: React.FC<RkpWatchCardProps> = ({
  window,
  lagnaSignName,
  lagnaRulerName,
  verdict,
  directionalFocus,
  showVerdict = true,
  flush = false,
}) => {
  const colors = useColors();
  const typography = useTypography();

  const tone: Record<ToneKey, string> = {
    maqbool: colors.maqbool,
    caution: colors.caution,
    mardood: colors.mardood,
    muted: colors.textMuted,
  };
  const stateColor = tone[STATE_TONE[verdict.state]] ?? colors.textMuted;
  const obstruction = obstructionLabel(verdict);

  /*
   * Defensive reads, because this card does not only render fresh server
   * responses.
   *
   * A verdict reaches here from MMKV as often as from the network — the
   * readings archive and the Reading threads both persist it, and a cache
   * written by an older build outlives the build that wrote it. Every
   * dereference below used to assume the current shape: `verdict.confidence
   * .replace(...)`, `HOUSE_META[targetHouse].bait`, `verdict.factors.map(...)`.
   * One missing field in one cached reading therefore threw during render,
   * and — before per-screen boundaries — took the whole app down with it,
   * permanently, because the same cache reloads on every launch.
   *
   * A reading that cannot be fully described should render as much as it can
   * and say plainly what it cannot. It must never be unopenable.
   */
  const confidenceLabel =
    typeof verdict.confidence === 'string'
      ? verdict.confidence.replace('_', ' ').toLowerCase()
      : 'unrecorded';
  const houseMeta = HOUSE_META[verdict.targetHouse];
  const factors = Array.isArray(verdict.factors) ? verdict.factors.map(modernizeNodeNames) : [];
  const headline = STATE_HEADLINE[verdict.state] ?? 'This reading could not be described';

  return (
    <View
      style={
        flush
          ? [styles.flush, { borderTopColor: colors.border }]
          : [
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderLeftWidth: 3,
                borderLeftColor: stateColor,
                shadowColor: stateColor,
              },
            ]
      }
      accessibilityRole="summary"
      testID={flush ? 'rkp-watch-section' : undefined}
    >
      {/*
        Glass+3D elevation — this is the "elevated 3D Oracle result card" the
        design spec calls out as a priority zone. No blur library is
        installed, so glass is approximated with a translucent wash tinted to
        the verdict's own state color (reusing `stateColor`, not a new value)
        plus a soft top highlight, layered under the real content below.
        Nothing here changes what the card shows — every field still reads
        straight off `verdict`, unchanged. A flush section sits inside the
        Oracle's own card, which already carries the surface, so it has none.
      */}
      {!flush && (
        <>
          <View
            pointerEvents="none"
            style={[styles.glassOverlay, { backgroundColor: stateColor + '0F' }]}
          />
          <View
            pointerEvents="none"
            style={[styles.topHighlight, { backgroundColor: colors.text + '14' }]}
          />
        </>
      )}
      {flush && <SectionEyebrow label="The chart" color={colors.accent} />}

      {/* ── The window this reading was taken in ─────────────────────────── */}
      <Text
        style={[
          typography('caption'),
          { color: colors.textFaint, letterSpacing: 1.5 },
          flush ? styles.flushFirst : null,
        ]}
      >
        {`WATCH WINDOW  :${pad2(window.startMinute)}–:${pad2(
          window.endMinute % 60,
        )}  ·  ${lagnaSignName}`}
      </Text>

      {/* ── The answer, unless a VerdictSeal above already gives it ────── */}
      {showVerdict && (
        <>
          <Text style={[typography('heading'), styles.headline, { color: stateColor }]}>
            {headline}
          </Text>
          <Text style={[typography('caption'), { color: colors.textMuted }]}>
            {`${verdict.state} · confidence ${confidenceLabel}`}
          </Text>
        </>
      )}
      <View style={[styles.rule, { backgroundColor: colors.border }]} />

      {/* ── What was judged ──────────────────────────────────────────────── */}
      {houseMeta !== undefined && (
        <Row
          label={gharLabel(verdict.targetHouse)}
          value={`${houseMeta.bait} — ${verdict.targetSignName}`}
          colors={colors}
          typography={typography}
        />
      )}
      <Row
        label="Ruled by"
        value={rulerRowValue(verdict, lagnaRulerName)}
        colors={colors}
        typography={typography}
      />
      <Row label="Timing" value={timingLabel(verdict)} colors={colors} typography={typography} />
      {obstruction !== null && (
        <Row label="Held by" value={obstruction} colors={colors} typography={typography} />
      )}
      {verdict.reversal === 'POSSIBLE' && (
        <Row
          label="Reversal"
          value="A ruling planet is retrograde — settled points may reopen"
          colors={colors}
          typography={typography}
        />
      )}
      <Row label="Direction" value={verdict.direction} colors={colors} typography={typography} />

      {/* ── Physical correspondence, when the chart names one ────────────── */}
      {directionalFocus !== null && directionalFocus !== undefined && (
        <View style={[styles.focus, { borderColor: colors.border }]}>
          <Text style={[typography('label'), { color: colors.goldBright }]}>
            {focusHeading(directionalFocus, obstruction)}
          </Text>
          <Text style={[typography('caption'), { color: colors.textMuted, marginTop: 2 }]}>
            {directionalFocus.focus}
          </Text>
        </View>
      )}

      {/* ── Why — spoken from the engine's own record ────────────────────── */}
      <View style={[styles.rule, { backgroundColor: colors.border }]} />
      {flush ? (
        <View style={styles.flushEyebrow}>
          <SectionEyebrow label="How the chart reads" color={colors.accent} />
        </View>
      ) : (
        <Text style={[typography('label'), { color: colors.text, marginBottom: 6 }]}>
          {'How the chart reads'}
        </Text>
      )}
      {groupFactors(factors).map((factor, i) => (
        <View key={`${i}-${factor.slice(0, 12)}`} style={styles.factorRow}>
          <Text style={[typography('caption'), { color: colors.goldBright }]}>{'✦'}</Text>
          <Text style={[typography('caption'), styles.factorText, { color: colors.textMuted }]}>
            {factorLabel(factor)}
          </Text>
        </View>
      ))}
    </View>
  );
};

/* -------------------------------------------------------------------------- */

interface RowProps {
  label: string;
  value: string;
  colors: ReturnType<typeof useColors>;
  typography: ReturnType<typeof useTypography>;
}

const Row: React.FC<RowProps> = ({ label, value, colors, typography }) => (
  <View style={styles.row}>
    <Text style={[typography('caption'), styles.rowLabel, { color: colors.textFaint }]}>
      {label}
    </Text>
    <Text style={[typography('caption'), styles.rowValue, { color: colors.text }]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.lg,
    marginTop: SPACING.md,
    overflow: 'hidden', // clips the glass overlay/highlight to the rounded corners
    ...ELEVATION.floating,
    // shadowColor is set per-verdict (tinted to the state's tone) in the render below;
    // this base spread supplies opacity/radius/offset/elevation only. Bumped
    // from ELEVATION.rest to .floating — this card is a named glass/3D
    // priority zone, meant to sit visibly above the conversation around it.
  },
  flush: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  flushEyebrow: {
    marginBottom: 8,
  },
  flushFirst: {
    marginTop: 9,
  },
  glassOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  topHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
  },
  headline: {
    marginTop: 6,
    marginBottom: 2,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 12,
  },
  row: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  rowLabel: {
    width: 92,
    letterSpacing: 0.3,
  },
  rowValue: {
    flex: 1,
  },
  focus: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  factorRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  factorText: {
    flex: 1,
  },
});

export default RkpWatchCard;
