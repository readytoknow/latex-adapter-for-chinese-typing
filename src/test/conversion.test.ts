import * as assert from 'assert';
import { extractDocumentCommands, getCommandCandidates, MAX_COMMAND_CANDIDATES } from '../commands';
import {
	applySuggestion,
	DEFAULT_OPTIONS,
	getSuggestions,
	type AdapterOptions,
	type Suggestion,
} from '../conversion';

function options(overrides: Partial<AdapterOptions>): AdapterOptions {
	return { ...DEFAULT_OPTIONS, ...overrides };
}

function suggest(text: string, configured: AdapterOptions = DEFAULT_OPTIONS): Suggestion[] {
	return getSuggestions(text, text.length, configured);
}

function first(text: string, configured: AdapterOptions = DEFAULT_OPTIONS): Suggestion {
	const suggestion = suggest(text, configured)[0];
	assert.ok(suggestion, `Expected a suggestion for ${JSON.stringify(text)}`);
	return suggestion;
}

suite('Backslash aliases', () => {
	test('converts a bare alias at the start of a line', () => {
		assert.deepStrictEqual(suggest('、'), [{
			start: 0,
			end: 1,
			insertText: '\\',
			cursorOffset: 1,
			kind: 'backslash',
		}]);
	});

	test('also converts after ASCII context and a newline', () => {
		assert.strictEqual(first('A、').insertText, '\\');
		assert.strictEqual(first(' }、').insertText, '\\');
		assert.strictEqual(getSuggestions('x\n、\n', 3)[0]?.insertText, '\\');
	});

	test('stays quiet for Chinese prose, currency-like input, and cursor boundaries', () => {
		assert.deepStrictEqual(suggest('中文、'), []);
		assert.deepStrictEqual(getSuggestions('第一、第二', 3), []);
		assert.deepStrictEqual(getSuggestions('、中文', 1), []);
		assert.deepStrictEqual(getSuggestions('、section', 1), []);
		assert.deepStrictEqual(getSuggestions('、section', 3), []);
		assert.deepStrictEqual(suggest('￥'), []);
	});

	test('maps each alias in a run to one backslash', () => {
		assert.strictEqual(first('、、').insertText, '\\'.repeat(2));
		assert.strictEqual(first('、、、').insertText, '\\'.repeat(3));
		const command = first('、、section');
		assert.strictEqual(command.insertText, '\\\\section');
		assert.strictEqual(command.cursorOffset, command.insertText.length);
	});

	test('suppresses a partial suggestion in the middle of an alias run', () => {
		assert.deepStrictEqual(getSuggestions('、、', 1), []);
		assert.deepStrictEqual(getSuggestions('、、、', 2), []);
	});
});

