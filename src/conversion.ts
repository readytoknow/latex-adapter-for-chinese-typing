import { getCommandCandidates } from './commands';
import { analyzeDocumentContext, type MathDelimiter } from './context';

export interface AdapterOptions {
	/** Single characters that represent one backslash in the LaTeX input method. */
	readonly backslashAliases: readonly string[];
	/** Single characters that represent one dollar sign. */
	readonly dollarAliases: readonly string[];
	/** Command names without a leading backslash, added before built-ins. */
	readonly extraCommands: readonly string[];
	/** Optional single-character prose replacements, applied only when enabled. */
	readonly extraPunctuationAliases: Readonly<Record<string, string>>;
}

export type SuggestionKind =
	| 'command'
	| 'backslash'
	| 'math-open'
	| 'math-close'
	| 'escaped-symbol'
	| 'bracket-pair'
	| 'punctuation';

export interface Suggestion {
	readonly start: number;
	readonly end: number;
	readonly insertText: string;
	/** UTF-16 offset of the desired cursor, relative to start. */
	readonly cursorOffset: number;
	readonly kind: SuggestionKind;
}

export const DEFAULT_OPTIONS: AdapterOptions = {
	backslashAliases: ['、'],
	dollarAliases: ['￥'],
	extraCommands: [],
	extraPunctuationAliases: {},
};

/**
 * The optional prose map is empty by default. It is kept separate from math
 * dollars and command escapes because prose conversion is opt-in.
 */
export const OPTIONAL_PUNCTUATION_ALIASES: Readonly<Record<string, string>> = {
	'，': ',',
	'。': '.',
	'：': ':',
	'；': ';',
	'！': '!',
	'？': '?',
	'（': '(',
	'）': ')',
	'“': '"',
	'”': '"',
	'‘': "'",
	'’': "'",
	'－': '-',
	'～': '~',
};

/**
 * Chinese bracket pairs converted as a unit. A pair can be typed next to the
 * cursor, or an IME can insert the closing bracket and leave the cursor
 * between the two characters. An unmatched or isolated bracket stays untouched.
 */
export const BRACKET_PAIR_ALIASES = [
	{ opening: '【', closing: '】', insertText: '[]' },
	{ opening: '［', closing: '］', insertText: '[]' },
	{ opening: '｛', closing: '｝', insertText: '{}' },
	{ opening: '「', closing: '」', insertText: '{}' },
] as const;

/**
 * Symbols that are special after a backslash. The key is what the user types
 * after an alias; the value is the character placed after one more backslash.
 */
export const COMMAND_SYMBOL_ALIASES: Readonly<Record<string, string>> = {
	'%': '%',
	'％': '%',
	'&': '&',
	'＆': '&',
	'#': '#',
	'＃': '#',
	'_': '_',
	'＿': '_',
	'{': '{',
	'｛': '{',
	'}': '}',
	'｝': '}',
	'$': '$',
	'￥': '$',
	'＄': '$',
	'~': '~',
	'～': '~',
	'^': '^',
	'＾': '^',
	'\\': '\\',
	'＼': '\\',
};

const ASCII_COMMAND_CHARACTER = /[A-Za-z@*]/;
const WORD_CHARACTER = /[\p{L}\p{N}]/u;
const COMMAND_SUFFIX = /[A-Za-z@]+\*?$/;

function singleUnit(value: string | undefined): string | null {
	return value !== undefined && value.length === 1 ? value : null;
}

function toUnitSet(values: readonly string[]): Set<string> {
	const result = new Set<string>();
	for (const value of values) {
		const unit = singleUnit(value);
		if (unit !== null) {
			result.add(unit);
		}
	}
	return result;
}

function countTrailingAliases(text: string, end: number, aliases: ReadonlySet<string>): number {
	let start = end;
	while (start > 0 && aliases.has(text[start - 1])) {
		start--;
	}
	return end - start;
}

/**
 * A bare alias is useful at the start of a line or after ASCII input (for
 * example after the previous command's closing brace). It is suppressed after
 * ordinary Chinese prose so that the punctuation mark stays quiet there.
 */
function isPlausibleBareCommandStart(text: string, start: number): boolean {
	if (start === 0) {
		return true;
	}
	const previous = text.charCodeAt(start - 1);
	return previous === 9 || previous === 10 || previous === 13 || previous === 32 || previous < 128;
}

function isWordCharacter(character: string): boolean {
	return character.length > 0 && WORD_CHARACTER.test(character);
}

/**
 * Produces inline-completion replacements for the cursor. It never mutates the
 * document: an accepted suggestion is the only thing that changes text.
 */
