/**
 * Citation Regex Patterns
 *
 * These patterns handle two formats that LLMs may output:
 * 1. Literal escape sequences: "\ue202turn0search0" (backslash + "ue202" = 6 chars)
 * 2. Actual Unicode characters: "turn0search0" (U+E202 = 1 char, private use area)
 *
 * The system instructs LLMs to output literal escape sequences, but some models
 * may convert them to actual Unicode characters during text generation. These
 * dual-format patterns ensure robust citation handling regardless of output format.
 *
 * Citation Format:
 * - \ue202 / U+E202: Standalone citation marker (before each anchor)
 * - \ue200 / U+E200: Composite group start
 * - \ue201 / U+E201: Composite group end
 * - \ue203 / U+E203: Highlight span start
 * - \ue204 / U+E204: Highlight span end
 *
 * Anchor Pattern: turn{N}{type}{index}
 * - N: Turn number (0-based)
 * - type: search|image|news|video|ref|file
 * - index: Result index within that type (0-based)
 *
 * Examples:
 * - Standalone: "Statement.\ue202turn0search0"
 * - Composite: "\ue200\ue202turn0search0\ue202turn0news1\ue201"
 * - Highlighted: "\ue203Cited text.\ue204\ue202turn0search0"
 */

/** Matches highlighted text spans in both literal and Unicode formats */
export const SPAN_REGEX: RegExp = /((?:\\ue203|\ue203).*?(?:\\ue204|\ue204))/g;

/** Matches composite citation blocks (multiple citations grouped together) */
export const COMPOSITE_REGEX: RegExp = /((?:\\ue200|\ue200).*?(?:\\ue201|\ue201))/g;

/** Matches standalone citation anchors with turn, type, and index capture groups */
export const STANDALONE_PATTERN: RegExp =
  /(?:\\ue202|\ue202)turn(\d+)(search|image|news|video|ref|file)(\d+)/g;

/** Removes all citation marker characters from text for clean display */
export const CLEANUP_REGEX: RegExp =
  /\\ue200|\\ue201|\\ue202|\\ue203|\\ue204|\\ue206|\ue200|\ue201|\ue202|\ue203|\ue204|\ue206/g;

/**
 * Matches invalid/orphaned citations (with leading whitespace) for removal.
 * The \ue202 marker is optional here (unlike STANDALONE_PATTERN, which
 * requires it): models sometimes emit the bare "turn0ref0" anchor shape
 * without the marker character, most often when the citation-format
 * instructions weren't part of their context (e.g. citing MCP/file_search
 * results rather than web_search). The literal "turn{N}{type}{index}" shape
 * is distinctive enough that it's safe to treat as a citation anchor either
 * way, so unmarked anchors get cleaned up here instead of leaking through
 * as literal text.
 */
export const INVALID_CITATION_REGEX: RegExp =
  /\s*(?:\\ue202|\ue202)?turn\d+(search|news|image|video|ref|file)\d+/g;

const ANCHOR_TYPE = '(?:search|news|image|video|ref|file)';
/** The standalone marker as models write it, including with the backslash dropped ("ue202"). */
const ANY_MARKER = '(?:\\\\ue202|\\ue202|ue202)';

/** A full anchor, followed by any further anchors chained onto it. */
const ANCHOR_RUN_REGEX = new RegExp(
  `${ANY_MARKER}turn\\d+${ANCHOR_TYPE}\\d+(?:${ANY_MARKER}(?:turn\\d+)?${ANCHOR_TYPE}\\d+)*`,
  'g',
);
const ANCHOR_REGEX = new RegExp(`${ANY_MARKER}(?:turn(\\d+))?(${ANCHOR_TYPE})(\\d+)`, 'g');
/** A shorthand anchor with no turn and nothing to take one from. The lookbehind spares words. */
const ORPHAN_SHORTHAND_REGEX = new RegExp(
  `\\s*(?:\\\\ue202|\\ue202|(?<![A-Za-z\\\\])ue202)${ANCHOR_TYPE}\\d+`,
  'g',
);
const BARE_GROUP_START_REGEX = /(?<![A-Za-z\\])ue200(?=(?:\\ue202|\ue202|ue202)turn\d)/g;
const BARE_GROUP_END_REGEX = new RegExp(`(?<=turn\\d+${ANCHOR_TYPE}\\d+)ue201`, 'g');

/**
 * Repairs citation anchors a model has mangled, so the patterns above can read them. Two shapes
 * are handled: the marker written without its backslash ("ue202turn0ref0"), and chained anchors
 * that drop the turn ("\ue202turn3ref0\ue202ref1"), which take it from the anchor before.
 * Unrepaired, the cleanup removes only the "turn0ref0" part and leaves "ue202" on screen.
 * Well-formed anchors are returned unchanged.
 */
export function normalizeCitationMarkers(text: string): string {
  if (!text.includes('ue20') && !/[\ue200-\ue206]/.test(text)) {
    return text;
  }
  return text
    .replace(BARE_GROUP_START_REGEX, '\\ue200')
    .replace(BARE_GROUP_END_REGEX, '\\ue201')
    .replace(ANCHOR_RUN_REGEX, (run) => {
      let turn = '';
      return run.replace(
        ANCHOR_REGEX,
        (anchor: string, ownTurn: string | undefined, type: string, index: string) => {
          turn = ownTurn ?? turn;
          const wellFormed = ownTurn != null && !anchor.startsWith('ue202');
          return wellFormed ? anchor : `\\ue202turn${turn}${type}${index}`;
        },
      );
    })
    .replace(ORPHAN_SHORTHAND_REGEX, '');
}
