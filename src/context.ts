export type MathDelimiter = '$' | '$$';

export interface DocumentContext {
	readonly suppressed: boolean;
	readonly inComment: boolean;
	readonly inVerbatim: boolean;
	readonly mathDelimiter: MathDelimiter | null;
}

/**
 * Environments whose body is read verbatim by LaTeX (or by a common package).
 * A backslash or dollar sign in these bodies is ordinary text, so suggesting
 * LaTeX replacements there would only be noise.
 */
const VERBATIM_ENVIRONMENTS = new Set([
	'verbatim',
	'verbatim*',
	'Verbatim',
	'Verbatim*',
	'BVerbatim',
	'LVerbatim',
	'SaveVerbatim',
	'lstlisting',
	'minted',
	'comment',
	'filecontents',
	'filecontents*',
]);

interface EnvironmentToken {
	readonly kind: 'begin' | 'end';
	readonly name: string;
	readonly end: number;
}

/**
 * Returns the index of the first unescaped percent sign in a single line, or
 * -1 when the line has no comment. A percent sign is escaped by an odd number
 * of backslashes; skipping pairs of backslashes gives the same result.
 */
function isEscapedByAlias(
	text: string,
	index: number,
	backslashAliases?: ReadonlySet<string>,
): boolean {
	return backslashAliases !== undefined && index > 0 && backslashAliases.has(text[index - 1]);
}

export function findLineCommentStart(
	line: string,
	backslashAliases?: ReadonlySet<string>,
): number {
	for (let i = 0; i < line.length; i++) {
		if (line[i] === '\\') {
			i++;
			continue;
		}
		if (line[i] === '%' && !isEscapedByAlias(line, i, backslashAliases)) {
			return i;
		}
	}
	return -1;
}

function lineStartAt(text: string, offset: number): number {
	const newline = text.lastIndexOf('\n', Math.max(0, offset - 1));
	return newline + 1;
}

export function isInLineComment(
	text: string,
	offset: number,
	backslashAliases?: ReadonlySet<string>,
): boolean {
	const lineStart = lineStartAt(text, offset);
	return findLineCommentStart(text.slice(lineStart, offset), backslashAliases) !== -1;
}

function readEnvironmentToken(text: string, index: number): EnvironmentToken | null {
	let kind: EnvironmentToken['kind'];
	let length: number;
	if (text.startsWith('\\begin', index)) {
		kind = 'begin';
		length = 6;
	} else if (text.startsWith('\\end', index)) {
		kind = 'end';
		length = 4;
	} else {
		return null;
	}

	const boundary = text[index + length];
	if (boundary !== undefined && /[A-Za-z@]/.test(boundary)) {
		return null;
	}

	let cursor = index + length;
	while (text[cursor] === ' ' || text[cursor] === '\t') {
		cursor++;
	}
	if (text[cursor] !== '{') {
		return null;
	}

	const closingBrace = text.indexOf('}', cursor + 1);
	if (closingBrace === -1) {
		return null;
	}
	const name = text.slice(cursor + 1, closingBrace).trim();
	if (!name || /[\r\n\\]/.test(name)) {
		return null;
	}
	return { kind, name, end: closingBrace + 1 };
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findClosingEnvironment(
	text: string,
	name: string,
	from: number,
): { start: number; end: number } | null {
	const pattern = new RegExp(`\\\\end\\s*\\{\\s*${escapeRegExp(name)}\\s*\\}`);
	pattern.lastIndex = from;
	const match = pattern.exec(text);
	if (!match) {
		return null;
	}
	return { start: match.index, end: match.index + match[0].length };
}

/**
 * Scans once for verbatim-like environments while respecting comments and
 * backslash-escaped characters.
 */
export function isInsideVerbatimEnvironment(
	text: string,
	offset: number,
	backslashAliases?: ReadonlySet<string>,
): boolean {
	let cursor = 0;
	while (cursor < offset) {
		const char = text[cursor];
		if (char === '%') {
			if (isEscapedByAlias(text, cursor, backslashAliases)) {
				cursor++;
				continue;
			}
			const newline = text.indexOf('\n', cursor);
			cursor = newline === -1 ? text.length : newline + 1;
			continue;
		}
		if (char === '\\') {
			const token = readEnvironmentToken(text, cursor);
			if (token?.kind === 'begin' && VERBATIM_ENVIRONMENTS.has(token.name)) {
				if (offset <= token.end) {
					return true;
				}
				const closing = findClosingEnvironment(text, token.name, token.end);
				if (!closing || offset <= closing.start) {
					return true;
				}
				cursor = closing.end;
				continue;
			}
			// Skip control symbols such as \% and \\, or the first letter of a
			// control word. The remaining letters are harmless to scan normally.
			cursor += 2;
			continue;
		}
		cursor++;
	}
	return false;
}

function paragraphStartAt(text: string, offset: number): number {
	const before = text.slice(0, offset);
	const blankLine = /\r?\n[ \t]*\r?\n/g;
	let start = 0;
	let match: RegExpExecArray | null;
	while ((match = blankLine.exec(before)) !== null) {
		start = match.index + match[0].length;
	}
	return start;
}

function toggleMath(current: MathDelimiter | null, delimiter: MathDelimiter): MathDelimiter | null {
	if (current === null) {
		return delimiter;
	}
	if (current === delimiter) {
		return null;
	}
	return current;
}

/**
 * Returns the unmatched dollar delimiter in the current paragraph. Comments,
 * escaped dollars and blank-line boundaries are respected. Math environments
 * such as equation or \[...\] do not use dollar delimiters and are ignored.
 */
export function computeMathDelimiter(
	text: string,
	offset: number,
	backslashAliases?: ReadonlySet<string>,
): MathDelimiter | null {
	const start = paragraphStartAt(text, offset);
	let math: MathDelimiter | null = null;

	for (let i = start; i < offset; i++) {
		const char = text[i];
		if (char === '%') {
			if (isEscapedByAlias(text, i, backslashAliases)) {
				continue;
			}
			const newline = text.indexOf('\n', i);
			i = newline === -1 ? offset : newline;
			continue;
		}
		if (char === '\\') {
			i++;
			continue;
		}
		if (char !== '$') {
			continue;
		}

		let run = 1;
		while (i + run < offset && text[i + run] === '$') {
			run++;
		}
		const pairs = Math.floor(run / 2);
		for (let pair = 0; pair < pairs; pair++) {
			math = toggleMath(math, '$$');
		}
		if (run % 2 === 1) {
			math = toggleMath(math, '$');
		}
		i += run - 1;
	}

	return math;
}

export function analyzeDocumentContext(
	text: string,
	offset: number,
	backslashAliases?: ReadonlySet<string>,
): DocumentContext {
	const inVerbatim = isInsideVerbatimEnvironment(text, offset, backslashAliases);
	const inComment = !inVerbatim && isInLineComment(text, offset, backslashAliases);
	if (inVerbatim || inComment) {
		return { suppressed: true, inComment, inVerbatim, mathDelimiter: null };
	}
	return {
		suppressed: false,
		inComment: false,
		inVerbatim: false,
		mathDelimiter: computeMathDelimiter(text, offset, backslashAliases),
	};
}
