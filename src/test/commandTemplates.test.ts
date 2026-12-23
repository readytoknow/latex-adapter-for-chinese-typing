import * as assert from 'assert';
import {
	COMMAND_TEMPLATES,
	findCommandAtCursor,
	getCommandCompletionSpecs,
} from '../commandTemplates';

suite('Native LaTeX command templates', () => {
	test('finds a single command token ending at the cursor', () => {
		assert.deepStrictEqual(findCommandAtCursor('\\section', 8), { start: 0, name: 'section' });
		assert.deepStrictEqual(findCommandAtCursor('A \\section*', 11), { start: 2, name: 'section*' });
		assert.deepStrictEqual(findCommandAtCursor('\\my@Macro', 9), { start: 0, name: 'my@Macro' });
	});

	test('ignores escaped backslashes, incomplete tokens, and non-command text', () => {
		assert.strictEqual(findCommandAtCursor('\\\\section', 9), null);
		assert.strictEqual(findCommandAtCursor('\\\\section', 10), null);
		assert.strictEqual(findCommandAtCursor('\\section', 5), null);
		assert.strictEqual(findCommandAtCursor('\\section', 1), null);
		assert.strictEqual(findCommandAtCursor('section', 7), null);
	});

	test('offers both section argument shapes before the starred form', () => {
		const specs = getCommandCompletionSpecs('section');
		assert.deepStrictEqual(specs.slice(0, 3).map((spec) => spec.label), [
			'\\section{}',
			'\\section[]{}',
			'\\section*{}',
		]);
		assert.deepStrictEqual(specs.slice(0, 3).map((spec) => spec.snippet), [
			'\\section{$1}',
			'\\section[$1]{$2}',
			'\\section*{$1}',
		]);
		assert.ok(specs.every((spec) => spec.filterText.startsWith('\\section')));
		assert.deepStrictEqual(specs.slice(0, 3).map((spec) => spec.filterText), [
			'\\section',
			'\\section',
			'\\section*',
		]);
	});

	test('offers partial-prefix candidates and multi-argument snippets', () => {
		const sectionSpecs = getCommandCompletionSpecs('sect');
		assert.ok(sectionSpecs.some((spec) => spec.label === '\\section{}'));
		assert.ok(sectionSpecs.some((spec) => spec.label === '\\section[]{}'));
		assert.ok(sectionSpecs.some((spec) => spec.label === '\\section*{}'));

		const frac = getCommandCompletionSpecs('frac');
		assert.deepStrictEqual(frac.map((spec) => spec.label), ['\\frac{}{}']);
		assert.strictEqual(frac[0].snippet, '\\frac{$1}{$2}');
	});

	test('returns no templates for unknown names and has no duplicate command names', () => {
		assert.deepStrictEqual(getCommandCompletionSpecs('unknownMacroXYZ'), []);
		assert.deepStrictEqual(getCommandCompletionSpecs(''), []);
		const names = COMMAND_TEMPLATES.map((template) => template.name);
		assert.strictEqual(new Set(names).size, names.length);
	});
});
