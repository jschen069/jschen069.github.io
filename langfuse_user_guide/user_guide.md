# Langfuse 新手完全使用指南（从 `harborstack` 导入到轨迹排查）

> 最后更新：`2026-12-31`（同目录提供离线交互版 [user_guide.html](user_guide.html)，后续更新以 HTML 版为主）

本指南面向首次使用 Langfuse 查看 Agent 评测轨迹的同学，覆盖**导入目录 → 打开页面 → 逐项点击查看 → 高频故障定位 → 常见问题**的全流程。

---

## 整体使用地图

```mermaid
flowchart LR
    A["Harbor 产出目录 (整批 Job / 单个 Trial)"] --> B["WSL 执行 harborstack display"]
    B --> C["生成 report.json 并上报到本地 Langfuse"]
    C --> D["Sessions (按任务查全过程)"]
    C --> E["Tracing (批量筛异常/慢任务)"]
    D --> F["Trace 详情页 (Timeline 甘特图)"]
    E --> F
    F --> G["右侧 4 栏: Preview / Metadata / Scores / Log View"]
```

---

## 第一步：用 `harborstack` 导入目录

### 1.1 先转换路径（Windows → WSL）
规则非常简单：
* 盘符 `C:\` 改为 `/mnt/c/`
* 所有反斜杠 `\` 改为 `/`
* 路径含中文或空格时用**单引号 `'...'`** 包裹
* 如果是 `.tar` / `.tar.gz` 压缩包，先解压成普通文件夹

示例：
* Windows：`C:\jiuwenswarm\result\multi-source-data-merger__4CF5WYc.tar\multi-source-data-merger__4CF5WYc`
* WSL：`'/mnt/c/jiuwenswarm/result/multi-source-data-merger__4CF5WYc.tar/multi-source-data-merger__4CF5WYc'`

### 1.2 进入 WSL 检查 Langfuse 是否在线
在 PowerShell 中输入 `wsl` 进入 WSL，然后执行（`env -u ...` 用于临时清掉代理变量，避免访问本机 `127.0.0.1:3000` 被拦截）：

```bash
cd ~/harborstack
env -u http_proxy -u https_proxy -u HTTP_PROXY -u HTTPS_PROXY NO_PROXY=127.0.0.1,localhost \
  curl -sf http://127.0.0.1:3000/api/public/health
```

看到 `{"status":"OK",...}` 即可继续下一步。

### 1.3 执行导入命令（整批目录 / 单个目录通用）
`harborstack display` 会自动识别目录结构：

```bash
cd ~/harborstack

# 方式 A：导入整批 Job 目录（自动扫描并导入下面所有子用例）
env -u http_proxy -u https_proxy -u HTTP_PROXY -u HTTPS_PROXY NO_PROXY=127.0.0.1,localhost \
  .venv/bin/harborstack display '/mnt/c/jiuwenswarm/result/tb21-jiuwenswarm-volcano-16cases-run1.tar/tb21-jiuwenswarm-volcano-16cases-run1'

# 方式 B：只导入单个 Trial 用例目录
env -u http_proxy -u https_proxy -u HTTP_PROXY -u HTTPS_PROXY NO_PROXY=127.0.0.1,localhost \
  .venv/bin/harborstack display '/mnt/c/jiuwenswarm/result/multi-source-data-merger__4CF5WYc.tar/multi-source-data-merger__4CF5WYc'
```

常用可选参数：
* **先预演不上传**（看目录能否识别、会导几条）：加 `--dry-run`
* **只导成功或失败用例**：加 `--filter success` 或 `--filter failure`

### 1.4 看懂终端输出标签
| 标签 | 含义 | 需要处理吗？ |
|---|---|---|
| `[ok  ]` | 成功导入该条轨迹（后面附带 `events` / `gen` / `span` 数量和总耗时 `root=...s`） | 不用 |
| `[WARN]` | 该用例运行期间有异常，**已正常导入**并在 Langfuse 中标红 `ERROR` | 可去 Langfuse 排查原因 |
| `[skip]` | Langfuse 中已存在同 ID 轨迹，自动幂等跳过，不会重复写入 | 不用 |
| `[miss]` | 目录既没有 `agent/trajectory.json`，也没有 `result.json` 的 `exception_info` | 检查原始运行目录 |
| `[ok  ] settle ...` | 已确认最后一条 Trace 在 Langfuse 中可查询，直接刷新浏览器即可 | 不用 |

每次导入完成后，目标目录内会生成一个 `report.json`，记录所有用例的 `trace_id`、耗时、异常摘要以及 `scores` 回填 HTTP 状态。

---

## 第二步：打开并登录 Langfuse（2 个必看避坑点）

> [!IMPORTANT]
> **一定要把终端打印的链接前半段替换成 `http://localhost:3000/project/terminal-bench-project/`：**
> 1. **`127.0.0.1:3000` 和 `localhost:3000` 的 Cookie 不互通**，用错域名会导致重新弹出登录页。
> 2. 终端打印的路径默认带 `harborstack-project`（硬编码在 `../harborstack/src/harborstack/deploy/render.py` 第 26 行），当前本机实际运行的项目 ID 是 **`terminal-bench-project`**。

