import * as vscode from 'vscode';

/** Internal command used as the post-accept step of an inline completion. */
export const APPLY_COMPLETION_COMMAND = 'latexChineseTyping.applyCompletion';
const TRIGGER_SUGGESTIONS_COMMAND = 'editor.action.triggerSuggest';

export interface ApplyCompletionArguments {
	readonly uri: string;
	readonly documentVersion: number;
	readonly originalStart: number;
	readonly originalText: string;
	readonly originalPrefixLength: number;
	readonly insertedText: string;
	readonly cursorOffset: number;
	/** Best-effort request to open VS Code's native suggestion widget after applying. */
	readonly triggerSuggestions: boolean;
}

function parseArguments(value: unknown): ApplyCompletionArguments | null {
	if (typeof value !== 'object' || value === null) {
		return null;
	}
	const candidate = value as Record<string, unknown>;
	if (
		typeof candidate.uri !== 'string' ||
		typeof candidate.documentVersion !== 'number' ||
		!Number.isInteger(candidate.documentVersion) ||
		candidate.documentVersion < 0 ||
		typeof candidate.originalStart !== 'number' ||
		!Number.isInteger(candidate.originalStart) ||
		candidate.originalStart < 0 ||
		typeof candidate.originalText !== 'string' ||
		candidate.originalText.length === 0 ||
		typeof candidate.originalPrefixLength !== 'number' ||
		!Number.isInteger(candidate.originalPrefixLength) ||
		candidate.originalPrefixLength < 0 ||
		candidate.originalPrefixLength > candidate.originalText.length ||
		typeof candidate.insertedText !== 'string' ||
		candidate.insertedText.length === 0 ||
		typeof candidate.cursorOffset !== 'number' ||
		!Number.isInteger(candidate.cursorOffset) ||
		candidate.cursorOffset < 0 ||
		candidate.cursorOffset > candidate.insertedText.length ||
		typeof candidate.triggerSuggestions !== 'boolean'
	) {
		return null;
	}
	return candidate as unknown as ApplyCompletionArguments;
}

/**
 * Finalizes an inline completion without relying on VS Code's prefix filter.
 *
 * The preview is inserted at the cursor with an empty range, so the visible
 * ghost text is the real LaTeX text rather than the Chinese alias. The
 * built-in accept command inserts that text first and then invokes this
 * command. We replace the trigger and the inserted text with the final text
 * and place the cursor. The trigger can surround the cursor when an IME has
 * already added the closing bracket. The arguments and surrounding text are
 * verified again here so a stale or unrelated invocation can never edit the
 * document.
 */
export function registerCompletionFinalizer(): vscode.Disposable {
	return vscode.commands.registerCommand(APPLY_COMPLETION_COMMAND, async (value: unknown): Promise<boolean> => {
		const arguments_ = parseArguments(value);
		if (arguments_ === null) {
			return false;
		}

		const originalStart = arguments_.originalStart;
		const originalEnd = originalStart + arguments_.originalText.length;
		const insertedStart = originalStart + arguments_.originalPrefixLength;
		const insertedEnd = insertedStart + arguments_.insertedText.length;
		const blockEnd = originalEnd + arguments_.insertedText.length;
		const expectedText = arguments_.originalText.slice(0, arguments_.originalPrefixLength) +
			arguments_.insertedText +
			arguments_.originalText.slice(arguments_.originalPrefixLength);
		const findInsertedText = (): vscode.TextEditor | undefined =>
			vscode.window.visibleTextEditors.find((candidate) => {
				const document = candidate.document;
				if (
					document.uri.toString() !== arguments_.uri ||
					document.version <= arguments_.documentVersion ||
					!candidate.selection.isEmpty
				) {
					return false;
				}
				const text = document.getText();
				return document.offsetAt(candidate.selection.active) === insertedEnd &&
					text.slice(originalStart, blockEnd) === expectedText;
			});

		// The workbench fires the post-accept command immediately after it
		// requests the text edit and does not await that edit. Give the
		// extension-host document a short moment to receive the insertion.
		let editor = findInsertedText();
		const deadline = Date.now() + 500;
		while (editor === undefined && Date.now() < deadline) {
			await new Promise<void>((resolve) => setTimeout(resolve, 10));
			editor = findInsertedText();
		}
		if (editor === undefined) {
			return false;
		}

		const document = editor.document;
		const start = document.positionAt(originalStart);
		const end = document.positionAt(blockEnd);
		const range = new vscode.Range(start, end);
		const applied = await editor.edit(
			(builder) => builder.replace(range, arguments_.insertedText),
			{ undoStopBefore: false, undoStopAfter: false },
		);
		if (!applied) {
			return false;
		}

		const cursor = editor.document.positionAt(originalStart + arguments_.cursorOffset);
		editor.selection = new vscode.Selection(cursor, cursor);
		if (arguments_.triggerSuggestions) {
			try {
				// This is deliberately best effort: a document without native
				// candidates should still keep the accepted inline completion.
				await vscode.commands.executeCommand(TRIGGER_SUGGESTIONS_COMMAND);
			} catch {
				// The inline completion itself has already been applied.
			}
		}
		return true;
	});
}
