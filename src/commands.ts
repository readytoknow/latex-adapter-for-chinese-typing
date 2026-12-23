/**
 * A deliberately curated, frequency-ordered catalogue. Exact names not in this
 * list still convert, and command names declared in the active document are
 * discovered separately.
 */
export const BUILT_IN_COMMANDS: readonly string[] = [
	// Document structure and cross references
	'documentclass',
	'usepackage',
	'begin',
	'end',
	'title',
	'author',
	'date',
	'maketitle',
	'part',
	'chapter',
	'section',
	'subsection',
	'subsubsection',
	'paragraph',
	'subparagraph',
	'chapter*',
	'section*',
	'subsection*',
	'subsubsection*',
	'tableofcontents',
	'listoffigures',
	'listoftables',
	'appendix',
	'bibliography',
	'bibliographystyle',
	'label',
	'ref',
	'pageref',
	'eqref',
	'cite',
	'citep',
	'citet',
	'autoref',
	'cref',
	'Cref',
	'nameref',
	'href',
	'url',
	'hyperref',
	'hypersetup',
	'input',
	'include',
	'includeonly',
	'newcommand',
	'renewcommand',
	'providecommand',
	'DeclareRobustCommand',
	'NewDocumentCommand',
	'RenewDocumentCommand',
	'DeclareMathOperator',
	'def',
	'gdef',
	'edef',
	'xdef',
	'newenvironment',
	'renewenvironment',
	'newtheorem',
	'theoremstyle',

	// Text formatting, spacing and page layout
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
	'textcolor',
	'color',
	'colorbox',
	'fbox',
	'mbox',
	'makebox',
	'parbox',
	'raisebox',
	'rule',
	'footnote',
	'thanks',
	'marginpar',
	'newline',
	'linebreak',
	'pagebreak',
	'newpage',
	'clearpage',
	'cleardoublepage',
	'noindent',
	'indent',
	'centering',
	'raggedright',
	'raggedleft',
	'hspace',
	'vspace',
	'hfill',
	'vfill',
	'hrule',
	'vrule',
	'smallskip',
	'medskip',
	'bigskip',
	'quad',
	'qquad',
	'enspace',
	'thinspace',
	'phantom',
	'hphantom',
	'vphantom',
	'linespread',
	'onehalfspacing',
	'doublespacing',
	'singlespacing',
	'setlength',
	'addtolength',
	'setcounter',
	'addtocounter',
	'value',
	'arabic',
	'roman',
	'Roman',
	'alph',
	'Alph',
	'fnsymbol',

	// Figures, tables and lists
	'includegraphics',
	'caption',
	'resizebox',
	'scalebox',
	'rotatebox',
	'item',
	'itemize',
	'enumerate',
	'description',
	'labelitemi',
	'tabular',
	'tabularx',
	'array',
	'hline',
	'cline',
	'multicolumn',
	'multirow',
	'toprule',
	'midrule',
	'bottomrule',
	'cmidrule',
	'addlinespace',
	'specialrule',
	'rowcolor',
	'cellcolor',
	'arraybackslash',
	'lstset',
	'lstinputlisting',
	'lstinline',

	// Math layout and operators
	'frac',
	'dfrac',
	'tfrac',
	'cfrac',
	'binom',
	'dbinom',
	'tbinom',
	'sqrt',
	'left',
	'right',
	'middle',
	'langle',
	'rangle',
	'lvert',
	'rvert',
	'lVert',
	'rVert',
	'sum',
	'prod',
	'int',
	'iint',
	'iiint',
	'oint',
	'lim',
	'sup',
	'inf',
	'max',
	'min',
	'log',
	'ln',
	'lg',
	'exp',
	'sin',
	'cos',
	'tan',
	'cot',
	'sec',
	'csc',
	'arcsin',
	'arccos',
	'arctan',
	'sinh',
	'cosh',
	'tanh',
	'det',
	'dim',
	'ker',
	'deg',
	'gcd',
	'Pr',
	'bmod',
	'pmod',
	'mod',
	'cdot',
	'times',
	'div',
	'pm',
	'mp',
	'leq',
	'le',
	'geq',
	'ge',
	'neq',
	'ne',
	'approx',
	'sim',
	'simeq',
	'equiv',
	'cong',
	'propto',
	'infty',
	'partial',
	'nabla',
	'forall',
	'exists',
	'nexists',
	'in',
	'notin',
	'ni',
	'subset',
	'supset',
	'subseteq',
	'supseteq',
	'cup',
	'cap',
	'setminus',
	'emptyset',
	'varnothing',
	'rightarrow',
	'leftarrow',
	'leftrightarrow',
	'Rightarrow',
	'Leftarrow',
	'Leftrightarrow',
	'longrightarrow',
	'longleftarrow',
	'mapsto',
	'to',
	'ldots',
	'cdots',
	'vdots',
	'ddots',
	'dots',
	'text',
	'toperatorname',
	'operatorname',
	'mathbb',
	'mathcal',
	'mathbf',
	'mathrm',
	'mathit',
	'mathsf',
	'mathtt',
	'mathfrak',
	'mathscr',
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
	'matrix',
	'pmatrix',
	'bmatrix',
	'vmatrix',
	'Vmatrix',
	'aligned',
	'align',
	'align*',
	'gather',
	'gather*',
	'split',
	'cases',
	'substack',
	'overset',
	'underset',
	'stackrel',
	'notag',
	'nonumber',
	'tag',
	'limits',
	'nolimits',
	'displaystyle',
	'textstyle',
	'scriptstyle',
	'scriptscriptstyle',
	'equation',
	'equation*',

	// Greek letters
	'alpha',
	'beta',
	'gamma',
	'delta',
	'epsilon',
	'varepsilon',
	'zeta',
	'eta',
	'theta',
	'vartheta',
	'iota',
	'kappa',
	'varkappa',
	'lambda',
	'mu',
	'nu',
	'xi',
	'omicron',
	'pi',
	'varpi',
	'rho',
	'varrho',
	'sigma',
	'varsigma',
	'tau',
	'upsilon',
	'phi',
	'varphi',
	'chi',
	'psi',
	'omega',
	'Gamma',
	'Delta',
	'Theta',
	'Lambda',
	'Xi',
	'Pi',
	'Sigma',
	'Upsilon',
	'Phi',
	'Psi',
	'Omega',

	// Beamer
	'frame',
	'frametitle',
	'framesubtitle',
	'pause',
	'only',
	'uncover',
	'visible',
	'invisible',
	'onslide',
	'alt',
	'usetheme',
	'usecolortheme',
	'setbeamertemplate',
	'setbeamerfont',
	'setbeamercolor',
	'institute',
	'alert',
	'example',
	'columns',
	'column',
	'block',
	'alertblock',
	'exampleblock',

	// Common package helpers
	'si',
	'SI',
	'qty',
	'ang',
	'num',
	'numrange',
	'SIrange',
	'qtyrange',
	'qtylist',
	'toprule',
	'midrule',
	'bottomrule',
	'ProvidesPackage',
	'RequirePackage',
	'DeclareOption',
	'ProcessOptions',
	'AtBeginDocument',
	'AtEndDocument',
	'makeatletter',
	'makeatother',
	'fancyhead',
	'fancyfoot',
	'fancyhf',
	'pagestyle',
	'thispagestyle',
	'geometry',
	'newgeometry',
	'restoregeometry',
	'setmainfont',
	'setsansfont',
	'setmonofont',
];