常用直达入口：
* **Sessions（推荐新手首选）**：http://localhost:3000/project/terminal-bench-project/sessions
* **Tracing（Traces 列表）**：http://localhost:3000/project/terminal-bench-project/traces
* 如需登录，请自己使用自己本地账号和密码请直接打开。

---

## 第三步：Langfuse 页面怎么点、分别看什么

### 3.1 `Sessions` 页面（按单次任务看全过程）
进入左侧导航栏的 **`Sessions`**：
1. **怎么找任务**：在顶部搜索框输入任务名或 Trial ID（常见格式）：
   * `jiuwenswarm` 正常轨迹：`<task>__<id>__agent`（如 `multi-source-data-merger__4CF5WYc__agent`）
   * `dsh-minimal` 正常轨迹：`<task>__<id>__env`（如 `multi-source-data-merger__Vq6LUUu__env`）
   * **无轨迹兜底异常用例**：直接就是 `<trial_dir>`（如 `financial-document-processor__eAQ8bHY`，**不带** `run_id:` 前缀）
2. **点进 Session 后能看到什么**：
   * 列表展示属于该 Session 的全部 Trace（如果同一个用例用不同参数或不同版本 `harborstack` 导过两次，可以在这里上下对照对比）。
   * 点击任意一条 Trace 卡片，或切换到顶部的 **`Timeline`** 视图，即可展开完整调用树。

### 3.2 `Tracing` 页面（批量筛选异常 / 慢任务）
进入左侧导航栏的 **`Tracing`**，适合刚导完一批用例（如 16 个 case）后做全局体检：

![Tracing 列表页图例标注](guide_images/01_traces_list.png)

> **图例说明（对应图中 ①～④）**
> * **① 左侧导航栏**：切换 **`Tracing`**（单条 Trace 列表）与 **`Sessions`**（按任务聚合）。
> * **② 筛选区 `Filters`**：默认 `Is Root Obs = True` 只看顶层 Trial；可继续按 `Name`、`Status`（`Level`）、`Numeric Scores`（如 `reward`）筛选。
> * **③ 根 Span 名称列（`Name`）**：直接显示 `trial [llm X% | tool.* Y% | overhead Z%]` 耗时占比摘要，不用点进去就能先判断瓶颈在哪。
> * **④ 列定制按钮（`Columns`）**：点击可开关表格列（例如显示 `Status`、`Scores`、`Latency`、`Trace Tags` 等列；表格较宽时可向右横向滚动）。

* **表格核心列怎么读**：
  * **`Name`**：根 Span 标题。
    * 正常有耗时轨迹：`trial [llm 64.9% | tool.bash 18.2% | interrupt.bash 10.1% | overhead 6.8%]`——**不用点进去就能一眼看清时间花在哪**。
    * 无轨迹兜底异常：`trial [no trajectory · RuntimeError]`——表示连 `trajectory.json` 都没产出就挂了。
  * **`Latency`**：整条轨迹的挂钟总时长（如 `25.96s`、`21m59s`）。
  * **`Status`（旧版 UI 名 `Level`）**：出现红色 **`ERROR`** 徽章表示 `result.json` 中存在 `exception_info`。
  * **`Scores`**：快速查看 `reward`（`1` 通过 / `0` 失败）和各项 `time_pct.*` 占比。
  * **`Trace Tags`**：自动带上 `harbor`、Agent 名（如 `jiuwenswarm` / `dsh-minimal`）、模型名。
