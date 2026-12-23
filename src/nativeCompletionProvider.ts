import * as vscode from 'vscode';
import { findCommandAtCursor, getCommandCompletionSpecs } from './commandTemplates';
import { analyzeDocumentContext } from './context';
import { getAdapterOptions } from './inlineCompletionProvider';

/**
 * Supplies LaTeX command argument templates to VS Code's native suggestion
 * widget. The inline provider requests the widget after a command conversion;
 * the editor may also request it through its normal quick-suggest UI.
 */
export class LatexCommandCompletionProvider implements vscode.CompletionItemProvider {
	provideCompletionItems(
		document: vscode.TextDocument,
		position: vscode.Position,
	): vscode.CompletionItem[] {
		if (getAdapterOptions(document) === null) {
			return [];
		}
		const text = document.getText();
		const offset = document.offsetAt(position);
		const context = analyzeDocumentContext(text, offset);
		if (context.suppressed) {
			return [];
		}
		const command = findCommandAtCursor(text, offset);
		if (command === null) {
			return [];
		}

		const range = new vscode.Range(document.positionAt(command.start), position);
		return getCommandCompletionSpecs(command.name).map((spec, index) => {
			const item = new vscode.CompletionItem(spec.label, vscode.CompletionItemKind.Snippet);
			item.insertText = new vscode.SnippetString(spec.snippet);
			// The word at the cursor does not include the leading backslash.
			item.filterText = spec.filterText;
			// Keep the brace template first, followed by its optional-argument
			// variant, and otherwise preserve the catalogue order.
			item.sortText = `0${index.toString().padStart(3, '0')}`;
			item.range = range;
			item.detail = 'LaTeX 模板';
			item.documentation = new vscode.MarkdownString(`插入 \`${spec.label}\` 并定位到参数位置。`);
			return item;
		});
	}
}