export const MAX_COMMAND_CANDIDATES = 20;

const DEFINITION_PATTERNS: readonly RegExp[] = [
	/\\(?:newcommand|renewcommand|providecommand|DeclareRobustCommand)\*?\s*\{?\s*\\([A-Za-z@]+)/g,
	/\\(?:New|Renew|Provide|Declare)DocumentCommand\s*\{?\s*\\([A-Za-z@]+)/g,
	/\\(?:DeclareMathOperator)\*?\s*\{\s*\\([A-Za-z@]+)/g,
	/\\(?:def|gdef|edef|xdef)\s*\\([A-Za-z@]+)/g,
];

/**
 * Accepts names with or without a leading backslash and rejects names that
 * cannot be LaTeX control words. A trailing star is allowed for commands such
 * as section*.
 */
export function normalizeCommandName(raw: string): string | null {
	const withoutSlash = raw.trim().replace(/^\\+/, '');
	return /^[A-Za-z@]+\*?$/.test(withoutSlash) ? withoutSlash : null;
}

function stripLineComments(text: string): string {
	return text
		.split(/\r?\n/)
		.map((line) => {
			// Keep this helper local so commands.ts stays independent of context.ts.
			for (let i = 0; i < line.length; i++) {
				if (line[i] === '\\') {
					i++;
					continue;
				}
				if (line[i] === '%') {
					return line.slice(0, i);
				}
			}
			return line;
		})
		.join('\n');
}

/**
 * Finds commands declared in the active document. This is intentionally a
 * lightweight annotation scan rather than a TeX parser.
 */
export function extractDocumentCommands(text: string): string[] {
	const source = stripLineComments(text);
	const found: string[] = [];
	const seen = new Set<string>();

	for (const pattern of DEFINITION_PATTERNS) {
		pattern.lastIndex = 0;
		let match: RegExpExecArray | null;
		while ((match = pattern.exec(source)) !== null) {
			const name = match[1];
			if (!seen.has(name)) {
				seen.add(name);
				found.push(name);
			}
		}
	}
	return found;
}

/**
 * Returns ordered command names without a leading backslash. User-configured
 * and in-document commands come before the built-in catalogue so that a custom
 * command is easy to reach. An exact match is always moved to the front and a
 * literal fallback is appended when no known command equals the typed name.
 */
export function getCommandCandidates(
	prefix: string,
	extraCommands: readonly string[],
	documentText: string,
): string[] {
	const configured = extraCommands
		.map(normalizeCommandName)
		.filter((name): name is string => name !== null);
	const discovered = extractDocumentCommands(documentText);

	const ordered: string[] = [];
	const seen = new Set<string>();
	for (const name of [...configured, ...discovered, ...BUILT_IN_COMMANDS]) {
		if (!seen.has(name)) {
			seen.add(name);
			ordered.push(name);
		}
	}

	const matching = ordered.filter((name) => name.startsWith(prefix));
	const exact = matching.find((name) => name === prefix);
	if (exact !== undefined) {
		matching.splice(matching.indexOf(exact), 1);
		matching.unshift(exact);
	}

	const result = matching.slice(0, MAX_COMMAND_CANDIDATES);
	if (!seen.has(prefix) && result.length < MAX_COMMAND_CANDIDATES) {
		result.push(prefix);
	}
	return result;
}