* **核心筛选项与隐藏列操作图例**：

![Tracing 筛选器与列开关操作图例](guide_images/05_filters_and_columns_guide.png)

> **图例说明（对应图中 ①～⑤）**
> * **① `isRootObservation:true`（`Is Root Obs = True`）**：只展示顶层 `trial` 根 Span，隐藏其下成百上千条 `llm` / `tool.*` 子节点，避免列表刷屏。
> * **② `Metadata` 筛选（按批次隔离）**：展开后填入 `job_name = <目录名>`（例如 `deepswe-dsh-minimal-volcano-113cases-run2`）或 `run_id`，即可把同一次评测从历史记录中单独筛出。
> * **③ `Status` 筛选（旧版叫 `Level`）**：取消勾选 `DEFAULT`，只留 **`ERROR`**，一键筛出所有 Trial 级超时/崩溃/安装失败用例。
> * **④ `Numeric Scores` 筛选**：点击 **`+ Add condition`**，选择 `reward` `=` `0` 即可找出“没报错但没做对”的用例；也可以按 `time_pct.llm` / `time_pct.tool.bash` 筛慢任务。
> * **⑤ `Columns` 列开关（如 `16/80`）**：`Scores`、`Trace Tags`、`Status` 等列默认可能未勾选或被滚动隐藏，点此按钮勾选即可在表格中显示。

| 筛选项 / 列名 | 含义 | 推荐用法 |
|---|---|---|
| `Is Root Obs = True` | 仅显示每个 Trial 的顶层根行 | 浏览整批评测时保持开启 |
| `Name` | 根 Span 耗时占比摘要或无轨迹异常标题 | 一眼锁定慢任务与无轨迹失败用例 |
| `Status` / `Level` | Trial 级运行状态（`DEFAULT` / `ERROR`） | 筛 **`ERROR`** 找超时/崩溃用例 |
| `Numeric Scores` | 数值型得分（`reward`、`time_pct.*`） | 筛 **`reward = 0`** 找业务判分失败用例 |
| `Metadata` | 附加字段（`job_name`、`run_id`、`agent_version` 等） | 筛 **`job_name`** 隔离某次整批实验 |

* **推荐筛选组合**：
  * **只看报错/超时用例**：`Status`（`Level`）`=` `ERROR`
  * **只看没做对的任务**：`Numeric Scores (reward)` `=` `0`
  * **只看某次评测批次**：`Metadata (job_name)` `=` `<Job 目录名>`
  * **按 Agent 或模型横向对比**：`Trace Tags` 包含 `jiuwenswarm` 或 `dsh-minimal`

---

### 3.3 单条 Trace 详情页（最核心的分析界面）

点开任意一条 Trace 后，界面分为**顶部视图切换**、**左侧调用树/甘特图**、**右侧 4 个详情标签页**。

#### A. 顶部视图切换（右上 / 工具栏）
* `Tree`：传统树形层级列表（适合快速扫节点数量和层级）
* **`Timeline`（强烈推荐默认使用）**：按真实时间轴画出的甘特图，哪一段慢、哪一段有空白间隙一目了然
* `Graph`：调用拓扑图

#### B. 左侧 `Timeline` 节点图例

![Langfuse Timeline 甘特图与右侧面板视觉图例](guide_images/timeline_legend.png)

| 节点名称 / 颜色 | 类型 | 含义 |
|---|---|---|
| `trial [...]`（最顶层） | Root Span | 整次 Trial 的总包裹区间，标题直接汇总各角色时间占比 |
| `llm`（紫色） | Generation | 单轮 LLM 模型调用，标题旁显示总耗时、**`ttft`**（首包时间）、Token 数、模型名 |
| `reasoning`（蓝色子条） | Span | 模型思考（Chain-of-Thought）子阶段（需轨迹包含思考起止时间戳才会画出） |
| `interrupt.<tool>`（蓝色子条） | Span | 权限审批中断等待时间（如 `interrupt.bash`），属于从 LLM 结束到审批恢复的跨 Trace 等待 |
| `tool.<name>`（蓝色子条） | Span | 真实工具执行时间（如 `tool.bash`、`tool.read_file`、`tool.write_file`） |
| **条与条之间的空白缝隙** | `overhead` | 未被 LLM / 工具 / 审批覆盖的空白时间（如容器启动、审批恢复后规则重检、框架回调阻塞） |

