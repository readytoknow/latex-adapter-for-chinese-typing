import * as vscode from 'vscode';
import { APPLY_COMPLETION_COMMAND } from './completionCommand';
import type { AdapterOptions, Suggestion } from './conversion';
import { getSuggestions } from './conversion';

export const CONFIGURATION_SECTION = 'latexChineseTyping';

const DEFAULT_BACKSLASH_ALIASES = ['、'];
const DEFAULT_DOLLAR_ALIASES = ['￥'];
const DEFAULT_LANGUAGE_IDS = ['latex'];

function stringArray(value: unknown, fallback: readonly string[]): readonly string[] {
	if (!Array.isArray(value)) {
		return fallback;
	}
	return value.filter((entry): entry is string => typeof entry === 'string');
}

/**
 * Reads settings for one document. Returning null means the provider is off
 * for that document (disabled in settings or not in the configured languages).
 */
export function getAdapterOptions(document: vscode.TextDocument): AdapterOptions | null {
	const configuration = vscode.workspace.getConfiguration(CONFIGURATION_SECTION, document);
	if (configuration.get<boolean>('enabled', true) !== true) {
		return null;
	}

	const languageIds = stringArray(configuration.get<unknown>('languageIds'), DEFAULT_LANGUAGE_IDS);
	if (!languageIds.includes(document.languageId)) {
		return null;
	}

	const rawPunctuation = configuration.get<unknown>('extraPunctuationAliases');
	const extraPunctuationAliases: Record<string, string> = {};
	if (rawPunctuation !== null && typeof rawPunctuation === 'object' && !Array.isArray(rawPunctuation)) {
		for (const [key, value] of Object.entries(rawPunctuation as Record<string, unknown>)) {
			if (typeof value === 'string') {
				extraPunctuationAliases[key] = value;
			}
		}
	}

	return {
		backslashAliases: stringArray(configuration.get<unknown>('backslashAliases'), DEFAULT_BACKSLASH_ALIASES),
		dollarAliases: stringArray(configuration.get<unknown>('dollarAliases'), DEFAULT_DOLLAR_ALIASES),
		extraCommands: stringArray(configuration.get<unknown>('extraCommands'), []),
		extraPunctuationAliases,
	};
}

function toCommand(
	document: vscode.TextDocument,
	original: string,
	suggestion: Suggestion,
): vscode.Command {
	return {
		title: '应用 LaTeX 中文输入转换',
		command: APPLY_COMPLETION_COMMAND,
		arguments: [{
			uri: document.uri.toString(),
			documentVersion: document.version,
			originalStart: suggestion.start,
			originalText: original,
			insertedText: suggestion.insertText,
			cursorOffset: suggestion.cursorOffset,
		}],
	};
}

export class LatexInlineCompletionProvider implements vscode.InlineCompletionItemProvider {
	provideInlineCompletionItems(
		document: vscode.TextDocument,
		position: vscode.Position,
		_context: vscode.InlineCompletionContext,
		_token: vscode.CancellationToken,
	): vscode.InlineCompletionItem[] {
		const options = getAdapterOptions(document);
		if (options === null) {
			return [];
		}

		const text = document.getText();
		const suggestions = getSuggestions(text, document.offsetAt(position), options);
		const items: vscode.InlineCompletionItem[] = [];

		for (const suggestion of suggestions) {
			const start = document.positionAt(suggestion.start);
			const end = document.positionAt(suggestion.end);
			// VS Code requires replacement ranges to stay on one line. Every
			// current rule is single-line; this guard keeps the provider safe if
			// a future rule is added that can cross a newline.
			if (start.line !== end.line || start.line !== position.line) {
				continue;
			}
			const original = text.slice(suggestion.start, suggestion.end);
			// VS Code rejects a replacement whose text does not start with the
			// text already typed under the range, and its extension host does
			// not forward InlineCompletionItem.filterText to the renderer.
			// Inserting the final text at the cursor keeps every conversion
			// visible. The post-accept command removes the trigger before it
			// and applies the requested cursor position.
			const item = new vscode.InlineCompletionItem(
				suggestion.insertText,
				new vscode.Range(position, position),
				toCommand(document, original, suggestion),
			);
			items.push(item);
		}

		return items;
	}
}
