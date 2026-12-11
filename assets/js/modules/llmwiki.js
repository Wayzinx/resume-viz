/* LLM-Wiki：给大模型用的业务百科怎么存、怎么提、怎么找、怎么更新和调优 */
(function () {
  'use strict';
  const { h, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, code, legend, table, stage, bars, diagram, player } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }
  const demo = (t) => h('span', { class: 'lw-demo' }, t || '演示数据');
  const xs = (el) => h('div', { class: 'lw-xs lw-tcard' }, el);

  /* ============ 01 顶部五问导航卡 ============ */
  function fiveQuestions() {
    const ITEMS = [
      { id: 'lw-sec-store', no: '02', k: '存', tone: 'violet', q: '知识存成什么样？', a: '一个 Git 仓库里的一堆 Markdown，一页只讲一件事，页头写清别名、状态、来源，再配一张总目录 index.md。' },
      { id: 'lw-sec-extract', no: '03', k: '提取', tone: 'blue', q: '新资料怎么变知识页？', a: '原文留档不改，模型按模板拆成知识点，逐个对号入座：新建页、补到旧页、或标冲突，最后走 MR 人审。' },
      { id: 'lw-sec-find', no: '04', k: '找 · 重点', tone: 'aqua', q: '写用例时怎么找到知识？', a: '先按需求号读需求页，再扫总目录补漏，grep 兜底精确词，整篇读 3 篇左右，每条断言写出处。' },
      { id: 'lw-sec-update', no: '05', k: '更新', tone: 'orange', q: '怎么保持不过期？', a: '变更、经验、准出、失败归因四个触发；冲突按来源权威顺序裁决，旧口径标过期不删。' },
      { id: 'lw-sec-tune', no: '06', k: '调优', tone: 'green', q: '召回不准怎么办？', a: '先用评测集量出漏在哪，再按「库里有没有 → 召回里有没有 → 召回到了用没用」三问定位，对症改。' },
    ];
    return h('div', { class: 'lw-q5' }, ITEMS.map((it) =>
      h('button', {
        type: 'button',
        class: 'lw-q5-card tone-' + it.tone,
        onclick: () => {
          const t = document.getElementById(it.id);
          if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },
      },
      h('div', { class: 'lw-q5-top' }, h('span', { class: 'lw-q5-tag' }, it.no + ' · ' + it.k), h('span', { class: 'lw-q5-go' }, '跳过去 ↓')),
      h('b', { class: 'lw-q5-q' }, it.q),
      h('span', { class: 'lw-q5-a' }, it.a))));
  }

  /* ============ 02(a) 仓库长什么样：可点目录树 ============ */
  function repoExplorer() {
    const FILES = {
      'AGENTS.md': {
        group: 'root', label: 'AGENTS.md', ico: '📋',
        what: '写给大模型的「编写规范」：规定目录怎么分、页面模板长什么样、页头哪些字段必填、什么改动模型可以直接起草、什么必须交给人审。',
        writer: '人来写、人来维护（类似团队的代码规范）',
        reader: '模型「提取新资料」和「起草修订」前必读；平时查找知识一般不读它。',
        kind: 'code',
        content: '# 业务知识库编写规范（示意）\n\n## 1. 目录分工\n- raw/<需求号>/   原始资料，只读不改\n- wiki/调度/      调度与任务状态规则\n- wiki/接口契约/  接口参数、枚举与错误码\n- wiki/口径/      指标与业务术语定义\n- wiki/需求/      需求入口页（只列关联页，不抄规则）\n\n## 2. 硬规矩\n- 一页只讲一件事，页头 front-matter 必填\n- 规则按 R1、R2… 编号，写成能判对错的短句\n- 与现有页冲突时严禁覆盖：保留双方证据标 CONFLICT，提 MR 交人审\n- 合并、改名、删页必须人审 MR；旧口径标 deprecated 不删',
      },
      'index.md': {
        group: 'root', label: 'index.md', ico: '🗂️',
        what: '整本百科的总目录：一页一行，只写「路径 + 一句话摘要 + 常见别名 + 状态」，不放正文，保持极轻。',
        writer: '模型在提取 / 更新时同步起草，人审 MR 合入',
        reader: '写用例的模型每次查找都会扫它，用来补漏（需求页没链到的相关页，全靠扫这一张表发现）。',
        kind: 'indexTable',
        rows: [
          ['wiki/调度/手动运行任务规则.md', '手动运行前置条件、已下线拒绝规则、演练白名单例外与单日上限', '重跑, 跑一下任务, 手动触发', 'active'],
          ['wiki/调度/任务生命周期状态机.md', '草稿/上线/下线状态流转，及下线后定时与补数据停止约束', '任务状态, 上下线, OFFLINE', 'active'],
          ['wiki/接口契约/RunTaskNow.md', '手动运行接口入参 task_id/run_mode/dry_run 与返回码表', '手动运行接口, run_mode', 'active'],
          ['wiki/口径/GMV 口径定义.md', '支付成功订单总金额口径，不含取消单，退款按日终回溯', '成交额, 销售额, GMV', 'active'],
          ['wiki/归档/旧版运行错误码（2025）.md', '已废弃旧错误码 TASK_OFFLINE，保留追溯，现行见手动运行规则', 'TASK_OFFLINE', 'deprecated'],
          ['wiki/需求/REQ-402.md', '演示需求 REQ-402 的知识入口清单', '手动运行改版', 'active'],
        ],
      },
      'log.md': {
        group: 'root', label: 'log.md', ico: '🧾',
        what: '按时间顺序追加的流水账：记录哪天因为哪份资料（或哪条失败归因）改了哪些页、对应哪个 MR。只追加不改旧行。',
        writer: '模型起草变动时自动追加一行，随 MR 合入',
        reader: '人做复盘、查「这条规则什么时候变的」时看；平时写用例一般不读。',
        kind: 'code',
        content: '# 变更流水账（log.md · 只追加 · 示意）\n\n- 2026-10-20 | [准出] REQ-518 → 新增 wiki/口径/GMV 口径定义.md（MR #112）\n- 2026-10-25 | [变更] 调度状态约束 → 更新 wiki/调度/任务生命周期状态机.md（MR #119）\n- 2026-10-28 | [提取] raw/REQ-402/prd-v2.md → 补充 手动运行任务规则.md R3、更新 RunTaskNow.md、标冲突 1 处（MR #124）\n- 2026-10-29 | [失败归因] 用例 TC-02 失败 → 旧版错误码标 deprecated，加回归题 #18（MR #126）',
      },
      'glossary.md': {
        group: 'root', label: 'glossary.md', ico: '🔤',
        what: '术语与别名对照表：把产品口语、页面按钮名、后端接口名、英文缩写桥接在一起。',
        writer: '人和模型共建，每次发现「搜不到同义词」就补一条',
        reader: '模型开始找知识前先查它，把需求里的口语（如「跑一下任务」）扩成标准词和接口名。',
        kind: 'code',
        content: '# 术语与别名表（glossary.md · 示意）\n\n- 重跑 / 跑一下任务 / 页面点「运行」 ↔ 手动运行 ↔ RunTaskNow\n- 成交额 / 销售额 ↔ GMV（见 wiki/口径/GMV 口径定义.md）\n- 已停用 / 下架任务 ↔ 已下线（OFFLINE，见任务生命周期状态机）\n- 白名单试跑 ↔ 紧急演练白名单只读试跑（dry_run = true）',
      },
      'raw/REQ-402/prd-v2.md': {
        group: 'raw', label: 'REQ-402/prd-v2.md', ico: '📦',
        what: '原始需求文档原文。放到 raw/ 目录下只读留档、一个字不改，作为所有知识页可追溯的「原始凭证」。',
        writer: '产品 / 研发产出，原样归档（只读不改）',
        reader: '模型在「提取」阶段通读它；人审冲突或质疑某条规则时，顺着 sources 追回这里核对原话。',
        kind: 'code',
        content: '# [只读原文] REQ-402 手动运行任务改版 PRD v2（节选 · 示意）\n\n1. 在调度列表页点「重跑」，调用 RunTaskNow 接口触发单次运行。\n2. 已下线（OFFLINE）任务禁止手动运行，返回 TASK_STATUS_INVALID。\n3. 例外：带「紧急演练白名单」标签的已下线任务，允许在演练环境只读试跑一次（dry_run=true），返回 DRY_RUN_OK。\n4. 单个任务单日最多手动运行 5 次，超限拒绝。（注：旧方案曾定 3 次）',
      },
      'wiki/调度/任务生命周期状态机.md': {
        group: 'wiki', label: '调度/任务生命周期状态机.md', ico: '📄', status: 'active',
        what: '描述任务从草稿、上线到下线的状态流转及各状态约束的知识页。',
        writer: '模型起草 + 研发/测试人审 MR 合入',
        reader: '用例生成 Agent 扫 index.md 发现「下线状态」相关时，调 read_wiki 整篇读入。',
        kind: 'wiki',
        fm: [
          ['id', 'WIKI-TASK-02'], ['title', '任务生命周期状态机'], ['type', '状态机'], ['module', '调度'],
          ['aliases', '任务状态, 上下线, OFFLINE, 下架任务'], ['requirements', 'REQ-402'],
          ['sources', 'raw/REQ-402/prd-v2.md'], ['status', 'active'], ['updated_at', '2026-10-25'], ['owner', '调度方向 QA'],
        ],
        sections: [
          ['一句话定义', '定义离线调度任务在草稿、上线、下线三种状态之间的切换条件与操作边界。'],
          ['规则', '<b>R1</b>：状态流转顺序为 <code>DRAFT</code>（草稿）→ <code>ONLINE</code>（已上线）→ <code>OFFLINE</code>（已下线）。<br><b>R2</b>：任务进入 <code>OFFLINE</code> 后，定时调度与补数据立即同步停止；如需再次调度，必须重新发布上线，手动运行不会把任务改回上线。'],
          ['边界与异常', '已下线任务若带「紧急演练白名单」标签，仅允许演练环境只读试跑，状态仍保持 <code>OFFLINE</code>。'],
          ['相关页面', 'links'],
        ],
        links: ['wiki/调度/手动运行任务规则.md', 'wiki/接口契约/RunTaskNow.md'],
      },
      'wiki/调度/手动运行任务规则.md': {
        group: 'wiki', label: '调度/手动运行任务规则.md', ico: '📄', status: 'active',
        what: '讲清「手动运行任务」全部业务规则、例外与错误码的核心知识页。',
        writer: '模型提取 PRD 起草 + 测试人审 MR 合入',
        reader: '用例生成 Agent 按 REQ-402 需求页直接定位，调 read_wiki 整篇读入。',
        kind: 'wiki',
        fm: [
          ['id', 'WIKI-TASK-01'], ['title', '手动运行任务规则'], ['type', '规则'], ['module', '调度'],
          ['aliases', '重跑, 跑一下任务, 手动触发, RunTaskNow'], ['requirements', 'REQ-402'],
          ['sources', 'raw/REQ-402/prd-v2.md'], ['status', 'active'], ['updated_at', '2026-10-28'], ['owner', '调度方向 QA'],
        ],
        sections: [
          ['一句话定义', '规定用户在调度页面手动触发一次任务运行时的前置条件、状态拦截与白名单例外。'],
          ['规则', '<b>R1</b>：页面点击「重跑 / 运行」对应后端接口 <code>RunTaskNow</code>，操作人需有项目写权限。<br><b>R2</b>：状态为 <code>OFFLINE</code>（已下线）的任务默认拒绝运行，返回 <code>TASK_STATUS_INVALID</code>。<br><b>R3</b>：若任务带「紧急演练白名单」标签，允许在演练环境传 <code>dry_run=true</code> 只读试跑一次，返回 <code>DRY_RUN_OK</code>。'],
          ['边界与异常', '普通已下线 → <code>TASK_STATUS_INVALID</code>；无写权限 → <code>PERMISSION_DENIED</code>；白名单试跑成功 → <code>DRY_RUN_OK</code>。'],
          ['相关页面', 'links'],
        ],
        links: ['wiki/调度/任务生命周期状态机.md', 'wiki/接口契约/RunTaskNow.md'],
      },
      'wiki/接口契约/RunTaskNow.md': {
        group: 'wiki', label: '接口契约/RunTaskNow.md', ico: '📄', status: 'active',
        what: '记录接口入参字段、枚举含义与返回结构的契约页（具体环境里的真实任务 ID 不抄这里，用时现查）。',
        writer: '研发 + 测试共建，变更时随接口 MR 同步',
        reader: '用例生成 Agent 按需求页或 grep 精确词命中后，调 read_wiki 整篇读入。',
        kind: 'wiki',
        fm: [
          ['id', 'WIKI-API-14'], ['title', 'RunTaskNow 接口契约'], ['type', '契约'], ['module', '接口契约'],
          ['aliases', '手动运行接口, run_mode, dry_run'], ['requirements', 'REQ-402'],
          ['sources', 'raw/REQ-402/prd-v2.md'], ['status', 'active'], ['updated_at', '2026-10-29'], ['owner', '调度研发'],
        ],
        sections: [
          ['一句话定义', '手动触发单次调度任务的后端接口入参与响应契约。'],
          ['规则', '<b>R1</b>：必填 <code>task_id</code>（环境现查真实 ID，禁止硬编）和 <code>run_mode</code>（枚举：<code>once</code> / <code>backfill</code>）。<br><b>R2</b>：可选 <code>dry_run</code>（布尔，默认 <code>false</code>），仅白名单演练试跑传 <code>true</code>。<br><b>R3</b>：成功响应必带 <code>instance_id</code> 与 <code>request_id</code>，用于日志与数据库回读取证。'],
          ['相关页面', 'links'],
        ],
        links: ['wiki/调度/手动运行任务规则.md'],
      },
      'wiki/口径/GMV 口径定义.md': {
        group: 'wiki', label: '口径/GMV 口径定义.md', ico: '📄', status: 'active',
        what: '业务指标口径页，演示英文缩写（GMV）如何靠 aliases 对上中文叫法（成交额 / 销售额）。',
        writer: '数仓 / 业务口径负责人起草，MR 人审合入',
        reader: '涉及指标核对的 Agent 查别名表或扫 index.md 时定位并整篇读入。',
        kind: 'wiki',
        fm: [
          ['id', 'WIKI-METRIC-09'], ['title', 'GMV 口径定义'], ['type', '口径'], ['module', '口径'],
          ['aliases', '成交额, 销售额, GMV'], ['requirements', 'REQ-518'],
          ['sources', 'raw/REQ-518/metric-spec.md'], ['status', 'active'], ['updated_at', '2026-10-20'], ['owner', '数仓口径'],
        ],
        sections: [
          ['一句话定义', '定义平台报表里 GMV 指标的统计范围与退款处理规则。'],
          ['规则', '<b>R1</b>：GMV = 下单且支付成功的订单总金额，不含已取消订单。<br><b>R2</b>：退款单不在实时 GMV 里扣减，按日终回溯口径单独统计。'],
          ['相关页面', 'links'],
        ],
        links: [],
      },
      'wiki/归档/旧版运行错误码（2025）.md': {
        group: 'wiki', label: '归档/旧版运行错误码（2025）.md', ico: '🗄️', status: 'deprecated',
        what: '已经作废的历史口径页。故意不删、保留追溯，靠页头 status: deprecated 挡住检索。',
        writer: '冲突裁决后由负责人标 deprecated 并挪入归档',
        reader: '正常写用例时检索层按 status=active 直接跳过；只有排查历史老工单时人才会翻它。',
        kind: 'wiki',
        fm: [
          ['id', 'WIKI-OLD-03'], ['title', '旧版运行错误码（2025）'], ['type', '规则'], ['module', '归档'],
          ['aliases', 'TASK_OFFLINE'], ['requirements', '历史'],
          ['sources', 'raw/2025-legacy/error-codes.md'], ['status', 'deprecated'], ['updated_at', '2025-11-10'], ['owner', '调度方向 QA'],
        ],
        sections: [
          ['一句话定义', '【已过期】2025 年老版本的手动运行错误码约定，现行规则请看手动运行任务规则页。'],
          ['规则', '<b>旧 R1（已废弃）</b>：已下线任务曾返回 <code>TASK_OFFLINE</code>，现已统一替换为 <code>TASK_STATUS_INVALID</code>。'],
          ['相关页面', 'links'],
        ],
        links: ['wiki/调度/手动运行任务规则.md'],
      },
      'wiki/需求/REQ-402.md': {
        group: 'wiki', label: '需求/REQ-402.md', ico: '📌', status: 'active',
        what: '需求入口页：只列这个需求涉及哪几篇知识页、关联的原始资料在哪，不把规则正文再抄一遍。',
        writer: '模型提取新资料时自动生成或更新，随 MR 合入',
        reader: '用例生成 Agent 第一时间按需求号读它，直接拿到最核心的候选知识页（真实口径：一个需求号约指向 3 篇文档）。',
        kind: 'wiki',
        fm: [
          ['id', 'WIKI-REQ-402'], ['title', 'REQ-402 手动运行改版'], ['type', '需求'], ['module', '需求'],
          ['aliases', 'REQ-402, 手动运行改版'], ['requirements', 'REQ-402'],
          ['sources', 'raw/REQ-402/prd-v2.md'], ['status', 'active'], ['updated_at', '2026-10-28'], ['owner', '调度方向 QA'],
        ],
        sections: [
          ['一句话定义', 'REQ-402 的知识入口索引：把本需求涉及的规则页和接口契约页串在一起，避免规则在多处重复写。'],
          ['关联知识页', 'links'],
        ],
        links: ['wiki/调度/手动运行任务规则.md', 'wiki/接口契约/RunTaskNow.md', 'wiki/调度/任务生命周期状态机.md'],
      },
    };

    const TREE = [
      { dir: '业务知识库/（仓库根目录）', items: ['AGENTS.md', 'index.md', 'log.md', 'glossary.md'] },
      { dir: 'raw/（原始资料 · 只读不改）', items: ['raw/REQ-402/prd-v2.md'] },
      { dir: 'wiki/（知识页 · 真正被查的是这里）', items: [
        'wiki/调度/任务生命周期状态机.md',
        'wiki/调度/手动运行任务规则.md',
        'wiki/接口契约/RunTaskNow.md',
        'wiki/口径/GMV 口径定义.md',
        'wiki/归档/旧版运行错误码（2025）.md',
        'wiki/需求/REQ-402.md',
      ] },
    ];

    let cur = 'wiki/调度/手动运行任务规则.md';
    const treeEl = h('div', { class: 'lw-tree' });
    const detailEl = h('div', { class: 'lw-repo-detail' });

    function paint() {
      treeEl.textContent = '';
      TREE.forEach((g) => {
        treeEl.appendChild(h('div', { class: 'lw-dir' }, '📁 ' + g.dir));
        g.items.forEach((path) => {
          const f = FILES[path];
          treeEl.appendChild(h('button', {
            type: 'button',
            class: 'lw-file' + (cur === path ? ' on' : '') + (f.status === 'deprecated' ? ' dep' : ''),
            onclick: () => { cur = path; paint(); },
          },
          h('span', { class: 'lw-fi' }, f.ico),
          h('span', { class: 'lw-fn' }, f.label),
          f.status === 'deprecated' ? h('span', { class: 'lw-dep-mini' }, 'deprecated') : null));
        });
      });

      const f = FILES[cur];
      detailEl.textContent = '';
      detailEl.append(
        h('div', { class: 'lw-dv-h' },
          h('b', null, f.ico + ' ' + cur),
          f.status === 'deprecated' ? chip('status: deprecated', 'bad') : f.status === 'active' ? chip('status: active', 'good') : chip('仓库支撑文件', 'blue')),
        h('div', { class: 'lw-meta3' },
          h('div', { class: 'lw-m3-i' }, h('small', null, '它是什么'), h('span', null, f.what)),
          h('div', { class: 'lw-m3-i' }, h('small', null, '谁来写'), h('span', null, f.writer)),
          h('div', { class: 'lw-m3-i' }, h('small', null, '查找时谁会读它'), h('span', null, f.reader))));

      if (f.kind === 'indexTable') {
        detailEl.appendChild(h('div', { class: 'lw-xs', style: { marginTop: '10px' } },
          table(['路径', '一句话摘要', '常见别名', '状态'], f.rows.map(([p, sum, al, stv]) => [
            h('code', { class: 'lw-wrap-code' }, p),
            sum,
            h('span', { class: 'small muted' }, al),
            chip(stv, stv === 'deprecated' ? 'bad' : 'good', true),
          ]))));
      } else if (f.kind === 'code') {
        detailEl.appendChild(h('div', { style: { marginTop: '10px' } }, code(f.content)));
      } else {
        const bodyEls = f.sections.map(([t, content]) => {
          if (content === 'links') {
            return h('div', { class: 'lw-doc-sec' },
              h('b', null, '## ' + t),
              f.links.length
                ? h('div', { class: 'row', style: { marginTop: '4px' } }, f.links.map((lk) =>
                  btn('[[' + lk.replace(/^wiki\//, '').replace(/\.md$/, '') + ']]', { sm: true, onClick: () => { cur = lk; paint(); } })))
                : h('span', { class: 'small muted' }, '（本页暂无外链）'));
          }
          return h('div', { class: 'lw-doc-sec' }, h('b', null, '## ' + t), h('div', { html: content }));
        });
        detailEl.append(
          h('div', { class: 'lw-fm', style: { marginTop: '10px' } },
            h('div', { class: 'lw-fm-t' }, '--- front-matter（页头身份证）---'),
            h('dl', { class: 'kv' }, f.fm.map(([k, v]) => [
              h('dt', null, k),
              h('dd', { class: k === 'status' && v === 'deprecated' ? 'lw-bad-txt' : '' }, v),
            ]))),
          h('div', { class: 'lw-doc-body' }, bodyEls));
      }
    }

    const st = stage({
      bar: [h('b', null, '📂 迷你 Git 业务知识库'), h('span', { class: 'small muted' }, '点左侧任意文件，看它的职责和完整内容'), h('span', { class: 'grow' }), demo('示意目录与页面')],
      body: h('div', { class: 'lw-repo-grid' }, treeEl, detailEl),
    });
    paint();
    return st.el;
  }

  /* ============ 02(b) 一篇知识页的解剖（核心交互） ============ */
  function pageAnatomy() {
    const PARTS = [
      {
        id: 'fm-id', grp: '页头 front-matter', tag: '身份与分类', tone: 'blue',
        code: 'id: WIKI-TASK-01\ntitle: 手动运行任务规则\ntype: 规则        # 规则 / 契约 / 口径 / 状态机 / 需求\nmodule: 调度',
        what: '给页面定一个全局唯一编号（id）、规范标题、页面类型和所属模块。',
        whenFind: '模型按模块或类型筛选候选页时（比如只查「接口契约」），一眼就知道这页是不是要找的类型。',
        whenUse: '体检脚本拿 id 查重（2026-11-02 实测曾抓出 5 个重复 ID），防止两个人建出两份撞车的页面。',
      },
      {
        id: 'fm-alias', grp: '页头 front-matter', tag: 'aliases 别名', tone: 'violet',
        code: 'aliases: [重跑, 跑一下任务, 手动触发, RunTaskNow]',
        what: '列出同一件事在口语、页面按钮和代码里的各种叫法。',
        whenFind: '需求里写「重跑」或「跑一下任务」，但页面标题叫「手动运行」——靠 aliases 和 glossary 把两边对上，解决术语鸿沟。',
        whenUse: '生成到接口层时，模型直接知道页面「重跑」对应的后端接口就是 RunTaskNow，不会自己瞎编接口路径。',
      },
      {
        id: 'fm-req', grp: '页头 front-matter', tag: 'requirements 需求号', tone: 'aqua',
        code: 'requirements: [REQ-402, REQ-388]',
        what: '写明这页知识关联哪些需求号。',
        whenFind: '写用例时带着需求号 REQ-402 进来，靠它和需求入口页能最快定位到核心文档（真实口径：一个需求号约指向 3 篇文档）。',
        whenUse: '需求准出或变更复核时，按需求号反查就能知道这次改动牵扯哪几页。',
      },
      {
        id: 'fm-src', grp: '页头 front-matter', tag: 'sources 来源', tone: 'blue',
        code: 'sources:\n  - raw/REQ-402/prd-v2.md#节3\n  - MR #124（2026-10-28 人审合入）',
        what: '记录这页的规则来自哪份只读原文、哪个版本和哪次评审。',
        whenFind: '发现两页说法打架时，看来源就能立刻比出权威等级（实测 / 代码 / 文档 / 聊天）。',
        whenUse: '评审用例或排查争议时，顺着路径直接追回 raw/ 里的原话，不怕「不知道谁瞎写的」。',
      },
      {
        id: 'fm-status', grp: '页头 front-matter', tag: 'status 状态', tone: 'bad',
        code: 'status: active    # active / deprecated / 待确认',
        what: '标明这页现在能不能当现行依据用：现行（active）、已过期（deprecated）、或待人确认。',
        whenFind: '检索层按 status == active 过滤。标了 deprecated 的旧页（比如 2025 老错误码）会被直接跳过，绝不混进现行用例。',
        whenUse: '规则改版时把旧页标 deprecated 而不是直接删，既保住历史追溯，又不误导大模型。',
      },
      {
        id: 'fm-owner', grp: '页头 front-matter', tag: 'updated_at & owner', tone: 'orange',
        code: 'updated_at: 2026-10-28\nowner: 调度方向 QA',
        what: '记录最近一次真正核对过事实的日期，以及这页的维护人。',
        whenFind: '同级来源冲突时「同级取新」，就看 updated_at。',
        whenUse: '保鲜规则写死每 30 天例行复核，且改错字不能刷新取证日期；体检脚本按这个日期抓出逾期条目。',
      },
      {
        id: 'bd-def', grp: '正文固定模板', tag: '## 一句话定义', tone: 'gray',
        code: '## 一句话定义\n规定调度页面「手动运行」单次任务的前置条件、状态拦截与演练白名单例外。',
        what: '用一句大白话概括整页管什么，同时也是同步到 index.md 的摘要源头。',
        whenFind: '模型扫 index.md 或刚打开页面时，读第一句就能确认「找对页没有」。',
        whenUse: '帮写文档的人守住「一页只讲一件事」：如果一句话概括不完，说明这页该拆了。',
      },
      {
        id: 'bd-rules', grp: '正文固定模板', tag: '## 规则（R1、R2…）', tone: 'good',
        code: '## 规则\n- **R1**：点「重跑」调 RunTaskNow，操作人需具项目写权限。\n- **R2**：OFFLINE（已下线）任务默认拒绝，返回 TASK_STATUS_INVALID。\n- **R3**：带「紧急演练白名单」标签的已下线任务，允许演练环境只读试跑一次。',
        what: '整页最值钱的部分：每条规则编号（R1、R2…），写成「给定条件 → 预期结果」这种能直接判对错的句子。',
        whenFind: '格式固定，grep 和模型扫读都能一眼锁定关键约束，不用在长段散文里猜意思。',
        whenUse: '生成的测试用例里会写明「依据：手动运行任务规则 R3」。评审和引用回查时，精确到具体某一条规则！',
      },
      {
        id: 'bd-fields', grp: '正文固定模板', tag: '## 字段与取值 & 边界异常', tone: 'orange',
        code: '## 字段与取值\n| 字段 | 含义 | 取值说明 |\n| run_mode | 运行方式 | once（单次）/ backfill（补数据）|\n| task_id | 任务编号 | ❗不抄静态示例，用只读工具现查 |\n\n## 边界与异常\n- 已下线普通触发 → TASK_STATUS_INVALID\n- 白名单演练试跑 → DRY_RUN_OK',
        what: '用结构化表格把字段枚举、边界条件和错误码摆清楚，把「例外」和「正常规则」放在同一页。',
        whenFind: 'grep 精确搜 run_mode 或 TASK_STATUS_INVALID 时，一下就能命中这一块。',
        whenUse: '模型对结构化表格的遵守率远高于散文；而且整篇读不切块，表头和数据行、规则和例外永远不会拆散。',
      },
      {
        id: 'bd-ex', grp: '正文固定模板', tag: '## 例子', tone: 'blue',
        code: '## 例子\n- ✅ 正例：任务处于 ONLINE 且操作人有写权限 → 成功返回 instance_id。\n- ❌ 反例：任务处于 OFFLINE 且无白名单 → 拦截返回 TASK_STATUS_INVALID。',
        what: '给 1–2 个具体正反例子，把抽象规则落成一眼看懂的场景。',
        whenFind: '模型不确定边界怎么判时，对照例子能快速对齐理解。',
        whenUse: '写用例时可直接照着正反例结构展开等价类和边界值，减少误解。',
      },
      {
        id: 'bd-links', grp: '正文固定模板', tag: '## 相关页面 [[双链]] & 变更记录', tone: 'violet',
        code: '## 相关页面\n- [[调度/任务生命周期状态机]]（看 OFFLINE 怎么来、下线后还影响什么）\n- [[接口契约/RunTaskNow]]（看完整入参与响应结构）\n\n## 来源与变更记录\n- 2026-10-28（MR #124）：按 REQ-402 PRD v2 补充 R3 白名单例外。',
        what: '用 [[双链]] 把关联知识页串起来，并在文末记录每次口径演进。',
        whenFind: '模型读完这页后，可以顺着双链再「走一跳」（比如从规则页跳到状态机页），不用全靠猜文件名。',
        whenUse: '体检单测会检查所有双链是不是真实存在，守住「断链 = 0」。',
      },
    ];

    let idx = 1; // 默认高亮 aliases，一眼吸睛
    const docCol = h('div', { class: 'lw-anat-doc' });
    const infoCol = h('div', { class: 'lw-anat-info' });

    function paint() {
      docCol.textContent = '';
      let lastGrp = '';
      PARTS.forEach((p, i) => {
        if (p.grp !== lastGrp) {
          lastGrp = p.grp;
          docCol.appendChild(h('div', { class: 'lw-anat-sep' }, lastGrp === '页头 front-matter' ? '--- front-matter 页头字段（点任意一块看作用）---' : '--- Markdown 正文固定小标题（点任意一块看作用）---'));
        }
        docCol.appendChild(h('button', {
          type: 'button',
          class: 'lw-anat-blk tone-' + p.tone + (i === idx ? ' on' : ''),
          onclick: () => {
            idx = i; paint();
            if (window.innerWidth <= 860 && infoCol.getBoundingClientRect().top > window.innerHeight - 100) {
              infoCol.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
          },
        },
        h('span', { class: 'lw-anat-tag' }, p.tag),
        h('pre', { class: 'lw-anat-pre' }, p.code)));
      });

      const cur = PARTS[idx];
      infoCol.textContent = '';
      infoCol.append(
        h('div', { class: 'lw-anat-ih' },
          chip(cur.grp, cur.tone),
          h('span', { class: 'mono small muted' }, (idx + 1) + ' / ' + PARTS.length)),
        h('h4', { style: { margin: '8px 0 10px' } }, cur.tag),
        h('div', { class: 'lw-anat-sec' }, h('small', null, '这块是干什么的'), h('p', null, cur.what)),
        h('div', { class: 'lw-anat-sec' }, h('small', null, '🔎 找的时候谁会用到它'), h('p', null, cur.whenFind)),
        h('div', { class: 'lw-anat-sec' }, h('small', null, '✍️ 写用例 / 维护时谁会用到它'), h('p', null, cur.whenUse)),
        h('div', { class: 'row', style: { marginTop: '12px' } },
          btn('← 上一块', { sm: true, onClick: () => { idx = (idx - 1 + PARTS.length) % PARTS.length; paint(); } }),
          btn('下一块 →', { sm: true, kind: 'primary', onClick: () => { idx = (idx + 1) % PARTS.length; paint(); } })));
    }

    const st = stage({
      bar: [h('b', null, '🔬 知识页解剖：wiki/调度/手动运行任务规则.md'), h('span', { class: 'grow' }), demo('示意全文')],
      body: h('div', { class: 'lw-anat-grid' }, docCol, infoCol),
    });
    paint();
    return st.el;
  }

  /* ============ 03(a) 提取分步动画（6 步） ============ */
  function extractAnimation(scope) {
    const d = diagram({ w: 960, h: 476 });
    d.group('gRaw', { x: 14, y: 26, w: 186, h: 222, label: '原始资料与规范', tone: 'blue' });
    d.group('gWiki', { x: 522, y: 26, w: 266, h: 256, label: 'wiki/ 起草改动（一资料改多页）', tone: 'violet' });

    d.node('raw', { x: 92, y: 94, w: 140, h: 56, shape: 'doc', label: 'raw/REQ-402/', sub: 'prd-v2.md（只读）', tone: 'blue' });
    d.node('agents', { x: 92, y: 194, w: 140, h: 56, shape: 'doc', label: 'AGENTS.md', sub: '编写规范与模板', tone: 'gray' });

    d.node('llm', { x: 364, y: 94, w: 168, h: 60, label: '模型拆解知识点', sub: '规则 · 状态 · 接口 · 错误码', icon: '🤖', tone: 'violet' });
    d.node('match', { x: 364, y: 210, w: 168, h: 58, label: '查库对号入座', sub: 'index.md + grep 比对', tone: 'aqua' });

    d.node('pNew', { x: 636, y: 88, w: 204, h: 48, shape: 'doc', label: '新建：演练白名单规则', sub: '独立新主题 → 开新页', tone: 'good' });
    d.node('pAdd', { x: 636, y: 162, w: 204, h: 48, shape: 'doc', label: '补充：手动运行任务规则', sub: '追加规则 R3', tone: 'blue' });
    d.node('pConf', { x: 636, y: 236, w: 204, h: 48, shape: 'doc', label: '冲突：上限 5 次 vs 3 次', sub: '留双方证据 · 标待评审', tone: 'bad' });

    d.node('entry', { x: 364, y: 364, w: 222, h: 58, shape: 'doc', label: '同步三个入口', sub: 'index.md · 需求页 · log.md', tone: 'violet' });
    d.node('mr', { x: 636, y: 364, w: 204, h: 58, label: 'Git MR 人审合入', sub: '看 diff · 冲突必须人拍板', icon: '🔀', tone: 'green' });
    d.node('live', { x: 882, y: 210, w: 132, h: 66, label: '合入生效', sub: '新知识可查\nraw/ 一字未改', icon: '✅', tone: 'good' });

    d.edge('e_raw_llm', 'raw', 'llm', { label: '通读原文', tone: 'blue', labelDx: 17, labelDy: -15 });
    d.edge('e_ag_llm', 'agents', 'llm', { from: 'r', to: 'l', toOff: 16, dashed: true, label: '按模板', tone: 'gray', labelDx: 14, labelDy: 14 });
    d.edge('e_llm_m', 'llm', 'match', { from: 'b', to: 't', label: '知识点卡片', tone: 'violet' });
    d.edge('e_m_new', 'match', 'pNew', { from: 'r', fromOff: -20, to: 'l', tone: 'good' });
    d.edge('e_m_add', 'match', 'pAdd', { from: 'r', to: 'l', tone: 'blue' });
    d.edge('e_m_conf', 'match', 'pConf', { from: 'r', fromOff: 20, to: 'l', tone: 'bad' });
    d.edge('e_w_entry', 'match', 'entry', { from: 'b', to: 't', label: '登记变更', tone: 'violet' });
    d.edge('e_entry_mr', 'entry', 'mr', { from: 'r', to: 'l', label: '打包 diff', tone: 'green', labelDy: -14 });
    d.edge('e_w_mr', 'pConf', 'mr', { from: 'b', to: 't', label: '草稿+冲突', tone: 'green', labelDy: 12 });
    d.edge('e_mr_live', 'mr', 'live', { from: 'r', to: 'b', label: '人审通过', tone: 'good', labelDx: 12, labelDy: 14 });

    const ALL_N = ['raw', 'agents', 'llm', 'match', 'pNew', 'pAdd', 'pConf', 'entry', 'mr', 'live'];
    const ALL_E = ['e_raw_llm', 'e_ag_llm', 'e_llm_m', 'e_m_new', 'e_m_add', 'e_m_conf', 'e_w_entry', 'e_entry_mr', 'e_w_mr', 'e_mr_live'];

    function base() {
      d.reset();
      ALL_N.forEach((id) => d.badge(id, ''));
      d.label('pConf', '冲突：上限 5 次 vs 3 次', '留双方证据 · 标待评审');
      d.set(ALL_N.concat(ALL_E), 'dim');
      d.set(['gRaw', 'gWiki'], '');
    }
    const tk = (tone, label, dur) => ({ tone, label, r: 12, dur: dur || 620 });

    const st = stage({
      bar: [h('b', null, '示意流程：REQ-402 PRD v2 进库'), demo(), h('span', { class: 'grow' }),
        legend([
          { tone: 'good', label: '新建 / 合入', shape: 'dot' },
          { tone: 'blue', label: '补充旧页', shape: 'dot' },
          { tone: 'bad', label: '冲突待评审', shape: 'dot' },
          { tone: 'violet', label: '拆解与入口', shape: 'dot' },
        ])],
      body: d.svg,
    });

    player(scope, {
      stage: st, autoMs: 7000,
      steps: [
        {
          short: '原文留档', title: '第 1 步：新资料放进 raw/，只读留档一个字不改',
          desc: '新需求文档（如 <code>REQ-402/prd-v2.md</code>）、技术方案或缺陷复盘进来，先原封不动存进 <code>raw/</code> 目录。它就像会计的原始发票：<b>以后谁质疑知识页写得不对，都能追回原文核对</b>。',
          enter(ctx) {
            base();
            d.set(['gRaw', 'raw'], 'active');
            d.badge('raw', '只读', 'blue');
            d.note('n1', { x: 18, y: 344, anchor: 'start', tone: 'blue', text: 'raw/ 原文只读留档\n模型可以读它\n但永远不能改它' });
            d.note('n2', { x: 480, y: 448, tone: 'blue', text: '把「原始资料」和「加工后的知识页」彻底分开，是 LLM-Wiki 不跑偏的第一条底线' });
          },
        },
        {
          short: '拆知识点', title: '第 2 步：模型按 AGENTS.md 模板，把长文档拆成知识点',
          desc: '模型先读 <code>AGENTS.md</code> 里的编写规范，再通读 PRD，把一整篇混在一起的描述拆成一个个独立知识点：业务规则、状态约束、字段、接口、错误码、指标口径。',
          enter(ctx) {
            base();
            d.set(['gRaw', 'raw', 'agents', 'llm', 'e_raw_llm', 'e_ag_llm'], '');
            d.set(['raw', 'agents'], 'active');
            d.note('n1', { x: 18, y: 344, anchor: 'start', tone: 'violet', text: '一份 PRD 里通常混着：\n规则 + 接口 + 状态 + 边界\n不能整坨塞进同一页' });
            d.note('n2', { x: 480, y: 448, tone: 'violet', text: '拆出来的知识点：白名单规则、已下线异常、单日上限、dry_run 参数…' });
            const cardsArr = ['规则', '状态', '接口', '错误码'];
            (async () => {
              for (let i = 0; i < cardsArr.length; i++) {
                d.send(ctx.scope, 'e_ag_llm', tk('gray', '模板', 420));
                await d.send(ctx.scope, 'e_raw_llm', tk('violet', cardsArr[i], 460));
                d.set('llm', 'hot');
                d.badge('llm', i < 3 ? '拆出 ' + (i + 1) + '/4' : '拆出 4 类', 'violet');
                await ctx.sleep(160);
              }
              d.set('llm', 'active');
              loop(ctx.scope, async () => {
                await d.send(ctx.scope, 'e_raw_llm', tk('violet', '知识点', 560));
                await ctx.sleep(1600);
              }, 400);
            })();
          },
        },
        {
          short: '对号入座', title: '第 3 步：查 index.md 和 grep，逐条判断去向',
          desc: '每个知识点不会盲目建新页。模型先扫 <code>index.md</code> 再用 <code>grep</code>（按字面精确搜文件）比对已有知识页，分成三种去向：<b>库里没有 → 新建页</b>；<b>已有同主题页 → 补充进去</b>；<b>和现页写反了 → 标冲突</b>。',
          enter(ctx) {
            base();
            d.set(['llm', 'match', 'e_llm_m', 'e_m_new', 'e_m_add', 'e_m_conf', 'pNew', 'pAdd', 'pConf'], '');
            d.set(['llm', 'match', 'e_llm_m'], 'active');
            d.note('n1', { x: 18, y: 344, anchor: 'start', tone: 'aqua', text: '先查后写，防重复页\n三种结果：\n新建 / 补充 / 标冲突' });
            d.note('n2', { x: 480, y: 448, tone: 'aqua', text: '一份新资料常同时改多页：有的新建、有的补规则、有的撞冲突' });
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'e_llm_m', tk('violet', '知识点', 440));
              d.set('match', 'hot');
              d.send(ctx.scope, 'e_m_new', Object.assign(tk('good', '新建', 600), { delay: 0 }));
              d.send(ctx.scope, 'e_m_add', Object.assign(tk('blue', '补充', 600), { delay: 180 }));
              await d.send(ctx.scope, 'e_m_conf', Object.assign(tk('bad', '冲突!', 600), { delay: 360 }));
              d.set('match', 'active');
              await ctx.sleep(1400);
            }, 400);
          },
        },
        {
          short: '写页标冲突', title: '第 4 步：起草页面，遇到冲突绝不直接覆盖',
          desc: '新建 <code>演练白名单规则.md</code>；给 <code>手动运行任务规则.md</code> 补一条 R3。重点看冲突项：<b>PRD 写单日上限 5 次，现页写 3 次（示意）</b>。模型不自作主张覆盖，而是两边证据都留着，标 <code>CONFLICT 待评审</code>。',
          enter(ctx) {
            base();
            d.set(['gWiki', 'match', 'pNew', 'pAdd', 'pConf', 'e_m_new', 'e_m_add', 'e_m_conf'], '');
            d.set('gWiki', 'active');
            d.note('n1', { x: 18, y: 344, anchor: 'start', tone: 'bad', text: '冲突铁律：\n绝不私自覆盖旧页\n两边证据都留着交人审' });
            d.note('n2', { x: 480, y: 448, tone: 'bad', text: '模型干的是「起草」，不是「拍板」——把新旧差异摆到人眼前最省心' });
            (async () => {
              await d.send(ctx.scope, 'e_m_new', tk('good', '+新页', 480));
              d.set('pNew', 'good'); d.badge('pNew', '新建', 'good');
              await d.send(ctx.scope, 'e_m_add', tk('blue', '+R3', 480));
              d.set('pAdd', 'active'); d.badge('pAdd', '+1 条', 'blue');
              await d.send(ctx.scope, 'e_m_conf', tk('bad', '5 vs 3', 520));
              d.set('pConf', 'bad'); d.badge('pConf', 'CONFLICT', 'bad');
            })();
          },
        },
        {
          short: '同步入口', title: '第 5 步：同步 index.md、需求页与 log.md',
          desc: '光改正文还不够——忘了挂目录就会变成「孤立页」，谁都找不到。模型同步更新三个入口：<code>index.md</code> 加一行路径摘要和别名；<code>wiki/需求/REQ-402.md</code> 挂上涉及的页；<code>log.md</code> 追加一条变更流水。',
          enter(ctx) {
            base();
            d.set(['gWiki', 'pNew', 'pAdd', 'pConf', 'match', 'entry', 'e_w_entry'], '');
            d.set('pNew', 'good');
            d.set('pAdd', 'active');
            d.set('pConf', 'bad'); d.badge('pConf', '待评审', 'bad');
            d.note('n1', { x: 18, y: 344, anchor: 'start', tone: 'violet', text: '同步三处入口：\n① index.md +1 行\n② 需求页挂链接\n③ log.md 追加流水' });
            d.note('n2', { x: 480, y: 448, tone: 'violet', text: '改正文必改索引——否则新写的知识页就会变成谁也找不到的「孤立页」' });
            (async () => {
              d.set('e_w_entry', 'active');
              await d.send(ctx.scope, 'e_w_entry', tk('violet', 'index+1', 480));
              d.set('entry', 'active'); d.badge('entry', '1/3', 'violet');
              await d.send(ctx.scope, 'e_w_entry', tk('violet', '需求页', 480));
              d.badge('entry', '2/3', 'violet');
              await d.send(ctx.scope, 'e_w_entry', tk('violet', 'log+1', 480));
              d.badge('entry', '3 处齐', 'violet');
            })();
          },
        },
        {
          short: 'MR 人审合入', title: '第 6 步：提 Git MR 人审，冲突拍板后合入生效',
          desc: '所有改动打成一个 Git <b>MR（合并请求）</b>，人直接看 <code>diff</code>（前后改动对比），重点拍板那条「5 次 vs 3 次」的冲突。点合入后立刻生效，不用等向量重建；而 <code>raw/</code> 里的原文自始至终一个字没改。',
          enter(ctx) {
            base();
            d.set(['raw', 'pNew', 'pAdd', 'pConf', 'entry', 'mr', 'live', 'e_entry_mr', 'e_w_mr', 'e_mr_live'], '');
            d.set('raw', 'active'); d.badge('raw', '一字未改', 'blue');
            d.set(['pNew', 'pAdd', 'entry'], 'good');
            d.set('pConf', 'bad');
            d.note('n1', { x: 18, y: 344, anchor: 'start', tone: 'green', text: '模型起草、人审合入\n有版本、可 diff、可回滚\n合入即生效，无索引延迟' });
            d.note('n2', { x: 480, y: 448, tone: 'good', text: '完成提取：1 份 PRD → 改动多页 + 同步入口 + 人审拍板冲突 → 立刻可供用例生成查询' });
            (async () => {
              d.set(['e_entry_mr', 'e_w_mr'], 'active');
              d.send(ctx.scope, 'e_entry_mr', tk('green', '入口diff', 540));
              await d.send(ctx.scope, 'e_w_mr', tk('green', '正文diff', 540));
              d.set('mr', 'hot'); d.badge('mr', '人审中', 'orange');
              await ctx.sleep(520);
              d.label('pConf', '冲突：上限 5 次 vs 3 次', '人审已拍板');
              d.set(['mr', 'pConf'], 'good'); d.badge('mr', '已合入', 'good'); d.badge('pConf', '已拍板', 'good');
              d.set('e_mr_live', 'active');
              await d.send(ctx.scope, 'e_mr_live', tk('good', '生效', 540));
              d.set('live', 'good'); d.badge('live', '可查', 'good');
            })();
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 03(b) 互动：拆资料练习 ============ */
  function extractPractice() {
    const SENTENCES = [
      {
        no: '①', act: '补充旧页 + 别名', tone: 'blue',
        text: '在调度列表页点击「重跑」按钮，后端调用 RunTaskNow 接口触发一次任务运行。',
        kp: '术语映射 + 入口规则',
        target: 'wiki/调度/手动运行任务规则.md（R1）& glossary.md',
        diff: '+ aliases 补入「重跑」\n+ R1：页面点击「重跑」对应接口 RunTaskNow',
        why: '已有「手动运行任务规则」页，不必新建；把产品新用的叫法「重跑」补进 aliases 和术语表，以后找得到。',
      },
      {
        no: '②', act: '核对旧页 + 双链', tone: 'blue',
        text: '已下线（OFFLINE）状态的任务禁止手动运行，返回错误码 TASK_STATUS_INVALID。',
        kp: '状态拦截规则',
        target: 'wiki/调度/手动运行任务规则.md（R2）→ 链向 任务生命周期状态机.md',
        diff: '  R2：OFFLINE 任务默认拒绝，返回 TASK_STATUS_INVALID（与现页一致，刷新 sources）\n+ 相关页面补充 [[调度/任务生命周期状态机]]',
        why: '和现有规则一致，不重复写，只更新来源记录并确认指向状态机页的双链完好。',
      },
      {
        no: '③', act: '补充旧页', tone: 'aqua',
        text: '新增例外：带「紧急演练白名单」标签的已下线任务，允许在演练环境只读试跑一次，返回 DRY_RUN_OK。',
        kp: '边界与例外条款',
        target: 'wiki/调度/手动运行任务规则.md（新增 R3）',
        diff: '+ R3：带「紧急演练白名单」的已下线任务，允许演练环境只读试跑，返回 DRY_RUN_OK',
        why: '属于「手动运行」的直接例外条款，必须和 R2 紧挨着放在同一页，整篇读时才不会被拆开。',
      },
      {
        no: '④', act: '⚠️ 冲突待评审', tone: 'bad',
        text: '单个任务每天最多手动运行 5 次，超过上限直接拒绝。',
        kp: '频次上限规则（与现页打架！）',
        target: 'wiki/调度/手动运行任务规则.md（标 CONFLICT 交人审）',
        diff: '⚠ [CONFLICT 待人审] 单日手动运行上限\n  - 现行页（来源 v1 方案）：3 次 / 天\n  - 新资料（来源 REQ-402 PRD v2）：5 次 / 天',
        why: '和现有页面写的不一样！模型绝不能直接拿 5 覆盖 3，必须两边证据都留着、在 MR 里请人拍板。',
      },
      {
        no: '⑤', act: '补充契约页', tone: 'blue',
        text: '接口新增可选布尔参数 dry_run（默认 false），仅演练白名单试跑时传 true。',
        kp: '接口入参变更',
        target: 'wiki/接口契约/RunTaskNow.md',
        diff: '+ | dry_run | boolean | 否（默认 false）| 仅演练白名单试跑时传 true |',
        why: '接口字段归接口契约页管，不混进业务规则页。这就是「一份 PRD 同时改好几页」。',
      },
      {
        no: '⑥', act: '✨ 新建知识页', tone: 'good',
        text: '新增「演练白名单」管理规则：需项目管理员配置、最长生效 24 小时、到期自动回收。',
        kp: '独立新主题规则',
        target: '新建 wiki/调度/演练白名单规则.md + 同步 index.md & REQ-402.md',
        diff: '+ 新建文件：wiki/调度/演练白名单规则.md（含 front-matter 与 R1–R3）\n+ index.md 追加 1 行摘要与别名\n+ wiki/需求/REQ-402.md 追加链接',
        why: '白名单的审批和回收是一个独立主题，塞进手动运行页会把页面撑胖；按「一页一主题」新建页并挂进目录。',
      },
      {
        no: '⑦', act: '🚫 不抄进 Wiki', tone: 'gray',
        text: '联调时可以先拿测试环境里的示例任务 task_99812 做验证。',
        kp: '环境临时真实值',
        target: '只留在 raw/ 原文里，不写进 wiki/',
        diff: '# 跳过：具体任务 ID 随时会被删除或改状态\n# 知识页里只写「task_id 需用只读工具现查」',
        why: '会变的真实 ID 不存副本——今天抄进去，明天删了就变成过期坑。',
      },
    ];

    const seen = new Set([0]);
    let cur = 0;
    const listEl = h('div', { class: 'lw-ext-list' });
    const outEl = h('div', { class: 'lw-ext-out' });
    const progEl = h('span', { class: 'small muted' });

    function paint() {
      progEl.textContent = '已拆解 ' + seen.size + ' / ' + SENTENCES.length + ' 句';
      listEl.textContent = '';
      SENTENCES.forEach((s, i) => {
        const done = seen.has(i);
        listEl.appendChild(h('button', {
          type: 'button',
          class: 'lw-ext-sent' + (i === cur ? ' on' : '') + (done ? ' seen' : ''),
          onclick: () => {
            cur = i; seen.add(i); paint();
            if (window.innerWidth <= 860 && outEl.getBoundingClientRect().top > window.innerHeight - 100) {
              outEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
          },
        },
        h('span', { class: 'lw-ext-no' }, s.no),
        h('span', { class: 'lw-ext-txt' }, s.text),
        done ? chip(s.act, s.tone, true) : h('span', { class: 'lw-ext-hint' }, '点我拆解 →')));
      });

      const s = SENTENCES[cur];
      outEl.textContent = '';
      outEl.append(
        h('div', { class: 'row', style: { marginBottom: '8px' } }, h('b', null, '第 ' + s.no + ' 句拆解结果'), chip(s.act, s.tone, true)),
        h('dl', { class: 'kv', style: { marginBottom: '10px' } },
          h('dt', null, '知识点'), h('dd', null, s.kp),
          h('dt', null, '落到哪'), h('dd', { class: 'mono' }, s.target)),
        code(s.diff),
        h('div', { class: 'lw-verdict ' + (s.tone === 'bad' ? 'bad' : s.tone === 'good' ? 'good' : ''), style: { marginTop: '10px' } }, h('b', null, '为什么这么处理：'), s.why));
    }

    const st = stage({
      bar: [h('b', null, '🧩 拆资料练习：一段 7 句的示意 PRD'), progEl, h('span', { class: 'grow' }),
        btn('一键全拆', { sm: true, onClick: () => { SENTENCES.forEach((_, i) => seen.add(i)); paint(); } }),
        demo('示意 PRD')],
      body: h('div', { class: 'lw-ext-grid' }, listEl, outEl),
    });
    paint();
    return st.el;
  }

  /* ============ 04(a) 核心分步动画：做用例生成时模型怎么找知识（7 步） ============ */
  function findAnimation(scope) {
    const d = diagram({ w: 690, h: 372 });
    d.group('gTools', { x: 218, y: 18, w: 218, h: 336, label: '模型手里的查找工具', tone: 'blue' });
    d.group('gRepo', { x: 468, y: 18, w: 210, h: 336, label: 'LLM-Wiki 仓库', tone: 'violet' });

    d.node('prd', { x: 92, y: 66, w: 152, h: 54, shape: 'doc', label: '冻结 PRD', sub: 'REQ-402（示意）', tone: 'blue' });
    d.node('ag', { x: 92, y: 186, w: 152, h: 66, label: '用例生成 Agent', sub: 'Skill：不许猜 · 写出处', icon: '🤖', tone: 'violet' });
    d.node('out', { x: 92, y: 312, w: 152, h: 56, label: '带出处用例', sub: '查不到标 blocked', icon: '✍️', tone: 'good' });

    d.node('tGloss', { x: 314, y: 82, w: 168, h: 48, label: '查 glossary 扩别名', sub: '重跑 → 手动运行', tone: 'blue' });
    d.node('tReq', { x: 314, y: 154, w: 168, h: 48, label: '读需求页 REQ-402', sub: '直连核心页（≈3 篇）', tone: 'violet' });
    d.node('tIdx', { x: 314, y: 226, w: 168, h: 48, label: '扫 index.md 补漏', sub: '模型自己看摘要选页', tone: 'aqua' });
    d.node('tGrep', { x: 314, y: 298, w: 168, h: 48, label: 'grep + read_wiki', sub: '精确兜底 · 整篇精读', tone: 'orange' });

    d.node('wRule', { x: 558, y: 82, w: 156, h: 46, shape: 'doc', label: '手动运行任务规则', sub: 'active · R1–R3', tone: 'violet' });
    d.node('wFsm', { x: 558, y: 154, w: 156, h: 46, shape: 'doc', label: '任务生命周期状态机', sub: 'active · 扫目录补进', tone: 'aqua' });
    d.node('wApi', { x: 558, y: 226, w: 156, h: 46, shape: 'doc', label: 'RunTaskNow', sub: 'active · 接口契约', tone: 'blue' });
    d.node('wOld', { x: 558, y: 298, w: 156, h: 46, shape: 'doc', label: '旧版运行错误码(2025)', sub: 'deprecated · 跳过', tone: 'gray' });

    d.edge('e_prd', 'prd', 'ag', { from: 'b', to: 't', tone: 'blue' });
    d.edge('e_gloss', 'ag', 'tGloss', { from: 'r', fromOff: -18, to: 'l', tone: 'blue' });
    d.edge('e_req', 'ag', 'tReq', { from: 'r', fromOff: -6, to: 'l', tone: 'violet' });
    d.edge('e_idx', 'ag', 'tIdx', { from: 'r', fromOff: 6, to: 'l', tone: 'aqua' });
    d.edge('e_grep', 'ag', 'tGrep', { from: 'r', fromOff: 18, to: 'l', tone: 'orange' });
    d.edge('e_req_rule', 'tReq', 'wRule', { from: 'r', to: 'l', tone: 'violet' });
    d.edge('e_req_api', 'tReq', 'wApi', { from: 'r', fromOff: 10, to: 'l', toOff: -8, tone: 'violet' });
    d.edge('e_idx_fsm', 'tIdx', 'wFsm', { from: 'r', to: 'l', tone: 'aqua' });
    d.edge('e_grep_api', 'tGrep', 'wApi', { from: 'r', fromOff: -8, to: 'l', toOff: 10, tone: 'orange' });
    d.edge('e_grep_old', 'tGrep', 'wOld', { from: 'r', fromOff: 8, to: 'l', dashed: true, tone: 'gray' });
    d.edge('e_out', 'ag', 'out', { from: 'b', to: 't', tone: 'good' });

    const ALL_N = ['prd', 'ag', 'out', 'tGloss', 'tReq', 'tIdx', 'tGrep', 'wRule', 'wFsm', 'wApi', 'wOld'];
    const ALL_E = ['e_prd', 'e_gloss', 'e_req', 'e_idx', 'e_grep', 'e_req_rule', 'e_req_api', 'e_idx_fsm', 'e_grep_api', 'e_grep_old', 'e_out'];
    const BUDGET = 3000;

    const termEl = h('div', { class: 'lw-f-term' });
    const ledgerEl = h('div', { class: 'lw-ledger' });

    function setTerm(lines) {
      termEl.textContent = '';
      termEl.appendChild(h('div', { class: 'lw-f-th' }, '▸ 这一步的工具调用日志（示意）'));
      lines.forEach(([cls, txt]) => termEl.appendChild(h('div', { class: 'lw-f-tl ' + (cls || '') }, txt)));
    }

    function setLedger(items, footNote, footTone) {
      const used = items.reduce((s, it) => s + (it.skip ? 0 : it.tok), 0);
      const pct = Math.min(100, Math.round((used / BUDGET) * 100));
      ledgerEl.textContent = '';
      ledgerEl.append(
        h('div', { class: 'lw-lg-h' },
          h('b', null, '📒 上下文账本'),
          h('span', { class: 'mono small' }, used.toLocaleString('en-US') + ' / ' + BUDGET.toLocaleString('en-US') + ' tok')),
        h('div', { class: 'small muted', style: { marginBottom: '8px' } }, 'token = 大模型计字数的单位（1 个汉字约 1–2 tok）；以下为演示估算。'),
        h('div', { class: 'lw-lg-slots' }, items.map((it) =>
          h('div', { class: 'lw-lg-slot tone-' + it.tone + (it.fresh ? ' fresh' : '') + (it.skip ? ' skip' : '') },
            h('div', { class: 'lw-lg-top' }, h('b', null, it.name), h('span', { class: 'mono' }, it.skip ? '跳过 0 tok' : '+' + it.tok + ' tok')),
            h('div', { class: 'lw-lg-sub' }, it.sub)))),
        h('div', { class: 'lw-lg-budget' },
          h('div', { class: 'lw-lg-bbar' }, h('i', { class: used > BUDGET ? 'bad' : 'ok', style: { width: pct + '%' } })),
          h('div', { class: 'lw-lg-bline' }, h('span', null, '预算线：3,000 tok（约 3 篇整篇）'), h('b', { class: 'mono' }, pct + '%'))));
      if (footNote) {
        ledgerEl.appendChild(h('div', { class: 'lw-lg-note tone-' + (footTone || 'aqua') }, footNote));
      }
    }

    function base() {
      d.reset();
      ALL_N.forEach((id) => d.badge(id, ''));
      d.set(ALL_N.concat(ALL_E), 'dim');
      d.set(['gTools', 'gRepo'], '');
    }
    const tk = (tone, label, dur) => ({ tone, label, r: 11, dur: dur || 560 });

    const SLOT_PRD = { name: '冻结 PRD + Skill 硬规则', tok: 420, tone: 'blue', sub: '需求原文 + 「业务规则只信知识库、不许猜」' };
    const SLOT_GLOSS = { name: 'glossary.md 命中词条', tok: 140, tone: 'blue', sub: '重跑 / 跑一下任务 → 手动运行 / RunTaskNow' };
    const SLOT_REQ = { name: 'wiki/需求/REQ-402.md', tok: 160, tone: 'violet', sub: '需求入口页 → 锁定 2 篇直连候选' };
    const SLOT_IDX = { name: 'index.md 总目录', tok: 260, tone: 'aqua', sub: '一页一行摘要 → 补进「任务生命周期状态机」' };
    const SLOT_GREP = { name: 'grep 精确命中摘要', tok: 100, tone: 'orange', sub: '命中契约页；跳过旧版运行错误码(deprecated)' };
    const SLOT_OLD_SKIP = { name: '归档/旧版运行错误码（2025）', tok: 0, tone: 'gray', skip: true, sub: 'status: deprecated → 自动过滤，不进上下文' };
    const SLOT_D1 = { name: '整篇：手动运行任务规则.md', tok: 680, tone: 'violet', sub: 'R1–R3 + 边界异常 + 白名单例外完整读入' };
    const SLOT_D2 = { name: '整篇：任务生命周期状态机.md', tok: 540, tone: 'aqua', sub: 'DRAFT/ONLINE/OFFLINE 流转与下线约束' };
    const SLOT_D3 = { name: '整篇：RunTaskNow.md', tok: 490, tone: 'blue', sub: '入参 run_mode/dry_run 与响应字段' };

    const st = stage({
      bar: [h('b', null, '🔍 全链路演示：给 REQ-402 生成测试用例'), demo('token 与日志为演示数据'), h('span', { class: 'grow' }),
        legend([
          { tone: 'violet', label: '需求页 / 规则', shape: 'dot' },
          { tone: 'aqua', label: '扫目录补漏', shape: 'dot' },
          { tone: 'orange', label: 'grep 精确兜底', shape: 'dot' },
          { tone: 'good', label: '带出处输出', shape: 'dot' },
        ])],
      body: h('div', { class: 'lw-find-stage' },
        h('div', { class: 'lw-find-left' },
          h('div', { class: 'lw-dg-wrap' }, d.svg),
          termEl),
        ledgerEl),
    });

    player(scope, {
      stage: st, autoMs: 7400,
      steps: [
        {
          short: '接任务锁规则', title: '第 1 步：接下任务，先把 Skill 硬规则钉进上下文',
          desc: '输入是冻结好的需求 PRD（<code>REQ-402</code>）。动手写用例前，<b>Skill（给 Agent 的操作手册）</b>里写死了三条铁律：业务规则只能来自知识库，不许猜；写接口前必查契约；每条断言必须标出处。',
          enter(ctx) {
            base();
            d.set(['prd', 'ag', 'e_prd'], '');
            d.set(['prd', 'ag'], 'active');
            d.badge('ag', '不许猜', 'violet');
            setTerm([
              ['cmd', '$ start_task(skill="case-gen", req="REQ-402", prd="raw/REQ-402/prd-v2.md")'],
              ['ok', '→ 已加载 Skill 硬约束：业务知识库 = 唯一事实依据；缺失标 blocked'],
            ]);
            setLedger([Object.assign({ fresh: true }, SLOT_PRD)], '刚开工：上下文里只有 PRD 和操作约束。', 'blue');
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'e_prd', tk('blue', 'PRD', 600));
              d.set('ag', 'hot');
              await ctx.sleep(1600);
              d.set('ag', 'active');
            }, 400);
          },
        },
        {
          short: '列清单扩别名', title: '第 2 步：先列「要查什么」，再查术语表扩别名',
          desc: '模型不急着瞎翻文件，先从 PRD 抽出查询清单：需求号 <code>REQ-402</code>、模块「调度」、动作「重跑 / 跑一下任务」、状态「已下线」、错误码。再查 <code>glossary.md</code> 扩别名，把口语「跑一下任务」对上「手动运行 / <code>RunTaskNow</code>」。',
          enter(ctx) {
            base();
            d.set(['prd', 'ag', 'tGloss', 'e_prd', 'e_gloss'], '');
            d.set(['gTools', 'ag'], 'active');
            setTerm([
              ['cmd', '$ extract_query_plan(prd) → [REQ-402, 调度, 重跑/跑一下任务, 已下线, 错误码]'],
              ['cmd', '$ read_wiki("glossary.md")'],
              ['ok', '→ 别名扩展：「重跑 / 跑一下任务」⇒「手动运行 / RunTaskNow」'],
            ]);
            setLedger([SLOT_PRD, Object.assign({ fresh: true }, SLOT_GLOSS)], '先扩别名，解决「产品口语和文档叫法对不上」的术语鸿沟。', 'blue');
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'e_gloss', tk('blue', '扩词', 560));
              d.set('tGloss', 'active'); d.badge('tGloss', '已扩词', 'blue');
              await ctx.sleep(1600);
              d.set('tGloss', ''); d.badge('tGloss', '');
            }, 400);
          },
        },
        {
          short: '读需求页', title: '第 3 步：按需求号读需求页——最快的一条路',
          desc: '带着需求号直接调 <code>read_wiki("wiki/需求/REQ-402.md")</code>，上面直接挂着这个需求关联的核心知识页（真实口径：<b>一个需求号大约指向 3 篇文档</b>）。这一步先锁定 2 篇直连候选：规则页和接口契约页。',
          enter(ctx) {
            base();
            d.set(['ag', 'tReq', 'wRule', 'wApi', 'e_req', 'e_req_rule', 'e_req_api'], '');
            d.set(['gTools', 'gRepo', 'ag'], 'active');
            setTerm([
              ['cmd', '$ read_wiki("wiki/需求/REQ-402.md")'],
              ['ok', '→ 命中直连候选 ① wiki/调度/手动运行任务规则.md'],
              ['ok', '→ 命中直连候选 ② wiki/接口契约/RunTaskNow.md'],
            ]);
            setLedger([SLOT_PRD, SLOT_GLOSS, Object.assign({ fresh: true }, SLOT_REQ)], '只花了 ~160 tok 就拿到最核心的 2 条路径，正文还没急着读。', 'violet');
            (async () => {
              await d.send(ctx.scope, 'e_req', tk('violet', 'REQ-402', 520));
              d.set('tReq', 'active'); d.badge('tReq', '2 篇候选', 'violet');
              d.send(ctx.scope, 'e_req_rule', tk('violet', '候选①', 560));
              await d.send(ctx.scope, 'e_req_api', tk('violet', '候选②', 560));
              d.set(['wRule', 'wApi'], 'active');
              d.badge('wRule', '候选①', 'violet'); d.badge('wApi', '候选②', 'violet');
            })();
          },
        },
        {
          short: '扫总目录补漏', title: '第 4 步：扫 index.md 补漏——模型自己在当检索器',
          desc: '需求页可能没链全所有隐含依赖。模型花极低成本扫一遍 <code>index.md</code>（一页一行摘要），看到 PRD 提了「已下线的任务」，而目录里写着 <code>任务生命周期状态机.md：上线、下线、冻结…</code>，立刻加进候选！<b>这一步是模型自己在当检索器</b>，看的是摘要和别名，不是向量相似度。',
          enter(ctx) {
            base();
            d.set(['ag', 'tIdx', 'wRule', 'wFsm', 'wApi', 'e_idx', 'e_idx_fsm'], '');
            d.set(['gTools', 'gRepo', 'ag'], 'active');
            d.badge('wRule', '候选①', 'violet'); d.badge('wApi', '候选②', 'violet');
            setTerm([
              ['cmd', '$ read_wiki("index.md")'],
              ['info', '… 模型扫摘要：PRD 提到「已下线任务」→ 命中「任务生命周期状态机」'],
              ['ok', '→ 补进候选 ③ wiki/调度/任务生命周期状态机.md'],
            ]);
            setLedger([SLOT_PRD, SLOT_GLOSS, SLOT_REQ, Object.assign({ fresh: true }, SLOT_IDX)], '模型自己看目录做判断，比向量相似度更能理解「为什么相关」。', 'aqua');
            (async () => {
              await d.send(ctx.scope, 'e_idx', tk('aqua', '扫目录', 540));
              d.set('tIdx', 'active'); d.badge('tIdx', '补漏 +1', 'aqua');
              await d.send(ctx.scope, 'e_idx_fsm', tk('aqua', '候选③', 580));
              d.set('wFsm', 'active'); d.badge('wFsm', '候选③', 'aqua');
            })();
          },
        },
        {
          short: 'grep 兜底过滤', title: '第 5 步：grep 兜底精确词，并跳过 deprecated 旧页',
          desc: '再对精确接口名 <code>RunTaskNow</code> 和错误码前缀 <code>TASK_</code> 跑一次 <code>grep</code> 兜底。命中了接口契约页，也搜出了 <code>旧版运行错误码（2025）</code>——但页头标着 <code>status: deprecated</code>，<b>果断跳过</b>，绝不让过期错误码污染用例。',
          enter(ctx) {
            base();
            d.set(['ag', 'tGrep', 'wRule', 'wFsm', 'wApi', 'wOld', 'e_grep', 'e_grep_api', 'e_grep_old'], '');
            d.set(['gTools', 'gRepo', 'ag'], 'active');
            d.badge('wRule', '候选①', 'violet'); d.badge('wFsm', '候选③', 'aqua');
            setTerm([
              ['cmd', '$ grep -rn "RunTaskNow\\|TASK_" wiki/'],
              ['ok', '→ 命中 wiki/接口契约/RunTaskNow.md（status: active ✓）'],
              ['warn', '→ 命中 wiki/归档/旧版运行错误码(2025).md（status: deprecated ✕ 跳过）'],
            ]);
            setLedger([SLOT_PRD, SLOT_GLOSS, SLOT_REQ, SLOT_IDX, Object.assign({ fresh: true }, SLOT_GREP), SLOT_OLD_SKIP], '精确词不靠猜；同时靠 status 字段把过期页挡在上下文之外。', 'orange');
            (async () => {
              await d.send(ctx.scope, 'e_grep', tk('orange', 'grep', 520));
              d.set('tGrep', 'active');
              d.send(ctx.scope, 'e_grep_api', tk('blue', 'active ✓', 560));
              await d.send(ctx.scope, 'e_grep_old', tk('gray', '跳过', 560));
              d.set('wApi', 'good'); d.badge('wApi', '确认 ✓', 'good');
              d.set('wOld', 'off'); d.badge('wOld', '已跳过', 'bad');
            })();
          },
        },
        {
          short: '整篇精读控预算', title: '第 6 步：read_wiki 整篇精读 3 篇，到预算线就停',
          desc: '候选齐了，模型调 <code>read_wiki</code> 把这 <b>3 篇全文</b>整篇读进来；必要时顺着文内 <code>[[双链]]</code> 再走一跳。账本累计来到 <b>2,790 / 3,000 tok（93%）</b>，压在预算线内。如果任务大到要读十几篇？<b>到预算线就停</b>，改派子 Agent 去读、只把结论带回来。',
          dur: 8500,
          enter(ctx) {
            base();
            d.set(['ag', 'tReq', 'tIdx', 'tGrep', 'wRule', 'wFsm', 'wApi', 'e_req', 'e_idx', 'e_grep', 'e_req_rule', 'e_idx_fsm', 'e_grep_api'], '');
            d.set(['gTools', 'gRepo', 'ag'], 'active');
            setTerm([
              ['cmd', '$ read_wiki("wiki/调度/手动运行任务规则.md")  # +680 tok'],
              ['cmd', '$ read_wiki("wiki/调度/任务生命周期状态机.md")  # +540 tok'],
              ['cmd', '$ read_wiki("wiki/接口契约/RunTaskNow.md")  # +490 tok'],
              ['ok', '→ 3 篇全文已入账本（累计 2,790 / 3,000 tok），规则与例外 0 处切碎'],
            ]);
            const baseSlots = [SLOT_PRD, SLOT_GLOSS, SLOT_REQ, SLOT_IDX, SLOT_GREP];
            setLedger(baseSlots.concat([SLOT_D1, SLOT_D2, SLOT_D3].map((x) => Object.assign({ fresh: true }, x))), '预算健康（93%）：3 篇整篇读完，既全又不撑爆窗口。', 'good');
            (async () => {
              const seq = [['wRule', 'e_req_rule', 'e_req', '1/3 整篇'], ['wFsm', 'e_idx_fsm', 'e_idx', '2/3 整篇'], ['wApi', 'e_grep_api', 'e_grep', '3/3 整篇']];
              for (const [nd, eg1, eg2, lb] of seq) {
                d.set(nd, 'hot');
                await d.send(ctx.scope, eg1, { tone: 'aqua', label: lb, r: 12, dur: 460, reverse: true });
                await d.send(ctx.scope, eg2, { tone: 'aqua', label: lb, r: 11, dur: 380, reverse: true });
                d.set(nd, 'good'); d.badge(nd, '已读', 'good');
              }
              d.badge('ag', '3 篇全文', 'good');
            })();
          },
        },
        {
          short: '带出处生成回查', title: '第 7 步：带出处生成，查不到标 blocked，最后做引用回查',
          desc: '模型只用账本里的依据写用例：每条断言写死出处（如 <code>依据：手动运行任务规则 R2/R3</code>）；库里查不到的点直接标 <code>blocked</code> 交给人，绝不硬编。写完还要跑一遍<b>引用回查</b>：核对出处里的页面和规则编号真实存在且对得上，对不上打回重写。',
          enter(ctx) {
            base();
            d.set(['ag', 'out', 'wRule', 'wFsm', 'wApi', 'e_out'], '');
            d.set(['wRule', 'wFsm', 'wApi'], 'good');
            d.badge('wRule', 'R1–R3', 'good'); d.badge('wFsm', 'R2', 'good'); d.badge('wApi', '契约', 'good');
            d.set('ag', 'active');
            setTerm([
              ['ok', '✓ 用例 1：已下线触发 run_mode=once → TASK_STATUS_INVALID（依据：规则 R2 + RunTaskNow 契约）'],
              ['ok', '✓ 用例 2：白名单 dry_run=true → DRY_RUN_OK 且仍 OFFLINE（依据：规则 R3 + 状态机 R2）'],
              ['warn', '⛔ 用例 3：跨地域并发配额 → 知识库未定义 → 标 blocked 交给人（不硬编）'],
              ['cmd', '$ verify_citations() → 3 篇出处路径与规则编号全部核验通过 ✓'],
            ]);
            setLedger([SLOT_PRD, SLOT_GLOSS, SLOT_REQ, SLOT_IDX, SLOT_GREP, SLOT_D1, SLOT_D2, SLOT_D3], '引用回查通过 ✓：每条断言都能精确指回页面和规则编号。', 'good');
            (async () => {
              d.set('e_out', 'active');
              await d.send(ctx.scope, 'e_out', tk('good', '带出处', 620));
              d.set('out', 'good'); d.badge('out', '回查 ✓', 'good');
            })();
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 04(c) 互动：你来当检索器 ============ */
  function retrieverGame() {
    const DOCS = [
      { id: 'rule', path: 'wiki/调度/手动运行任务规则.md', tok: 680, status: 'active', gold: true, aliases: '重跑, 跑一下任务', sum: '手动运行前置条件、已下线拒绝规则（R2）、演练白名单例外（R3）。' },
      { id: 'fsm', path: 'wiki/调度/任务生命周期状态机.md', tok: 540, status: 'active', gold: true, aliases: '上下线, OFFLINE', sum: '任务 DRAFT/ONLINE/OFFLINE 流转，及下线后定时与补数据同步停止（R2）。' },
      { id: 'api', path: 'wiki/接口契约/RunTaskNow.md', tok: 490, status: 'active', gold: true, aliases: 'run_mode, dry_run', sum: '手动运行接口必填参数 task_id / run_mode / dry_run 与返回字段结构。' },
      { id: 'old', path: 'wiki/归档/旧版运行错误码（2025）.md', tok: 410, status: 'deprecated', gold: false, aliases: 'TASK_OFFLINE', sum: '【已过期】2025 年老版已下线错误码 TASK_OFFLINE，保留追溯。' },
      { id: 'flink', path: 'wiki/调度/Flink 流任务手动重启.md', tok: 620, status: 'active', gold: false, aliases: '手动重启, Checkpoint', sum: 'Flink 实时流作业手动重启时的 Checkpoint 恢复策略（非离线调度任务）。' },
      { id: 'cron', path: 'wiki/调度/定时调度与补数据限流.md', tok: 580, status: 'active', gold: false, aliases: '补数据, 并发槽位', sum: '定时 Cron 调度和批量补数据共享的并发队列槽位上限说明。' },
      { id: 'gmv', path: 'wiki/口径/GMV 口径定义.md', tok: 520, status: 'active', gold: false, aliases: '成交额, 销售额', sum: '支付成功订单总金额口径，不含已取消订单。' },
      { id: 'quota', path: 'wiki/计费/免费版实例配额.md', tok: 460, status: 'active', gold: false, aliases: '配额, QUOTA_EXCEEDED', sum: '公有云免费试用版项目每日计算实例触发次数上限。' },
      { id: 'alert', path: 'wiki/告警/消息聚合发送规则.md', tok: 480, status: 'active', gold: false, aliases: '告警聚合, 5 秒', sum: '同一收件人 5 秒内多条告警合并成 1 封邮件的规则。' },
    ];
    const BUDGET = 2200;
    const picked = new Set(['rule', 'api']); // 默认故意漏掉状态机，引导读者点一下立刻有体感
    let generated = false;

    const listEl = h('div', { class: 'lw-ret-list' });
    const budEl = h('div', { class: 'lw-ret-bud' });
    const outEl = h('div', { class: 'lw-ret-out' });

    function paintList() {
      const sel = DOCS.filter((d) => picked.has(d.id));
      const tok = sel.reduce((s, d) => s + d.tok, 0);
      const pct = Math.min(100, Math.round((tok / BUDGET) * 100));
      budEl.textContent = '';
      budEl.append(
        h('div', { class: 'row' },
          h('span', { class: 'small' }, '已勾选 ', h('b', null, sel.length + ' 篇'), ' · 上下文占用 ', h('b', { class: 'mono' + (tok > BUDGET ? ' lw-bad-txt' : '') }, tok + ' / ' + BUDGET + ' tok')),
          tok > BUDGET ? chip('超预算！', 'bad') : sel.length ? chip('预算内', 'good') : chip('还没选', 'gray')),
        h('div', { class: 'lw-meter-bar', style: { marginTop: '6px' } }, h('i', { class: tok > BUDGET ? 'warn' : 'ok', style: { width: pct + '%' } })));

      listEl.textContent = '';
      DOCS.forEach((doc) => {
        const on = picked.has(doc.id);
        listEl.appendChild(h('label', { class: 'lw-ret-row' + (on ? ' on' : '') + (doc.status === 'deprecated' ? ' dep' : '') },
          h('input', {
            type: 'checkbox', checked: on,
            onchange: (ev) => { if (ev.target.checked) picked.add(doc.id); else picked.delete(doc.id); generated = false; paintList(); paintOut(); },
          }),
          h('div', { class: 'grow' },
            h('div', { class: 'lw-idx-top' },
              h('code', null, doc.path),
              doc.status === 'deprecated' ? h('span', { class: 'lw-dep-tag' }, 'deprecated') : null,
              h('span', { class: 'mono small muted', style: { marginLeft: 'auto' } }, doc.tok + ' tok')),
            h('div', { class: 'lw-idx-sum' }, doc.sum + ' ', h('span', { class: 'muted' }, '（别名：' + doc.aliases + '）')))));
      });
    }

    function paintOut() {
      outEl.textContent = '';
      if (!generated) {
        outEl.append(
          h('div', { class: 'small muted', style: { padding: '6px 0' } }, '默认帮你勾选了 2 篇（故意漏了状态机页）。你可以直接点右上角「🚀 生成用例」看看会错在哪，也可以自己重新勾选再试！'));
        return;
      }
      const sel = DOCS.filter((d) => picked.has(d.id));
      const hitGold = sel.filter((d) => d.gold);
      const missGold = DOCS.filter((d) => d.gold && !picked.has(d.id));
      const noise = sel.filter((d) => !d.gold && d.status !== 'deprecated');
      const dep = sel.filter((d) => d.status === 'deprecated');
      const tok = sel.reduce((s, d) => s + d.tok, 0);
      const over = tok > BUDGET;

      const cases = [];
      if (picked.has('rule') && picked.has('api') && !picked.has('old')) {
        cases.push({ tone: 'good', tag: '✅ 正确 · 带出处', txt: '用例 1：已下线任务普通重跑，传 run_mode="once"，断言返回 TASK_STATUS_INVALID。（依据：手动运行任务规则 R2 + RunTaskNow 接口契约）' });
      } else if (picked.has('old')) {
        cases.push({ tone: 'bad', tag: '❌ 过期污染', txt: '用例 1：已下线任务重跑，断言返回旧错误码 TASK_OFFLINE！→ 错因：选进了 status=deprecated 的《旧版运行错误码（2025）》，把已作废错误码写进了断言。' });
      } else if (!picked.has('api')) {
        cases.push({ tone: 'warn', tag: '⛔ 缺契约', txt: '用例 1：接口入参名缺失，被标 blocked（若强写很容易猜错成 mode="manual"）。→ 漏读：《RunTaskNow 接口契约》。' });
      } else {
        cases.push({ tone: 'bad', tag: '❌ 漏核心规则', txt: '用例 1：不知道已下线任务默认要拒绝，漏测异常分支。→ 漏读：《手动运行任务规则》R2。' });
      }

      if (picked.has('rule')) {
        cases.push({ tone: 'good', tag: '✅ 正确 · 带出处', txt: '用例 2：带「紧急演练白名单」的已下线任务传 dry_run=true，断言返回 DRY_RUN_OK。（依据：手动运行任务规则 R3）' });
      } else {
        cases.push({ tone: 'bad', tag: '❌ 漏例外条款', txt: '用例 2：把白名单演练试跑也当成普通拒绝，把正确功能测成 bug。→ 漏读：《手动运行任务规则》R3。' });
      }

      if (picked.has('fsm')) {
        cases.push({ tone: 'good', tag: '✅ 正确 · 带出处', txt: '用例 3：已下线任务白名单试跑后，校验任务仍保持 OFFLINE、定时调度不会自动恢复。（依据：任务生命周期状态机 R2）' });
      } else {
        cases.push({ tone: 'bad', tag: '❌ 错用例', txt: '用例 3：模型顺手生成「已下线任务手动运行后自动恢复定时调度」这种错用例！→ 漏读：《任务生命周期状态机》R2（下线后必须重新发布才能恢复）。' });
      }

      if (noise.length) {
        cases.push({ tone: 'warn', tag: '⚠️ 混入噪声', txt: '额外混进了 ' + noise.length + ' 篇无关页（' + noise.map((x) => x.path.split('/').pop()).join('、') + '）：' + (picked.has('flink') ? '把 Flink 流作业的 Checkpoint 规则也掺进了离线任务用例，' : '') + '拉高了 token 成本还分散模型注意力。' });
      }

      const perfect = hitGold.length === 3 && missGold.length === 0 && noise.length === 0 && dep.length === 0 && !over;
      outEl.append(
        h('div', { class: 'lw-score-row' },
          h('span', { class: hitGold.length === 3 ? 'good' : 'bad' }, '命中金标 ', h('b', null, hitGold.length + ' / 3')),
          h('span', { class: missGold.length ? 'bad' : 'good' }, '漏掉 ', h('b', null, String(missGold.length))),
          h('span', { class: noise.length ? 'warn' : 'good' }, '噪声页 ', h('b', null, String(noise.length))),
          h('span', { class: dep.length ? 'bad' : 'good' }, '过期页 ', h('b', null, String(dep.length))),
          h('span', { class: over ? 'bad' : 'good' }, '预算 ', h('b', null, tok + '/' + BUDGET))),
        h('div', { class: 'lw-ret-cases' }, cases.map((c) =>
          h('div', { class: 'lw-ret-case tone-' + c.tone }, chip(c.tag, c.tone, true), h('span', null, c.txt)))),
        h('div', { class: 'lw-verdict ' + (perfect ? 'good' : over || dep.length || missGold.length ? 'bad' : 'warn'), style: { marginTop: '10px' } },
          perfect
            ? h('span', { html: '<b>满分检索！</b>3 篇金标全中、0 漏、0 噪声、0 过期页，上下文控在 1,710 / 2,200 tok，每条用例都带清晰出处。' })
            : h('span', { html: '<b>还没满分：</b>' + (missGold.length ? '漏了 ' + missGold.map((x) => x.path.split('/').pop()).join('、') + '；' : '') + (dep.length ? '选了过期页；' : '') + (noise.length ? '多了 ' + noise.length + ' 篇无关页；' : '') + (over ? '上下文超预算了。' : '') + ' 试着调一下勾选再生成！' })));
    }

    function runGenerate() {
      generated = true;
      paintOut();
      if (window.innerWidth <= 960) {
        outEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    const st = stage({
      bar: [h('b', null, '🎯 互动：你来当检索器'), demo('9 行示意 index.md'), h('span', { class: 'grow' }),
        btn('清空', { sm: true, onClick: () => { picked.clear(); generated = false; paintList(); paintOut(); } }),
        btn('🚀 生成用例', { kind: 'primary', sm: true, onClick: runGenerate })],
      body: h('div', null,
        h('div', { class: 'lw-qbox' },
          h('small', null, '待测需求（示意 · REQ-402）'),
          h('b', null, '「用户在调度页点击『重跑』，需要覆盖离线任务的已上线运行、已下线拦截、演练白名单试跑，校验入参 run_mode / dry_run 与返回错误码，并确认已下线任务试跑后不会误恢复定时调度。」')),
        h('div', { class: 'lw-ret-grid' },
          h('div', { class: 'lw-ret-left' }, budEl, listEl),
          h('div', { class: 'lw-ret-right' },
            h('div', { class: 'row', style: { marginBottom: '8px' } },
              h('b', { class: 'small' }, '📋 生成结果与检索打分'),
              h('span', { class: 'grow' }),
              btn('🚀 生成用例', { kind: 'primary', sm: true, onClick: runGenerate })),
            outEl))),
    });
    paintList();
    paintOut();
    return st.el;
  }

  /* ============ 05(a) 四种更新触发：四个迷你动画 ============ */
  function triggerDiag(el, sc, cfg) {
    const d = diagram({ w: 880, h: 178, maxWidth: 880 });
    cfg.nodes.forEach((n) => d.node(n.id, n));
    cfg.edges.forEach((e) => d.edge(e.id, e.a, e.b, Object.assign({ labelDy: -18 }, e.opt || {})));
    d.note('n', { x: 440, y: 150, text: cfg.note, tone: cfg.tone, temp: false });
    el.append(d.svg, h('p', { class: 'small', style: { marginTop: '10px', color: 'var(--text-2)' }, html: cfg.desc }));
    const eIds = cfg.edges.map((e) => e.id);
    const nIds = cfg.nodes.map((n) => n.id);
    loop(sc, async () => {
      d.set(nIds, '');
      for (let i = 0; i < eIds.length; i++) {
        d.set(nIds[i], 'active');
        await d.send(sc, eIds[i], { tone: cfg.tone, label: cfg.tok[i] || '', r: 11, dur: 580 });
      }
      d.set(nIds[nIds.length - 1], 'good');
      await sc.sleep(1100);
    }, 300);
  }

  function updateTriggers(scope) {
    return tabs(scope, [
      {
        label: '① 变更驱动',
        render(el, sc) {
          triggerDiag(el, sc, {
            tone: 'blue',
            nodes: [
              { id: 'a', x: 96, y: 70, w: 158, h: 56, label: '代码 / 需求变更', sub: '改了某个模块', icon: '✏️', tone: 'blue' },
              { id: 'b', x: 324, y: 70, w: 156, h: 56, label: '同一轮评估', sub: '查受影响的 Wiki 页', tone: 'violet' },
              { id: 'c', x: 552, y: 70, w: 156, h: 56, label: '7 天内复核', sub: '核对新旧口径', tone: 'orange' },
              { id: 'd', x: 780, y: 70, w: 152, h: 56, label: 'MR 更新入库', sub: '合入即生效', icon: '✅', tone: 'good' },
            ],
            edges: [
              { id: 'e1', a: 'a', b: 'b', opt: { label: '触发' } },
              { id: 'e2', a: 'b', b: 'c', opt: { label: '开复核' } },
              { id: 'e3', a: 'c', b: 'd', opt: { label: '提 MR' } },
            ],
            tok: ['变更', '≤7天', '合入'],
            note: '口径：改了模块就在同一轮评估，7 天内完成对应知识页复核',
            desc: '<b>什么时候触发：</b>业务模块有功能改动或下线。同一轮迭代里顺手评估要改哪几页，限定 <b>7 天内复核</b>，不攒到月底才想起来。',
          });
        },
      },
      {
        label: '② 操作经验',
        render(el, sc) {
          triggerDiag(el, sc, {
            tone: 'aqua',
            nodes: [
              { id: 'a', x: 96, y: 70, w: 158, h: 56, label: '踩到隐性边界', sub: '文档里没写', icon: '💡', tone: 'aqua' },
              { id: 'b', x: 324, y: 70, w: 156, h: 56, label: '定位原条目', sub: '不另建重复页', tone: 'violet' },
              { id: 'c', x: 552, y: 70, w: 156, h: 56, label: '同一轮补进去', sub: '补边界与例子', tone: 'blue' },
              { id: 'd', x: 780, y: 70, w: 152, h: 56, label: 'MR 合入沉淀', sub: '下次不再踩', icon: '✅', tone: 'good' },
            ],
            edges: [
              { id: 'e1', a: 'a', b: 'b', opt: { label: '先查' } },
              { id: 'e2', a: 'b', b: 'c', opt: { label: '就地补' } },
              { id: 'e3', a: 'c', b: 'd', opt: { label: '入库' } },
            ],
            tok: ['发现', '补原页', '沉淀'],
            note: '原则：同一轮补到原条目里，绝不为了图省事新建一堆重复页',
            desc: '<b>什么时候触发：</b>联调、测试或排障时发现一个文档没提的坑。同一轮里直接<b>补回原来那一页</b>的「边界与异常」，不另起炉灶造重复页。',
          });
        },
      },
      {
        label: '③ 需求准出',
        render(el, sc) {
          triggerDiag(el, sc, {
            tone: 'violet',
            nodes: [
              { id: 'a', x: 98, y: 70, w: 164, h: 58, label: '需求绑齐 5 件套', sub: 'PRD/系分/MR/测分/报告', icon: '📦', tone: 'blue' },
              { id: 'b', x: 326, y: 70, w: 156, h: 56, label: 'AI 起草 diff', sub: '按模板抽改多页', icon: '🤖', tone: 'violet' },
              { id: 'c', x: 552, y: 70, w: 156, h: 56, label: '提 Wiki MR', sub: '列出新增与冲突', tone: 'orange' },
              { id: 'd', x: 780, y: 70, w: 152, h: 56, label: '人审入库', sub: '随版本同步更新', icon: '✅', tone: 'good' },
            ],
            edges: [
              { id: 'e1', a: 'a', b: 'b', opt: { label: '喂资料' } },
              { id: 'e2', a: 'b', b: 'c', opt: { label: '起草' } },
              { id: 'e3', a: 'c', b: 'd', opt: { label: '人审' } },
            ],
            tok: ['5件套', 'diff', '合入'],
            note: '口径：需求单绑齐 PRD / 系分 / MR / 测分 / 报告，AI 起草 Wiki diff 提 MR，人审入库',
            desc: '<b>什么时候触发：</b>需求测完准备准出上线。此时资料最全——把五份文档绑齐喂给模型起草 Wiki 改动，提 MR 由人审完合入。',
          });
        },
      },
      {
        label: '④ 失败归因（重点闭环）',
        render(el, sc) {
          triggerDiag(el, sc, {
            tone: 'orange',
            nodes: [
              { id: 'a', x: 96, y: 70, w: 158, h: 56, label: '用例跑挂了', sub: '归因：知识缺/错/过期', icon: '❌', tone: 'bad' },
              { id: 'b', x: 324, y: 70, w: 162, h: 56, label: '谁的 case 谁改页', sub: '提 MR 修对应文档', icon: '✍️', tone: 'orange' },
              { id: 'c', x: 554, y: 70, w: 160, h: 56, label: '加进检索回归集', sub: '固化成一道回归题', icon: '🧪', tone: 'violet' },
              { id: 'd', x: 782, y: 70, w: 152, h: 56, label: '下次必查到新版', sub: '越用越准', icon: '✅', tone: 'good' },
            ],
            edges: [
              { id: 'e1', a: 'a', b: 'b', opt: { label: '归因' } },
              { id: 'e2', a: 'b', b: 'c', opt: { label: '+1 题' } },
              { id: 'e3', a: 'c', b: 'd', opt: { label: '验证' } },
            ],
            tok: ['失败', '改页', '回归'],
            note: '核心闭环：知识错/缺 → 谁的 case 谁修 → 加检索回归题 → 下次必须查到修订后的内容',
            desc: '<b>最关键的一条自愈通道：</b>用例失败后必须标原因。只要归因是<b>知识缺失、错误或过期</b>，没有专职管理员——<b>谁的 case 谁去 Git 改那页</b>，并把这条 case 加进检索回归集，确保下次生成一定查到修订后的版本。',
          });
        },
      },
    ]);
  }

  /* ============ 05(b) 互动：冲突裁判 ============ */
  function conflictJudge() {
    const CASES = [
      {
        title: '冲突 1：老文档 vs 线上实测和代码',
        a: 'Wiki 文档（2025-11 更新）：已下线任务手动运行返回 TASK_OFFLINE',
        b: '页面实测回读 + 现行代码：返回 TASK_STATUS_INVALID',
        opts: [
          { t: '信 Wiki 文档，把代码当成 bug 提给研发', ok: false, why: '搞反了权威顺序！当前页面回读和代码事实的权重高于文档，先确认是规则已改版而不是 bug。' },
          { t: '采信实测与代码，更新现行页，把旧页标 status: deprecated 保留不删', ok: true, why: '完全正确。权威顺序：页面回读 ＞ 代码 ＞ 文档；且旧口径只标 deprecated 保留历史追溯，不直接删文件。' },
          { t: '直接把旧 Wiki 文档删掉，改完现行页就行', ok: false, why: '采信方向对了，但不要直接删旧页。留着并标 deprecated，排查历史老工单时还能追得到，检索层会自动过滤它。' },
        ],
      },
      {
        title: '冲突 2：聊天记录 vs 已评审 Wiki',
        a: '群聊里有人顺口说了一句：「手动运行单日上限好像改成 10 次了」',
        b: '刚通过 MR 评审的 Wiki 文档（附 PRD v2 来源）：单日上限 5 次',
        opts: [
          { t: '聊天记录时间最新，直接把文档改成 10 次', ok: false, why: '聊天记录权重低于已评审文档，而且口头说法经常漏前提（比如只针对某个白名单项目）。' },
          { t: '现行先信已评审文档；如果怀疑真变了，去查代码或实测回读再决定改不改', ok: true, why: '对了！权威顺序里「文档 ＞ 聊天记录」。想推翻文档，必须拿更高级的证据（代码或页面实测）来证。' },
          { t: '让大模型自己判断 5 次和 10 次哪个更合理', ok: false, why: 'AI 生成内容的权威等级排在最末位，绝不能由它拍板业务口径。' },
        ],
      },
      {
        title: '冲突 3：两份同级文档打架、代码还没落地',
        a: '上个月已合入的 PRD v1（已上线）：单日上限 3 次',
        b: '本周刚提的 PRD v2（代码尚未合入、未发版）：单日上限 5 次',
        opts: [
          { t: '直接用 5 次覆盖掉现行页里的 3 次', ok: false, why: '代码还没合入、线上还是 3 次！现在覆盖会导致还没发版前的所有回归用例全挂。' },
          { t: '两边证据都留着，标 CONFLICT 待人审，等研发合入或人拍板后再定现行口径', ok: true, why: '对了！证据等级里的 CONFLICT 就是干这个的：拿不准或未生效时保留双方证据进人审，不硬覆盖。' },
          { t: '折中写成 4 次，两边都照顾一下', ok: false, why: '业务规则非黑即白，瞎折中会两边全错。' },
        ],
      },
    ];

    let cur = 0;
    const picked = {};
    const bodyEl = h('div');
    const navSeg = seg({
      options: CASES.map((c, i) => ({ value: i, label: '冲突 ' + (i + 1) })),
      value: 0,
      onChange: (v) => { cur = v; paint(); },
    });

    function paint() {
      const c = CASES[cur];
      const chosen = picked[cur];
      bodyEl.textContent = '';
      bodyEl.append(
        h('h4', { style: { marginBottom: '10px' } }, c.title),
        h('div', { class: 'grid c2', style: { marginBottom: '10px' } },
          h('div', { class: 'card tinted tone-blue', style: { padding: '12px 14px' } }, h('small', { class: 'muted' }, '说法 A'), h('div', { style: { fontSize: '14px', marginTop: '3px' } }, c.a)),
          h('div', { class: 'card tinted tone-orange', style: { padding: '12px 14px' } }, h('small', { class: 'muted' }, '说法 B'), h('div', { style: { fontSize: '14px', marginTop: '3px' } }, c.b))),
        h('div', { class: 'lw-cj-opts' }, c.opts.map((op, i) =>
          h('button', {
            type: 'button',
            class: 'lw-cj-btn' + (chosen === i ? (op.ok ? ' ok' : ' no') : ''),
            onclick: () => { picked[cur] = i; paint(); },
          }, op.t))));
      if (chosen != null) {
        const op = c.opts[chosen];
        bodyEl.appendChild(h('div', { class: 'lw-verdict ' + (op.ok ? 'good' : 'bad'), style: { marginTop: '10px' } },
          h('b', null, op.ok ? '✅ 判对了：' : '❌ 再想想：'), op.why));
      } else {
        bodyEl.appendChild(h('div', { class: 'small muted', style: { marginTop: '8px' } }, '选一个裁决方式，看对应的规则和理由。'));
      }
    }

    const st = stage({
      bar: [h('b', null, '⚖️ 互动：冲突裁判'), navSeg, h('span', { class: 'grow' }), demo('3 组示意冲突')],
      body: bodyEl,
    });
    paint();
    return st.el;
  }

  /* ============ 06(b) 排查三问：可点击诊断树 ============ */
  function triageTree() {
    const REASONS = [
      { k: '路由错', fix: '检查需求页 wiki/需求/<号>.md 是否漏挂了关联链接，补齐入口映射。' },
      { k: '孤立页 / 断链', fix: '页面写了但忘了登记进 index.md，或双链路径拼错 → 挂进目录并跑断链单测。' },
      { k: '术语别称对不上', fix: '需求写「成交额 / 跑一下」，文档写「GMV / RunTaskNow」→ 补 glossary 与页头 aliases，查询前做扩写。' },
      { k: '过滤条件误筛', fix: '检查页头 status 是否误标成 deprecated，或目录路径范围收得太窄。' },
      { k: '噪声淹没', fix: '某篇大页塞了三四个主题导致正文太长 → 拆成「一页一主题」的小页，收紧单次阅读范围。' },
    ];
    let step1 = null, step2 = null, step3 = null;
    const box = h('div', { class: 'lw-tri' });

    function paint() {
      box.textContent = '';
      box.appendChild(h('div', { class: 'lw-tri-q' },
        h('i', null, '问 1'),
        h('b', null, '金标页（正确答案）在不在知识库里？'),
        h('span', { class: 'row' },
          btn('在库里', { sm: true, class: step1 === true ? 'on' : '', onClick: () => { step1 = true; step2 = null; step3 = null; paint(); } }),
          btn('不在 / 已过期', { sm: true, class: step1 === false ? 'on' : '', onClick: () => { step1 = false; step2 = null; step3 = null; paint(); } }))));

      if (step1 === false) {
        box.appendChild(h('div', { class: 'lw-tri-r bad fade-in' },
          h('b', null, '定位：知识缺失 / 过期（别折腾检索算法了，库里压根没东西）'),
          h('span', null, '修法：走失败归因回流——补写知识页或把旧页标 deprecated 更新新口径，提 MR 合入，再加进检索回归集。')));
      }

      if (step1 === true) {
        box.appendChild(h('div', { class: 'lw-tri-q fade-in' },
          h('i', null, '问 2'),
          h('b', null, '这次召回回来的结果里，有没有这一页？'),
          h('span', { class: 'row' },
            btn('召回到了', { sm: true, class: step2 === true ? 'on' : '', onClick: () => { step2 = true; step3 = null; paint(); } }),
            btn('没召回到', { sm: true, class: step2 === false ? 'on' : '', onClick: () => { step2 = false; step3 = null; paint(); } }))));
      }

      if (step1 === true && step2 === false) {
        box.appendChild(h('div', { class: 'lw-tri-r warn fade-in' },
          h('b', null, '定位：召回环节掉了链子（最常见，按下面 5 类逐个排）'),
          h('div', { class: 'lw-tri-sub' }, REASONS.map((r) =>
            h('div', { class: 'lw-tri-sub-i' }, h('b', null, r.k + '：'), h('span', null, r.fix))))));
      }

      if (step1 === true && step2 === true) {
        box.appendChild(h('div', { class: 'lw-tri-q fade-in' },
          h('i', null, '问 3'),
          h('b', null, '都读进上下文了，模型生成用例时用没用它？'),
          h('span', { class: 'row' },
            btn('用了', { sm: true, class: step3 === true ? 'on' : '', onClick: () => { step3 = true; paint(); } }),
            btn('没用 / 照样写错', { sm: true, class: step3 === false ? 'on' : '', onClick: () => { step3 = false; paint(); } }))));
      }

      if (step1 === true && step2 === true && step3 === false) {
        box.appendChild(h('div', { class: 'lw-tri-r warn fade-in' },
          h('b', null, '定位：召回了但模型没遵守（注意力被淹没或约束太松）'),
          h('span', null, '修法：① 在 Skill Prompt 里加硬约束；② 把散文规则改成结构化表格与 R1/R2 编号；③ 加上生成后「引用回查」，没标出处或对不上的直接打回。')));
      }

      if (step1 === true && step2 === true && step3 === true) {
        box.appendChild(h('div', { class: 'lw-tri-r good fade-in' },
          h('b', null, '定位：知识库和召回都没问题 ✓'),
          h('span', null, '知识在、查到了、也用了。去查下游：是用例脚本写错了，环境抖了，还是产品本身真有 bug。')));
      }

      if (step1 != null) {
        box.appendChild(h('div', null, btn('↺ 重新诊断', { sm: true, onClick: () => { step1 = step2 = step3 = null; paint(); } })));
      }
    }
    paint();
    return box;
  }

  /* ============ 06(c) 互动：调优台（8 条示意评测集 + 6 个修法开关） ============ */
  function tuningBench() {
    const FIXES = [
      { id: 'alias', label: '补别名表（aliases / glossary）', why: '把「成交额 ↔ GMV」「跑一下任务 ↔ RunTaskNow」写进术语表和页头 aliases，修好 E2、E3 两条术语鸿沟。' },
      { id: 'summary', label: '改写 index.md 摘要', why: '原摘要只写了「任务状态」，改成「上线/下线/冻结状态流转与下线停止约束」后，模型扫目录一眼命中 E4。' },
      { id: 'split', label: '拆大页（一页一主题）', why: '把 3,200 tok 的「调度大全」拆成独立小页，E5 的核心上限规则不再被大页无关段落淹没，噪声和平均上下文一起大降。' },
      { id: 'orphan', label: '修孤立页（挂进 index.md）', why: '把漏挂目录的「演练白名单规则.md」补进 index.md 和需求页，E6 立刻从 0 命中变成稳定召回。' },
      { id: 'skill', label: 'Skill 强制查询清单', why: 'Skill 强制生成前先列查询清单、必查接口契约，堵住模型偷懒跳过查契约的习惯，修好 E7。' },
      { id: 'bm25', label: '给 index 加一层 BM25 入口', why: '文档涨到几百篇后，扫长目录会漏冷门错误码；给标题+摘要+别名建 BM25 入口索引，精准定位 E8 路径。' },
    ];

    const ROWS = [
      { id: 'E1', req: 'REQ-402 手动运行基本拦截', gold: '手动运行任务规则.md', need: null, baseNoise: 12, fixedNoise: 8, baseTok: 1850, fixedTok: 1710, failWhy: '基础需求直连（初始已过）' },
      { id: 'E2', req: '核对报表「成交额」统计口径', gold: 'GMV 口径定义.md', need: 'alias', baseNoise: 45, fixedNoise: 6, baseTok: 2100, fixedTok: 1520, failWhy: '术语鸿沟：文档只写 GMV，没挂「成交额」别名' },
      { id: 'E3', req: '「跑一下任务」触发异常校验', gold: 'RunTaskNow.md', need: 'alias', baseNoise: 42, fixedNoise: 8, baseTok: 2250, fixedTok: 1680, failWhy: '术语鸿沟：口语对不上接口名' },
      { id: 'E4', req: '已下线任务试跑后定时调度状态', gold: '任务生命周期状态机.md', need: 'summary', baseNoise: 38, fixedNoise: 10, baseTok: 2400, fixedTok: 1760, failWhy: 'index 摘要写得太笼统，模型扫目录没看出来相关' },
      { id: 'E5', req: '手动运行单日次数上限校验', gold: '手动运行任务规则.md', need: 'split', baseNoise: 72, fixedNoise: 9, baseTok: 4600, fixedTok: 1750, failWhy: '塞在 3,200 tok 大页里，噪声 72% 把规则淹没' },
      { id: 'E6', req: '演练白名单 24 小时到期回收', gold: '演练白名单规则.md', need: 'orphan', baseNoise: 40, fixedNoise: 8, baseTok: 2300, fixedTok: 1620, failWhy: '孤立页：写了文档但忘了挂进 index.md' },
      { id: 'E7', req: '校验 dry_run 与 run_mode 枚举', gold: 'RunTaskNow.md', need: 'skill', baseNoise: 35, fixedNoise: 7, baseTok: 2050, fixedTok: 1650, failWhy: '模型偷懒没查接口契约，直接凭印象编参数' },
      { id: 'E8', req: '大库下查冷门码 ERR_QUOTA_BURST', gold: '限流错误码表.md', need: 'bm25', baseNoise: 52, fixedNoise: 10, baseTok: 3450, fixedTok: 1840, failWhy: '目录拉到几百行后，纯扫目录漏掉冷门错误码' },
    ];

    const on = new Set();
    let lastFix = null;
    const statsEl = h('div', { class: 'lw-tune-stats' });
    const swEl = h('div', { class: 'lw-tune-sw' });
    const noteEl = h('div', { class: 'lw-verdict' });
    const tblWrap = h('div', { class: 'lw-xs' });

    function paint() {
      let passN = 0, noiseSum = 0, tokSum = 0;
      const bodyRows = ROWS.map((r) => {
        const ok = !r.need || on.has(r.need);
        if (ok) passN += 1;
        const n = ok ? r.fixedNoise : r.baseNoise;
        const t = ok ? r.fixedTok : r.baseTok;
        noiseSum += n;
        tokSum += t;
        const justFixed = lastFix && r.need === lastFix && on.has(lastFix);
        return h('tr', { class: justFixed ? 'lw-tr-just' : ok ? 'lw-tr-ok' : 'lw-tr-bad' },
          h('td', { class: 'mono', data: { col: '样本' } }, r.id),
          h('td', { data: { col: '测试需求' } }, r.req),
          h('td', { class: 'mono small', data: { col: '金标页' } }, r.gold),
          h('td', { data: { col: '状态' } }, ok ? chip('✓ 命中', 'good', true) : chip('✕ 漏召回', 'bad', true)),
          h('td', { class: 'small muted', data: { col: '根因' } }, ok ? (r.need ? '已由「' + FIXES.find((f) => f.id === r.need).label.split('（')[0] + '」修好' : r.failWhy) : r.failWhy));
      });

      const recallPct = Math.round((passN / ROWS.length) * 100);
      const avgNoise = Math.round(noiseSum / ROWS.length);
      const avgTok = Math.round(tokSum / ROWS.length);

      statsEl.textContent = '';
      statsEl.append(
        h('div', { class: 'lw-ts-item ' + (recallPct >= 88 ? 'good' : recallPct >= 50 ? 'warn' : 'bad') },
          h('small', null, '金标 Recall'), h('b', null, recallPct + '%'), h('span', null, passN + ' / ' + ROWS.length + ' 条命中')),
        h('div', { class: 'lw-ts-item ' + (avgNoise <= 15 ? 'good' : avgNoise <= 30 ? 'warn' : 'bad') },
          h('small', null, '平均噪声率'), h('b', null, avgNoise + '%'), h('span', null, '越低越干净')),
        h('div', { class: 'lw-ts-item ' + (avgTok <= 2000 ? 'good' : 'warn') },
          h('small', null, '平均上下文占用'), h('b', null, avgTok + ' tok'), h('span', null, '演示估算')));

      swEl.textContent = '';
      FIXES.forEach((f) => {
        const active = on.has(f.id);
        swEl.appendChild(h('button', {
          type: 'button',
          class: 'lw-sw-btn' + (active ? ' on' : ''),
          onclick: () => {
            if (active) { on.delete(f.id); lastFix = null; }
            else { on.add(f.id); lastFix = f.id; }
            paint();
          },
        }, h('span', { class: 'lw-sw-dot' }), h('span', null, f.label)));
      });

      if (lastFix && on.has(lastFix)) {
        const f = FIXES.find((x) => x.id === lastFix);
        noteEl.className = 'lw-verdict good';
        noteEl.innerHTML = '<b>打开「' + f.label + '」后：</b>' + f.why;
      } else if (on.size === FIXES.length) {
        noteEl.className = 'lw-verdict good';
        noteEl.innerHTML = '<b>6 项修法全开：</b>8 条全部变绿，Recall 升到 100%，噪声降到 8%，上下文还更省。关键不是盲目堆模型，而是对症修索引、别名、页粒度和约束。';
      } else if (on.size === 0) {
        noteEl.className = 'lw-verdict';
        noteEl.textContent = '点开上面的任意一个调优开关，看表格里哪几条立刻变绿、指标怎么动。';
      } else {
        noteEl.className = 'lw-verdict';
        noteEl.textContent = '已开启 ' + on.size + ' / ' + FIXES.length + ' 项修法。继续打开其它开关，看看剩下几条分别卡在哪。';
      }

      tblWrap.textContent = '';
      tblWrap.appendChild(h('table', { class: 'tbl lw-tune-tbl' },
        h('thead', null, h('tr', null, ['样本', '测试需求（示意）', '金标页', '状态', '根因 / 修复说明'].map((c) => h('th', null, c)))),
        h('tbody', null, bodyRows)));
    }

    const st = stage({
      bar: [h('b', null, '🎛️ 互动：召回调优台（8 条示意评测集）'), demo('演示数据'), h('span', { class: 'grow' }),
        btn('一键全开', { sm: true, onClick: () => { FIXES.forEach((f) => on.add(f.id)); lastFix = null; paint(); } }),
        btn('↺ 全关重置', { sm: true, onClick: () => { on.clear(); lastFix = null; paint(); } })],
      body: h('div', null,
        statsEl,
        h('div', { class: 'lw-subcap' }, '点选调优开关（逐个对症修）：'),
        swEl,
        noteEl,
        h('div', { class: 'lw-tune-wrap', style: { marginTop: '12px' } }, tblWrap)),
    });
    paint();
    return st.el;
  }

  /* ============ 06(d) 规模大了怎么办：按规模切档 ============ */
  function scaleGuide() {
    const TIERS = {
      small: {
        title: '几十～几百篇（当前项目主力）',
        tag: '已落地', tone: 'good',
        summary: '单层 <code>index.md</code> + 清晰目录 + 需求页 + <code>read_wiki(path)</code>，精确词用 <code>grep</code> 兜底。',
        pros: '结构最轻、零运维成本；Markdown 改完合入 Git 立刻生效，没有索引同步滞后。',
        limit: '涨到几百篇以上时，单个 <code>index.md</code> 会拉长到几百行，模型扫一遍容易漏冷门页。',
        arch: 'Git 仓库（Markdown 原文）\n  └─ index.md（几十行总目录）+ glossary.md\n       ├─ 需求页 / 扫目录 → read_wiki(path) 读全文\n       └─ 精确接口名 / 错误码 → grep 兜底',
      },
      mid: {
        title: '几百～几千篇（加一层轻量派生入口索引）',
        tag: '演进方案', tone: 'violet',
        summary: '正文<b>依然不切块</b>。只把每页的 <code>front-matter</code> 抽成一条入口记录（标题 + 摘要 + 别名），先建 <b>BM25</b>（按词频和稀缺度打分的关键词检索）；评测显示语义失配时再加短摘要向量，两路用 <b>RRF</b>（倒数排名融合）合并排名。<b>只返回路径</b>，正文仍用 <code>read_wiki</code> 读全文；索引是派生物，随时可从 <code>wiki/</code> 重建。',
        pros: '既扛得住几千篇规模和中文别称，又保住正文完整不被切碎；几千条入口用轻量本地索引毫秒级算完。',
        limit: '索引是派生工件，需要随 MR 合入按内容哈希增量更新，并定期对账「索引条目数 vs 文件数」。',
        arch: 'wiki/*.md（唯一真源，正文不切块）\n  └─ 抽入口记录 → {path, title, summary, aliases, status}\n       ├─ 第一路：BM25 倒排（关键词 + 别名表）\n       └─ 第二路（按需）：短摘要向量 → RRF 融合 + 过滤 deprecated\n            └─ search_wiki 只回路径 → read_wiki 拿全文',
      },
      large: {
        title: '十万～百万级语料（混合检索 RAG 主场）',
        tag: '适用边界', tone: 'orange',
        summary: '到了百万级历史工单、高并发低延迟的模糊搜，别硬用 LLM-Wiki。交给生产级混合检索 RAG（BM25 + 向量 → RRF → 重排 → 父子块回填）。',
        pros: '水平扩展、毫秒响应、权限与版本过滤成熟。',
        limit: '切分与同步链条重；与 Agent 衔接时，同样建议封装成「先返路径和摘要、按需展开全文」的工具。',
        arch: '海量语料（百万级工单 / 全公司文档）\n  └─ BM25 + 向量 → RRF → 重排 → 父子块回填\n       └─ 封装为检索工具供 Agent 按需调用',
      },
    };

    let cur = 'small';
    const box = h('div', { class: 'lw-tier' });
    function paint() {
      const t = TIERS[cur];
      box.textContent = '';
      box.append(
        h('div', { class: 'row', style: { marginBottom: '8px' } }, h('h4', null, t.title), chip(t.tag, t.tone)),
        h('p', { style: { fontSize: '14.5px', color: 'var(--text-2)' }, html: t.summary }),
        code(t.arch),
        h('div', { class: 'grid c2', style: { marginTop: '12px' } },
          h('div', { class: 'card tinted tone-good' }, h('h4', null, '为什么这一档合适'), h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: t.pros })),
          h('div', { class: 'card tinted tone-warn' }, h('h4', null, '这一档的边界'), h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: t.limit }))));
    }
    const pick = seg({
      options: [
        { value: 'small', label: '几十～几百篇（当前）' },
        { value: 'mid', label: '几百～几千篇（派生入口索引）' },
        { value: 'large', label: '百万级（混合 RAG）' },
      ],
      value: 'small',
      onChange: (v) => { cur = v; paint(); },
    });
    paint();
    return h('div', { class: 'col' }, pick, box);
  }

  /* ============ 07 传统 RAG 切块 vs LLM-Wiki 整篇（保留并精简） ============ */
  function ragCompare() {
    const CASES = {
      rule: {
        label: '问题 A · 规则与例外',
        q: '「已下线但开启了紧急演练白名单的任务，手动运行会怎样？返回什么错误码？」',
        wikiPath: 'wiki/调度/手动运行任务规则.md',
        wikiNote: '按需求号定位核心页（整套需求约 3 篇），规则、例外、错误码表全在同一页里，一次读完。',
        docTitle: 'wiki/调度/手动运行任务规则.md（示意文档 · 约 550 字）',
        atoms: [
          { id: 'a1', tag: 'R1 基本规则', need: true, len: 95, text: '【R1 基本规则】页面点击「重跑 / 运行」对应后端接口 RunTaskNow。默认情况下，已下线（OFFLINE）任务一律禁止手动运行。' },
          { id: 'a2', tag: '前置参数', need: false, len: 105, text: '【前置参数】调用前需传 task_id 与 run_mode（once / backfill），操作人必须具备项目写权限，请求头带链路标识。' },
          { id: 'a3', tag: 'R3 关键例外', need: true, len: 105, text: '【R3 关键例外】若任务带「紧急演练白名单」标签，已下线任务允许在演练环境传 dry_run=true 只读试跑一次。' },
          { id: 'a4', tag: '错误码表头', need: true, len: 65, text: '【错误码表】| 场景 | 返回码 | 说明 |（不能脱离表头看）' },
          { id: 'a5', tag: '错误码行', need: true, len: 85, text: '| 普通已下线拒绝 | TASK_STATUS_INVALID | 阻断执行 |\n| 白名单试跑成功 | DRY_RUN_OK | 仅演练环境生效 |' },
          { id: 'a6', tag: '历史备注', need: false, len: 95, text: '【变更记录】2025 年老版本曾用 TASK_OFFLINE，现已废弃；定时调度与补数据并发限流见另一篇。' },
        ],
        noisePool: [
          { src: 'wiki/调度/Flink 流任务手动重启.md', len: 160, text: 'Flink 流任务手动重启策略：最多保留 3 次 Checkpoint，失败后自动回滚到上一个保存点…' },
          { src: 'wiki/计费/免费版实例配额.md', len: 180, text: '免费试用版项目每天最多手动触发 50 次计算实例，超额返回 QUOTA_EXCEEDED…' },
          { src: 'wiki/归档/旧版运行错误码（2025）.md', len: 170, text: '【旧版已废弃】任务停止后手动点击运行默认返回 TASK_OFFLINE，由前端弹窗提示用户先上线…' },
        ],
      },
      field: {
        label: '问题 B · 同名字段串台',
        q: '「Spark 引擎下，字段 retry_mode = fast 是什么含义？会不会重置上游依赖？」',
        wikiPath: 'wiki/调度/Spark 重跑参数口径.md',
        wikiNote: '按模块目录直接定位到 Spark 页，路径本身就指明了引擎，不会串到 Flink 里。',
        docTitle: 'wiki/调度/Spark 重跑参数口径.md（示意文档 · 约 490 字）',
        atoms: [
          { id: 'b1', tag: '适用范围', need: true, len: 80, text: '【范围：仅 Spark 批处理引擎】本页定义 Spark 离线任务失败重跑的参数口径，与 Flink 不互通。' },
          { id: 'b2', tag: '字段定义', need: true, len: 105, text: '【retry_mode = fast】在 Spark 下表示「仅重跑失败的单个节点」，跳过上游依赖检查，复用上游最近成功分区。' },
          { id: 'b3', tag: '风险例外', need: true, len: 105, text: '【注意】若上游分区当天已被重刷，fast 模式不会自动感知，需改用 retry_mode = cascade 连带校验上游。' },
          { id: 'b4', tag: '其他枚举', need: false, len: 100, text: '【其他枚举】retry_mode = normal 按默认队列排队重跑；最大重试次数默认 3 次。' },
          { id: 'b5', tag: '排障入口', need: false, len: 100, text: '【排障】重跑失败按 request_id 查调度日志，核对任务快照版本。' },
        ],
        noisePool: [
          { src: 'wiki/调度/Flink 重跑参数口径.md', len: 175, text: '【Flink 引擎 · 相似干扰】retry_mode = fast 表示立刻从内存状态快速恢复并重建上游消费位点（与 Spark 含义相反）…' },
          { src: 'wiki/调度/Hive 重跑参数口径.md', len: 165, text: '【Hive 引擎 · 相似干扰】retry_mode = fast 自动清理临时目录并重算当前分区…' },
          { src: 'wiki/告警/消息聚合发送规则.md', len: 160, text: '【告警配置】任务重跑连续失败 2 次触发告警，5 秒内同收件人告警合并发送…' },
        ],
      },
    };

    let cid = 'rule', chunkSize = 130, topK = 3;
    const qBox = h('div', { class: 'lw-qbox' });
    const ragChunks = h('div', { class: 'lw-chunks' });
    const ragStats = h('div', { class: 'lw-stats' });
    const ragVerdict = h('div', { class: 'lw-verdict' });
    const wikiView = h('div', { class: 'lw-wikiview' });
    const wikiStats = h('div', { class: 'lw-stats' });
    const wikiVerdict = h('div', { class: 'lw-verdict good' });

    function sliceDoc(atoms, size) {
      const out = [];
      let cur = { atoms: [], len: 0 };
      atoms.forEach((a) => {
        if (cur.atoms.length && cur.len + a.len > size) { out.push(cur); cur = { atoms: [], len: 0 }; }
        cur.atoms.push(a); cur.len += a.len;
      });
      if (cur.atoms.length) out.push(cur);
      return out;
    }

    function update() {
      const c = CASES[cid];
      qBox.textContent = '';
      qBox.append(h('small', null, '同一个提问（示意）'), h('b', null, c.q));

      const blocks = sliceDoc(c.atoms, chunkSize);
      const totalNeed = c.atoms.filter((a) => a.need).length;
      const picked = [];
      const noiseCount = cid === 'field' ? Math.min(c.noisePool.length, Math.max(1, topK - 1)) : Math.min(c.noisePool.length, Math.max(0, topK - (chunkSize < 200 ? 2 : 1)));
      const docPickCount = Math.max(1, topK - noiseCount);

      blocks.slice(0, docPickCount).forEach((b, idx) => picked.push({ kind: 'doc', idx, atoms: b.atoms, len: b.len }));
      for (let i = 0; i < noiseCount; i++) {
        const ns = c.noisePool[i % c.noisePool.length];
        picked.push({ kind: 'noise', src: ns.src, text: ns.text, len: Math.max(ns.len, Math.round(chunkSize * 0.85)) });
      }

      const gotAtoms = new Set();
      picked.filter((p) => p.kind === 'doc').forEach((p) => p.atoms.forEach((a) => { if (a.need) gotAtoms.add(a.id); }));
      const needHit = gotAtoms.size;
      const ragChars = picked.reduce((s, p) => s + p.len, 0);
      const noiseChars = picked.reduce((s, p) => s + (p.kind === 'noise' ? p.len : p.atoms.filter((a) => !a.need).reduce((x, a) => x + a.len, 0)), 0);
      const noisePct = Math.round((noiseChars / Math.max(1, ragChars)) * 100);
      const brokenTable = cid === 'rule' && (gotAtoms.has('a4') !== gotAtoms.has('a5'));
      const crossEngine = cid === 'field' && noiseCount > 0;

      ragChunks.textContent = '';
      ragChunks.appendChild(h('div', { class: 'small muted', style: { marginBottom: '6px' } }, c.docTitle + ' → 切成 ' + blocks.length + ' 块，向量捞 Top-' + topK + '：'));
      picked.forEach((p, i) => {
        if (p.kind === 'doc') {
          const tags = p.atoms.map((a) => a.tag).join(' + ');
          const hasNeed = p.atoms.some((a) => a.need);
          ragChunks.appendChild(h('div', { class: 'lw-chunk ' + (hasNeed ? 'hit' : 'pad') },
            h('div', { class: 'lw-ch-h' }, h('b', null, 'Chunk #' + (p.idx + 1) + '（' + tags + '）'), h('span', { class: 'mono' }, '约 ' + p.len + ' 字')),
            h('div', { class: 'lw-ch-b' }, p.atoms.map((a) => a.text).join(' '))));
        } else {
          ragChunks.appendChild(h('div', { class: 'lw-chunk noise' },
            h('div', { class: 'lw-ch-h' }, h('b', null, '⚠️ 误召回：' + p.src), h('span', { class: 'mono' }, 'Top-' + (i + 1) + ' · 约 ' + p.len + ' 字')),
            h('div', { class: 'lw-ch-b' }, p.text)));
        }
      });

      ragStats.textContent = '';
      ragStats.append(
        h('span', { class: needHit < totalNeed ? 'bad' : 'good' }, '关键信息 ', h('b', null, needHit + ' / ' + totalNeed)),
        h('span', { class: noisePct >= 45 ? 'warn' : '' }, '无关噪声 ', h('b', null, noisePct + '%')),
        h('span', null, '喂给模型 ', h('b', null, '约 ' + ragChars + ' 字')));

      if (needHit < totalNeed && crossEngine) {
        ragVerdict.className = 'lw-verdict bad';
        ragVerdict.innerHTML = '<b>切太小 + 同名串台：</b>只拿回 ' + needHit + '/' + totalNeed + ' 处关键信息，还捞回了 <b>Flink / Hive 同名字段</b>（含义相反！）。';
      } else if (needHit < totalNeed) {
        ragVerdict.className = 'lw-verdict bad';
        ragVerdict.innerHTML = '<b>切块把规则拆散了：</b>只拿到 ' + needHit + '/' + totalNeed + ' 处。' + (brokenTable ? '错误码表头和数据行被拆开了，' : '规则和例外切在不同块里，') + '断言容易写反。';
      } else if (crossEngine) {
        ragVerdict.className = 'lw-verdict bad';
        ragVerdict.innerHTML = '<b>长得像，但口径串台：</b>向量只比字面像不像，顺带捞回了 <b>Flink / Hive 同名字段</b>。';
      } else if (noisePct >= 50 || ragChars > 900) {
        ragVerdict.className = 'lw-verdict warn';
        ragVerdict.innerHTML = '<b>块太大 / Top-K 太高：</b>信息凑齐了，但拖进 <b>' + noisePct + '% 无关噪声</b>，撑爆上下文还干扰判断。';
      } else {
        ragVerdict.className = 'lw-verdict warn';
        ragVerdict.innerHTML = '<b>勉强凑齐，但很脆弱：</b>换一篇长度不同的文档，切点一偏就又拆散。';
      }

      wikiView.textContent = '';
      wikiView.append(
        h('div', { class: 'lw-trace' },
          h('div', null, h('span', { class: 'lw-step-tag' }, '1'), '需求页 / ', h('code', null, 'index.md'), ' → 锁定 ', h('code', null, c.wikiPath)),
          h('div', null, h('span', { class: 'lw-step-tag' }, '2'), '调 ', h('code', null, 'read_wiki("' + c.wikiPath + '")'), ' → 整篇读入')),
        h('div', { class: 'lw-fulldoc' },
          h('div', { class: 'lw-fulldoc-h' }, h('b', null, '📘 ' + c.wikiPath), h('span', { class: 'lw-pill-ok' }, '整篇 · 0 切碎')),
          c.atoms.map((a) => h('p', { class: a.need ? 'lw-hl' : '' }, a.text))));

      const fullChars = c.atoms.reduce((s, a) => s + a.len, 0);
      wikiStats.textContent = '';
      wikiStats.append(
        h('span', { class: 'good' }, '关键信息 ', h('b', null, totalNeed + ' / ' + totalNeed)),
        h('span', { class: 'good' }, '跨引擎串台 ', h('b', null, '0')),
        h('span', null, '整篇读入 ', h('b', null, '约 ' + fullChars + ' 字')));
      wikiVerdict.innerHTML = '<b>用上下文换相关性：</b>' + c.wikiNote;
    }

    const caseSeg = seg({ options: Object.keys(CASES).map((k) => ({ value: k, label: CASES[k].label })), value: 'rule', onChange: (v) => { cid = v; update(); } });
    const slSize = slider({ label: '传统 RAG 切块大小', min: 90, max: 520, step: 10, value: chunkSize, fmt: (v) => v + ' 字', onInput: (v) => { chunkSize = v; update(); } });
    const slK = slider({ label: '召回条数 Top-K', min: 2, max: 5, step: 1, value: topK, fmt: (v) => 'Top-' + v, onInput: (v) => { topK = v; update(); } });

    const st = stage({
      bar: [caseSeg, h('span', { class: 'grow' }), demo('文档与字数为演示数据')],
      body: h('div', null,
        qBox,
        h('div', { class: 'lw-ctrl-row' }, slSize, slK),
        h('div', { class: 'grid c2 lw-cmp-grid' },
          h('div', { class: 'lw-pane' },
            h('div', { class: 'lw-pane-h' }, h('b', null, '🧺 传统 RAG（切块 + 向量）'), chip('受切块影响', 'orange')),
            ragChunks, ragStats, ragVerdict),
          h('div', { class: 'lw-pane' },
            h('div', { class: 'lw-pane-h' }, h('b', null, '📘 LLM-Wiki（索引 + 整篇读）'), chip('不切块', 'violet')),
            wikiView, wikiStats, wikiVerdict))),
    });
    update();
    return st.el;
  }

  /* ============ 页面注册 ============ */
  Viz.register({
    id: 'llmwiki',
    group: 'ai',
    icon: '📘',
    title: 'LLM-Wiki：业务知识怎么存、怎么提、怎么找与调优',
    short: 'LLM-Wiki',
    tags: ['Git + Markdown', '渐进式查找', '召回调优'],
    lead: '上一页讲了三层知识怎么分流，这一页只钻进 <b>LLM-Wiki</b> 这一层。不讲空概念，直接把五件最具体的事摊开：知识页长什么样、新资料怎么拆进去、生成用例时模型一步步怎么查、过期冲突怎么管、召回不准怎么调。',
    resume: '主导测试能力 AI 化落地，建设 5 个核心 Skill，覆盖数据构造、任务构造、用例生成、用例转自动化、线上问题自动回流。<span class="muted">（LLM-Wiki 是这些 Skill 查业务规则用的知识层，8 月上线，简历里没有单独展开。）</span>',
    css: `
.m-llmwiki .sec { scroll-margin-top: 72px; }
.m-llmwiki .lw-demo { font-size: 11.5px; font-weight: 500; color: var(--text-3); border: 1px dashed var(--border-strong); border-radius: 999px; padding: 0 8px; white-space: nowrap; }
.m-llmwiki .lw-xs { overflow-x: auto; }
.m-llmwiki .lw-tcard { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 6px 10px; }
.m-llmwiki .lw-tcard .tbl { min-width: 580px; }
.m-llmwiki .lw-tcard .tbl td:first-child { white-space: nowrap; font-weight: 600; }
.m-llmwiki .lw-subcap { font-size: 12.5px; font-weight: 650; color: var(--text-3); margin: 10px 0 6px; }
.m-llmwiki .lw-subh { font-size: 16.5px; font-weight: 700; margin: 22px 0 8px; }
.m-llmwiki .lw-bad-txt { color: color-mix(in srgb, var(--bad) 76%, var(--text)); font-weight: 650; }
.m-llmwiki .lw-verdict { font-size: 13.5px; color: var(--text-2); padding: 9px 12px; border-radius: var(--radius-sm); border-left: 3px solid var(--border-strong); background: var(--surface-2); line-height: 1.55; }
.m-llmwiki .lw-verdict b { color: var(--text); }
.m-llmwiki .lw-verdict.good { border-left-color: var(--good); background: color-mix(in srgb, var(--good) 8%, var(--surface)); }
.m-llmwiki .lw-verdict.bad { border-left-color: var(--bad); background: color-mix(in srgb, var(--bad) 8%, var(--surface)); }
.m-llmwiki .lw-verdict.warn { border-left-color: var(--warn); background: color-mix(in srgb, var(--warn) 10%, var(--surface)); }

/* 01 五问卡片 */
.m-llmwiki .lw-q5 { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; margin: 14px 0 16px; }
.m-llmwiki .lw-q5-card { appearance: none; font-family: inherit; text-align: left; cursor: pointer; padding: 12px 13px; border-radius: var(--radius); border: 1px solid color-mix(in srgb, var(--tone) 34%, var(--border)); background: color-mix(in srgb, var(--tone) 6%, var(--surface)); color: var(--text); display: flex; flex-direction: column; gap: 5px; transition: transform 0.14s, border-color 0.15s, box-shadow 0.15s; }
.m-llmwiki .lw-q5-card:hover { transform: translateY(-2px); border-color: var(--tone); box-shadow: var(--shadow-sm); }
.m-llmwiki .lw-q5-top { display: flex; justify-content: space-between; align-items: center; gap: 4px; }
.m-llmwiki .lw-q5-tag { font-family: var(--mono); font-size: 11px; font-weight: 700; padding: 1px 7px; border-radius: 999px; background: color-mix(in srgb, var(--tone) 18%, var(--surface)); color: color-mix(in srgb, var(--tone) 78%, var(--text)); }
.m-llmwiki .lw-q5-go { font-size: 11px; color: var(--text-3); }
.m-llmwiki .lw-q5-q { font-size: 14px; line-height: 1.35; color: var(--text); }
.m-llmwiki .lw-q5-a { font-size: 12.5px; color: var(--text-2); line-height: 1.5; }

/* 02(a) 仓库树 */
.m-llmwiki .lw-repo-grid { display: grid; grid-template-columns: 292px minmax(0, 1fr); gap: 12px; align-items: start; }
.m-llmwiki .lw-tree { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px; background: var(--surface-2); display: grid; grid-template-columns: minmax(0, 1fr); gap: 3px; min-width: 0; }
.m-llmwiki .lw-dir { font-size: 11.5px; font-family: var(--mono); color: var(--text-3); margin-top: 8px; padding: 0 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.m-llmwiki .lw-dir:first-child { margin-top: 0; }
.m-llmwiki .lw-file { appearance: none; font-family: var(--mono); font-size: 12px; text-align: left; cursor: pointer; display: flex; align-items: center; gap: 6px; padding: 5px 8px; border-radius: 7px; border: 1px solid transparent; background: transparent; color: var(--text-2); width: 100%; min-width: 0; overflow: hidden; }
.m-llmwiki .lw-file:hover { background: var(--surface); color: var(--text); }
.m-llmwiki .lw-file.on { background: var(--surface); border-color: var(--c-violet); color: var(--text); font-weight: 650; box-shadow: var(--shadow-sm); }
.m-llmwiki .lw-fi { flex: none; }
.m-llmwiki .lw-fn { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0; }
.m-llmwiki .lw-file.dep .lw-fn { text-decoration: line-through; opacity: 0.82; }
.m-llmwiki .lw-dep-mini { flex: none; font-size: 10px; font-weight: 650; padding: 0 5px; border-radius: 5px; background: color-mix(in srgb, var(--bad) 15%, var(--surface)); color: color-mix(in srgb, var(--bad) 78%, var(--text)); }
.m-llmwiki .lw-repo-detail { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 12px 14px; background: var(--surface); min-width: 0; }
.m-llmwiki .lw-repo-detail .codeblock { white-space: pre-wrap; word-break: break-word; }
.m-llmwiki .lw-wrap-code { white-space: normal; overflow-wrap: break-word; word-break: normal; }
.m-llmwiki .lw-repo-detail .tbl td:first-child { min-width: 185px; }
.m-llmwiki .lw-dv-h { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; font-size: 14px; }
.m-llmwiki .lw-meta3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.m-llmwiki .lw-m3-i { padding: 8px 10px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); font-size: 12.5px; color: var(--text-2); line-height: 1.5; }
.m-llmwiki .lw-m3-i small { display: block; font-size: 11px; font-weight: 650; color: var(--text-3); margin-bottom: 2px; }
.m-llmwiki .lw-fm { padding: 8px 10px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); margin-bottom: 10px; font-size: 12.5px; }
.m-llmwiki .lw-fm-t { font-family: var(--mono); font-size: 11px; color: var(--text-3); margin-bottom: 4px; }
.m-llmwiki .lw-doc-body { display: grid; gap: 8px; font-size: 13.5px; color: var(--text-2); }
.m-llmwiki .lw-doc-sec > b { display: block; font-size: 13px; color: var(--text); margin-bottom: 3px; }
.m-llmwiki .lw-doc-sec div b { display: inline; color: var(--text); }

/* 02(b) 知识页解剖 */
.m-llmwiki .lw-anat-grid { display: grid; grid-template-columns: minmax(0, 1.38fr) minmax(0, 1fr); gap: 14px; align-items: start; }
.m-llmwiki .lw-anat-doc { display: grid; gap: 6px; }
.m-llmwiki .lw-anat-sep { font-family: var(--mono); font-size: 11px; color: var(--text-3); padding: 4px 2px 0; }
.m-llmwiki .lw-anat-blk { appearance: none; text-align: left; cursor: pointer; width: 100%; padding: 8px 10px; border-radius: var(--radius-sm); border: 1px solid var(--border); border-left: 3px solid color-mix(in srgb, var(--tone) 55%, var(--border)); background: var(--surface-2); color: var(--text); transition: border-color 0.15s, background 0.15s, box-shadow 0.15s; }
.m-llmwiki .lw-anat-blk:hover { border-color: var(--tone); background: color-mix(in srgb, var(--tone) 6%, var(--surface)); }
.m-llmwiki .lw-anat-blk.on { border-color: var(--tone); border-left-width: 4px; background: color-mix(in srgb, var(--tone) 11%, var(--surface)); box-shadow: var(--shadow-sm); }
.m-llmwiki .lw-anat-tag { display: inline-block; font-size: 11px; font-weight: 700; padding: 0 7px; border-radius: 999px; margin-bottom: 4px; background: color-mix(in srgb, var(--tone) 16%, var(--surface)); color: color-mix(in srgb, var(--tone) 78%, var(--text)); }
.m-llmwiki .lw-anat-pre { margin: 0; font-family: var(--mono); font-size: 12px; line-height: 1.55; white-space: pre-wrap; word-break: break-word; color: var(--text); }
.m-llmwiki .lw-anat-info { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 14px 16px; background: var(--surface); position: sticky; top: 72px; }
.m-llmwiki .lw-anat-ih { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.m-llmwiki .lw-anat-sec { padding: 8px 10px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); margin-bottom: 8px; }
.m-llmwiki .lw-anat-sec small { display: block; font-size: 11.5px; font-weight: 650; color: var(--text-3); margin-bottom: 2px; }
.m-llmwiki .lw-anat-sec p { margin: 0; font-size: 13.5px; color: var(--text-2); line-height: 1.55; }

/* 03(b) 拆资料练习 */
.m-llmwiki .lw-ext-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 14px; align-items: start; }
.m-llmwiki .lw-ext-list { display: grid; gap: 7px; }
.m-llmwiki .lw-ext-sent { appearance: none; font-family: inherit; text-align: left; cursor: pointer; display: flex; align-items: flex-start; gap: 8px; padding: 9px 11px; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface); color: var(--text); width: 100%; transition: border-color 0.15s, background 0.15s; }
.m-llmwiki .lw-ext-sent:hover { border-color: var(--border-strong); background: var(--surface-2); }
.m-llmwiki .lw-ext-sent.on { border-color: var(--c-violet); background: color-mix(in srgb, var(--c-violet) 8%, var(--surface)); }
.m-llmwiki .lw-ext-no { font-weight: 700; color: var(--text-3); flex: none; }
.m-llmwiki .lw-ext-txt { flex: 1; min-width: 0; font-size: 13.5px; line-height: 1.5; }
.m-llmwiki .lw-ext-hint { flex: none; font-size: 11.5px; color: var(--text-3); white-space: nowrap; }
.m-llmwiki .lw-ext-out { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 12px 14px; background: var(--surface); min-width: 0; }
.m-llmwiki .lw-ext-out .codeblock { white-space: pre-wrap; word-break: break-word; }

/* 04(a) 找：左右同步舞台 */
.m-llmwiki .lw-find-stage { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 0.92fr); gap: 14px; align-items: start; }
.m-llmwiki .lw-find-left { display: grid; gap: 10px; min-width: 0; }
.m-llmwiki .lw-dg-wrap { min-width: 0; }
.m-llmwiki .lw-f-term { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface-2); padding: 9px 11px; font-family: var(--mono); font-size: 12px; line-height: 1.65; overflow-x: auto; }
.m-llmwiki .lw-f-th { font-family: var(--sans); font-size: 11.5px; font-weight: 650; color: var(--text-3); margin-bottom: 4px; }
.m-llmwiki .lw-f-tl { white-space: pre-wrap; word-break: break-word; color: var(--text-2); }
.m-llmwiki .lw-f-tl.cmd { color: var(--text); font-weight: 600; }
.m-llmwiki .lw-f-tl.ok { color: color-mix(in srgb, var(--good) 80%, var(--text)); }
.m-llmwiki .lw-f-tl.warn { color: color-mix(in srgb, var(--c-orange) 84%, var(--text)); }
.m-llmwiki .lw-f-tl.info { color: color-mix(in srgb, var(--c-aqua) 80%, var(--text)); }
.m-llmwiki .lw-ledger { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 12px 13px; background: var(--surface-2); display: flex; flex-direction: column; min-width: 0; }
.m-llmwiki .lw-lg-h { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 2px; font-size: 14px; }
.m-llmwiki .lw-lg-slots { display: grid; gap: 6px; margin-bottom: 10px; }
.m-llmwiki .lw-lg-slot { padding: 6px 9px; border-radius: 8px; border: 1px solid color-mix(in srgb, var(--tone) 36%, var(--border)); border-left: 3px solid var(--tone); background: var(--surface); font-size: 12px; }
.m-llmwiki .lw-lg-slot.fresh { background: color-mix(in srgb, var(--tone) 10%, var(--surface)); animation: pop 0.3s var(--ease); }
.m-llmwiki .lw-lg-slot.skip { border-style: dashed; opacity: 0.72; }
.m-llmwiki .lw-lg-top { display: flex; justify-content: space-between; gap: 6px; align-items: center; }
.m-llmwiki .lw-lg-top b { color: var(--text); font-size: 12px; }
.m-llmwiki .lw-lg-sub { color: var(--text-2); font-size: 11.5px; line-height: 1.4; margin-top: 2px; }
.m-llmwiki .lw-lg-budget { padding-top: 8px; border-top: 1px dashed var(--border-strong); }
.m-llmwiki .lw-lg-bbar { height: 9px; border-radius: 999px; background: var(--surface-3); overflow: hidden; margin-bottom: 4px; }
.m-llmwiki .lw-lg-bbar i { display: block; height: 100%; border-radius: 999px; transition: width 0.35s var(--ease); }
.m-llmwiki .lw-lg-bbar i.ok { background: var(--c-aqua); }
.m-llmwiki .lw-lg-bbar i.bad { background: var(--bad); }
.m-llmwiki .lw-lg-bline { display: flex; justify-content: space-between; font-size: 11.5px; color: var(--text-2); }
.m-llmwiki .lw-lg-note { margin-top: 8px; padding: 7px 9px; border-radius: 8px; font-size: 12px; color: var(--text-2); background: color-mix(in srgb, var(--tone) 9%, var(--surface)); border: 1px solid color-mix(in srgb, var(--tone) 35%, var(--border)); }

/* 04(c) 你来当检索器 */
.m-llmwiki .lw-ret-grid { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 14px; align-items: start; }
.m-llmwiki .lw-ret-left, .m-llmwiki .lw-ret-right { min-width: 0; }
.m-llmwiki .lw-ret-right { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 12px 13px; background: var(--surface-2); position: sticky; top: 72px; }
.m-llmwiki .lw-ret-bud { padding: 9px 11px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); margin-bottom: 8px; }
.m-llmwiki .lw-ret-list { display: grid; gap: 5px; }
.m-llmwiki .lw-ret-row { display: flex; align-items: flex-start; gap: 8px; padding: 7px 9px; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface); cursor: pointer; transition: border-color 0.15s, background 0.15s; }
.m-llmwiki .lw-ret-row:hover { border-color: var(--c-violet); }
.m-llmwiki .lw-ret-row.on { border-color: var(--c-violet); background: color-mix(in srgb, var(--c-violet) 7%, var(--surface)); }
.m-llmwiki .lw-ret-row.dep { border-style: dashed; }
.m-llmwiki .lw-ret-row input { margin-top: 4px; accent-color: var(--c-violet); flex: none; }
.m-llmwiki .lw-idx-top { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.m-llmwiki .lw-idx-sum { font-size: 12.5px; color: var(--text-2); margin-top: 3px; line-height: 1.45; }
.m-llmwiki .lw-dep-tag { font-family: var(--mono); font-size: 11px; font-weight: 600; padding: 0 6px; border-radius: 5px; background: color-mix(in srgb, var(--bad) 12%, var(--surface)); border: 1px solid color-mix(in srgb, var(--bad) 45%, var(--border)); color: color-mix(in srgb, var(--bad) 75%, var(--text)); }
.m-llmwiki .lw-meter-bar { height: 8px; border-radius: 999px; background: var(--surface-3); overflow: hidden; }
.m-llmwiki .lw-meter-bar i { display: block; height: 100%; border-radius: 999px; transition: width 0.35s var(--ease); }
.m-llmwiki .lw-meter-bar i.ok { background: var(--c-aqua); }
.m-llmwiki .lw-meter-bar i.warn { background: var(--bad); }
.m-llmwiki .lw-score-row { display: flex; gap: 14px; flex-wrap: wrap; padding: 9px 12px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); font-size: 13px; color: var(--text-2); margin-bottom: 10px; }
.m-llmwiki .lw-score-row b { font-family: var(--mono); color: var(--text); }
.m-llmwiki .lw-score-row .good, .m-llmwiki .lw-score-row .good b { color: color-mix(in srgb, var(--good) 80%, var(--text)); }
.m-llmwiki .lw-score-row .bad, .m-llmwiki .lw-score-row .bad b { color: color-mix(in srgb, var(--bad) 78%, var(--text)); }
.m-llmwiki .lw-score-row .warn, .m-llmwiki .lw-score-row .warn b { color: color-mix(in srgb, var(--c-orange) 82%, var(--text)); }
.m-llmwiki .lw-ret-cases { display: grid; gap: 7px; }
.m-llmwiki .lw-ret-case { display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px; border-radius: var(--radius-sm); border: 1px solid color-mix(in srgb, var(--tone) 34%, var(--border)); background: color-mix(in srgb, var(--tone) 6%, var(--surface)); font-size: 13px; color: var(--text-2); line-height: 1.5; }
.m-llmwiki .lw-ret-case .chip { flex: none; }

/* 05 冲突阶梯 & 裁判 */
.m-llmwiki .lw-ladder { display: grid; gap: 7px; margin: 10px 0; }
.m-llmwiki .lw-lad-i { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: var(--radius-sm); border: 1px solid color-mix(in srgb, var(--tone) 38%, var(--border)); background: color-mix(in srgb, var(--tone) 7%, var(--surface)); font-size: 13.5px; }
.m-llmwiki .lw-lad-i i { font-style: normal; font-family: var(--mono); font-size: 11.5px; font-weight: 700; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; flex: none; background: color-mix(in srgb, var(--tone) 20%, var(--surface)); color: color-mix(in srgb, var(--tone) 76%, var(--text)); border: 1.5px solid color-mix(in srgb, var(--tone) 55%, var(--border)); }
.m-llmwiki .lw-lad-i b { color: var(--text); margin-right: 6px; }
.m-llmwiki .lw-lad-i span { color: var(--text-2); }
.m-llmwiki .lw-ev-row { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; margin: 10px 0 14px; font-size: 12px; }
.m-llmwiki .lw-ev-row .chip { padding: 2px 8px; font-size: 11.5px; }
.m-llmwiki .lw-ev-arr { color: var(--text-3); font-weight: 700; }
.m-llmwiki .lw-cj-opts { display: grid; gap: 7px; }
.m-llmwiki .lw-cj-btn { appearance: none; font-family: inherit; font-size: 13.5px; text-align: left; cursor: pointer; padding: 9px 12px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); line-height: 1.5; transition: border-color 0.15s, background 0.15s; }
.m-llmwiki .lw-cj-btn:hover { border-color: var(--border-strong); background: var(--surface-2); }
.m-llmwiki .lw-cj-btn.ok { border-color: var(--good); background: color-mix(in srgb, var(--good) 11%, var(--surface)); font-weight: 600; }
.m-llmwiki .lw-cj-btn.no { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 10%, var(--surface)); }

/* 06 排查三问 & 调优台 */
.m-llmwiki .lw-calc { padding: 12px 14px; border-radius: var(--radius-sm); border: 1px solid color-mix(in srgb, var(--c-blue) 35%, var(--border)); background: color-mix(in srgb, var(--c-blue) 6%, var(--surface)); margin-top: 12px; font-size: 13.5px; color: var(--text-2); }
.m-llmwiki .lw-calc-eq { display: flex; gap: 14px; flex-wrap: wrap; margin-top: 8px; }
.m-llmwiki .lw-calc-eq span { padding: 5px 10px; border-radius: 8px; background: var(--surface); border: 1px solid var(--border); font-family: var(--mono); font-size: 12.5px; color: var(--text); }
.m-llmwiki .lw-tri { display: grid; gap: 9px; }
.m-llmwiki .lw-tri-q { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); }
.m-llmwiki .lw-tri-q i { font-style: normal; font-size: 11.5px; font-family: var(--mono); color: var(--text-3); border: 1px solid var(--border); border-radius: 6px; padding: 0 6px; }
.m-llmwiki .lw-tri-q b { flex: 1; min-width: 180px; }
.m-llmwiki .lw-tri-r { padding: 11px 13px; border-radius: var(--radius-sm); font-size: 13.5px; color: var(--text-2); margin-left: 16px; }
.m-llmwiki .lw-tri-r > b { display: block; color: var(--text); margin-bottom: 4px; }
.m-llmwiki .lw-tri-r.bad { background: color-mix(in srgb, var(--bad) 8%, var(--surface)); border: 1px solid color-mix(in srgb, var(--bad) 45%, var(--border)); }
.m-llmwiki .lw-tri-r.warn { background: color-mix(in srgb, var(--warn) 11%, var(--surface)); border: 1px solid color-mix(in srgb, var(--warn) 50%, var(--border)); }
.m-llmwiki .lw-tri-r.good { background: color-mix(in srgb, var(--good) 9%, var(--surface)); border: 1px solid color-mix(in srgb, var(--good) 48%, var(--border)); }
.m-llmwiki .lw-tri-sub { display: grid; gap: 6px; margin-top: 8px; }
.m-llmwiki .lw-tri-sub-i { padding: 6px 9px; border-radius: 7px; background: var(--surface); border: 1px solid var(--border); font-size: 13px; color: var(--text-2); }
.m-llmwiki .lw-tri-sub-i b { color: var(--text); }

.m-llmwiki .lw-tune-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-bottom: 12px; }
.m-llmwiki .lw-ts-item { padding: 10px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface-2); display: flex; flex-direction: column; gap: 1px; }
.m-llmwiki .lw-ts-item small { font-size: 11.5px; color: var(--text-3); }
.m-llmwiki .lw-ts-item b { font-family: var(--mono); font-size: 22px; line-height: 1.2; color: var(--text); }
.m-llmwiki .lw-ts-item span { font-size: 12px; color: var(--text-2); }
.m-llmwiki .lw-ts-item.good b { color: color-mix(in srgb, var(--good) 82%, var(--text)); }
.m-llmwiki .lw-ts-item.warn b { color: color-mix(in srgb, var(--c-orange) 84%, var(--text)); }
.m-llmwiki .lw-ts-item.bad b { color: color-mix(in srgb, var(--bad) 78%, var(--text)); }
.m-llmwiki .lw-tune-sw { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-bottom: 10px; }
.m-llmwiki .lw-sw-btn { appearance: none; font-family: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 7px; padding: 7px 11px; border-radius: 10px; border: 1px solid var(--border-strong); background: var(--surface); color: var(--text-2); text-align: left; transition: all 0.15s; }
.m-llmwiki .lw-sw-btn:hover { border-color: var(--c-violet); color: var(--text); }
.m-llmwiki .lw-sw-btn.on { border-color: var(--good); background: color-mix(in srgb, var(--good) 13%, var(--surface)); color: var(--text); }
.m-llmwiki .lw-sw-dot { width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid var(--border-strong); background: var(--surface-2); flex: none; }
.m-llmwiki .lw-sw-btn.on .lw-sw-dot { border-color: var(--good); background: var(--good); }
.m-llmwiki .lw-tune-tbl { min-width: 620px; }
.m-llmwiki .lw-tune-tbl tr.lw-tr-bad td { background: color-mix(in srgb, var(--bad) 5%, transparent); }
.m-llmwiki .lw-tune-tbl tr.lw-tr-ok td { background: color-mix(in srgb, var(--good) 5%, transparent); }
.m-llmwiki .lw-tune-tbl tr.lw-tr-just td { background: color-mix(in srgb, var(--good) 15%, transparent); }
.m-llmwiki .lw-tier { border: 1px solid var(--border); border-radius: var(--radius); padding: 16px 18px; background: var(--surface); }

/* 07 RAG 对比 */
.m-llmwiki .lw-qbox { padding: 10px 14px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); margin-bottom: 12px; }
.m-llmwiki .lw-qbox small { display: block; font-size: 12px; color: var(--text-3); }
.m-llmwiki .lw-qbox b { font-size: 14.5px; line-height: 1.5; }
.m-llmwiki .lw-ctrl-row { display: flex; gap: 20px; flex-wrap: wrap; align-items: center; padding: 10px 14px; margin-bottom: 12px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); }
.m-llmwiki .lw-cmp-grid { align-items: stretch; }
.m-llmwiki .lw-pane { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 12px 14px; background: var(--surface); display: flex; flex-direction: column; gap: 10px; }
.m-llmwiki .lw-pane-h { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.m-llmwiki .lw-chunks { display: grid; gap: 8px; }
.m-llmwiki .lw-chunk { padding: 8px 10px; border-radius: var(--radius-sm); border: 1px dashed var(--border-strong); background: var(--surface-2); font-size: 13px; }
.m-llmwiki .lw-chunk.hit { border-style: solid; border-color: color-mix(in srgb, var(--c-blue) 48%, var(--border)); background: color-mix(in srgb, var(--c-blue) 7%, var(--surface)); }
.m-llmwiki .lw-chunk.noise { border-style: solid; border-color: color-mix(in srgb, var(--bad) 52%, var(--border)); background: color-mix(in srgb, var(--bad) 7%, var(--surface)); }
.m-llmwiki .lw-ch-h { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; color: var(--text-2); margin-bottom: 3px; flex-wrap: wrap; }
.m-llmwiki .lw-ch-h b { color: var(--text); }
.m-llmwiki .lw-ch-b { color: var(--text-2); line-height: 1.55; white-space: pre-line; }
.m-llmwiki .lw-stats { display: flex; gap: 14px; flex-wrap: wrap; font-size: 13px; color: var(--text-2); margin-top: auto; }
.m-llmwiki .lw-stats b { font-family: var(--mono); font-size: 14px; color: var(--text); }
.m-llmwiki .lw-stats .good, .m-llmwiki .lw-stats .good b { color: color-mix(in srgb, var(--good) 80%, var(--text)); }
.m-llmwiki .lw-stats .bad, .m-llmwiki .lw-stats .bad b { color: color-mix(in srgb, var(--bad) 78%, var(--text)); }
.m-llmwiki .lw-stats .warn, .m-llmwiki .lw-stats .warn b { color: color-mix(in srgb, var(--c-orange) 82%, var(--text)); }
.m-llmwiki .lw-trace { display: grid; gap: 6px; padding: 8px 10px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); font-size: 12.5px; color: var(--text-2); }
.m-llmwiki .lw-step-tag { display: inline-block; font-size: 11px; font-weight: 700; padding: 0 6px; border-radius: 5px; margin-right: 6px; background: color-mix(in srgb, var(--c-violet) 16%, var(--surface)); color: color-mix(in srgb, var(--c-violet) 80%, var(--text)); border: 1px solid color-mix(in srgb, var(--c-violet) 38%, var(--border)); }
.m-llmwiki .lw-fulldoc { border: 1px solid color-mix(in srgb, var(--c-violet) 45%, var(--border)); border-radius: var(--radius-sm); padding: 10px 12px; background: color-mix(in srgb, var(--c-violet) 5%, var(--surface)); font-size: 13px; color: var(--text-2); }
.m-llmwiki .lw-fulldoc-h { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; flex-wrap: wrap; }
.m-llmwiki .lw-fulldoc p { margin: 0 0 6px; padding: 3px 6px; border-radius: 6px; line-height: 1.55; white-space: pre-line; }
.m-llmwiki .lw-fulldoc p.lw-hl { background: color-mix(in srgb, var(--good) 11%, var(--surface)); color: var(--text); }
.m-llmwiki .lw-pill-ok { font-size: 11.5px; font-weight: 650; padding: 1px 8px; border-radius: 999px; background: color-mix(in srgb, var(--good) 15%, var(--surface)); border: 1px solid color-mix(in srgb, var(--good) 45%, var(--border)); color: color-mix(in srgb, var(--good) 80%, var(--text)); }
.m-llmwiki .lw-pit6 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 12px 0 14px; }
.m-llmwiki .lw-pit6-i { padding: 11px 13px; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface); font-size: 13px; color: var(--text-2); line-height: 1.5; }
.m-llmwiki .lw-pit6-i b { display: block; color: var(--text); margin-bottom: 3px; font-size: 13.5px; }

/* 通用与深色兼容 */
.m-llmwiki .metric { padding-left: 20px; }
.m-llmwiki .metric::before { left: 6px; width: 3.5px; }
.m-llmwiki .metric .mv small { margin-left: 2px; }
.m-llmwiki .ba .card h4 { flex-wrap: wrap; row-gap: 4px; }
.m-llmwiki .bar-row { grid-template-columns: minmax(96px, 190px) minmax(0, 1fr); }
.m-llmwiki .bar-row .bt { min-width: 0; }
.m-llmwiki .lw-l4-tbl td:nth-child(2), .m-llmwiki .lw-l4-tbl th:nth-child(2) { white-space: nowrap; }
.m-llmwiki .dg .is-dim { opacity: 0.44; }
.m-llmwiki .dg .eg .el-bg { fill: var(--surface); stroke: var(--surface); stroke-width: 2px; opacity: 0.96; }

/* 深色模式对比度全面提亮（仅用 CSS token + color-mix） */
:root[data-theme="dark"] .m-llmwiki .muted,
:root[data-theme="dark"] .m-llmwiki .sec > .sec-h .hint,
:root[data-theme="dark"] .m-llmwiki .metric .mn,
:root[data-theme="dark"] .m-llmwiki .bar-row .bn,
:root[data-theme="dark"] .m-llmwiki .lw-q5-go,
:root[data-theme="dark"] .m-llmwiki .lw-ext-hint,
:root[data-theme="dark"] .m-llmwiki .lw-m3-i small,
:root[data-theme="dark"] .m-llmwiki .lw-dir,
:root[data-theme="dark"] .m-llmwiki .lw-anat-sep,
:root[data-theme="dark"] .m-llmwiki .lw-ts-item small,
:root[data-theme="dark"] .m-llmwiki .tbl th { color: color-mix(in srgb, var(--text-2) 78%, var(--text-3)); }
:root[data-theme="dark"] .m-llmwiki .dg .is-dim { opacity: 0.64; }
:root[data-theme="dark"] .m-llmwiki .dg .nd .sb { fill: var(--text-2); }
:root[data-theme="dark"] .m-llmwiki .dg .gp text { fill: color-mix(in srgb, var(--tone, var(--c-gray)) 55%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .dg .eg .el { fill: var(--text); }
:root[data-theme="dark"] .m-llmwiki .dg .bdg rect { fill: color-mix(in srgb, var(--tone, var(--text)) 74%, var(--bg)); }
:root[data-theme="dark"] .m-llmwiki .chip { color: color-mix(in srgb, var(--tone, var(--text-2)) 42%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .lw-q5-tag,
:root[data-theme="dark"] .m-llmwiki .lw-anat-tag,
:root[data-theme="dark"] .m-llmwiki .lw-step-tag { color: color-mix(in srgb, var(--tone, var(--c-violet)) 45%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .lw-dep-mini,
:root[data-theme="dark"] .m-llmwiki .lw-dep-tag,
:root[data-theme="dark"] .m-llmwiki .lw-bad-txt { color: color-mix(in srgb, var(--bad) 52%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .lw-pill-ok { color: color-mix(in srgb, var(--good) 48%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .lw-f-tl.ok { color: color-mix(in srgb, var(--good) 48%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .lw-f-tl.warn { color: color-mix(in srgb, var(--c-orange) 55%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .lw-f-tl.info { color: color-mix(in srgb, var(--c-aqua) 48%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .lw-stats .good,
:root[data-theme="dark"] .m-llmwiki .lw-stats .good b,
:root[data-theme="dark"] .m-llmwiki .lw-score-row .good,
:root[data-theme="dark"] .m-llmwiki .lw-score-row .good b,
:root[data-theme="dark"] .m-llmwiki .lw-ts-item.good b { color: color-mix(in srgb, var(--good) 48%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .lw-stats .bad,
:root[data-theme="dark"] .m-llmwiki .lw-stats .bad b,
:root[data-theme="dark"] .m-llmwiki .lw-score-row .bad,
:root[data-theme="dark"] .m-llmwiki .lw-score-row .bad b,
:root[data-theme="dark"] .m-llmwiki .lw-ts-item.bad b { color: color-mix(in srgb, var(--bad) 54%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .lw-stats .warn,
:root[data-theme="dark"] .m-llmwiki .lw-stats .warn b,
:root[data-theme="dark"] .m-llmwiki .lw-score-row .warn,
:root[data-theme="dark"] .m-llmwiki .lw-score-row .warn b,
:root[data-theme="dark"] .m-llmwiki .lw-ts-item.warn b { color: color-mix(in srgb, var(--c-orange) 56%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .codeblock .c { color: var(--text-2); }
:root[data-theme="dark"] .m-llmwiki .codeblock .s { color: color-mix(in srgb, var(--good) 50%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .codeblock .k { color: color-mix(in srgb, var(--c-violet) 58%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .codeblock .n { color: color-mix(in srgb, var(--c-orange) 60%, var(--text)); }
:root[data-theme="dark"] .m-llmwiki .btn.primary { background: color-mix(in srgb, var(--c-blue) 76%, var(--surface-3)); color: var(--text); border-color: color-mix(in srgb, var(--c-blue) 62%, var(--border-strong)); }
:root[data-theme="dark"] .m-llmwiki .seg button.on,
:root[data-theme="dark"] .m-llmwiki .tabs-h button.on { background: var(--surface-3); box-shadow: inset 0 0 0 1px var(--border-strong), var(--shadow-sm); }

@media (max-width: 1020px) {
  .m-llmwiki .lw-q5 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .m-llmwiki .lw-find-stage, .m-llmwiki .lw-ret-grid { grid-template-columns: 1fr; }
  .m-llmwiki .lw-ret-right { position: static; }
}
@media (max-width: 860px) {
  .m-llmwiki .lw-repo-grid, .m-llmwiki .lw-anat-grid, .m-llmwiki .lw-ext-grid { grid-template-columns: 1fr; }
  .m-llmwiki .lw-anat-info { position: static; }
  .m-llmwiki .lw-meta3, .m-llmwiki .lw-pit6, .m-llmwiki .lw-tune-stats { grid-template-columns: 1fr; }
  .m-llmwiki .lw-tune-sw { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .m-llmwiki .lw-tri-r { margin-left: 0; }
}
@media (max-width: 720px) {
  .m-llmwiki .ph h1 { font-size: 24px; }
  .m-llmwiki .lw-q5 { grid-template-columns: 1fr; }
  .m-llmwiki .sec > .sec-h h2 { flex: 1 1 200px; min-width: 0; }
  .m-llmwiki .sec > .sec-h .hint { flex-basis: 100%; }
  .m-llmwiki .lw-dg-wrap::before { content: "← 左右滑动查看完整流程图 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 4px; }
  .m-llmwiki .lw-ctrl-row { gap: 12px; }
  .m-llmwiki .lw-ctrl-row .slider { display: grid; grid-template-columns: 1fr auto; gap: 4px 10px; width: 100%; }
  .m-llmwiki .lw-ctrl-row .slider input[type="range"] { grid-column: 1 / -1; width: 100%; }
  .m-llmwiki .lw-ctrl-row .slider output { white-space: nowrap; text-align: right; }
  .m-llmwiki .lw-trace code, .m-llmwiki .lw-idx-top code, .m-llmwiki .lw-ext-out dd.mono { white-space: normal; overflow-wrap: anywhere; }
  .m-llmwiki .lw-xs::before { content: "← 左右滑动看全表 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 4px; }
  .m-llmwiki .lw-tune-wrap .lw-xs::before { display: none; }
  .m-llmwiki .lw-tune-tbl { min-width: 0; display: block; }
  .m-llmwiki .lw-tune-tbl thead { display: none; }
  .m-llmwiki .lw-tune-tbl tbody { display: grid; gap: 8px; }
  .m-llmwiki .lw-tune-tbl tr { display: grid; grid-template-columns: auto 1fr auto; gap: 4px 8px; align-items: center; padding: 9px 10px; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); }
  .m-llmwiki .lw-tune-tbl tr.lw-tr-bad { background: color-mix(in srgb, var(--bad) 6%, var(--surface)); }
  .m-llmwiki .lw-tune-tbl tr.lw-tr-ok { background: color-mix(in srgb, var(--good) 6%, var(--surface)); }
  .m-llmwiki .lw-tune-tbl tr.lw-tr-just { background: color-mix(in srgb, var(--good) 14%, var(--surface)); }
  .m-llmwiki .lw-tune-tbl tr td { background: transparent !important; border: 0; padding: 0; }
  .m-llmwiki .lw-tune-tbl td:nth-child(1) { grid-column: 1; grid-row: 1; font-weight: 700; }
  .m-llmwiki .lw-tune-tbl td:nth-child(2) { grid-column: 2; grid-row: 1; font-weight: 600; font-size: 13.5px; }
  .m-llmwiki .lw-tune-tbl td:nth-child(4) { grid-column: 3; grid-row: 1; }
  .m-llmwiki .lw-tune-tbl td:nth-child(3) { grid-column: 1 / -1; grid-row: 2; font-size: 12px; color: var(--text-2); }
  .m-llmwiki .lw-tune-tbl td:nth-child(3)::before { content: "金标页："; font-family: var(--sans); color: var(--text-3); }
  .m-llmwiki .lw-tune-tbl td:nth-child(5) { grid-column: 1 / -1; grid-row: 3; font-size: 12px; line-height: 1.45; }
  .m-llmwiki .codeblock { font-size: 11.5px; padding: 10px 12px; }
  .m-llmwiki .bar-row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .m-llmwiki .bar-row .bl { text-align: left; font-weight: 600; }
  .m-llmwiki .bar-row .bt { height: auto; flex-wrap: wrap; gap: 4px 8px; }
  .m-llmwiki .bar-row .bf { flex: none; max-width: calc(100% - 58px); }
  .m-llmwiki .bar-row .bn { flex-basis: 100%; white-space: normal; line-height: 1.4; }
  .m-llmwiki .lw-ret-case { flex-direction: column; }
}
@media (max-width: 540px) {
  .m-llmwiki .lw-tune-sw { grid-template-columns: 1fr; }
  .m-llmwiki .pager { grid-template-columns: 1fr; }
}
`,
    render(body, scope) {
      body.append(
        /* ---------- 01 先用一句人话讲清楚 ---------- */
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：带总目录的活页业务百科 vs 碎纸机纸箱', '团队维护一本<b>活页业务百科</b>：最前面有一张总目录，写着每一页讲什么；每一页只讲一件事，把规则、前提、例外和来源写齐。新人（大模型）接需求写用例时，先查需求清单和总目录，抽出最相关的 3 页整篇读完，每条结论标明出自哪页哪条。<br>传统切块向量库则像把书塞进<b>碎纸机</b>切成小纸条扔进箱子，每次按「字面像不像」抓一把出来拼。<br>这里：活页百科 = Git 仓库里的 Markdown 知识页，总目录 = <code>index.md</code>，编写规范 = <code>AGENTS.md</code>，抽整页读 = <code>read_wiki</code>，换页留痕 = Git MR，碎纸机箱子 = 传统切块向量库。'),
          h('div', { class: 'lw-subcap' }, '这一页回答五个具体问题（点卡片直接跳到对应小节）：'),
          fiveQuestions(),
          metrics([
            { v: '≈ 3', u: '篇', l: '一个需求号指向的文档数', n: '整篇读进上下文：「用上下文换相关性」的实际水位', tone: 'violet' },
            { v: '0', u: '条', l: '体检断链（单测守住）', n: '2026-11-02 体检脚本实测；同期暴露逾期 49、孤立页 11、重复 ID 5', tone: 'good' },
            { v: '30 / 7', u: '天', l: '例行复核 / 变更复核周期', n: '每 30 天例行复核（改错字不刷新取证日）；改模块 7 天内复核', tone: 'blue' },
            { v: '4', u: '条', l: '知识更新回流通道', n: '变更驱动 / 操作经验 / 需求准出 / 失败归因，8 月上线', tone: 'aqua' },
          ]),
          callout('info', '业界对照（Karpathy 的 LLM Wiki 模式）与我们实际落地的边界', '业界常参考 <b>Karpathy 公开分享的 LLM Wiki 模式</b>：原始资料只读留档、模型按一份规范文件维护互链 Wiki 页、配 <code>index.md</code> 目录与 <code>log.md</code> 流水账，围绕 <b>Ingest（写入提取）/ Query（查询）/ Lint（体检）</b> 三个动作运转。<br>落到我们项目里，<b>已经落地</b>的是：业务知识用 LLM-Wiki 存在 Git 仓库、按模块目录组织 Markdown、<code>index.md</code> 索引、新文档按规则归类、按需求号定位 + <code>read / grep</code> 渐进读取、体检脚本与四条回流通道；而<b>写入时自动查重查冲突、事件自动开复核任务、轻量 BM25+向量入口索引、同题 A/B 量化实验</b>属于下一步演进，下面都会标清楚。')),

        /* ---------- 02 存：知识到底存成什么样 ---------- */
        section('存：知识到底存成什么样', { id: 'lw-sec-store', hint: '先看整个仓库怎么摆，再把一篇知识页拆开看' },
          h('p', { html: 'LLM-Wiki 不是神秘数据库，本质上就是<b>一个 Git 仓库（带版本记录和修改对比的代码库）里的一堆 Markdown 纯文本文件</b>。先把整个目录树摊开，点左侧任意文件看看它归谁写、什么时候被读。' }),
          repoExplorer(),

          h('h3', { class: 'lw-subh' }, '把一篇知识页拆开看（核心解剖）'),
          h('p', { html: '光把文字扔进 Markdown 还不够，模型想找得准、用得稳，每页必须按固定结构写：开头用 <code>---</code> 夹起来的叫 <b>front-matter（页头「身份证」）</b>，下面正文按固定小标题排，页面之间用 <code>[[双链]]</code> 互相指路。点击左侧任意一块，看它到底给谁用。' }),
          pageAnatomy(),

          h('h3', { class: 'lw-subh' }, '三条存法原则'),
          cards([
            { icon: '🎯', title: '一页只讲一个主题', html: '找到那一页就等于找到完整答案。如果一页越写越胖、塞进了两三个不相关主题，就拆成独立页并用 <code>[[双链]]</code> 互指。', tone: 'violet' },
            { icon: '📂', title: '原文和知识页分开', html: '<code>raw/</code> 里的 PRD、技术方案、缺陷复盘<b>只读留档、一个字不改</b>；<code>wiki/</code> 里是模型按模板加工好的知识页，可以持续迭代。', tone: 'blue' },
            { icon: '🧭', title: '目录就是第一层分类', html: '<code>wiki/调度/</code>、<code>wiki/接口契约/</code>、<code>wiki/口径/</code>、<code>wiki/需求/</code>——文件路径本身就回答了「该去哪找」。', tone: 'aqua' },
          ], 3)),

        /* ---------- 03 提取：一份新资料怎么变成知识页 ---------- */
        section('提取：一份新资料怎么变成知识页', { id: 'lw-sec-extract', hint: '一份 PRD 通常会改好几页；模型起草，人审 MR 合入' },
          h('p', { html: '来了一份新的需求 PRD，并不是直接往仓库里一丢就完事。下面用 6 步动画走一遍：从原文留档、拆成知识点、查库对号入座，到处理冲突和走 <b>MR（合并请求，交给人看改动对比再合入）</b>。' }),
          extractAnimation(scope),
          h('h3', { class: 'lw-subh' }, '动手试一试：拆资料练习'),
          h('p', { html: '下面是一段 7 句的示意 PRD。逐句点开，看看模型怎么判断每一句该<b>新建页</b>、<b>补进旧页</b>、<b>标冲突待评审</b>，还是根本不该抄进 Wiki。' }),
          extractPractice()),

        /* ---------- 04 找：做用例生成时，模型怎么找到它需要的知识（全页重点） ---------- */
        section('找：做用例生成时，模型怎么找到它需要的知识', { id: 'lw-sec-find', hint: '全页重点：看工具日志 + 上下文账本一格格怎么走' },
          h('p', { html: '这是读者问得最多的问题：「我要拿 LLM-Wiki 的知识让大模型生成测试用例，它怎么知道该读哪几页？」看下面 7 步动画：主图是 <b>Agent（能自己调工具的大模型）</b> 和它实际打出来的工具调用日志，旁边（手机端在下方）是它的<b>上下文账本</b>——每读一点东西就记一笔 <b>token（大模型计算文本长度的单位）</b>，底部压着一条预算线。' }),
          findAnimation(scope),
          h('div', { style: { marginTop: '14px' } }, beforeAfter({
            beforeTag: '传统 RAG 怎么找', afterTag: 'LLM-Wiki 怎么找',
            before: { title: '算向量 → 一次性捞 Top-K 碎片', html: '<ul><li>把问题变成一串数字，按相似度<b>一轮</b>捞回几段切碎的文字</li><li>黑盒：说不清为什么捞到这段、漏掉那段</li><li>查不到也会硬凑出最像的几块塞进来</li></ul>' },
            after: { title: '像人查资料一样：先看目录再翻书', html: '<ul><li>需求页直连 → 扫 <code>index.md</code> 补漏 → <code>grep</code> 兜底精确词 → <code>read_wiki</code> 整篇读 3 篇左右</li><li><b>多轮、完全可解释</b>：每一步调了什么工具、读了哪页、为什么跳过旧页，全能回放</li><li>查不到就标 <code>blocked</code> 交给人，不硬编</li></ul>' },
          })),
          h('h3', { class: 'lw-subh' }, '换你上手：你来当检索器'),
          h('p', { html: '上面看懂了流程，现在换你来替模型挑页面。下面给一段示意需求和 9 行 <code>index.md</code>（里面藏了 1 篇过期页、2 篇看着像其实无关的页）。勾出你要读的页，点<b>「生成用例」</b>，看漏读、错选或勾太多分别会写出什么用例。' }),
          retrieverGame()),

        /* ---------- 05 更新：知识怎么保持是对的 ---------- */
        section('更新：知识怎么保持是对的', { id: 'lw-sec-update', hint: '四个触发通道 + 冲突权威排序 + 真实体检数据' },
          h('p', { html: '知识库建完最怕「三个月后全过期」。靠四条回流通道持续把变化喂回来——其中最管用的是第 ④ 条<b>失败归因</b>，让每次用例跑挂都反过来帮知识库打补丁。切标签看每条怎么流转：' }),
          updateTriggers(scope),

          h('h3', { class: 'lw-subh' }, '两份资料打架怎么办？按权威顺序裁决 + 6 级证据等级'),
          h('p', { html: '不同来源的可靠程度不一样。遇到冲突，先按下面 5 级权威顺序裁决；<b>同级取新</b>；<b>旧口径标 <code>deprecated</code> 保留不删</b>；拿不准或代码还没合入的，<b>两边证据都留着标 <code>CONFLICT</code> 交人审</b>。（现状：目前冲突主要靠人工看，下一步把规则做成写入时的自动检查。）' }),
          h('div', { class: 'lw-ladder' }, [
            ['1', '当前页面 / 回读业务结果（最高）', '系统此刻真实跑出来的表现与落库结果', 'good'],
            ['2', '代码 / 官方接口契约', '已合入仓库的实现与接口 spec 定义', 'aqua'],
            ['3', '业务 Wiki 文档', '经 MR 人审入库的现行规则与口径页', 'blue'],
            ['4', '聊天记录 / 会议口头结论', '零散信息，容易漏前提，不能直接盖过文档和代码', 'orange'],
            ['5', 'AI 生成内容（最低）', '只能起草，绝不能自己拍板当最终事实', 'gray'],
          ].map(([no, t, sub, tone]) => h('div', { class: 'lw-lad-i tone-' + tone }, h('i', null, no), h('div', null, h('b', null, t), h('span', null, sub))))),
          h('div', { class: 'lw-ev-row' },
            h('span', { class: 'small muted' }, '6 级证据等级：'),
            chip('LIVE_VERIFIED 实测+回读', 'good'), h('span', { class: 'lw-ev-arr' }, '>'),
            chip('UI_OBSERVED', 'aqua'), h('span', { class: 'lw-ev-arr' }, '>'),
            chip('SOURCE_CANDIDATE', 'blue'), h('span', { class: 'lw-ev-arr' }, '>'),
            chip('DOC_REFERENCE', 'violet'), h('span', { class: 'lw-ev-arr' }, '>'),
            chip('CONFLICT 留双方人审', 'warn'), h('span', { class: 'lw-ev-arr' }, '>'),
            chip('UNKNOWN', 'gray')),
          conflictJudge(),

          h('h3', { class: 'lw-subh' }, '保鲜体检：2026-11-02 实测照出的真问题'),
          h('p', { html: '我们原本写死了<b>每 30 天例行复核</b>，并且规定<b>改错字不能刷新取证日期</b>。但 2026-11-02 跑了一遍体检脚本，结果非常诚实：' }),
          h('div', { class: 'card', style: { marginBottom: '12px' } },
            h('h4', { style: { marginBottom: '10px' } }, '2026-11-02 体检脚本实测结果'),
            bars(scope, { max: 50, items: [
              { label: '断链（链接指向不存在）', value: 0, display: '0 条', note: '单元测试守住了', tone: 'good' },
              { label: '重复 ID', value: 5, display: '5 个', note: '多人写入未提前查重', tone: 'warn' },
              { label: '孤立页（未挂进 index.md）', value: 11, display: '11 个', note: '写了文档忘了登记目录', tone: 'orange' },
              { label: '逾期维护项', value: 49, display: '49 条', note: '超过 30 天没人主动翻修', tone: 'bad' },
            ] })),
          beforeAfter({
            beforeTag: '实测结论（靠人自觉不可持续）', afterTag: '下一步（靠事件与写入门禁自动卡）',
            before: { title: '30 天自觉复核 + 冲突人工看', html: '<ul><li>有单测卡住的断链是 <b>0</b>，没卡住的地方就攒出 <b>49 条逾期、11 个孤立页、5 个重复 ID</b></li><li>文档冲突目前靠人肉发现</li></ul>' },
            after: { title: '接 MR / 发版事件 + 写入自动检查', html: '<ul><li>代码 MR 合入或版本发布时，<b>自动开复核任务</b>，不等大家想起来</li><li>写入时自动查重（ID / 相似页）、校验是否挂进 <code>index.md</code>、自动标冲突进人审</li></ul>' },
          })),

        /* ---------- 06 调优：召回不准怎么办 ---------- */
        section('调优：召回不准怎么办', { id: 'lw-sec-tune', hint: '先用评测集量，再按三问定位，最后对症改 + 进回归' },
          h('h3', { class: 'lw-subh', style: { marginTop: '4px' } }, '(a) 先量，再调：检索评测集和四层指标'),
          h('p', { html: '调优最忌讳「凭体感瞎改」。第一步是建一套<b>检索评测集</b>：攒一批「测试需求 → 应该读到哪几页」的标准答案（叫<b>金标</b>），样本主要来自失败归因里捞出的「召回错」案例加上人工标注。指标从里到外分四层：' }),
          h('div', { class: 'lw-xs lw-tcard lw-l4-tbl' }, table(['层级', '回答什么问题', '看哪些指标', '补充说明'], [
            ['L1 召回层', '该找的页找回来了吗？', '金标 <code>Recall@k</code>、噪声率、负例拒答率', '<code>Recall@k</code> = 前 k 条召回里找回了几成金标；负例拒答 = 库里没有时老实说没有'],
            ['L2 引用层', '写出来的结论有出处吗？', '无来源事实占比、幻觉率', '对照知识库路径和规则编号（R1/R2…）自动回查'],
            ['L3 任务层', '靠知识库真能干好活吗？', '冷启动只靠知识库能不能跑通；带知识 vs 裸跑的差值', '看补知识后采纳率与一次通过率趋势、失败归因里「召回错」占比是否下降（具体数字口径未定，不编数）'],
            ['L4 健康层', '知识库自己有没有腐烂？', '断链、逾期维护项、孤立页、重复 ID', '2026-11-02 实测：断链 <b>0</b>、逾期 <b>49</b>、孤立页 <b>11</b>、重复 ID <b>5</b>'],
          ])),
          h('div', { class: 'lw-calc' },
            h('div', { class: 'row' }, h('b', null, '🧮 用一个小例子算懂 Recall@k 和噪声率'), demo('演示数据')),
            h('p', { style: { margin: '6px 0 0' }, html: '假设 <code>REQ-402</code> 的金标是 <b>3 篇</b>（规则页、状态机页、接口契约页）。某次检索返回了 <b>4 篇</b>（k = 4）：命中规则页和契约页（2 篇金标），漏了状态机页，另外多捞了 2 篇无关页（Flink 页、计费页）：' }),
            h('div', { class: 'lw-calc-eq' },
              h('span', null, 'Recall@4 = 命中金标 2 ÷ 全部金标 3 = 66.7%'),
              h('span', null, '噪声率 = 无关页 2 ÷ 返回总数 4 = 50%'))),

          h('h3', { class: 'lw-subh' }, '(b) 排查三问：一步步定位到底哪一环坏了'),
          h('p', { html: '量出来某条样本没过，先别乱改 Prompt 也别急着换向量库。按下面固定三问从前往后排，自己点点看：' }),
          triageTree(),

          h('h3', { class: 'lw-subh' }, '(c) 动手调一次：召回调优台'),
          h('p', { html: '下面是一份 8 条样本的示意评测集。逐个打开下方的修法开关，看被修好的样本怎么变绿、指标怎么变化，体会「为什么每种毛病要对症下药」。' }),
          tuningBench(),

          h('h3', { class: 'lw-subh' }, '(d) 规模大了怎么办：给 index.md 加一层轻量派生入口'),
          h('p', { html: '当知识页涨到几百～几千篇，单张 <code>index.md</code> 拉长到几百行、模型扫不动时，给它加一层<b>轻量检索入口</b>：每页只抽一条入口记录（标题 + 摘要 + 别名），先建 <b>BM25</b>（按词频和稀缺度打分的传统关键词算法）；评测显示有语义失配时再加短摘要向量，两路用 <b>RRF</b>（倒数排名融合，按排名合并两路结果）排序。<b>铁律：只返回路径，正文依然 <code>read_wiki</code> 读全文</b>；索引只是派生物，随时可从 <code>wiki/</code> 重建。' }),
          scaleGuide(),
          h('div', { style: { marginTop: '12px' } }, code({ html: '<span class="c"># 规模演进示意：入口索引只回路径，正文不切块、按需整篇读</span>\n<span class="k">def</span> search_wiki(q, user, k=<span class="n">5</span>):\n    <span class="c"># 1) BM25 搜 title / summary / aliases（先吃掉关键词与别名）</span>\n    kw  = bm25.search(tokenize(q), limit=<span class="n">20</span>)\n    <span class="c"># 2) 评测显示语义失配时再加短摘要向量，两路 RRF 融合</span>\n    vec = ann.search(embed(q), limit=<span class="n">20</span>)\n    ok  = [d <span class="k">for</span> d <span class="k">in</span> rrf([kw, vec]) <span class="k">if</span> d.status == <span class="s">"active"</span> <span class="k">and</span> acl_ok(d, user)]\n    <span class="k">return</span> [{<span class="s">"path"</span>: d[<span class="s">"path"</span>], <span class="s">"title"</span>: d[<span class="s">"title"</span>], <span class="s">"summary"</span>: d[<span class="s">"summary"</span>]} <span class="k">for</span> d <span class="k">in</span> ok[:k]]\n\n<span class="c"># 第 2 步：模型看摘要挑 1~3 篇，整篇读取</span>\n<span class="k">def</span> read_wiki(path, user):\n    assert acl_ok(path, user)\n    <span class="k">return</span> git_repo.read_markdown(path)' })),

          h('h3', { class: 'lw-subh' }, '(e) 每修一次，就锁进检索回归集'),
          callout('good', '防止「修好一个、坏了一片」', '每修掉一条漏召回（不管是补别名、改摘要还是拆大页），就把那条样本固化进<b>检索回归集</b>。以后只要有人改 Wiki 正文、改索引配置、或者改 Skill 提示词，都要把回归集重跑一遍——曾经修好的题目绝不允许再掉回去。'),

          h('h3', { class: 'lw-subh' }, '(f) A/B 对照实验设计（规划中，还没有数据）'),
          callout('warn', '先说实话：A/B 实验还在规划中，目前没有对比数字', '目前判断 LLM-Wiki 比传统 RAG 好用，依据的是执行轨迹里的定性观察（传统 RAG 曾召回大量无关文档撑爆上下文）。严格的量化对比实验方案如下，跑出干净数据前不报对比百分比。'),
          cards([
            { icon: '⚖️', title: '控制变量，只切召回通道', html: '同一评测集、同一大模型，只切换三路召回：<b>传统 RAG</b> / <b>托管平台默认方案</b> / <b>分层方案</b>。', tone: 'blue' },
            { icon: '🗂️', title: '按三类题型分桶看', html: '<b>事实型</b>、<b>关系型</b>、<b>业务逻辑型</b>分开算分，避免三类混在一起被平均数抹平差异。', tone: 'violet' },
            { icon: '📏', title: '四层指标一起报', html: '同时报<b>召回</b>、<b>生成</b>、<b>执行</b>和<b>成本</b>（token 与耗时）四层，不能只挑好看的报。', tone: 'aqua' },
          ], 3)),

        /* ---------- 07 为什么不用传统 RAG ---------- */
        section('为什么不用传统 RAG', { hint: '一开始用的就是传统 RAG，踩了六个坑后才改分层' },
          h('p', { html: '我们并不是拍脑袋跳过传统 <b>RAG（把文档切块算成向量、按相似度捞几块喂给模型）</b> 的——项目一开始用的就是传统 RAG，结果在用例生成里召回不准，归因出六条具体原因：' }),
          h('div', { class: 'lw-pit6' }, [
            ['① 切块破坏结构', '把接口参数表、代码函数、完整业务口径硬生生切碎，表头和数据行分离。'],
            ['② 相似 ≠ 业务对', '同名字段在不同引擎 / Region / 版本含义完全不同，向量只认字面像。'],
            ['③ 术语鸿沟', '用户说「跑一下任务」，文档写 <code>RunTaskNow</code>，两边对不上。'],
            ['④ 不会说「不存在」', '库里压根没有也会硬凑出 Top-K 塞进来，诱导模型往下编。'],
            ['⑤ 时效同步延迟', '文档改了，切块和向量索引还没重建完，查到的是昨天的口径。'],
            ['⑥ 关联缺失', '需求—代码—用例之间的映射不在任何单篇文档里，切块搜不到。'],
          ].map(([t, b]) => h('div', { class: 'lw-pit6-i' }, h('b', null, t), h('span', { html: b })))),
          h('p', { html: '亲手拖一拖下面的滑块，就能直观看到传统 RAG 切块与 LLM-Wiki 整篇读的差别：' }),
          ragCompare(),
          callout('idea', '顺带一句：为什么不用图数据库存业务文档？', '图数据库擅长「谁调用谁、哪张表流向哪张表」这种显式多跳关系，拿它存自然语言写的业务规则建模和运维太重。所以我们把<b>代码调用关系</b>交给专门的 CodeGraph（下一页讲），<b>业务规则</b>留在轻量的 LLM-Wiki，各干各的活。')),

        /* ---------- 08 边界 ---------- */
        section('诚实说边界', { hint: '好用不等于万能，这四个短板必须提前防着' },
          cards([
            { icon: '🧱', title: '上下文占用大', html: '整篇读进来，如果一次拉进十几篇，窗口会被占满、耗时和成本飙升。必须靠需求页隔离、单次控在 1–3 篇，超预算改派子 Agent 读。', tone: 'orange' },
            { icon: '🔤', title: '纯 grep 怕中文别称', html: '正文写 GMV、提问写「成交额」就会漏；必须靠 <code>glossary.md</code> 和页头 <code>aliases</code> 桥接，文档多了补 BM25 入口索引。', tone: 'red' },
            { icon: '🧹', title: '没人守就会腐烂', html: '模型只负责起草，合入、改名、删页靠 MR 人审；光靠 30 天自觉复核会攒出逾期和孤立页，必须接事件自动触发复核。', tone: 'warn' },
            { icon: '📈', title: '不适合百万级语料', html: '几十到几千篇领域业务规则正好；到了百万级历史工单或高并发低延迟搜索，还是生产级混合检索 RAG 的主场。', tone: 'gray' },
          ], 2)),

        /* ---------- 09 考考你 ---------- */
        section('考考你', { hint: '4 道题，分别测 找 / 更新 / 调优 / 提取' },
          quiz({ q: '【找】需求文档里写「点一下重跑」，但知识库页面叫「手动运行任务规则」、接口叫 RunTaskNow。模型靠什么把两边对上？', opts: [
            { t: '直接用纯 grep 在所有正文里搜「重跑」', why: '纯 grep 只认字面，正文如果只写了「手动运行」或英文接口名，搜「重跑」直接 0 命中。' },
            { t: '先查 glossary.md 术语表和页头 aliases 别名字段，把查询词扩成「手动运行 / RunTaskNow」，再扫目录和 grep', ok: true, why: '对了！术语鸿沟靠别名表与查询扩写桥接，既能对上目录也能命中精确接口名。' },
            { t: '把整个仓库所有 Markdown 页面一次全塞进模型上下文让它自己找', why: '上下文会瞬间撑爆，无关规则还会把模型带偏。' },
          ] }),
          quiz({ q: '【更新】测试发现 Wiki 里写着错误码是 TASK_OFFLINE，但页面实测和现行代码都返回 TASK_STATUS_INVALID。怎么处理最稳妥？', opts: [
            { t: '直接把旧 Wiki 文件删掉，省得模型再读到', why: '删掉会丢掉历史追溯线索；正确做法是保留文件、打上 deprecated 标记由检索层跳过。' },
            { t: '按权威顺序（实测回读 ＞ 代码 ＞ 文档）采信 TASK_STATUS_INVALID，更新现行页并把旧页标 status: deprecated，提 MR 合入后加进检索回归集', ok: true, why: '裁决有依据、修改留 diff、历史可追溯、回归集防复发，这样才算真正闭环。' },
            { t: '在 Skill 提示词里加一句「注意别信 TASK_OFFLINE」', why: '知识库里的错误没修，其他任务和同事来查照样踩坑。' },
          ] }),
          quiz({ q: '【调优】评测发现某条用例漏了关键规则。核查确认：金标页就在知识库里，但这次召回结果里没有它。按排查三问，最先该查什么？', opts: [
            { t: '直接去改用例生成的 Prompt，要求模型更仔细看文档', why: '模型压根没收到这页，改生成 Prompt 解决不了召回漏掉的问题。' },
            { t: '查检索这一环：需求页是否漏链、是否成了未挂进 index.md 的孤立页、别名是否缺失、status 是否误标 deprecated、或大页噪声是否淹没了它', ok: true, why: '对了！「库里有、召回里没有」说明坏在索引、路由、别名、过滤或页粒度上，对症修完再进回归集。' },
            { t: '立刻放弃 Markdown 仓库，把全库切成小块换向量数据库', why: '没定位根因就大动架构，往往只是因为漏挂了一行 index.md 或缺了一个别名。' },
          ] }),
          quiz({ q: '【提取】新需求 PRD v2 放进 raw/ 后，模型拆出一条「单日上限 5 次」，但现有知识页写的是「3 次」。模型应该怎么做？', opts: [
            { t: '直接用 5 次覆盖现页，并把 raw/ 里的旧 PRD 也顺手改掉保持一致', why: '两条底线全踩了：raw/ 必须只读不改；遇到冲突模型绝不能私自覆盖。' },
            { t: 'raw/ 原文一字不动，在 MR 草稿里保留新旧两边证据并标 CONFLICT 待评审，交给人拍板后再合入', ok: true, why: '对了！原文留档、模型起草、冲突保留双方证据交人审，这才是安全的写入闭环。' },
            { t: '跳过这条冲突不写进 MR，等以后测试用例跑挂了再说', why: '明知有冲突却藏起来，等于把雷留到下游用例生成和上线阶段再炸。' },
          ] })),

        /* ---------- 10 面试时 15 秒怎么说 ---------- */
        section('面试时 15 秒怎么说',
          callout('say', '开口先讲清存、找、调优闭环', '「业务知识我们用 <b>LLM-Wiki</b> 存在 Git 里：一页一主题的 Markdown，页头带别名、状态和来源，外加总目录 <code>index.md</code>。生成用例时，先按需求号读需求页（一需求约 <b>3 篇</b>），再扫目录补漏、<code>grep</code> 兜底精确词，整篇读三篇左右，每条断言写出处、查不到标 <code>blocked</code>。更新走变更、经验、准出、失败归因四条回流；召回不准先用评测集量，按三问定位：库里有没有、召回里有没有、用没用，修过的样本进回归集。」'),
          callout('pit', '别踩的坑', '① <b>不要报未定口径的采纳率 / 一次通过率数字</b>，被问效果先讲度量方式（召回相关性、补知识后的趋势、失败归因里「召回错」占比），并主动亮出 2026-11-02 体检数据（断链 <b>0</b>、逾期 <b>49</b>、孤立页 <b>11</b>、重复 ID <b>5</b>）说明真实治理进展；② 被问「比传统 RAG 好多少」如实说明目前是轨迹上的定性结论，A/B 对照实验已在规划中；③ 别说「LLM-Wiki 淘汰 RAG」，规模到了百万级工单仍归混合 RAG。')));
    },
  });
})();