#### C. 右侧 4 个标签页分别看什么

![Trace 详情页：Timeline 与根 Span Scores 图例标注](guide_images/03_trace_root_scores.png)

> **图例说明（以 `multi-source-data-merger__4CF5WYc` 为例，对应图中 ①～④）**
> * **① 顶层根 Span（`trial [...]`）**：整条轨迹的蓝色包裹横条（总时长 `25.96s`）；点击它可在右侧查看全局指标。
> * **② 视图切换器**：在 `Tree` / **`Timeline`** / `Graph` 之间切换（图中高亮 `Timeline`，可直观看到中间长达 `8.35s` 的空白 `overhead` 缝隙）。
> * **③ `Scores` 选项卡**：切换到全部判分与耗时占比明细。
> * **④ 分数与 `Comment` 明细表**：展示 `reward`（`1.00`）与各 `time_pct.*` 占比数值，最右侧 `Comment` 列出每类耗时的精确起止时间段（如 `+0.89s~+1.73s (0.84s)`）。

![LLM 节点：Metadata 流式分相图例标注](guide_images/02_timeline_llm_metadata.png)

> **图例说明（点开任意紫色 `llm` 节点，对应图中 ①～④）**
> * **① 视图切换**：保持在 `Timeline` 可同时对照左侧条形长度与右侧元数据。
> * **② 左侧甘特图色块**：紫色为 `llm` 生成耗时，缩进在其下的蓝色条依次为 `reasoning` / `interrupt.*` / `tool.*`。
> * **③ 模型摘要条**：顶部一行直读本轮总耗时、**`ttft`**（首包等待）、Token 总数与模型名称。
> * **④ `Metadata → attributes.atif.llm_stream.phases`**：逐段拆解 `reasoning-delta`、`text-delta`、`tool-call-delta` 的起止时间、毫秒耗时与帧序号区间（下方紧接 `attributes.atif.reasoning` 思考原文）。

##### 1. **`Preview`（输入、输出、报错正文）**
* 点 **`trial`** 根 Span：看整个任务的初始 Prompt（`Input`）、Agent 最终回复（`Output`）；若带异常，顶部会显示**红色 `Status Message`**（如 `RuntimeError: Command timed out after 1200 seconds`），无轨迹兜底用例的 `Output` 还会直接展示完整 `Traceback`。
* 点 **`llm`**：看近似还原的本轮输入上下文（`Input`）与助手正文输出（`Output`）。
* 点 **`tool.<name>`**：看工具入参（`Input`，如 `bash` 的 `command`、`read_file` 的 `file_path`）与工具返回结果（`Output`，如标准输出、退出码、报错）。
* 点 **`interrupt.<tool>`**：看触发审批的问题/命令（`Input`）以及审批回执（`Output`，含 `approved`、`auto_confirm`、`feedback`）。

##### 2. **`Metadata`（排查核心数据全在这里）**

![Root Span Metadata 新字段图例标注](guide_images/06_root_metadata_new_fields.png)

> **图例说明（以新版 `dsh-minimal` 用例 `multi-source-data-merger__5MsA22B` 为例，对应图中 ①～④）**
> * **① 左侧 `Timeline`**：新版 `dsh-minimal` 已能完整画出紫色 `llm`、蓝色 `reasoning` 子条与 `tool.bash`。
> * **② `timing_summary`**：可读的逐类耗时占比、调用次数及每段精确起止偏移。
> * **③ 全局步数与 Token 水位**：`total_steps`、`total_cached_tokens`、`total_completion_tokens`、`total_prompt_tokens`（累计消耗），以及 **`peak_context_tokens`**（单轮最大 `prompt_tokens` 峰值，用来判断是否逼近上下文窗口上限）。
> * **④ 新增诊断元数据**：`llm_retry_count`（正常为 `0`）、`finish_reason`（如 `completed`）、`agent_version`（Agent/SDK 版本，如 `deepseek-harness-sdk` 的 `0.3.0rc2`）。

![新版 dsh-minimal 思考条与工具报错 Metadata 图例标注](guide_images/07_dsh_llm_and_tool_error.png)

