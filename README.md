# LaTeX 中文输入适配

在中文输入法下更顺手地输入 LaTeX。用中文标点近似输入反斜杠和美元符号，VS Code 原生行内补全会直接显示最终的 LaTeX，按 `Tab` 接受即可。

需要 VS Code 1.125.0 或更高版本。默认只对语言 ID 为 `latex` 的文档生效（VS Code 自带的 `.tex` 文件即使用该 ID）。

## 使用

| 输入 | 行内建议（按 `Tab` 后写入正文） |
| --- | --- |
| `、sect` | `\section`（示例；会按前缀匹配命令） |
| `、`（行首，或前面是空白 / ASCII 字符时） | `\`（连续输入如 `、 、` 会按别名数量补相应数量的反斜杠） |
| `、％`、`、＆`、`、＃`、`、＿`、`、｛`、`、｝` 等 | `\%`、`\&`、`\#`、`\_`、`\{`、`\}` 等转义 |
| `￥￥` | `$$`，光标停在两个美元符号中间 |
| `￥￥￥￥` | `$$$$`，光标停在中间 |
| 数学环境 `$…$` 内的 `￥` | 闭合的 `$` |
| 数学环境 `$$…$$` 内的 `￥￥` | 闭合的 `$$` |

- 补全出现后按 `Tab` 接受，按 `Esc` 关闭。
- 不按 `Tab` 时不会修改正文。
- 接受后按一次撤销（`Ctrl+Z` / `Cmd+Z`）即可恢复原始中文触发文本。
- 为避免干扰中文正文输入，单独的 `、` 如果紧跟在中文字符后面，不会弹出反斜杠建议；单独的 `￥` 在数学环境之外也不会被当作数学定界符。

命令候选来自常用的 LaTeX 命令、当前文档中 `\newcommand` / `\def` 等形式的定义，以及设置 `latexChineseTyping.extraCommands` 中的额外命令。

## 设置

| 设置 | 默认值 | 说明 |
| --- | --- | --- |
| `latexChineseTyping.enabled` | `true` | 关闭后不提供建议，也不修改正文。 |
| `latexChineseTyping.languageIds` | `["latex"]` | 允许提供建议的 VS Code 语言 ID，例如加入 `tex`、`markdown`。 |
| `latexChineseTyping.backslashAliases` | `["、"]` | 代表一个反斜杠的单个字符列表。修改后原别名不再生效。 |
| `latexChineseTyping.dollarAliases` | `["￥"]` | 代表一个美元符号的单个字符列表。不建议改用半角 `$`，以免和数学环境判断冲突。 |
| `latexChineseTyping.extraCommands` | `[]` | 额外命令名，可带或不带反斜杠，例如 `["myTheorem", "vecnorm"]`；它们会排在已知命令之前。 |
| `latexChineseTyping.extraPunctuationAliases` | `{}` | 可选的单个中文标点到任意文本的映射，例如 `{"，": ","}`。默认关闭；与别名重合的键会被忽略。 |

## 开发与测试

```powershell
npm install
npm run compile
npm run lint
npm test
```

`npm test` 会先编译并运行 ESLint，然后由 `@vscode/test-cli` 启动一个扩展开发宿主运行 `src/test` 下的单元测试和集成测试（首次运行可能需要下载测试用的 VS Code）。

也可以在 VS Code 中打开本目录后按 `F5`，在新窗口中新建 LaTeX 文档并输入触发文本手动验证。

### 实现说明

VS Code 在过滤行内补全时要求建议文本延续已输入内容，并且扩展宿主不会把 `InlineCompletionItem.filterText` 传给渲染进程。因此每个建议的替换范围都是光标处的空范围，`insertText` 是完整的目标 LaTeX，所以补全预览显示的就是最终文本。接受建议时，VS Code 先插入目标文本，再调用扩展的内部命令 `latexChineseTyping.applyCompletion`；该命令会核对文档、版本、触发文本和光标位置，删除原来的中文触发文本，并把光标放到正确位置（例如数学定界符中间）。

### 已知限制

- 补全的接受与清理依赖 VS Code 1.125 的行内补全行为，目前针对 VS Code 1.125.1 的自动化扩展宿主测试通过；其他版本如出现只追加不替换的行为，请先升级或反馈版本信息。
- 仅支持单行输入；补全不会跨换行匹配，也不会自动把中文正文中的标点替换为英文标点，除非显式配置 `extraPunctuationAliases`。
