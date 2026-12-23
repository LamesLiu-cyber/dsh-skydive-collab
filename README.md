# Skydive 桌面协作

为 DeepSeek Harness 加入一套 Skydive 式桌面协作体验：像看着别人操作一样看到 AI 正在操作的窗口，让它边看边做，并在画面上给你画框、圈注、画箭头和写提示。

## 它添加了什么

- **输入框旁的 Skydive 按钮**：点击后把 `/skydive` 启动消息填入输入框，由你检查并补充目标后发送。输入框里已有文字时，会保留为 `/skydive 你的文字`。发送后模型会加载随插件提供的 `skydive` 技能，先确认你的目标和当前权限，再开始操作。
- **`skydive` 技能**：可被 `skill` 工具加载，也可在消息中用 `/skydive` 显式调用。它把任务拆成很短的「观察 → 标注 → 操作 → 验证 → 说明」循环，并要求先加载 `computer-use` 技能、尊重应用授权。
- **`skydive_annotate` 工具**：模型用 `show` 发布最多 6 个方框、椭圆圈注、箭头和文字，用 `clear` 清除；坐标是整张窗口的归一化值 0–1。下一次 `show`、`clear` 或新一轮用户消息会替换旧标注。没有实时预览时工具会失败且不保存标注，不会画到别处。
- **实时预览叠加层**：通过 Application cast 的 `app-cast.overlay` key `skydive-annotations` 显示标注。标注不可点击，不改变焦点，也不授予任何权限。

## 完整搭配

这个本地插件负责体验流程与标注。电脑操作和实时画面来自 DSH 已内置且默认启用的 Computer Use、Application cast 和 Computer Use animations；不需要重复安装。

更接近完整口语协作的体验，可在 Plugins 中安装/开启以下官方实验插件包：

- **Voice input** (`@deepseek-ai/dsh-experimental-voice-input-bundle`)：麦克风按钮把语音转成可编辑的用户消息。有 DeepSeek 账号或 API key 时走 DeepSeek 云端识别；否则可选下载本地 SenseVoice 模型。语音输入是点击录音/停止，不是持续监听。
- **Read aloud** (`@deepseek-ai/dsh-read-aloud-bundle`)：每条完成的模型回复下方出现朗读按钮，通过 DeepSeek 云端语音合成播放；按提交字符计费，需要账号或 API key。不会自动朗读每条回复。

这些官方包改动了 DSH 的已加载模块，安装后需要重启 DSH 才能生效。本插件会在 Plugins 中分别显示自身以及上述官方 bundle。

## 如何开始

1. 确认 Plugins 中 **Computer use**、**Application cast** 和 **Show operation animations** 相关能力已开启。
2. 点击输入框工具行里的 **Skydive** 按钮，检查并补充它填入的启动消息后按回车发送；也可以直接输入 `/skydive 帮我完成……`。
3. 第一次操作某个应用时，Computer Use 会请求你的授权；选择由你决定。应用窗口获得授权并被观察后，桌面应用会浮出它的实时预览。
4. 让 AI 操作时，看预览中的光标与边框动画；让它讲解时，看窗口上的 Skydive 标注。随时发消息改变目标或叫停。

## 安装到另一台电脑

只需要复制本 `skydive-plugin` 文件夹，不需要复制第一台电脑的 `.dsh` Profile、`node_modules` 或缓存。

1. 把分享包解压到一个会长期保留的位置，例如 `D:\Deepseek工作区\skydive-plugin`；之后不要删除或移动它，安装会引用这个目录。
2. 在另一台电脑打开 DeepSeek Harness Desktop → 左侧 **Plugins（插件）** → 右上角 **添加插件** → 选择本地文件夹/目录 → 选中解压后的 `skydive-plugin` 文件夹。
3. 确认 **Skydive 桌面协作** 已启用。如果提示需要重启，完全退出并重新打开 DSH；仅刷新页面不够。
4. 新建会话，输入框工具行里就会出现 **Skydive** 按钮。点击它只会填入启动消息，不会自动发送。
5. 如果还想要语音输入和回复朗读，在另一台电脑的 **Plugins** 中分别启用 **语音输入 / Voice input** 和 **语音朗读 / Read aloud**（官方实验包），然后完全重启 DSH。它们需要该电脑自己的 DeepSeek 账号或 API Key；朗读按字符计费，且两者都是点击式，不是后台常听。

本插件在 DSH **0.3.0-rc.4**（Windows Desktop）上开发并验证。另一台电脑若是不同的 DSH 版本，可先安装试用；若安装或启用失败，保留提示信息便于排查。

## 边界与隐私

- **不是连续视频模型**：Application cast 的本地预览最高约 15 FPS，但这些帧不进入模型上下文。模型只会在调用 CUA 工具请求截图时收到离散图像，并为这些图像付出普通模型 token。此插件不采集、不上传、不保存屏幕内容；标注只存在于内存，不写 Session，也不跨重启保留。
- **预览只在 DSH Desktop 中可见**：标注依附于当前轮次的窗口预览，预览关闭、空闲超时或应用重载后看不到。同一轮次内同一窗口的预览若再次出现，尚未清除的标注可能再次显示，直到下一次 `show`、`clear` 或新一轮用户消息。在只有 Web 页面的环境里，按钮和工具仍在，但没有桌面预览可画。
- **仍受原有权限约束**：不会更改 Computer Use 的应用授权或系统输入设置。当前 Windows 上只有窗口级键盘/鼠标时，对部分 UWP/WinUI 应用的输入会受限；需要更广的操作范围时，应由用户自行在 Computer Use 设置中决定是否允许系统输入。
- **模型速度取决于自身推理与工具往返**：相比真人操作或原生低延迟音视频，仍是逐次模型调用。`/skydive` 技能提供多帧抽样与窗口级变化提醒的用法，但不会把系统变成实时音视频会话。

## 文件

- [index.js](index.js)：Host 侧技能、工具、事件跟踪与 overlay 数据源。
- [client.js](client.js)：输入框按钮、标注渲染与双语字典。
- [icon.svg](icon.svg)：原创图标。
- [locale/en.json](locale/en.json)、[locale/zh.json](locale/zh.json)：Plugins 页面标题与说明。