suite('Command completion', () => {
	test('completes known prefixes in frequency order', () => {
		const suggestions = suggest('、sect');
		assert.ok(suggestions.length >= 2);
		assert.strictEqual(suggestions[0].insertText, '\\section');
		assert.ok(suggestions.some((item) => item.insertText === '\\section*'));
		assert.ok(suggestions.every((item) => item.insertText.startsWith('\\sect')));
		assert.ok(suggestions.every((item) => item.start === 0 && item.end === '、sect'.length));
	});

	test('keeps an exact known command first', () => {
		assert.strictEqual(first('、section').insertText, '\\section');
		assert.strictEqual(first('、sec').insertText, '\\sec');
	});

	test('provides a literal fallback for unknown commands', () => {
		const suggestions = suggest('、unknownMacroXYZ');
		assert.deepStrictEqual(suggestions.map((item) => item.insertText), ['\\unknownMacroXYZ']);
		assert.strictEqual(suggestions[0].kind, 'command');
		assert.strictEqual(first('、max').insertText, '\\max');
	});

	test('replaces the alias and typed prefix as one range', () => {
		const text = '中文、sect';
		const suggestion = first(text);
		assert.strictEqual(suggestion.start, 2);
		assert.strictEqual(suggestion.end, text.length);
		const applied = applySuggestion(text, suggestion);
		assert.strictEqual(applied.text, '中文\\section');
		assert.strictEqual(applied.cursor, applied.text.length);
	});

	test('caps the candidate list', () => {
		const suggestions = suggest('、s');
		assert.ok(suggestions.length > 1);
		assert.ok(suggestions.length <= MAX_COMMAND_CANDIDATES);
		assert.ok(suggestions.every((item) => item.start === 0 && item.end === 2));
	});

	test('puts configured and document-local commands ahead of built-ins', () => {
		const configured = options({ extraCommands: ['myTheorem', '\\myOther', '', 'not a command'] });
		const suggestions = suggest('、my', configured);
		assert.deepStrictEqual(
			suggestions.map((item) => item.insertText),
			['\\myTheorem', '\\myOther', '\\my'],
		);
		assert.strictEqual(first('、myT', configured).insertText, '\\myTheorem');
		assert.strictEqual(first('、myT').insertText, '\\myT');
	});

	test('discovers commands declared in the active document', () => {
		const document = [
			'\\newcommand{\\myVector}[1]{#1}',
			'\\renewcommand*\\mySecond{...}',
			'\\DeclareMathOperator{\\rankop}{rank}',
			'\\def\\myDef{...}',
			'\\NewDocumentCommand{\\myDoc}{m}{#1}',
			'% \\newcommand{\\commentedOut}{...}',
		].join('\n');
		assert.deepStrictEqual(
			new Set(extractDocumentCommands(document)),
			new Set(['myVector', 'mySecond', 'myDoc', 'rankop', 'myDef']),
		);

		const withTypedPrefix = `${document}\n、myV`;
		const suggestion = suggest(withTypedPrefix)[0];
		assert.strictEqual(suggestion.insertText, '\\myVector');
		assert.strictEqual(suggestion.start, withTypedPrefix.length - 4);
	});

	test('orders configured commands before document-discovered commands', () => {
		const document = '\\newcommand{\\myConfigured}{...}\n\\newcommand{\\myDocument}{...}\n、my';
		const suggestions = suggest(document, options({ extraCommands: ['myConfigured'] }));
		assert.deepStrictEqual(suggestions.slice(0, 2).map((item) => item.insertText), ['\\myConfigured', '\\myDocument']);
	});

	test('rejects malformed extra command names without breaking completion', () => {
		const candidates = getCommandCandidates('section', ['bad name', '*', '\\section'], '');
		assert.strictEqual(candidates[0], 'section');
		assert.ok(candidates.includes('section*'));
	});
});

suite('Escaped command symbols', () => {
	const table: ReadonlyArray<readonly [string, string]> = [
		['、%', '\\%'],
		['、％', '\\%'],
		['、&', '\\&'],
		['、＆', '\\&'],
		['、#', '\\#'],
		['、＃', '\\#'],
		['、_', '\\_'],
		['、＿', '\\_'],
		['、{', '\\{'],
		['、｛', '\\{'],
		['、}', '\\}'],
		['、｝', '\\}'],
		['、$', '\\$'],
		['、￥', '\\$'],
		['、＄', '\\$'],
		['、~', '\\~'],
		['、～', '\\~'],
		['、^', '\\^'],
		['、＾', '\\^'],
		['、\\', '\\\\'],
		['、＼', '\\\\'],
	];

	for (const [input, expected] of table) {
		test(`${JSON.stringify(input)} becomes ${JSON.stringify(expected)}`, () => {
			const suggestion = first(input);
			assert.strictEqual(suggestion.kind, 'escaped-symbol');
			assert.strictEqual(suggestion.insertText, expected);
			assert.strictEqual(suggestion.start, 0);
			assert.strictEqual(suggestion.end, input.length);
			assert.strictEqual(suggestion.cursorOffset, expected.length);
		});
	}

	test('does not add an extra backslash beyond the alias run', () => {
		assert.strictEqual(first('、％').insertText, '\\%');
		assert.strictEqual(first('、、％').insertText, '\\\\%');
		const text = 'x、％';
		assert.strictEqual(applySuggestion(text, first(text)).text, 'x\\%');
	});

	test('works after prose because the alias makes the escape explicit', () => {
		const text = '折扣是 10、％';
		const suggestion = first(text);
		assert.strictEqual(suggestion.start, text.length - 2);
		assert.strictEqual(applySuggestion(text, suggestion).text, '折扣是 10\\%');
	});
});