> **图例说明（以 `chess-best-move__KWYvCLC` 的 `tool.read_image` 报错为例，对应图中 ①～④）**
> * **① 首轮 `llm` + `reasoning` 子条（`83ms`）**：新版 `dsh-minimal` 可直接在 Timeline 中查看每轮思考耗时。
> * **② 选中的报错工具 `tool.read_image`（`15ms`）**：单步工具失败**不会**把整条 Trace 标红（`Status` 仍为 `DEFAULT`）。
> * **③ `attributes.atif.tool_error`**：独立展示结构化错误对象（如 `ImageInputError` / `MODEL_DOES_NOT_SUPPORT_IMAGES`）。
> * **④ `attributes.atif.tool_is_error`**：布尔标记 `true`；且并行工具中即使某个调用输出为空，也**不会再串入兄弟工具的输出**。

* 点 **`trial`** 根 Span：
  * **`timing_summary`**：多行可读文本，列出每一类耗时占比、总秒数、调用次数以及**精确到秒的时间段**（例如 `+3.61s~+4.61s (1.00s)`）。
  * **`timing_breakdown`**：同上信息的结构化 JSON（含 `by_role`、`categories`、`sub_categories`、`segments`）。
  * **`total_prompt_tokens` / `total_completion_tokens` / `total_cached_tokens` / `total_steps`**：全局累计 Token 与步数汇总。
  * **`peak_context_tokens`**：单次 LLM 调用中 `prompt_tokens` 的**最大值**（区别于累计的 `total_prompt_tokens`）。
  * **`agent_version`**：Agent 或其底层 SDK 版本（如 `dsh-minimal` 下为 `deepseek-harness-sdk` 版本 `0.3.0rc2`）。
  * **`finish_reason`**：运行结束原因（`completed` / `error` / `max-tokens`；运行中途快照未结束时为空）。
  * **`llm_retry_count`**：整个任务期间的 LLM 重试次数（无重试时保留整数 `0`）。
  * **`lifecycle_phases`**（无轨迹兜底用例独有）：`environment_setup`、`agent_setup` 等阶段各自的精确起止时间。
  * **`attributes.error.type` / `attributes.atif.error_source`**：异常类型及来源（`harbor_result`，代表 Trial 级异常而非单次 API 故障）。
* 点 **`llm`** 节点：
  * **`attributes.atif.reasoning_effort`**：模型思考档位（如 `max` / `high`）。
  * **`attributes.atif.llm_stream`**：流式分相明细，含 `ttft_ms`（首包耗时，已修正为首个有效内容块起点）、`frame_count`、`stream_duration_ms`，以及 `phases` 数组（按顺序记录 `reasoning-delta`、`text-delta`、`tool-call-delta` 各自耗时和帧序号区间）。
  * **`attributes.atif.reasoning`**：模型本轮完整的思考文本（即使 Timeline 没画 `reasoning` 子条，只要轨迹里有 `reasoning_content`，这里也能读到原文）。
  * **`attributes.atif.timing_source`**：耗时来源标注（例如 `measured:step.extra.llm_start_end` 表示来自实测时间戳）。
* 点 **`tool.<name>`** 节点：
  * **`attributes.atif.tool_is_error` / `attributes.atif.tool_error`**：记录单次工具调用失败标记与结构化错误对象（不污染 `Preview → Output`，也不把整条 Trace 标为 `ERROR`）。
  * 同一步包含多个并行工具调用时，某工具若返回空输出，Langfuse 中也会如实保持空串，**不会再误显示同一步兄弟工具的输出**。

##### 3. **`Scores`（判分与耗时占比明细）**
* **`reward`**：任务最终得分（`1` 通过，`0` 失败）。
* **`time_pct.llm` / `time_pct.tool` / `time_pct.interrupt` / `time_pct.overhead`**：四大角色占总时长的百分比。
* **`time_pct.tool.<name>` / `time_pct.interrupt.<name>`**：细分到具体工具和中断的占比。
* **`time_pct.reasoning`**：思考占总时长百分比（其 `Comment` 里同时标注了**占 `llm` 的百分比**）。
* 每条 `time_pct.*` 的 **`Comment`** 列都附带了精确起止时间段列表（如 `19.90s / 31.26s (5段): +1.00s~+3.20s ...`）。

##### 4. **`Log View`**
按时间先后顺序把 Trace 内的所有 Span 与根事件（如 `phase.agent_setup.started_at`、`exception.occurred`）平铺成日志列表，适合精确对齐某个时刻发生了什么。

