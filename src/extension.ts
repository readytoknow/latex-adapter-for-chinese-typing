import * as vscode from 'vscode';
import { registerCompletionFinalizer } from './completionCommand';
import { LatexInlineCompletionProvider } from './inlineCompletionProvider';
import { registerInlineSuggestionShortcuts } from './inlineSuggestionShortcuts';
import { LatexCommandCompletionProvider } from './nativeCompletionProvider';

export function activate(context: vscode.ExtensionContext) {
	const provider = new LatexInlineCompletionProvider();
	const commandCompletionProvider = new LatexCommandCompletionProvider();

	// The provider filters by the configurable language list itself. Registering
	// for every scheme keeps that list changeable without a reload and also
	// covers unsaved LaTeX scratch documents.
	context.subscriptions.push(
		registerCompletionFinalizer(),
		...registerInlineSuggestionShortcuts(provider),
		vscode.languages.registerCompletionItemProvider({ scheme: '*' }, commandCompletionProvider),
		vscode.languages.registerInlineCompletionItemProvider({ scheme: '*' }, provider),
	);
}

export function deactivate() {}