suite('Dollar aliases and math state', () => {
	test('opens inline and display math with the cursor in the middle', () => {
		assert.deepStrictEqual(suggest('￥￥'), [{
			start: 0,
			end: 2,
			insertText: '$$',
			cursorOffset: 1,
			kind: 'math-open',
		}]);
		assert.deepStrictEqual(suggest('￥￥￥￥'), [{
			start: 0,
			end: 4,
			insertText: '$$$$',
			cursorOffset: 2,
			kind: 'math-open',
		}]);
		assert.strictEqual(first('前文 ￥￥').cursorOffset, 1);
		assert.strictEqual(first('前文 ￥￥￥￥').cursorOffset, 2);
	});

	test('leaves a lone dollar-like character alone', () => {
		assert.deepStrictEqual(suggest('￥'), []);
		assert.deepStrictEqual(suggest('价格 ￥'), []);
		assert.deepStrictEqual(suggest('￥￥￥'), []);
	});

	test('suppresses a partial suggestion in the middle of a dollar run', () => {
		assert.deepStrictEqual(getSuggestions('￥￥', 1), []);
		assert.deepStrictEqual(getSuggestions('￥￥￥￥', 3), []);
	});

	test('closes an unmatched inline or display delimiter with the matching width', () => {
		assert.deepStrictEqual(suggest('$x￥'), [{
			start: 2,
			end: 3,
			insertText: '$',
			cursorOffset: 1,
			kind: 'math-close',
		}]);
		assert.deepStrictEqual(suggest('$$x￥￥'), [{
			start: 3,
			end: 5,
			insertText: '$$',
			cursorOffset: 2,
			kind: 'math-close',
		}]);
	});

	test('does not close an open delimiter with a mismatched run', () => {
		assert.deepStrictEqual(suggest('$x￥￥'), []);
		assert.deepStrictEqual(suggest('$$x￥'), []);
	});

	test('respects blank-line resets, comments, and escaped dollar signs', () => {
		assert.deepStrictEqual(suggest('$x\n\n￥'), []);
		assert.strictEqual(first('$x\n\n￥￥')?.kind, 'math-open');
		assert.deepStrictEqual(suggest('$x % ￥'),
			[]);
		assert.deepStrictEqual(suggest('\\$x￥'), []);
	});
});

