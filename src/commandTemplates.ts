export interface CommandTemplate {
	/** Command name without the leading backslash. A star is part of the name. */
	readonly name: string;
	readonly requiredArguments: number;
	readonly optionalArguments: number;
}

export interface CommandCompletionSpec {
	readonly label: string;
	readonly filterText: string;
	readonly snippet: string;
	readonly name: string;
	readonly requiredArguments: number;
	readonly optionalArguments: number;
}

const SECTIONING_COMMANDS = [
	'part',
	'chapter',
	'section',
	'subsection',
	'subsubsection',
	'paragraph',
	'subparagraph',
] as const;

function required(
	names: readonly string[],
	requiredArguments = 1,
): CommandTemplate[] {
	return names.map((name) => ({ name, requiredArguments, optionalArguments: 0 }));
}

function optional(
	names: readonly string[],
	requiredArguments = 1,
): CommandTemplate[] {
	return names.map((name) => ({ name, requiredArguments, optionalArguments: 1 }));
}

/**
 * Argument shapes for the native suggestion widget. These are intentionally
 * limited to commands with well-known brace arguments; a command without a
 * template still converts through the inline provider, it simply does not
 * produce a potentially misleading template here.
 */
export const COMMAND_TEMPLATES: readonly CommandTemplate[] = [
	...optional([...SECTIONING_COMMANDS]),
	...required(SECTIONING_COMMANDS.map((name) => `${name}*`)),
	...optional(['documentclass', 'usepackage', 'includegraphics', 'caption', 'cite', 'citep', 'citet']),
	...required([
		'title',
		'author',
		'date',
		'bibliography',
		'bibliographystyle',
		'input',
		'include',
		'label',
		'ref',
		'pageref',
		'eqref',
		'autoref',
		'cref',
		'Cref',
		'nameref',
		'url',
		'textbf',
		'textit',
		'textrm',
		'textsf',
		'texttt',
		'textnormal',
		'textsc',
		'textup',
		'emph',
		'underline',
		'fbox',
		'mbox',
		'footnote',
		'thanks',
		'frametitle',
		'framesubtitle',
		'institute',
		'alert',
		'text',
		'operatorname',
		'mathbb',
		'mathcal',
		'mathbf',
		'mathrm',
		'mathit',
		'mathsf',
		'mathtt',
		'mathfrak',
		'smathscr',
		'boldsymbol',
		'overline',
		'widehat',
		'widetilde',
		'hat',
		'tilde',
		'bar',
		'vec',
		'dot',
		'ddot',
		'breve',
		'check',
		'acute',
		'grave',
		'pmod',
	]),
	...optional(['sqrt']),
	...required(['frac', 'dfrac', 'tfrac', 'binom'], 2),
	...required(['textcolor', 'colorbox', 'href', 'overset', 'underset', 'stackrel'], 2),
	...required(['multicolumn', 'multirow'], 3),
];

export interface CommandAtCursor {
	/** UTF-16 offset of the leading backslash. */
	readonly start: number;
	/** Text between the backslash and the cursor, including a trailing star. */
	readonly name: string;
}

/**
 * Finds a single unescaped LaTeX control word ending at the cursor. Two
 * consecutive backslashes form the line-break command `\\`, so they must not
 * be mistaken for the start of a command name.
 */
export function findCommandAtCursor(text: string, offset: number): CommandAtCursor | null {
	if (offset < 2 || offset > text.length) {
		return null;
	}
	const before = text.slice(0, offset);
	const match = /\\+([A-Za-z@]+)(\*?)$/.exec(before);
	if (match === null) {
		return null;
	}
	const backslashes = match[0].length - match[1].length - match[2].length;
	if (backslashes !== 1) {
		return null;
	}
	// Let the editor replace a complete token, not a token that the cursor is
	// still in the middle of.
	const next = text[offset];
	if (next !== undefined && /[A-Za-z@*]/.test(next)) {
		return null;
	}
	return {
		start: offset - match[0].length,
		name: match[1] + match[2],
	};
}

function snippetFor(
	template: CommandTemplate,
	optionalArguments: number,
): string {
	let tabStop = 1;
	let snippet = `\\${template.name}`;
	for (let index = 0; index < optionalArguments; index++) {
		snippet += `[$${tabStop++}]`;
	}
	for (let index = 0; index < template.requiredArguments; index++) {
		snippet += `{$${tabStop++}}`;
	}
	return snippet;
}

function labelFor(template: CommandTemplate, optionalArguments: number): string {
	return `\\${template.name}${'[]'.repeat(optionalArguments)}${'{}'.repeat(template.requiredArguments)}`;
}

/**
 * Returns templates matching the command name already typed at the cursor.
 * For `section` the first two entries are `\section{}` and `\section[]{}`.
 */
export function getCommandCompletionSpecs(namePrefix: string): CommandCompletionSpec[] {
	if (namePrefix.length === 0) {
		return [];
	}
	const specs: CommandCompletionSpec[] = [];
	for (const template of COMMAND_TEMPLATES) {
		if (!template.name.startsWith(namePrefix)) {
			continue;
		}
		for (let optionalArguments = 0; optionalArguments <= template.optionalArguments; optionalArguments++) {
			specs.push({
				label: labelFor(template, optionalArguments),
				// LaTeX's word pattern includes the command's leading backslash,
				// so the native widget filters candidates against that prefix.
				filterText: `\\${template.name}`,
				snippet: snippetFor(template, optionalArguments),
				name: template.name,
				requiredArguments: template.requiredArguments,
				optionalArguments,
			});
		}
	}
	return specs;
}