---

### 3.4 批次维度横向对比
在 `Tracing` 或 `Scores` 页面中：
* 同一次 Job 导入的所有 Trial 会共享同一个 **`langfuse.experiment.id`**（等于 Job 目录名，如 `tb21-jiuwenswarm-volcano-16cases-run1`）。
* 配合 **`time_pct.llm`**、**`time_pct.tool.bash`**、**`time_pct.overhead`** 等 NUMERIC 分数，可以快速横向找出整批评测里“谁最慢、谁都在等工具、谁都在等模型”。

---

## 第四步：3 个高频实战排查场景（30 秒定位）

### 场景 1：任务失败 / 超时了，怎么查原因？
1. 先分清 4 类极易混淆的“报错/失败”概念：

| 状态 / 标记 | 真实含义 | 在哪筛选 / 查看 |
|---|---|---|
| **`Status`（`Level`）`= ERROR`** | **Trial 级运行异常**（安装失败、Agent/Verifier 超时、崩溃） | `Filters → Status → ERROR` |
| **`reward = 0`** | Agent 正常跑完无运行时异常，但 **Verifier 测试未通过**（例如 `deepswe` 批次中 `ERROR=0` 但 `reward=0` 有 8 条） | `Filters → Numeric Scores → reward = 0` |
| **`Status = ERROR` 且 `reward = 1`** | 运行中途或收尾阶段触发异常，但超时/异常前已生成正确产物，Verifier 仍判通过 | 同时看 `Preview → Status Message` 与 `Scores → reward` |
| **`atif.tool_is_error = True`** | **单步工具调用失败**（如 `tool.read_image` 不支持图片输入），Agent 可自行恢复，**不会**把整条 Trace 标红 | 点开对应 `tool.*` → `Metadata` |

2. 打开 `Tracing` 页面，按 **`Status = ERROR`**（看运行异常）或 **`Numeric Scores: reward = 0`**（看做错的任务）过滤。
3. **情况 A — 有轨迹（名称是 `trial [llm ...]`）**：点开后先看顶部红色 `Status Message`，再切到 `Timeline` 拉到最右边，点开最后一个红色 `llm` 节点和它之前的 `tool.*` 节点，即可看到超时前卡在哪条命令或哪次模型请求上。
4. **情况 B — 无轨迹（名称是 `trial [no trajectory · RuntimeError]`）**：说明还没进入任务执行就崩了。点开根 Span → 在 **`Preview → Output`** 里直接看 `Traceback` 定位代码行 → 在 **`Metadata → lifecycle_phases`** 或 **`Log View`** 里看是 `environment_setup` 还是 `agent_setup` 阶段超时（例如 `financial-document-processor__eAQ8bHY` 的 `21m59s` 全部耗在 `agent_setup` 安装阶段）。

![无轨迹异常兜底 Trace 图例标注](guide_images/04_trace_error_fallback.png)

> **图例说明（以 `financial-document-processor__eAQ8bHY` 为例，对应图中 ①～④）**
> * **① 无轨迹兜底标题**：`trial [no trajectory · RuntimeError]` 并附带红色 `Error` 徽章，表示本用例无 `trajectory.json` 但已从 `result.json` 自动兜底上报。
> * **② 红色 `Error` 状态消息栏**：直接展示异常摘要（`RuntimeError: Command timed out after 1200 seconds`）。
> * **③ 挂钟总耗时 `21m 59s`**：取自 `result.json` 的 `started_at` → `finished_at`（具体各阶段占比可切到 `Metadata → lifecycle_phases` 查看）。
> * **④ `Preview → Output` 完整堆栈**：自动拼接原始 `exception_traceback`（保留末尾 4000 字符），可直接定位超时代码行。

### 场景 2：任务跑得特别慢，瓶颈到底在哪？
1. 先看根 Span 标题 **`trial [llm X% | tool.* Y% | interrupt.* Z% | overhead W%]`**，直接锁定占比最大的一项。
2. 点开根 Span → **`Metadata → timing_summary`**（或 **`Scores`** 里的 `Comment`），记下耗时最长那一段的相对时间偏移（比如 `+2.20s~+8.19s`）。
3. 切回 **`Timeline`**，对着顶部时间标尺找到这段位置：
   * 如果紫色 `llm` 很长：点开它看 `Metadata → atif.llm_stream` 确认是 `ttft` 慢、`reasoning-delta` 长还是 `text-delta` 长。
   * 如果蓝色 `tool.bash` 很长：点开看是不是跑了重计算命令或死循环。
   * 如果是**空白间隙（`overhead`）**很长：对比间隙左右两个节点的 `Output` 和 `Input`，通常能直接定位启动耗时、审批后规则检查或框架阻塞。