suite('Document context', () => {
	test('suppresses suggestions in comments until the next line', () => {
		const commented = '% 、sect';
		assert.deepStrictEqual(getSuggestions(commented, commented.length), []);
		const source = '% 、sect\n、sect';
		assert.deepStrictEqual(getSuggestions(source, 7), []);
		assert.strictEqual(getSuggestions(source, source.length)[0].insertText, '\\section');
	});

	test('an escaped percent sign does not start a comment', () => {
		assert.strictEqual(first('\\%、sect').insertText, '\\section');
		assert.deepStrictEqual(suggest('% 注释 ￥￥'), []);
	});

	test('treats a percent sign directly after a backslash alias as escaped', () => {
		const text = '、% $x ￥';
		const suggestion = first(text);
		assert.strictEqual(suggestion?.kind, 'math-close');
		assert.strictEqual(suggestion.insertText, '$');
		const custom = options({ backslashAliases: ['／'] });
		assert.strictEqual(first('／%', custom).insertText, '\\%');
	});

	test('suppresses suggestions inside verbatim-like environments', () => {
		assert.deepStrictEqual(suggest('\\begin{verbatim}\n、sect'), []);
		assert.deepStrictEqual(
			getSuggestions('\\begin{verbatim}\n、sect\n\\end{verbatim}', '\\begin{verbatim}\n、sect'.length),
			[],
		);
		assert.deepStrictEqual(suggest('\\begin{lstlisting}\n￥￥'), []);
		assert.deepStrictEqual(suggest('\\begin{minted}{latex}\n、'), []);
	});

	test('resumes suggestions after the closing environment line', () => {
		const source = [
			'\\begin{verbatim}',
			'、sect',
			'\\end{verbatim}',
			'、sect',
		].join('\n');
		const suggestion = first(source);
		assert.strictEqual(suggestion.insertText, '\\section');
		assert.ok(suggestion.start > source.indexOf('\\end{verbatim}'));
	});

	test('does not treat a commented begin as opening verbatim', () => {
		const source = '% \\begin{verbatim}\n、sect';
		assert.strictEqual(first(source).insertText, '\\section');
	});
});

suite('Paired Chinese brackets', () => {
	test('converts square bracket pairs and leaves the cursor between them', () => {
		for (const [opening, closing] of [['【', '】'], ['［', '］']]) {
			const text = `\\section${opening}${closing}`;
			const suggestion = first(text);
			assert.deepStrictEqual(suggestion, {
				start: '\\section'.length,
				end: text.length,
				insertText: '[]',
				cursorOffset: 1,
				kind: 'bracket-pair',
			});
			const applied = applySuggestion(text, suggestion);
			assert.strictEqual(applied.text, '\\section[]');
			assert.strictEqual(applied.cursor, '\\section['.length);
		}
	});

	test('converts curly brace pairs and leaves the cursor between them', () => {
		for (const [opening, closing] of [['｛', '｝'], ['「', '」']]) {
			const text = `中文${opening}${closing}`;
			const suggestion = first(text);
			assert.deepStrictEqual(suggestion, {
				start: 2,
				end: 4,
				insertText: '{}',
				cursorOffset: 1,
				kind: 'bracket-pair',
			});
			const applied = applySuggestion(text, suggestion);
			assert.strictEqual(applied.text, '中文{}');
			assert.strictEqual(applied.cursor, 3);
		}
	});

	test('converts an auto-paired closing bracket with the cursor between the pair', () => {
		const cases: ReadonlyArray<readonly [string, string, string]> = [
			['【', '】', '[]'],
			['［', '］', '[]'],
			['｛', '｝', '{}'],
			['「', '」', '{}'],
		];
		for (const [opening, closing, insertText] of cases) {
			const text = `\\section${opening}${closing}`;
			const offset = `\\section${opening}`.length;
			const suggestion = getSuggestions(text, offset)[0];
			assert.deepStrictEqual(suggestion, {
				start: '\\section'.length,
				end: offset + 1,
				insertText,
				cursorOffset: 1,
				kind: 'bracket-pair',
			}, `Expected an auto-paired suggestion for ${opening}${closing}`);
			const applied = applySuggestion(text, suggestion);
			assert.strictEqual(applied.text, `\\section${insertText}`);
			assert.strictEqual(applied.cursor, `\\section${insertText[0]}`.length);
		}
	});

	test('requires a matched pair before or around the cursor', () => {
		const unmatched = [
			'【', '】', '［', '］', '｛', '｝', '「', '」',
			'【｝', '【］', '｛】', '「】', '【标题】', '「标题」', '【】】',
		];
		for (const text of unmatched) {
			assert.deepStrictEqual(suggest(text), [], `Expected no suggestion for ${JSON.stringify(text)}`);
		}
		assert.deepStrictEqual(getSuggestions('【】', 0), []);
		assert.deepStrictEqual(getSuggestions('【标题】', 2), []);
		assert.deepStrictEqual(getSuggestions('「标题」', 2), []);
		assert.strictEqual(getSuggestions('【】', 1)[0]?.insertText, '[]');
		assert.strictEqual(getSuggestions('「」', 1)[0]?.insertText, '{}');
		assert.strictEqual(getSuggestions('【】后', 2)[0]?.insertText, '[]');
	});

	test('does not convert brackets in comments or verbatim environments', () => {
		assert.deepStrictEqual(suggest('% 【】'), []);
		assert.deepStrictEqual(getSuggestions('% 「」', '% 「'.length), []);
		assert.deepStrictEqual(suggest('\\begin{verbatim}\n｛｝'), []);
		assert.deepStrictEqual(getSuggestions('\\begin{verbatim}\n「」', '\\begin{verbatim}\n「'.length), []);
		const verbatim = '\\begin{verbatim}\n【】\n\\end{verbatim}';
		assert.deepStrictEqual(getSuggestions(verbatim, '\\begin{verbatim}\n【】'.length), []);
	});

	test('keeps explicit single-bracket mapping separate from paired input', () => {
		const punctuation = options({ extraPunctuationAliases: { '】': ']', '｝': '}', '」': '}' } });
		assert.strictEqual(first('【】', punctuation).kind, 'bracket-pair');
		assert.strictEqual(first('｛｝', punctuation).kind, 'bracket-pair');
		assert.strictEqual(getSuggestions('「」', 1, punctuation)[0]?.kind, 'bracket-pair');
		assert.deepStrictEqual(first('中文】', punctuation), {
			start: 2,
			end: 3,
			insertText: ']',
			cursorOffset: 1,
			kind: 'punctuation',
		});
	});
});

