import * as vscode from 'vscode';
import { getSuggestions } from './conversion';
import {
	LatexInlineCompletionProvider,
	getAdapterOptions,
} from './inlineCompletionProvider';

export const ACCEPT_INLINE_SUGGESTION_COMMAND = 'latexChineseTyping.acceptInlineSuggestion';

const COMMIT_INLINE_SUGGESTION_COMMAND = 'editor.action.inlineSuggest.commit';
const TRIGGER_INLINE_SUGGESTION_COMMAND = 'editor.action.inlineSuggest.trigger';
const RESTORE_DELAY_MS = 25;

function shouldRestore(
	provider: LatexInlineCompletionProvider,
	document: vscode.TextDocument,
	position: vscode.Position,
): boolean {
	if (!provider.hasRecentSuggestion(document)) {
		return false;
	}
	const options = getAdapterOptions(document);
	if (options === null) {
		return false;
	}
	return getSuggestions(document.getText(), document.offsetAt(position), options).length > 0;
}

/**
 * Tab already accepts inline suggestions. While Shift is held down during
 * Chinese IME input, the key press arrives as Shift+Tab instead, so override it
 * only while our suggestion is actually visible. Also re-trigger after an
 * explicit cursor move that made VS Code hide a suggestion created moments
 * earlier (for example after an IME auto-paired bracket centers the cursor).
 */
export function registerInlineSuggestionShortcuts(
	provider: LatexInlineCompletionProvider,
): vscode.Disposable[] {
	let pendingRestore: ReturnType<typeof setTimeout> | undefined;
	const clearPendingRestore = (): void => {
		if (pendingRestore !== undefined) {
			clearTimeout(pendingRestore);
			pendingRestore = undefined;
		}
	};

	const accept = vscode.commands.registerCommand(ACCEPT_INLINE_SUGGESTION_COMMAND, () =>
		vscode.commands.executeCommand(COMMIT_INLINE_SUGGESTION_COMMAND),
	);

	const selection = vscode.window.onDidChangeTextEditorSelection((event) => {
		clearPendingRestore();
		const activeEditor = vscode.window.activeTextEditor;
		if (
			activeEditor === undefined
			|| activeEditor.document !== event.textEditor.document
			|| !event.textEditor.selection.isEmpty
			|| !shouldRestore(provider, event.textEditor.document, event.textEditor.selection.active)
		) {
			return;
		}

		// Let VS Code's controller finish handling the cursor move and hiding
		// the old ghost text before explicitly asking for a fresh suggestion.
		pendingRestore = setTimeout(() => {
			pendingRestore = undefined;
			const editor = vscode.window.activeTextEditor;
			if (
				editor === undefined
				|| !editor.selection.isEmpty
				|| !shouldRestore(provider, editor.document, editor.selection.active)
			) {
				return;
			}
			void vscode.commands.executeCommand(TRIGGER_INLINE_SUGGESTION_COMMAND, { explicit: false });
		}, RESTORE_DELAY_MS);
	});

	return [
		accept,
		selection,
		{ dispose: clearPendingRestore },
	];
}
