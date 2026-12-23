import * as assert from 'assert';
import * as vscode from 'vscode';
import { LatexInlineCompletionProvider } from '../inlineCompletionProvider';

const provider = new LatexInlineCompletionProvider();
const SETTINGS = 'latexChineseTyping';

function delay(milliseconds: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function updateSetting(section: string, key: string, value: unknown): Promise<void> {
	await vscode.workspace.getConfiguration(section).update(key, value, vscode.ConfigurationTarget.Global);
}

async function openDocument(content: string, language = 'latex'): Promise<vscode.TextDocument> {
	const document = await vscode.workspace.openTextDocument({ language, content });
	await vscode.window.showTextDocument(document);
	return document;
}

function provide(document: vscode.TextDocument, offset = document.getText().length): vscode.InlineCompletionItem[] {
	const cancellation = new vscode.CancellationTokenSource();
	try {
		return provider.provideInlineCompletionItems(
			document,
			document.positionAt(offset),
			{
				triggerKind: vscode.InlineCompletionTriggerKind.Invoke,
				selectedCompletionInfo: undefined,
			},
			cancellation.token,
		);
	} finally {
		cancellation.dispose();
	}
}

async function waitUntil(predicate: () => boolean, timeoutMilliseconds: number): Promise<boolean> {
	const deadline = Date.now() + timeoutMilliseconds;
	while (Date.now() < deadline) {
		if (predicate()) {
			return true;
		}
		await delay(50);
	}
	return predicate();
}

/**
 * Exercises the same built-in command that Tab invokes against the real
 * editor. Physical IME composition and the actual Tab key remain a manual check.
 */
async function acceptSuggestion(
	editor: vscode.TextEditor,
	expectedText: string,
	cursorOffset = editor.document.getText().length,
	commitCommand = 'editor.action.inlineSuggest.commit',
): Promise<boolean> {
	const before = editor.document.getText();
	const cursor = editor.document.positionAt(cursorOffset);
	editor.selection = new vscode.Selection(cursor, cursor);
	await vscode.window.showTextDocument(editor.document);
	await vscode.commands.executeCommand('editor.action.inlineSuggest.trigger');
	await delay(300);
	await vscode.commands.executeCommand(commitCommand);
	const changed = await waitUntil(() => editor.document.getText() !== before, 5000);
	return changed && waitUntil(() => editor.document.getText() === expectedText, 5000);
}

suite('VS Code inline completion integration', () => {
	suiteSetup(async () => {
		const extension = vscode.extensions.all.find(
			(candidate) => candidate.packageJSON.name === 'latex-adapter-for-chinese-typing',
		);
		assert.ok(extension, 'The extension under test must be loaded in the development host');
		await extension.activate();
		await updateSetting('editor', 'inlineSuggest.enabled', true);
	});

	suiteTeardown(async () => {
		for (const key of [
			'enabled',
			'languageIds',
			'backslashAliases',
			'dollarAliases',
			'extraCommands',
			'extraPunctuationAliases',
		]) {
			await updateSetting(SETTINGS, key, undefined);
		}
		await updateSetting('editor', 'inlineSuggest.enabled', undefined);
	});

	test('inserts at the cursor and delegates cleanup to a verified post-accept command', async () => {
		const document = await openDocument('、sect');
		const items = provide(document);
		assert.ok(items.length >= 2);
		assert.strictEqual(items[0].insertText, '\\section');

		const cursor = document.positionAt(document.getText().length);
		for (const item of items) {
			assert.ok(item.range, 'Every provider item carries an explicit range');
			assert.strictEqual(item.range.start.line, 0);
			assert.strictEqual(item.range.end.line, 0);
			assert.strictEqual(item.range.isEmpty, true);
			assert.strictEqual(item.range.start.character, cursor.character);
			assert.strictEqual(item.range.end.character, cursor.character);
			assert.ok(item.command, 'Accepted text needs cleanup of the original trigger');
			assert.strictEqual(item.command.command, 'latexChineseTyping.applyCompletion');
			assert.deepStrictEqual(item.command.arguments, [{
				uri: document.uri.toString(),
				documentVersion: document.version,
				originalStart: 0,
				originalText: '、sect',
				originalPrefixLength: '、sect'.length,
				insertedText: item.insertText,
				cursorOffset: String(item.insertText).length,
				triggerSuggestions: true,
			}]);
		}
	});

	test('uses plain final text and requests the middle cursor for opening math', async () => {
		const openingDocument = await openDocument('￥￥');
		const openingItems = provide(openingDocument);
		assert.ok(openingItems.length > 0);
		assert.strictEqual(openingItems[0].insertText, '$$');
		const openingArguments = openingItems[0].command?.arguments?.[0] as { cursorOffset: number };
		assert.strictEqual(openingArguments.cursorOffset, 1);

		const closingDocument = await openDocument('$x￥');
		const closingItems = provide(closingDocument);
		assert.strictEqual(closingItems[0].insertText, '$');
		assert.strictEqual(closingItems[0].command?.command, 'latexChineseTyping.applyCompletion');
	});

	test('honours enabled, languageIds, custom aliases and extra command settings', async function () {
		this.timeout(30000);
		try {
			await updateSetting(SETTINGS, 'enabled', false);
			let document = await openDocument('、');
			assert.deepStrictEqual(provide(document), []);

			await updateSetting(SETTINGS, 'enabled', true);
			document = await openDocument('、');
			assert.ok(provide(document).length > 0);

			const proseDocument = await openDocument('、', 'plaintext');
			assert.deepStrictEqual(provide(proseDocument), []);

			await updateSetting(SETTINGS, 'languageIds', ['latex', 'plaintext']);
			assert.ok(provide(proseDocument).length > 0);

			await updateSetting(SETTINGS, 'backslashAliases', ['／']);
			const oldAliasDocument = await openDocument('、');
			assert.deepStrictEqual(provide(oldAliasDocument), []);
			const customAliasDocument = await openDocument('／sect');
			assert.strictEqual(provide(customAliasDocument)[0].insertText, '\\section');

			await updateSetting(SETTINGS, 'backslashAliases', ['、']);
			await updateSetting(SETTINGS, 'extraCommands', ['myCustomCommand']);
			const extraCommandDocument = await openDocument('、myC');
			assert.strictEqual(provide(extraCommandDocument)[0].insertText, '\\myCustomCommand');

			await updateSetting(SETTINGS, 'extraPunctuationAliases', { '，': ',' });
			const punctuationDocument = await openDocument('中文，');
			assert.strictEqual(provide(punctuationDocument)[0].insertText, ',');
		} finally {
			for (const key of [
				'enabled',
				'languageIds',
				'backslashAliases',
				'extraCommands',
				'extraPunctuationAliases',
			]) {
				await updateSetting(SETTINGS, key, undefined);
			}
		}
	});

	test('accepts a command suggestion through the built-in commit command', async function () {
		this.timeout(15000);
		const editor = await vscode.window.showTextDocument(
			await vscode.workspace.openTextDocument({ language: 'latex', content: '、sect' }),
		);
		const accepted = await acceptSuggestion(editor, '\\section');
		assert.strictEqual(accepted, true, 'The inline suggestion did not commit; check editor.inlineSuggest.enabled');
		assert.strictEqual(editor.document.getText(), '\\section');
		assert.strictEqual(editor.selection.active.character, '\\section'.length);
	});

	test('provides native snippet completions for section arguments', async function () {
		this.timeout(15000);
		const editor = await vscode.window.showTextDocument(
			await vscode.workspace.openTextDocument({ language: 'latex', content: '\\sect' }),
		);
		const position = new vscode.Position(0, '\\sect'.length);
		const list = await vscode.commands.executeCommand<vscode.CompletionList>(
			'vscode.executeCompletionItemProvider',
			editor.document.uri,
			position,
		);
		const sectionItems = list.items.filter((item) => {
			const label = typeof item.label === 'string' ? item.label : item.label.label;
			return label.startsWith('\\section');
		});
		assert.deepStrictEqual(sectionItems.slice(0, 3).map((item) => item.label), [
			'\\section{}',
			'\\section[]{}',
			'\\section*{}',
		]);
		assert.strictEqual((sectionItems[0].insertText as vscode.SnippetString).value, '\\section{$1}');
		assert.strictEqual((sectionItems[1].insertText as vscode.SnippetString).value, '\\section[$1]{$2}');
	});

	test('opens the native suggest widget after accepting a command', async function () {
		this.timeout(25000);
		try {
			const editor = await vscode.window.showTextDocument(
				await vscode.workspace.openTextDocument({ language: 'latex', content: '、sect' }),
			);
			assert.strictEqual(await acceptSuggestion(editor, '\\section'), true);
			await delay(500);
			await vscode.commands.executeCommand('acceptSelectedSuggestion');
			assert.strictEqual(
				await waitUntil(() => editor.document.getText() === '\\section{}', 3000),
				true,
				`Expected the native \\section{} snippet; got ${JSON.stringify(editor.document.getText())}`,
			);
			assert.strictEqual(editor.selection.active.character, '\\section{'.length);
		} finally {
			await vscode.commands.executeCommand('hideSuggestWidget');
		}
	});

	test('opens the native suggest widget when triggered directly', async function () {
		this.timeout(25000);
		try {
			const editor = await vscode.window.showTextDocument(
				await vscode.workspace.openTextDocument({ language: 'latex', content: '\\section' }),
			);
			const end = new vscode.Position(0, '\\section'.length);
			editor.selection = new vscode.Selection(end, end);
			await vscode.commands.executeCommand('workbench.action.focusActiveEditorGroup');
			await delay(100);
			await vscode.commands.executeCommand('editor.action.triggerSuggest');
			await delay(500);
			await vscode.commands.executeCommand('acceptSelectedSuggestion');
			assert.strictEqual(
				await waitUntil(() => editor.document.getText() === '\\section{}', 3000),
				true,
				`Expected the directly triggered native \\section{} snippet; got ${JSON.stringify(editor.document.getText())}`,
			);
		} finally {
			await vscode.commands.executeCommand('hideSuggestWidget');
		}
	});

	test('offers the optional-argument variant in the native suggest widget', async function () {
		this.timeout(25000);
		try {
			const editor = await vscode.window.showTextDocument(
				await vscode.workspace.openTextDocument({ language: 'latex', content: '、sect' }),
			);
			assert.strictEqual(await acceptSuggestion(editor, '\\section'), true);
			await delay(500);
			await vscode.commands.executeCommand('selectNextSuggestion');
			await vscode.commands.executeCommand('acceptSelectedSuggestion');
			assert.strictEqual(
				await waitUntil(() => editor.document.getText() === '\\section[]{}', 3000),
				true,
				`Expected the native \\section[]{} snippet; got ${JSON.stringify(editor.document.getText())}`,
			);
			assert.strictEqual(editor.selection.active.character, '\\section['.length);
		} finally {
			await vscode.commands.executeCommand('hideSuggestWidget');
		}
	});

	test('accepts math suggestions and leaves the cursor in the middle', async function () {
		this.timeout(20000);
		const inlineEditor = await vscode.window.showTextDocument(
			await vscode.workspace.openTextDocument({ language: 'latex', content: '￥￥' }),
		);
		assert.strictEqual(await acceptSuggestion(inlineEditor, '$$'), true, 'Inline math opening was not committed');
		assert.strictEqual(inlineEditor.document.getText(), '$$');
		assert.strictEqual(inlineEditor.selection.active.character, 1);

		const displayEditor = await vscode.window.showTextDocument(
			await vscode.workspace.openTextDocument({ language: 'latex', content: '￥￥￥￥' }),
		);
		assert.strictEqual(await acceptSuggestion(displayEditor, '$$$$'), true, 'Display math opening was not committed');
		assert.strictEqual(displayEditor.document.getText(), '$$$$');
		assert.strictEqual(displayEditor.selection.active.character, 2);
	});

	test('accepts adjacent Chinese bracket pairs with the cursor in the middle', async function () {
		this.timeout(30000);
		const cases: ReadonlyArray<readonly [string, string, string]> = [
			['【】', '[]', 'Chinese square brackets'],
			['［］', '[]', 'full-width square brackets'],
			['｛｝', '{}', 'Chinese curly braces'],
			['「」', '{}', 'corner brackets'],
		];
		for (const [input, expectedText, kind] of cases) {
			const editor = await vscode.window.showTextDocument(
				await vscode.workspace.openTextDocument({ language: 'latex', content: input }),
			);
			assert.strictEqual(
				await acceptSuggestion(editor, expectedText),
				true,
				`Failed to accept ${kind}; got ${JSON.stringify(editor.document.getText())}`,
			);
			assert.strictEqual(editor.document.getText(), expectedText);
			assert.strictEqual(editor.selection.active.character, 1);
		}
	});

	test('accepts IME auto-paired brackets when the cursor is between them', async function () {
		this.timeout(30000);
		const cases: ReadonlyArray<readonly [string, string, string]> = [
			['【】', '[]', 'Chinese square brackets'],
			['［］', '[]', 'full-width square brackets'],
			['｛｝', '{}', 'Chinese curly braces'],
			['「」', '{}', 'corner brackets'],
		];
		for (const [input, expectedText, kind] of cases) {
			const document = await openDocument(input);
			const items = provide(document, 1);
			assert.ok(items.length > 0, `Expected a suggestion for auto-paired ${kind}`);
			assert.strictEqual(items[0].insertText, expectedText);
			const original = input[0] + input[1];
			assert.deepStrictEqual(items[0].command?.arguments, [{
				uri: document.uri.toString(),
				documentVersion: document.version,
				originalStart: 0,
				originalText: original,
				originalPrefixLength: 1,
				insertedText: expectedText,
				cursorOffset: 1,
				triggerSuggestions: false,
			}]);

			const editor = await vscode.window.showTextDocument(document);
			assert.strictEqual(
				await acceptSuggestion(editor, expectedText, 1),
				true,
				`Failed to accept auto-paired ${kind}; got ${JSON.stringify(editor.document.getText())}`,
			);
			assert.strictEqual(editor.document.getText(), expectedText);
			assert.strictEqual(editor.selection.active.character, 1);
		}
	});

	test('accepts aliases, escaped symbols, closing math, and unknown commands', async function () {
		this.timeout(30000);
		const cases: ReadonlyArray<readonly [string, string, string]> = [
			['、', '\\', '\\'],
			['、％', '\\%', '\\%'],
			['$x￥', '$x$', '$x$'],
			['、myMacro', '\\myMacro', '\\myMacro'],
		];
		for (const [input, expectedText, kind] of cases) {
			const editor = await vscode.window.showTextDocument(
				await vscode.workspace.openTextDocument({ language: 'latex', content: input }),
			);
			assert.strictEqual(
				await acceptSuggestion(editor, expectedText),
				true,
				`Failed to accept ${kind}; got ${JSON.stringify(editor.document.getText())}`,
			);
			assert.strictEqual(editor.document.getText(), expectedText);
			assert.strictEqual(editor.selection.active.character, expectedText.length);
		}
	});

	test('a single undo restores the Chinese trigger text', async function () {
		this.timeout(15000);
		const editor = await vscode.window.showTextDocument(
			await vscode.workspace.openTextDocument({ language: 'latex', content: '、sect' }),
		);
		assert.strictEqual(await acceptSuggestion(editor, '\\section'), true);
		await vscode.commands.executeCommand('undo');
		const restored = await waitUntil(() => editor.document.getText() === '、sect', 3000);
		assert.strictEqual(restored, true, `Expected one undo to restore 、sect, got ${JSON.stringify(editor.document.getText())}`);
	});

	test('appears automatically after typing in the active editor', async function () {
		this.timeout(15000);
		const editor = await vscode.window.showTextDocument(
			await vscode.workspace.openTextDocument({ language: 'latex', content: '' }),
		);
		await vscode.commands.executeCommand('type', { text: '、sect' });
		await delay(500);
		await vscode.commands.executeCommand('editor.action.inlineSuggest.commit');
		const accepted = await waitUntil(() => editor.document.getText() === '\\section', 5000);
		assert.strictEqual(accepted, true, `Expected typed trigger to accept, got ${JSON.stringify(editor.document.getText())}`);
	});

	test('binds Shift+Tab to accept only while our suggestion is visible', async function () {
		this.timeout(15000);
		const extension = vscode.extensions.all.find(
			(candidate) => candidate.packageJSON.name === 'latex-adapter-for-chinese-typing',
		);
		assert.ok(extension);
		const keybindings = extension.packageJSON.contributes?.keybindings as Array<{
			command: string;
			key: string;
			when: string;
		}>;
		const binding = keybindings.find((candidate) =>
			candidate.command === 'latexChineseTyping.acceptInlineSuggestion',
		);
		assert.ok(binding, 'The Shift+Tab fallback keybinding must be contributed');
		assert.strictEqual(binding.key, 'shift+tab');
		assert.match(binding.when, /\binlineSuggestionVisible\b/);
		assert.match(binding.when, /\blatexChineseTyping\.inlineSuggestionActive\b/);

		const editor = await vscode.window.showTextDocument(
			await vscode.workspace.openTextDocument({ language: 'latex', content: '、sect' }),
		);
		assert.strictEqual(
			await acceptSuggestion(
				editor,
				'\\section',
				editor.document.getText().length,
				'latexChineseTyping.acceptInlineSuggestion',
			),
			true,
			'The fallback command did not commit the visible inline suggestion',
		);
		assert.strictEqual(editor.document.getText(), '\\section');
	});

	test('restores a recent suggestion after a cursor move hides ghost text', async function () {
		this.timeout(15000);
		const editor = await vscode.window.showTextDocument(
			await vscode.workspace.openTextDocument({ language: 'latex', content: '「」' }),
		);
		const end = new vscode.Position(0, 2);
		editor.selection = new vscode.Selection(end, end);
		await vscode.commands.executeCommand('editor.action.inlineSuggest.trigger');
		await delay(300);

		// A programmatic selection change uses source 'api'. VS Code treats that
		// as explicit and stops showing ghost text, as it can after IME input
		// centers the cursor between an auto-paired bracket pair.
		const middle = new vscode.Position(0, 1);
		editor.selection = new vscode.Selection(middle, middle);
		await delay(500);
		await vscode.commands.executeCommand('latexChineseTyping.acceptInlineSuggestion');
		const accepted = await waitUntil(() => editor.document.getText() === '{}', 5000);
		assert.strictEqual(
			accepted,
			true,
			`Expected the suggestion to reappear after moving the cursor; got ${JSON.stringify(editor.document.getText())}`,
		);
		assert.strictEqual(editor.selection.active.character, 1);
	});
});