### 场景 3：为什么点开 `llm` 节点看不到 `reasoning` 子条，或者 `Output` 是空的？
对照下表即可秒判原因（**不是数据丢了**）：

| 现象 | 常见原因 | 去哪里看原文 |
|---|---|---|
| `jiuwenswarm` 某几轮没有 `reasoning` 子条 | 模型启用了自适应思考，这几轮本身没产出思考帧 | 本轮确实无思考，正常现象 |
| **新版 `dsh-minimal`（`semantics = explicit`）** | 已完整支持 `reasoning` 子条、`time_pct.reasoning`、`llm_stream.phases` 与修正后的 `ttft_ms`（如 `iA3T6Dp`、`10cases-run5`、`deepswe`）；若某轮无 `reasoning` 子条，说明本轮未产出思考块 | Timeline 直接可见，也可在 `Metadata → attributes.atif.llm_stream` / `reasoning` 查看 |
| **旧版或未落盘显式时间的 `dsh-minimal`（`semantics = start`）** | 旧 runner 未采集 `data.stream` 分相与显式起止时间，自动降级为推断窗口 | 点开 `llm` → **`Metadata → attributes.atif.reasoning`** 可看完整思考文本 |
| 某轮 `llm` 的 `Preview → Output` 为空 | 模型在这一轮只输出了思考+工具调用，**没写自然语言正文**（`step.message == ""`） | 工具命令和返回结果在它的子节点 **`tool.*`** 的 `Input` / `Output` 里 |

---

## 第五步：新手常见问题 FAQ

**Q1：同一个目录不小心重复执行了导入命令，数据会变两份吗？**  
不会。`harborstack` 会根据 `run_id`、`task_id` 和目录名算出固定 `trace_id`，检测到已存在就会打印 `[skip]` 直接跳过。

**Q2：我想删掉某条旧 Trace 重新导一遍，怎么操作？**  
在 Langfuse 页面打开该 Trace 并执行删除，**等待 3～5 秒**（Langfuse 底层 ClickHouse 是异步删除），然后再重新执行 `harborstack display` 即可。否则新写入的 Trace 可能被还没执行完的删除任务一并清掉。

**Q3：导入整批 16 个用例时，终端最后显示 `状态 failed`，是不是导入失败了？**  
不是。只要这批里存在带 `[WARN] agent 异常` 的用例，`report.json` 的总状态就会标记为 `failed`。检查前面每行是不是 `[ok  ]` 以及最后是否打印了 `[ok  ] settle ... trace 已可查询`，只要是，所有轨迹都已经成功入库。

**Q4：为什么 `report.json` 里无轨迹异常用例的 `scores` 是空的 `[]`？**  
这是刻意设计的：没有轨迹时无法做角色耗时拆解，跳过 `time_pct.*` 回填可以避免把安装超时误统计成 `overhead = 100.0%`。

**Q5：可以在 `harborstack` 源码改动后不重跑评测，直接看到新的展示效果吗？**  
只要重新执行导入（若已存在则先删旧 Trace 等 3～5 秒），新的展示逻辑（如 `timing_summary`、无轨迹异常兜底、新透传 Metadata 等）就会立即生效。

**Q6：为什么整批导入里有一部分用例没有 `reward` 和 `finish_reason`？**  
通常说明你导入的是**运行中途的快照目录**（这些用例在打包时仍在运行中，尚未产生 `result.json` 与 Verifier 判分）。等整批跑完后，删除旧 Trace 等 3～5 秒再重新导入即可补齐。

**Q7：为什么某条 Trace 的 `Status` 显示红色 `ERROR`，但 `Scores → reward` 却是 `1`？**  
常见于 Agent 在超时或收尾异常前已经写出了正确的最终产物，Verifier 仍照常评测并给出了 `1.0`。两者分别反映“运行过程是否触发异常”与“最终产物是否通过测试”，并不矛盾。
