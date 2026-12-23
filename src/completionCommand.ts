import * as vscode from 'vscode';

/** Internal command used as the post-accept step of an inline completion. */
export const APPLY_COMPLETION_COMMAND = 'latexChineseTyping.applyCompletion';

export interface ApplyCompletionArguments {
	readonly uri: string;
	readonly documentVersion: number;
	readonly originalStart: number;
	readonly originalText: string;
	readonly insertedText: string;
	readonly cursorOffset: number;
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
		typeof candidate.insertedText !== 'string' ||
		candidate.insertedText.length === 0 ||
		typeof candidate.cursorOffset !== 'number' ||
		!Number.isInteger(candidate.cursorOffset) ||
		candidate.cursorOffset < 0 ||
		candidate.cursorOffset > candidate.insertedText.length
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
 * command. We delete the trigger immediately before it and place the cursor.
 * The arguments and surrounding text are verified again here so a stale or
 * unrelated invocation can never edit the document.
 */
export function registerCompletionFinalizer(): vscode.Disposable {
	return vscode.commands.registerCommand(APPLY_COMPLETION_COMMAND, async (value: unknown): Promise<boolean> => {
		const arguments_ = parseArguments(value);
		if (arguments_ === null) {
			return false;
		}

		const insertedStart = arguments_.originalStart + arguments_.originalText.length;
		const insertedEnd = insertedStart + arguments_.insertedText.length;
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
					text.slice(arguments_.originalStart, insertedStart) === arguments_.originalText &&
					text.slice(insertedStart, insertedEnd) === arguments_.insertedText;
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
		const start = document.positionAt(arguments_.originalStart);
		const end = document.positionAt(insertedEnd);
		const range = new vscode.Range(start, end);
		const applied = await editor.edit(
			(builder) => builder.replace(range, arguments_.insertedText),
			{ undoStopBefore: false, undoStopAfter: false },
		);
		if (!applied) {
			return false;
		}

		const cursor = editor.document.positionAt(arguments_.originalStart + arguments_.cursorOffset);
		editor.selection = new vscode.Selection(cursor, cursor);
		return true;
	});
}