export function getSuggestions(
	text: string,
	offset: number,
	options: AdapterOptions = DEFAULT_OPTIONS,
): Suggestion[] {
	if (offset < 0 || offset > text.length) {
		return [];
	}

	const backslashAliases = toUnitSet(options.backslashAliases);
	const dollarAliases = toUnitSet(options.dollarAliases);
	const context = analyzeDocumentContext(text, offset, backslashAliases);
	if (context.suppressed) {
		return [];
	}
	const nextCharacter = offset < text.length ? text[offset] : undefined;

	// A backslash alias run followed immediately by a command name in ASCII.
	// The document text itself is scanned so commands declared in the active
	// file participate in prefix completion.
	if (backslashAliases.size > 0) {
		if (nextCharacter === undefined || !ASCII_COMMAND_CHARACTER.test(nextCharacter)) {
			const suffix = COMMAND_SUFFIX.exec(text.slice(0, offset));
			if (suffix !== null) {
				const nameStart = offset - suffix[0].length;
				const runLength = countTrailingAliases(text, nameStart, backslashAliases);
				if (runLength > 0) {
					const start = nameStart - runLength;
					return getCommandCandidates(suffix[0], options.extraCommands, text).map((name) => {
						const insertText = '\\'.repeat(runLength) + name;
						return {
							start,
							end: offset,
							insertText,
							cursorOffset: insertText.length,
							kind: 'command' as const,
						};
					});
				}
			}
		}

		// The alias supplies the single escape backslash: 、％ -> \%,
		// 、$ -> \$, and 、\ -> \\ (a LaTeX line break).
		const symbolCharacter = offset > 0 ? text[offset - 1] : undefined;
		if (symbolCharacter !== undefined) {
			const symbol = COMMAND_SYMBOL_ALIASES[symbolCharacter];
			if (symbol !== undefined) {
				const runLength = countTrailingAliases(text, offset - 1, backslashAliases);
				if (runLength > 0) {
					const insertText = '\\'.repeat(runLength) + symbol;
					return [{
						start: offset - 1 - runLength,
						end: offset,
						insertText,
						cursorOffset: insertText.length,
						kind: 'escaped-symbol',
					}];
				}
			}
		}

		const trailingBackslashes = countTrailingAliases(text, offset, backslashAliases);
		if (trailingBackslashes > 0) {
			const start = offset - trailingBackslashes;
			if (nextCharacter !== undefined && backslashAliases.has(nextCharacter)) {
				return [];
			}
			if (trailingBackslashes === 1) {
				if (nextCharacter !== undefined && isWordCharacter(nextCharacter)) {
					return [];
				}
				if (!isPlausibleBareCommandStart(text, start)) {
					return [];
				}
			}
			const insertText = '\\'.repeat(trailingBackslashes);
			return [{
				start,
				end: offset,
				insertText,
				cursorOffset: insertText.length,
				kind: 'backslash',
			}];
		}
	}

	if (dollarAliases.size > 0) {
		const trailingDollars = countTrailingAliases(text, offset, dollarAliases);
		if (trailingDollars > 0) {
			if (nextCharacter !== undefined && dollarAliases.has(nextCharacter)) {
				return [];
			}
			const start = offset - trailingDollars;
			if (context.mathDelimiter === null) {
				// A lone dollar can be currency in prose. An even run of at least
				// two is an explicit math opening and places the cursor in the middle.
				if (trailingDollars >= 2 && trailingDollars % 2 === 0) {
					const insertText = '$'.repeat(trailingDollars);
					return [{
						start,
						end: offset,
						insertText,
						cursorOffset: insertText.length / 2,
						kind: 'math-open',
					}];
				}
				return [];
			}
			if (context.mathDelimiter === matchingClosingDelimiter(trailingDollars)) {
				const insertText = '$'.repeat(trailingDollars);
				return [{
					start,
					end: offset,
					insertText,
					cursorOffset: insertText.length,
					kind: 'math-close',
				}];
			}
			return [];
		}
	}

	const bracketPair = bracketPairAtCursor(text, offset) ?? trailingBracketPair(text, offset);
	if (bracketPair !== null) {
		return [bracketPair];
	}

	if (nextCharacter === undefined || !backslashAliases.has(nextCharacter)) {
		const lastCharacter = offset > 0 ? text[offset - 1] : undefined;
		if (lastCharacter !== undefined && !backslashAliases.has(lastCharacter) && !dollarAliases.has(lastCharacter)) {
			const replacement = options.extraPunctuationAliases[lastCharacter];
			if (replacement !== undefined && replacement.length > 0) {
				return [{
					start: offset - 1,
					end: offset,
					insertText: replacement,
					cursorOffset: replacement.length,
					kind: 'punctuation',
				}];
			}
		}
	}

	return [];
}

function matchingClosingDelimiter(trailingDollars: number): MathDelimiter | null {
	if (trailingDollars === 1) {
		return '$';
	}
	if (trailingDollars === 2) {
		return '$$';
	}
	return null;
}

function findBracketPair(opening: string, closing: string) {
	const pair = BRACKET_PAIR_ALIASES.find(
		(candidate) => candidate.opening === opening && candidate.closing === closing,
	);
	if (pair === undefined) {
		return null;
	}
	return pair;
}

/**
 * Handles IMEs that enter the right bracket themselves and leave the cursor
 * in the middle: `「|」`. The completion range spans both brackets even though
 * the ghost text is inserted at the cursor.
 */
function bracketPairAtCursor(text: string, offset: number): Suggestion | null {
	if (offset === 0 || offset >= text.length) {
		return null;
	}
	const pair = findBracketPair(text[offset - 1], text[offset]);
	if (pair === null) {
		return null;
	}
	return {
		start: offset - 1,
		end: offset + 1,
		insertText: pair.insertText,
		cursorOffset: pair.insertText.length / 2,
		kind: 'bracket-pair',
	};
}

function trailingBracketPair(text: string, offset: number): Suggestion | null {
	if (offset < 2) {
		return null;
	}
	const pair = findBracketPair(text[offset - 2], text[offset - 1]);
	if (pair === null) {
		return null;
	}
	return {
		start: offset - 2,
		end: offset,
		insertText: pair.insertText,
		cursorOffset: pair.insertText.length / 2,
		kind: 'bracket-pair',
	};
}

/** Applies one suggestion, useful for unit tests and diagnostics. */
export function applySuggestion(text: string, suggestion: Suggestion): { text: string; cursor: number } {
	return {
		text: text.slice(0, suggestion.start) + suggestion.insertText + text.slice(suggestion.end),
		cursor: suggestion.start + suggestion.cursorOffset,
	};
}