suite('Configuration and application', () => {
	test('supports replacing both aliases with other single characters', () => {
		const custom = options({ backslashAliases: ['／'], dollarAliases: ['¥'] });
		assert.strictEqual(first('／', custom).insertText, '\\');
		assert.strictEqual(first('／section', custom).insertText, '\\section');
		assert.strictEqual(first('¥¥', custom).insertText, '$$');
		assert.deepStrictEqual(suggest('、', custom), []);
		assert.deepStrictEqual(suggest('￥￥', custom), []);
	});

	test('ignores invalid alias entries', () => {
		const brokenAliases = options({ backslashAliases: ['ab', '', '、、'], dollarAliases: [] });
		assert.deepStrictEqual(suggest('、', brokenAliases), []);
		assert.deepStrictEqual(suggest('￥￥', brokenAliases), []);
	});

	test('applies an opening suggestion and moves the cursor into the middle', () => {
		const text = 'A ￥￥';
		const suggestion = first(text);
		const applied = applySuggestion(text, suggestion);
		assert.strictEqual(applied.text, 'A $$');
		assert.strictEqual(applied.cursor, 3);
		assert.strictEqual(applied.text.slice(0, applied.cursor).endsWith('$'), true);
	});

	test('keeps extra punctuation opt-in and distinct from aliases', () => {
		assert.deepStrictEqual(suggest('中文，'), []);
		const punctuation = options({ extraPunctuationAliases: { '，': ',', '。': '.', '、': 'ignored' } });
		const comma = first('中文，', punctuation);
		assert.deepStrictEqual(comma, {
			start: 2,
			end: 3,
			insertText: ',',
			cursorOffset: 1,
			kind: 'punctuation',
		});
		assert.strictEqual(first('中文。', punctuation).insertText, '.');
		assert.deepStrictEqual(suggest('中文、', punctuation), []);
	});

	test('does not suggest outside valid document offsets', () => {
		assert.deepStrictEqual(getSuggestions('、', -1), []);
		assert.deepStrictEqual(getSuggestions('、', 2), []);
	});
});
