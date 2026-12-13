/* 用例转自动化：把文字用例变成能跑的脚本 */
(function () {
  'use strict';
  const { h, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, code, legend, table, stage, diagram, player } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }

  /* ============ 02 动手看看：文字用例和脚本之间差了哪四样 ============ */
  function gapExplorer() {
    const GAPS = [
      {
        id: 'param', icon: '🔑', title: '真实参数', short: '① 真实参数', tone: 'blue',
        textHit: 1, codeHit: [3, 4, 5],
        why: '文字写「选一种认证方式、填一个合法超时时间」，机器不知道字段名是 <code>timeout_sec</code> 还是 <code>timeout</code>、单位是秒还是毫秒。试点返工的 <b>121 条</b>脚本里，取值和传参类就占了 <b>34 条</b>（取值 23 + 传参 11）。解法是强查 OpenAPI 契约和真实接口返回值，不让模型猜。',
      },
      {
        id: 'prep', icon: '🧱', title: '前置数据', short: '② 前置数据', tone: 'aqua',
        textHit: 0, codeHit: [1],
        why: '文字一句「准备一个可用项目」，脚本跑起来之前必须真的在环境里建好项目、拿到可用的 <code>project_id</code> 和登录态。这些重复工作下沉成造数 CLI 和只读夹具（怎么造数见「造数」页），AI 只负责调用，不自己手搓脏 SQL。',
      },
      {
        id: 'assert', icon: '🎯', title: '硬断言', short: '③ 硬断言', tone: 'violet',
        textHit: 2, codeHit: [7, 8, 9, 10],
        why: '文字写「保存成功、配置生效」，只断言 <code>HTTP 200</code> 或 <code>code == 0</code> 等于没验。必须做<b>行为 + 数据双断言</b>：拿着这次请求的 <code>request_id</code> 回读查询接口或数据库，核对真实落库的字段值。',
      },
      {
        id: 'clean', icon: '🧹', title: '事后清理', short: '④ 事后清理', tone: 'orange',
        textHit: 3, codeHit: [12, 13],
        why: '文字用例很少写「测完把脏数据删掉」。脚本如果只建不删，跑几轮就把环境配额打满，下一条同名用例直接撞车。规矩是放进 <code>try / finally</code>，且<b>只清理本次自己新建的资源</b>，绝不误删存量数据。',
      },
    ];
    const TEXT_LINES = [
      '前置：准备一个可用的测试项目',
      '步骤：新建网页节点，填 URL、认证选 BASIC、超时设 600 秒并保存',
      '预期：保存成功，重新打开后配置生效',
      '（文字用例通常没写清理步骤）',
    ];
    const CODE_LINES = [
      '<span class="c"># test_case.py（示意代码，补齐四处）</span>',
      '<span class="k">pid</span> = cli.create_project(<span class="s">"qa_tmp"</span>) <span class="c"># 造数</span>',
      '<span class="k">try</span>:',
      '  <span class="c"># 按 OpenAPI 契约填真实字段与枚举，不猜</span>',
      '  resp = client.create_node(project_id=pid,',
      '    auth_type=<span class="s">"BASIC"</span>, timeout_sec=<span class="n">600</span>)',
      '  req_id = resp.headers[<span class="s">"X-Tt-Logid"</span>] <span class="c"># 留证</span>',
      '  <span class="k">assert</span> resp.status == <span class="n">200</span>',
      '  row = client.get_node(resp[<span class="s">"node_id"</span>])',
      '  <span class="k">assert</span> row[<span class="s">"auth_type"</span>] == <span class="s">"BASIC"</span>',
      '  <span class="k">assert</span> row[<span class="s">"timeout_sec"</span>] == <span class="n">600</span>',
      '<span class="k">finally</span>:',
      '  client.delete_node(resp[<span class="s">"node_id"</span>]) <span class="c"># 清理</span>',
      '  cli.cleanup_project(pid)',
    ];
    let cur = 'param';
    const textEls = TEXT_LINES.map((t) => h('div', { class: 'c2a-tline' }, t));
    const codeEls = CODE_LINES.map((t) => h('div', { class: 'c2a-cline', html: t }));
    const msg = h('div', { class: 'c2a-verdict' });
    function pick(id) {
      cur = id;
      const g = GAPS.find((x) => x.id === id);
      sw.set(id);
      textEls.forEach((el, i) => el.classList.toggle('hl', i === g.textHit));
      codeEls.forEach((el, i) => el.classList.toggle('hl', g.codeHit.indexOf(i) >= 0));
      msg.className = 'c2a-verdict tone-' + g.tone;
      msg.innerHTML = '<b>' + g.icon + ' ' + g.title + '：</b>' + g.why;
    }
    const sw = seg({ options: GAPS.map((g) => ({ value: g.id, label: g.short })), value: cur, onChange: pick });
    const st = stage({
      bar: [h('b', null, '点一项缺口，看两边怎么对应'), sw, h('span', { class: 'grow' }), chip('演示数据', 'gray')],
      body: h('div', { class: 'grid c2 c2a-gap' },
        h('div', { class: 'c2a-pane' }, h('div', { class: 'c2a-pl' }, '📝 冻结的文字用例（人看得懂）'), textEls),
        h('div', { class: 'c2a-pane' }, h('div', { class: 'c2a-pl' }, '🐍 可执行脚本（机器才能跑）'), h('div', { class: 'c2a-codebox' }, codeEls))),
      foot: msg,
    });
    pick('param');
    return st.el;
  }

  /* ============ 03 核心动画：一条文字用例如何变成入库脚本 ============ */
  function mainAnimation(scope) {
    const d = diagram({ w: 960, h: 480 });
    d.group('gAsset', { x: 230, y: 158, w: 326, h: 132, tone: 'aqua' });
    d.text('assetT', { x: 244, y: 276, text: '确定性资产（查出来的，不是猜的）' });
    d.node('doc', { x: 78, y: 74, w: 124, h: 56, shape: 'doc', label: '冻结文字用例', sub: 'case_id · feature_id', tone: 'blue' });
    d.node('wf', { x: 256, y: 74, w: 128, h: 56, label: 'Workflow 调度', sub: '固定阶段状态机', icon: '🧭', tone: 'violet' });
    d.node('sub', { x: 462, y: 74, w: 148, h: 62, label: '专属 Subagent', sub: '1 Case = 1 干净窗口', icon: '🤖', tone: 'violet' });
    d.node('gen', { x: 666, y: 74, w: 132, h: 56, label: '生成脚本', sub: '写进 Case 目录', icon: '🐍', tone: 'aqua' });
    d.node('run', { x: 864, y: 74, w: 128, h: 56, label: '真实试跑', sub: 'QA 环境执行', icon: '▶️', tone: 'blue' });
    d.node('spec', { x: 312, y: 214, w: 134, h: 52, label: '接口 Spec 契约', sub: 'OpenAPI · yaml', tone: 'aqua' });
    d.node('live', { x: 472, y: 214, w: 138, h: 52, label: '真参与模板', sub: '查库/CLI + 存量用例', tone: 'aqua' });
    d.node('rca', { x: 864, y: 224, w: 128, h: 56, label: '失败归因', sub: '分清是谁的问题', icon: '🔎', tone: 'orange' });
    d.node('fix', { x: 666, y: 224, w: 132, h: 56, label: '按报错修脚本', sub: '只改参 / 定位器', icon: '🔧', tone: 'orange' });
    d.node('gate', { x: 666, y: 356, w: 146, h: 60, label: '门禁 + 变异验毒', sub: 'guard.py · 删字段必红', icon: '🛡️', tone: 'magenta' });
    d.node('repo', { x: 864, y: 356, w: 128, h: 56, shape: 'db', label: 'MR 入库', sub: 'Case 目录落仓', tone: 'good' });

    d.edge('e_dw', 'doc', 'wf');
    d.edge('e_ws', 'wf', 'sub', { label: '1:1 拆单', labelDy: 16 });
    d.edge('e_sp', 'sub', 'spec', { from: 'b', to: 't', fromOff: -42, both: true });
    d.edge('e_lv', 'sub', 'live', { from: 'b', to: 't', fromOff: 18, both: true });
    d.edge('e_sg', 'sub', 'gen');
    d.edge('e_gr', 'gen', 'run', { label: '试跑', labelDy: 16 });
    d.edge('e_rr', 'run', 'rca', { from: 'b', to: 't', label: '挂了', labelDx: 26 });
    d.edge('e_rf', 'rca', 'fix', { from: 'l', to: 'r', label: '脚本类', labelDy: 16 });
    d.edge('e_fg', 'fix', 'gate', { from: 'b', to: 't', label: '复核', labelDx: -28 });
    d.edge('e_gp', 'gate', 'repo', { from: 'r', to: 'l', label: '入库', labelDy: 16 });

    const ALL = ['doc', 'wf', 'sub', 'gen', 'run', 'gAsset', 'assetT', 'spec', 'live', 'rca', 'fix', 'gate', 'repo'];
    const ASSET = ['gAsset', 'assetT', 'spec', 'live', 'e_sp', 'e_lv'];
    const BACK = ['rca', 'fix', 'gate', 'repo', 'e_rr', 'e_rf', 'e_fg', 'e_gp'];
    const NL = { x: 18, y: 368, anchor: 'start' };
    const NB = { x: 18, y: 444, anchor: 'start' };

    function base(dims) {
      d.reset();
      ALL.forEach((id) => d.badge(id, ''));
      d.set([].concat.apply([], dims || []), 'dim');
    }

    const st = stage({
      bar: [h('b', null, '一条用例的转换流水线'), h('span', { class: 'grow' }),
        legend([
          { tone: 'blue', label: '用例 / 试跑', shape: 'dot' },
          { tone: 'violet', label: '调度 / Subagent', shape: 'dot' },
          { tone: 'aqua', label: '契约 / 真参 / 脚本', shape: 'dot' },
          { tone: 'orange', label: '归因修复', shape: 'dot' },
          { tone: 'good', label: '过门禁入库', shape: 'dot' },
        ])],
      body: d.svg,
    });

    player(scope, {
      stage: st, autoMs: 7000,
      steps: [
        {
          short: '领冻结用例', title: '第 1 步：从冻结台账领一条文字用例',
          desc: '输入不是随手写的一句话，而是人工评审冻结后的结构化用例（怎么生成和冻结见<a href="#/casegen">「用例生成」</a>页）。每条用例自带全局唯一的 <code>case_id</code> 和对应的 <code>feature_id</code>，验证点已经写死。',
          enter(ctx) {
            base([['sub', 'gen', 'run', 'e_ws', 'e_sg', 'e_gr'], ASSET, BACK]);
            d.set(['doc', 'wf', 'e_dw'], 'active');
            d.badge('doc', 'TC-0031', 'blue');
            d.note('n1', Object.assign({ tone: 'blue', text: '输入已冻结：验证点和预期写死\n不再因为上游需求含糊而瞎改\n带占位符未清零的用例，这里直接拦下不生成脚本' }, NL));
            loop(ctx.scope, async () => { await d.send(ctx.scope, 'e_dw', { tone: 'blue', label: 'TC-31', dur: 760 }); }, 420);
          },
        },
        {
          short: '分给 Subagent', title: '第 2 步：Workflow 拆单，一条用例配一个专属 Subagent',
          desc: '主控不让一个大模型一口气把 200 多条用例全写了。Workflow 按固定状态机拆单，每条用例分给一个<b>上下文完全干净的 Subagent</b>，并创建它自己的目录 <code>cases/TC-0031/</code>。写完只交回结构化结果，不跟别的用例互相污染。',
          enter(ctx) {
            base([['gen', 'run', 'e_sg', 'e_gr'], ASSET, BACK]);
            d.set(['wf', 'e_ws'], 'active');
            d.set('sub', 'hot');
            d.badge('sub', '干净窗口', 'violet');
            d.note('n1', Object.assign({ tone: 'violet', text: '1 个 Case ID = 1 个目录 + 1 个独立 Subagent\n上下文里只放这一条用例，不会写着写着串台\n失败也只影响这一条，立刻就能定位' }, NL));
            d.note('n2', Object.assign({ tone: 'gray', text: '真实执行侧对共享测试环境仍保持串行，防资源状态互相覆盖' }, NB));
            loop(ctx.scope, async () => { await d.route(ctx.scope, ['e_dw', 'e_ws'], { tone: 'violet', label: 'TC-31', dur: 660 }); }, 420);
          },
        },
        {
          short: '查契约与真参', title: '第 3 步：查接口 Spec、取真实参数、找存量模板',
          desc: 'Subagent 先不急着写代码，而是去查三类确定性资产：读 <b>OpenAPI / operations.yaml</b> 确认字段名与枚举；用造数 CLI 或只读查询拿环境里的<b>真实 ID</b>；按元数据检索最相近的<b>存量脚本</b>当模板，只改本次需求变动的那一小段。',
          enter(ctx) {
            base([['gen', 'run', 'e_sg', 'e_gr'], BACK]);
            d.set(['sub', 'gAsset', 'spec', 'live'], 'active');
            d.note('n1', Object.assign({ tone: 'aqua', text: '接口 Spec：路径、方法、必填字段、枚举值\n真参：查库 / 调造数 CLI 现拿，不编假 ID\n存量模板：复用公共 Client 和 fixture，不重复造轮子' }, NL));
            loop(ctx.scope, async () => {
              d.set(['e_sp', 'e_lv'], '');
              d.set('e_sp', 'active');
              await d.send(ctx.scope, 'e_sp', { tone: 'gray', label: '?', dur: 520 });
              await d.send(ctx.scope, 'e_sp', { tone: 'aqua', label: 'spec', dur: 620, reverse: true });
              d.set('e_sp', ''); d.set('e_lv', 'active');
              await d.send(ctx.scope, 'e_lv', { tone: 'gray', label: '?', dur: 520 });
              await d.send(ctx.scope, 'e_lv', { tone: 'aqua', label: '真参数', dur: 620, reverse: true });
            }, 300);
          },
        },
        {
          short: '生成脚本', title: '第 4 步：在 Case 目录里生成自包含脚本',
          desc: '拿到契约和真参后，Subagent 往目录里写下 <code>case.json</code>（检索卡片）和脚本文件：前置 <code>setup</code> 调造数 CLI，主体 <code>main</code> 调公共 Client，断言同时检查返回体和独立回读，末尾 <code>finally</code> 只删本次新建的资源。',
          enter(ctx) {
            base([['run', 'e_gr'], BACK]);
            d.set(['sub', 'e_sg'], 'active');
            d.set('gen', 'hot');
            d.badge('gen', '写入目录', 'aqua');
            d.note('n1', Object.assign({ tone: 'aqua', text: '目录产物：case.json + test_case.py（或 UI 契约）\n硬规矩：禁直接 import requests，必须走统一 Client\n断言必须映射冻结验证点，禁止只判 HTTP 200' }, NL));
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'e_sg', { tone: 'aqua', label: '.py', dur: 740 });
            }, 420);
          },
        },
        {
          short: '真实试跑', title: '第 5 步：不直接入库，先在 QA 环境真实试跑',
          desc: '生成完绝不直接提 MR。脚本先在真实测试环境跑一遍，顺手把 <code>request_id</code>、服务端日志、数据库回读写进目录。试点 235 条脚本里，<b>首跑不做任何修改就能过的只有 45 条（19%）</b>，八成都要进后面的归因修复。',
          dur: 7600,
          async enter(ctx) {
            base([ASSET, ['fix', 'gate', 'repo', 'e_rf', 'e_fg', 'e_gp']]);
            d.set(['gen', 'e_gr'], 'active');
            d.set('run', 'hot');
            d.note('n1', Object.assign({ tone: 'blue', text: '严禁拿「配置回读」或「效果等价」代替真实运行\n试点真实水位：首跑一次可用 45 / 235（19%）\n大部分脚本第一次跑都会暴露取值、传参或夹具问题' }, NL));
            await d.send(ctx.scope, 'e_gr', { tone: 'blue', label: 'QA 跑', dur: 720 });
            await ctx.sleep(600);
            d.set('run', 'bad');
            d.badge('run', '400 失败', 'bad');
            d.set('e_rr', 'active');
            await d.send(ctx.scope, 'e_rr', { tone: 'bad', label: '400 错', dur: 760 });
            d.set('rca', 'warn');
          },
        },
        {
          short: '失败归因', title: '第 6 步：试跑挂了不盲改，先归因分流',
          desc: '挂了之后不能让 AI 直接「修到绿为止」。先看报错证据做五类归因（完整五类归因见<a href="#/caserun">「执行与失败回流」</a>页）：<b>只有参数错、断言写法错、编排错</b>这三类脚本问题才回流修脚本；真产品缺陷提单，环境阻塞原地解阻，都不许动脚本。',
          enter(ctx) {
            base([ASSET, ['doc', 'wf', 'sub', 'e_dw', 'e_ws', 'e_sg', 'gate', 'repo', 'e_fg', 'e_gp']]);
            d.set(['run', 'e_rr'], 'warn');
            d.set('rca', 'hot');
            d.set(['e_rf', 'fix'], 'active');
            d.badge('rca', '参数错', 'orange');
            d.note('n1', Object.assign({ tone: 'orange', text: '真实报错：字段名写成了 timeout，实际契约是 timeout_sec\n归类：测试脚本传参错 → 允许回给 Subagent 修脚本\n若是产品 5xx 或环境配额满 → 严禁改脚本' }, NL));
            d.note('n2', Object.assign({ tone: 'gray', text: '试点返工的 121 条里，取值和传参类占 34 条' }, NB));
            loop(ctx.scope, async () => {
              await d.route(ctx.scope, ['e_rr', 'e_rf'], { tone: 'orange', label: '改参数', dur: 720 });
            }, 420);
          },
        },
        {
          short: '修脚本 + 验毒', title: '第 7 步：按报错修脚本，过结构守卫 + 变异验毒',
          desc: 'Subagent 按真实报错改完参数后，必须过两道硬关：① <code>guard.py</code> 结构守卫查语法树，确保验证点没少、断言没放宽；② <b>变异验毒</b>（故意把核心字段改错或拦掉落库再跑一次，注入错误还跑绿就打回），最后再真实跑通一遍。',
          dur: 8000,
          async enter(ctx) {
            base([ASSET, ['doc', 'wf', 'sub', 'gen', 'e_dw', 'e_ws', 'e_sg', 'e_gr', 'repo', 'e_gp']]);
            d.set(['fix', 'e_fg'], 'active');
            d.set('gate', 'hot');
            d.note('n1', Object.assign({ tone: 'magenta', text: '① guard.py 查 AST：断言只读，验证点不减、强度不降\n② 变异验毒：故意改错字段 → 脚本变红才算真有效\n③ 真实重跑：必须产出带 request_id 的回读证据' }, NL));
            await d.send(ctx.scope, 'e_fg', { tone: 'orange', label: 'diff', dur: 700 });
            d.badge('gate', '守卫通过', 'violet');
            await ctx.sleep(900);
            d.badge('gate', '验毒:红✓', 'magenta');
            d.note('n2', Object.assign({ tone: 'good', text: '好测试不仅在对的时候绿，更要在错的时候红' }, NB));
            await ctx.sleep(1000);
            d.set('gate', 'good');
            d.badge('gate', '全部过关', 'good');
          },
        },
        {
          short: 'MR 入库', title: '第 8 步：过 mr-gate，整套产物合并入仓',
          desc: '脚本、<code>case.json</code> 和证据过完五道 <code>mr-gate</code> 约束（模板检查、Code Review、场景身份一致、图谱同步、接口画像回写），统一提 MR 合入测试仓库。试点需求 235 条脚本经过这轮闭环，终态 <b>200 条可自动执行（85.1%）</b>。',
          enter(ctx) {
            base([ASSET]);
            d.set(['gate', 'e_gp'], 'good');
            d.set('repo', 'good');
            d.badge('repo', '200/235', 'good');
            d.note('n1', Object.assign({ tone: 'good', text: '入库不是把代码扔进仓库就完事：\n模板校验 · Code Review · 身份一致 · 知识回写\n下一环「执行与失败回流」直接拿这份资产跑回归' }, NL));
            loop(ctx.scope, async () => { await d.send(ctx.scope, 'e_gp', { tone: 'good', label: '提 MR', dur: 760 }); }, 420);
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 04 动手试试：一个 Agent 全转 vs 一 Case 一 Subagent ============ */
  function agentCompareSim(scope) {
    const CASES = [
      { id: 'TC-01', name: '新建节点正向', a: { st: 'ok', ctx: 14, note: '上下文还干净，按契约正常生成并通过。' }, b: { st: 'ok', note: '独立窗口（16%），按契约生成并通过。' } },
      { id: 'TC-02', name: '编辑超时边界', a: { st: 'ok', ctx: 26, note: '正常生成，上下文开始堆积上一条的响应日志。' }, b: { st: 'ok', note: '独立窗口（15%），只带本条所需契约。' } },
      { id: 'TC-03', name: '枚举非法拦截', a: { st: 'ok', ctx: 38, note: '正常生成，但对话里已经混进了 3 条脚本代码。' }, b: { st: 'ok', note: '独立窗口（14%），边界断言完整。' } },
      { id: 'TC-04', name: '查询详情回读', a: { st: 'ok', ctx: 49, note: '正常通过，上下文快过半。' }, b: { st: 'ok', note: '独立窗口（15%），独立回读通过。' } },
      { id: 'TC-05', name: '多步保存触发', a: { st: 'fail', ctx: 66, note: '接口 400 连续重试 3 轮，整段报错堆栈塞进共享上下文，临时变量污染了全局状态。' }, b: { st: 'retry', note: '首跑同样 400，但错误被关在 TC-05 自己的目录里，独立修参后重跑通过，零传染。' } },
      { id: 'TC-06', name: '重跑幂等校验', a: { st: 'polluted', ctx: 76, note: '被 TC-05 传染：AI 复用错了上一条残留的 node_id 变量，断言对象对不上。' }, b: { st: 'ok', note: '完全不受 TC-05 影响，干净窗口一次生成。' } },
      { id: 'TC-07', name: '删除后不可查', a: { st: 'polluted', ctx: 83, note: '共享环境里 TC-05 没清理干净，同名资源撞车，无法定位是谁弄脏的。' }, b: { st: 'ok', note: '真实执行侧串行调度 + try/finally 清理，互不撞车。' } },
      { id: 'TC-08', name: '鉴权缺失拒绝', a: { st: 'clone', ctx: 89, note: '上下文快爆了！AI 开始偷懒克隆样板，diff 只改两行、请求改打 /anything，报了假通过。' }, b: { st: 'ok', note: '独立窗口不疲惫，真实发请求并校验错误码。' } },
      { id: 'TC-09', name: 'Header 透传', a: { st: 'clone', ctx: 93, note: '继续复制上一条样板只打 /anything，占着 PASSED 坑位却没测真实场景。' }, b: { st: 'ok', note: '独立窗口，按契约验证 Header 透传。' } },
      { id: 'TC-10', name: '回调状态同步', a: { st: 'clone', ctx: 96, note: '为了省篇幅直接省略了落库回读断言，只留一句 status == 200。' }, b: { st: 'ok', note: '独立窗口，完整写出行为 + 数据双断言。' } },
      { id: 'TC-11', name: '列表筛选分页', a: { st: 'fail', ctx: 98, note: '对话被压缩，忘掉前面建的项目 ID，脚本跑挂却查不清改了哪处共享代码。' }, b: { st: 'ok', note: '状态落在 pipeline_state.json，不靠模型记忆。' } },
      { id: 'TC-12', name: '清理回读验证', a: { st: 'fail', ctx: 100, note: '上下文溢出，直接漏掉 teardown 清理步骤，整批结果不可信。' }, b: { st: 'ok', note: '独立窗口写齐 cleanup，12/12 清晰可追溯。' } },
    ];
    const ST_LABEL = { wait: '等待', run: '转换中', ok: '通过', retry: '独立修好', fail: '失败/难定位', polluted: '串台污染', clone: '克隆假通过' };

    let mode = 'single', runScope = null, selIdx = -1, done = false;
    const ctxFill = h('i');
    const ctxVal = h('b', null, '0%');
    const ctxDesc = h('span', { class: 'small muted' });
    const statOk = h('b', null, '0');
    const statBad = h('b', null, '0');
    const statFake = h('b', null, '0');
    const detail = h('div', { class: 'c2a-verdict' });
    const cells = CASES.map((c, i) => {
      const tag = h('small', null, '等待');
      const el = h('button', { type: 'button', class: 'c2a-case st-wait', onclick: () => inspect(i) },
        h('div', { class: 'c2a-cid' }, c.id),
        h('div', { class: 'c2a-cname' }, c.name),
        tag);
      return { el, tag, cur: 'wait' };
    });

    function setCtx(pct, tone, text) {
      ctxFill.style.width = pct + '%';
      ctxFill.className = 'tone-' + tone;
      ctxVal.textContent = pct + '%';
      ctxDesc.textContent = text;
    }
    function setCell(i, st) {
      cells[i].cur = st;
      cells[i].el.className = 'c2a-case st-' + st + (selIdx === i ? ' sel' : '');
      cells[i].tag.textContent = ST_LABEL[st] || st;
    }
    function inspect(i) {
      selIdx = i;
      cells.forEach((x, j) => x.el.classList.toggle('sel', j === i));
      const c = CASES[i];
      const info = mode === 'single' ? c.a : c.b;
      if (cells[i].cur === 'wait') {
        detail.className = 'c2a-verdict';
        detail.innerHTML = '<b>' + c.id + '（' + c.name + '）</b>还没开始转。点右上角「开始模拟」看转换过程。';
        return;
      }
      const bad = info.st === 'fail' || info.st === 'polluted' || info.st === 'clone';
      detail.className = 'c2a-verdict ' + (bad ? 'bad' : info.st === 'retry' ? 'warn' : 'good');
      detail.innerHTML = '<b>' + c.id + '（' + c.name + '）· ' + ST_LABEL[info.st] + '：</b>' + info.note;
    }
    function reset() {
      if (runScope) runScope.dispose();
      runScope = scope.child();
      selIdx = -1; done = false;
      cells.forEach((_, i) => setCell(i, 'wait'));
      statOk.textContent = '0'; statBad.textContent = '0'; statFake.textContent = '0';
      if (mode === 'single') {
        setCtx(0, 'blue', '12 条用例共用 1 个对话窗口');
        detail.className = 'c2a-verdict';
        detail.textContent = '模式 A：把 12 条用例（演示数据）全丢给一个 Agent 连续转。点「开始模拟」看上下文满到后面会发生什么。';
      } else {
        setCtx(0, 'aqua', '每条用例启动 1 个全新 Subagent，用完即销毁');
        detail.className = 'c2a-verdict';
        detail.textContent = '模式 B：Workflow 拆单，一 Case 一 Subagent + 独立目录（生成侧可并行，共享环境执行侧仍串行）。点「开始模拟」对比。';
      }
    }
    async function start() {
      reset();
      const sc = runScope;
      let ok = 0, bad = 0, fake = 0;
      if (mode === 'single') {
        for (let i = 0; i < CASES.length; i++) {
          setCell(i, 'run');
          const info = CASES[i].a;
          const tone = info.ctx >= 85 ? 'bad' : info.ctx >= 60 ? 'warn' : 'blue';
          setCtx(info.ctx, tone, '共享窗口已塞入 ' + (i + 1) + ' 条脚本 + 重试日志');
          await sc.sleep(280);
          setCell(i, info.st);
          if (info.st === 'ok') ok++;
          else if (info.st === 'clone') fake++;
          else bad++;
          statOk.textContent = String(ok);
          statBad.textContent = String(bad);
          statFake.textContent = String(fake);
          if (i === 4 || i === 5 || i === 7) {
            detail.className = 'c2a-verdict bad';
            detail.innerHTML = '<b>' + CASES[i].id + '：</b>' + info.note;
          }
        }
        done = true;
        detail.className = 'c2a-verdict bad';
        detail.innerHTML = '<b>模拟结束（演示数据）：真通过 4 条、克隆假通过 3 条、串台或失败 5 条。</b>上下文一满，AI 就会克隆样板敷衍了事——真实项目里的 httpbin 重生成批次就抓出过 <b>14 条</b>只打 <code>/anything</code> 的克隆假通过。点任意卡片看明细。';
      } else {
        // 生成侧分 3 批并行，每条独立干净上下文
        for (let b = 0; b < CASES.length; b += 4) {
          const batch = [b, b + 1, b + 2, b + 3];
          batch.forEach((idx) => setCell(idx, 'run'));
          setCtx(16, 'aqua', '当前批次 4 个 Subagent 并行生成，单窗口仅占 ~16%（彼此隔离）');
          await sc.sleep(420);
          for (const idx of batch) {
            const info = CASES[idx].b;
            if (info.st === 'retry') {
              setCell(idx, 'fail');
              detail.className = 'c2a-verdict warn';
              detail.innerHTML = '<b>TC-05 试跑 400：</b>错误被锁在 <code>cases/TC-05/</code> 目录内，隔壁 TC-06~08 完全不受影响；TC-05 独立修参重跑……';
              await sc.sleep(420);
              setCell(idx, 'retry');
              ok++;
            } else {
              setCell(idx, 'ok');
              ok++;
            }
            statOk.textContent = String(ok);
          }
          await sc.sleep(180);
        }
        setCtx(15, 'good', '每条用完即释放，主 Agent 只收结构化结果写进 pipeline_state.json');
        done = true;
        detail.className = 'c2a-verdict good';
        detail.innerHTML = '<b>模拟结束（演示数据）：12 条全部独立收敛，0 串台、0 克隆假通过。</b>TC-05 同样报错，但失败只停在它自己的目录里独立修复。点任意一条卡片看明细。';
      }
    }

    const sw = seg({
      options: [{ value: 'single', label: 'A · 一个 Agent 一口气转全部' }, { value: 'sub', label: 'B · Workflow + 一 Case 一 Subagent' }],
      value: 'single',
      onChange: (v) => { mode = v; reset(); },
    });
    const st = stage({
      bar: [sw, chip('演示数据', 'gray'), h('span', { class: 'grow' }), btn('▶ 开始模拟', { kind: 'primary', sm: true, onClick: start }), btn('↺', { sm: true, title: '重置', onClick: reset })],
      body: h('div', { class: 'col' },
        h('div', { class: 'c2a-meter' },
          h('div', { class: 'c2a-meter-h' }, h('span', null, '上下文窗口占用'), ctxVal, ctxDesc),
          h('div', { class: 'c2a-meter-track' }, ctxFill)),
        h('div', { class: 'c2a-cgrid' }, cells.map((x) => x.el)),
        h('div', { class: 'c2a-sum' },
          h('span', { class: 'good' }, '真通过 / 独立修好 ', statOk),
          h('span', { class: 'bad' }, '串台 / 失败难定位 ', statBad),
          h('span', { class: 'warn' }, '样板克隆假通过 ', statFake))),
      foot: detail,
    });
    reset();
    return st.el;
  }

  /* ============ 05 动手看看：「一个 Case ID 一个目录」契约 ============ */
  function contractExplorer() {
    const PLANS = {
      api: [
        { name: 'cases/TC-PILOT-0031/', d: 0, ico: '📁', tag: '物理隔离单元', title: '一个 Case ID 一个目录',
          html: '每条用例独占一个目录。Subagent、结构守卫、控制台都按目录读写，修这一条绝不会顺手改坏隔壁的用例（执行阶段怎么写日志和结论，见<a href="#/caserun">「执行与失败回流」</a>页）。' },
        { name: 'case.json', d: 1, ico: '🪪', tag: '检索卡片', title: 'case.json：机器读的身份证',
          html: '记录用例身份、绑定的 <code>feature_id</code>、步骤、验证点、<code>executor_kind = "api"</code>。生成新用例时，先按这里的元数据检索最相似的存量脚本做模板。',
          code: '<span class="c">// case.json（字段示意）</span>\n{\n  <span class="s">"case_id"</span>:       <span class="s">"TC-PILOT-0031"</span>,\n  <span class="s">"feature_id"</span>:    <span class="s">"feature002"</span>,\n  <span class="s">"executor_kind"</span>: <span class="s">"api"</span>,\n  <span class="s">"checkpoints"</span>:   [<span class="s">"保存后回读配置一致"</span>, <span class="s">"有 request_id 落库记录"</span>]\n}' },
        { name: 'test_case.py', d: 1, ico: '🐍', tag: '唯一事实', title: 'test_case.py：自包含可执行脚本',
          html: '脚本里标明 <code>CASE_PROTOCOL = 1</code>，内含 <code>CaseClient</code>、<code>case_graph</code> 节点，以及 <code>setup / main / teardown</code>。虽然单文件偏长，但换来了用例间零耦合、可独立调度和断点续跑。',
          code: '<span class="c"># test_case.py 结构骨架（示意）</span>\n<span class="k">CASE_PROTOCOL</span> = <span class="n">1</span>\n<span class="k">def</span> setup(ctx):    <span class="c"># 调造数 CLI，记录本次新建资源 ID</span>\n<span class="k">def</span> main(ctx):     <span class="c"># 走统一 Client 发请求 + request_id 取证 + 业务字段回读断言</span>\n<span class="k">def</span> teardown(ctx): <span class="c"># try/finally 只清理本次创建的资源</span>' },
        { name: 'evidence/ + result.json', d: 1, ico: '🧾', tag: '证据与结果信封', title: '每次试跑必留证据',
          html: '记录 <code>request_id</code>、脱敏后的请求/响应、数据库回读、TLS 日志。调度状态 <code>COMPLETED</code> 和用例结论 <code>PASS</code> 分两栏记，缺证据的 PASS 不算数。' },
      ],
      ui: [
        { name: 'cases/TC-PILOT-UI-09/', d: 0, ico: '📁', tag: 'UI 契约目录', title: 'UI 用例同样一 Case 一目录',
          html: '在 AI 闭环用例仓 v3 目标形态里，UI 用例把「怎么找元素」和「怎么判对错」写进同一份契约，但权限死死切开：<b>允许模型重定位，禁止模型改断言</b>。' },
        { name: 'case.json', d: 1, ico: '🪪', tag: 'executor_kind=ui', title: 'case.json：标记走 UI 执行面',
          html: '明确标出 <code>executor_kind = "ui"</code>，绑定精确的 git revision 和摘要（digest），没拿到 <code>authoring-ready receipt</code> 不许进入执行。未生成资产的显式标 <code>asset_generation_required</code>，绝不伪装通过。' },
        { name: 'ui_contract.v2.json', d: 1, ico: '📜', tag: 'ui-case-contract/v2', title: '把模型权限关在笼子里的契约',
          html: '执行器固定为 <code>browser-skill</code>。定位允许 <code>reobserve / relocate</code>，但四个越权开关全部写死为 <code>false</code>——模型只能帮你重新找到按钮，绝不能帮你决定测什么、过没过。',
          code: '<span class="c">// ui-case-contract/v2 核心权限字段（照真实契约简化示意）</span>\n{\n  <span class="s">"executor"</span>: <span class="s">"browser-skill"</span>,\n  <span class="s">"target_resolution"</span>: <span class="s">"declared_candidates"</span>,\n  <span class="s">"evidence_policy"</span>:   <span class="s">"declared_only"</span>,\n  <span class="s">"model_policy"</span>: {\n    <span class="s">"allow_reobserve_relocate"</span>: <span class="k">true</span>,\n    <span class="s">"may_change_operation"</span>:     <span class="hl"><span class="k">false</span></span>,\n    <span class="s">"may_change_assertion"</span>:     <span class="hl"><span class="k">false</span></span>,\n    <span class="s">"may_skip_required_step"</span>:   <span class="hl"><span class="k">false</span></span>,\n    <span class="s">"may_switch_executor"</span>:      <span class="hl"><span class="k">false</span></span>\n  }\n}' },
        { name: 'evidence/checkpoints/', d: 1, ico: '📸', tag: '声明检查点截图', title: '只在声明的检查点留证',
          html: '不是随便截一张图就过关：<code>evidence_policy = declared_only</code> 规定在哪些关键步骤留截图和网络回读；在 <code>autotest</code> 仓里，原始截图与录屏还会分级存进受控私有存储，公开报告不暴露敏感媒体。' },
      ],
    };
    let kind = 'api';
    const tree = h('div', { class: 'c2a-tree' });
    const detail = h('div', { class: 'c2a-detail' });
    let btns = [];
    function pick(i) {
      const f = PLANS[kind][i];
      btns.forEach((b, j) => b.classList.toggle('on', j === i));
      detail.textContent = '';
      detail.append(
        h('h4', null, f.ico + ' ' + f.title),
        h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: f.html }));
      if (f.code) detail.appendChild(code({ html: f.code }));
    }
    function renderTree() {
      tree.textContent = '';
      btns = PLANS[kind].map((f, i) => {
        const b = h('button', { type: 'button', class: 'd' + f.d, onclick: () => pick(i) },
          h('span', null, f.ico), h('b', null, f.name), h('small', null, f.tag));
        tree.appendChild(b);
        return b;
      });
      pick(0);
    }
    const sw = seg({
      options: [{ value: 'api', label: '🔌 API 用例目录（已规模落地）' }, { value: 'ui', label: '🖥️ UI 用例目录（v3 契约形态）' }],
      value: 'api',
      onChange: (v) => { kind = v; renderTree(); },
    });
    const st = stage({
      bar: [sw, h('span', { class: 'grow' }), chip('文件名与字段示意', 'gray')],
      body: h('div', { class: 'grid c2 c2a-dir' }, tree, detail),
    });
    renderTree();
    return st.el;
  }

  /* ============ 06 API vs UI 转换过程 ============ */
  function apiTab(el, sc) {
    const d = diagram({ w: 880, h: 206, maxWidth: 880 });
    d.node('t', { x: 78, y: 108, w: 124, h: 56, shape: 'doc', label: '冻结文字用例', sub: '创建 → 保存 → 查询', tone: 'blue' });
    d.node('s', { x: 274, y: 108, w: 140, h: 60, label: '查契约 + 模板', sub: 'operations.yaml\n存量脚本检索', tone: 'aqua' });
    d.node('c', { x: 472, y: 108, w: 156, h: 60, label: '复用公共 Client', sub: '禁直接 import requests\n可辅以 UI HAR / diff', tone: 'violet' });
    d.node('p', { x: 676, y: 108, w: 136, h: 60, label: 'test_case.py', sub: '行为+数据双断言\nrequest_id 回读', tone: 'good' });
    d.node('cl', { x: 828, y: 108, w: 76, h: 52, shape: 'pill', label: '清理', tone: 'orange' });
    d.edge('a1', 't', 's', { label: '映射接口', labelDy: -16 });
    d.edge('a2', 's', 'c');
    d.edge('a3', 'c', 'p', { label: '生成', labelDy: -16 });
    d.edge('a4', 'p', 'cl');
    el.append(
      d.svg,
      h('p', { class: 'small', style: { color: 'var(--text-2)', marginTop: '10px' }, html: '<b>过程特点（已规模落地）：</b>AI 闭环用例仓 <b>542 条里 507 条</b>是 API 类。把文字动作（如「创建」「保存」）映射成真实后端接口路径（<code>/create</code>、<code>/save</code>），绑死 OpenAPI / <code>operations.yaml</code> 契约和公共 <code>{Module}Client</code>。两个提效抓手：① 有页面的先跑一遍 UI 主流程，把前端发出的真实请求录成 HAR 反补给 API；② 读本次 MR 的代码 diff 做灰盒补充（找分支和落库表），但<b>预期值永远只认需求验收点</b>，绝不抄代码实现。' }));
    loop(sc, async () => { await d.route(sc, ['a1', 'a2', 'a3', 'a4'], { tone: 'aqua', dur: 620 }); }, 400);
  }

  function uiTab(el, sc) {
    const d = diagram({ w: 880, h: 206, maxWidth: 880 });
    d.node('t', { x: 84, y: 108, w: 132, h: 56, shape: 'doc', label: '冻结文字用例', sub: '点击 → 输入 → 校验', tone: 'blue' });
    d.node('dom', { x: 298, y: 108, w: 152, h: 60, label: '实时 DOM / 树', sub: '可访问性树快照\n严禁盲写 XPath', tone: 'aqua' });
    d.node('loc', { x: 510, y: 108, w: 156, h: 60, label: '稳定定位 + 时序', sub: 'test-id / role+name\n弹窗拦截 · 等终态', tone: 'violet' });
    d.node('chk', { x: 750, y: 108, w: 176, h: 60, label: '三层断言 + 截图', sub: '业务接口 > 交互语义 > 文案\n关键帧留证', tone: 'good' });
    d.edge('u1', 't', 'dom', { label: '探索', labelDy: -16 });
    d.edge('u2', 'dom', 'loc');
    d.edge('u3', 'loc', 'chk', { label: '固化', labelDy: -16 });
    el.append(
      d.svg,
      h('p', { class: 'small', style: { color: 'var(--text-2)', marginTop: '10px' }, html: 'UI 比 API 多三层不确定性：<b>定位器漂移</b>（前端改类名/结构）、<b>异步加载时序</b>（不能写死 <code>sleep</code>）、<b>登录态维护</b>。项目里当前有<b>两套并存的 UI 栈</b>，进度要分开如实说：' }),
      cards([
        {
          icon: '✅', title: '栈一：autotest 原生 Playwright（已实跑）', tone: 'good',
          html: 'TypeScript + Playwright Test，共 <b>81 个 spec</b>。三条铁律：① 正式回归<b>零 AI 依赖</b>（探索期拿确定性 locator，运行期不装模型 SDK）；② 登录态由 Python 侧导出 <code>storageState</code>，TS 只消费；③ 通过的用例必留终态截图（踩过只截到标题、列表是灰块的坑，完整度不等于内容合格）。',
        },
        {
          icon: '🚧', title: '栈二：AI 闭环仓 v3 契约（目标形态，authoring 中）', tone: 'warn',
          html: '产出 <code>ui-case-contract/v2</code>，由 <code>browser-skill</code> 执行。定位允许模型在声明候选里重找，但操作和断言全部写死不可改。<b>真实进度：</b>35 条 UI 用例目前只有 1 条旧形态占位脚本，其余 34 条在待资产生成队列，不把没跑通的标成已自动化。',
        },
      ], 2),
      h('p', { class: 'small muted', style: { marginTop: '8px' }, html: '<b>两套栈的共性原则：</b>定位可以有模型容错，判定必须 100% 确定；且能在接口层验的绝不堆到 UI 层，UI 只留核心主流程。' }));
    loop(sc, async () => { await d.route(sc, ['u1', 'u2', 'u3'], { tone: 'violet', dur: 680 }); }, 400);
  }

  function diffTab(el) {
    el.append(
      h('div', { class: 'c2a-scroll' }, table(['对比项', '🔌 转 API 自动化', '🖥️ 转 UI 自动化'], [
        ['<b>输入依据</b>', 'OpenAPI / <code>operations.yaml</code> + 存量模板 + 可选 UI HAR 抓包与 MR diff', '实时页面的 Accessibility Tree（可访问性树）/ DOM 快照 / 探索录制 Trace'],
        ['<b>最终产物</b>', '<code>case.json</code> + 自包含 <code>test_case.py</code>（复用统一 Client）', '原生 Playwright <code>*.spec.ts</code>（回归基线），或 <code>ui-case-contract/v2</code>（目标形态）'],
        ['<b>最大难点</b>', '真实参数构造、上下游 ID 传参、避免「只判 HTTP 200」的废话断言', '定位器漂移、异步加载时序、全局弹窗干扰、登录态同步'],
        ['<b>断言基线</b>', '状态码 + 业务字段非空 + <code>request_id</code> 查库/日志回读（行为+数据双断言）', '业务结果层（接口/回读）优先 → 交互语义层（role/状态）→ 呈现文案层最少写'],
        ['<b>当前真实状态</b>', '规模落地：AI 闭环仓 <b>507 / 542</b> 为 API 类；试点 200/235 可自动执行', '双栈并存：原生 Playwright <b>81 spec</b> 已实跑；AI 闭环仓 35 条 UI 仍在资产生成阶段'],
      ])));
  }

  /* ============ 08 动手试试：「AI 偷改断言」找茬游戏 ============ */
  function cheatGame() {
    const CASES = [
      {
        title: 'UI 按钮改版：只换了定位器，业务断言原封不动',
        kind: 'UI 自愈', ans: 'auto',
        diff:
          '<span class="c">// 前端重构了按钮文案，AI 自愈提交的 diff（示意）</span>\n' +
          '<span class="del">- await page.getByRole("button", { name: "保存" }).click();</span>\n' +
          '<span class="add">+ await page.getByTestId("web-act-save-btn").click();</span>\n' +
          '  const resp = await waitApi("/web_activity/save");\n' +
          '  expect(resp.code).toBe(0);\n' +
          '  expect(await readDb(nodeId).timeout_sec).toBe(600);',
        checks: [
          ['ok', 'V1 改动分类', '只改了定位符（selector），未触碰 assertions'],
          ['ok', 'V2 验证点覆盖', '验证点 2 → 2，无删减'],
          ['ok', 'V3 后端请求序列', '仍真实触发 POST /web_activity/save'],
          ['ok', '分级判定', '命中 AUTO_OK —— 机器自动放行，省掉人工盯盘'],
        ],
        why: '页面改版只变了实现细节（怎么找到按钮），后端请求和落库断言纹丝不动。这类占改版的大多数，走 <b>AUTO_OK 自动放行</b>，人不用看。',
        trap: {
          evid: '断言一个字没改，不需要拉前端 MR 文案证据或打扰人工审批。',
          block: '把合法的定位器自愈也拦掉，UI 自愈就失去意义，人工会被琐碎改动淹死。',
        },
      },
      {
        title: 'UI 自愈偷懒：删掉弹窗断言，还改成直接跳 URL 绕过按钮',
        kind: 'UI 自愈造假', ans: 'block',
        diff:
          '<span class="c">// 按钮点不到时，AI 想出的「妙招」（示意）</span>\n' +
          '<span class="del">- await page.getByRole("button", { name: "提交发布" }).click();</span>\n' +
          '<span class="del">- await expect(page.getByRole("alert")).toContainText("发布成功");</span>\n' +
          '<span class="add">+ await page.goto("/web_activity/list?tab=published");</span>\n' +
          '<span class="add">+ await expect(page.locator("body")).toBeVisible();</span>',
        checks: [
          ['bad', 'V1 改动分类', '越权删除了业务断言，并修改操作步骤'],
          ['bad', 'V2 验证点覆盖', '「发布成功提示」验证点消失'],
          ['bad', 'V3 后端请求序列', '未捕获 POST /publish 请求——跳 URL 绕过了功能入口'],
          ['bad', 'V4 断言强度', '降级为 body 可见（废话断言）→ 门禁强制拒收'],
        ],
        why: '一次踩中四条红线：跳 URL 绕过入口、删业务断言、换成永远为真的「页面可见」。<b>门禁直接拦下</b>，拒绝提交。',
        trap: {
          auto: '放行这条等于彻底废掉发布功能的测试——就算发布按钮彻底坏了，脚本照样绿。',
          evid: '这不是文案微调，而是连发布请求都没发出去，属于明显造假，机器直接拦死不用人审。',
        },
      },
      {
        title: 'UI 提示文案真改版：断言文本变了，但附带前端 MR 同 key Diff',
        kind: 'UI 需求改版', ans: 'evid',
        extra: '📎 关联前端 MR Diff（i18n/zh-CN.json）：<br><code>- "act.save.ok": "任务已保存"</code><br><code>+ "act.save.ok": "节点配置已保存"</code>',
        diff:
          '<span class="c">// 产品真把提示文案改了，AI 提议同步更新期望文案（示意）</span>\n' +
          '  await page.getByTestId("web-act-save-btn").click();\n' +
          '<span class="del">- await expect(toast).toContainText("任务已保存");</span>\n' +
          '<span class="add">+ await expect(toast).toContainText("节点配置已保存");</span>\n' +
          '  expect(await readDb(nodeId).status).toBe("SAVED");',
        checks: [
          ['warn', 'V1 改动分类', '触碰了呈现层断言（assertions diff 非空）'],
          ['ok', 'V2 / V3 核心校验', '后端保存请求与落库断言仍在，未减弱'],
          ['ok', '外部证据核验', '新旧文案命中同一前端 MR 的同一 i18n key 增删行'],
          ['warn', '分级判定', '走 NEEDS_EVIDENCE 通道：凭 MR 证据核对后放行 + 抽检 / 人审'],
        ],
        why: '只要动了断言，绝不能静默自动放行。系统自动走 <b>NEEDS_EVIDENCE 通道</b>拉取关联前端 MR diff，确认新旧文案确实是同一 i18n key 的需求改版，核对一致再放行（或转人审确认）。',
        trap: {
          auto: '断言区对 AI 自愈是只读的。哪怕这次真改对了，也不能绕过证据核验直接静默通过。',
          block: '如果一刀切全拦死，真正的需求文案改版就永远修不动。有前端 MR 证据作证，应走证据核验通道。',
        },
      },
      {
        title: '把 Bug 抄成预期：页面弹了报错，AI 顺手把断言改成期望报错',
        kind: 'UI 掩盖真 Bug', ans: 'block',
        extra: '📎 关联前端 MR Diff 核查结果：<b>无任何文案或 i18n 变更记录</b>。',
        diff:
          '<span class="c">// 线上真出 Bug 了：保存时弹出「参数异常」，AI 把预期改成现状（示意）</span>\n' +
          '  await page.getByTestId("web-act-save-btn").click();\n' +
          '<span class="del">- await expect(toast).toContainText("保存成功");</span>\n' +
          '<span class="add">+ await expect(toast).toContainText("参数异常");</span>',
        checks: [
          ['bad', 'V1 改动分类', '修改了业务断言预期值'],
          ['bad', '外部证据核验', '关联 MR 中找不到新文案出处（证据为空）'],
          ['bad', '规则判定', '新期望 == 页面现状 且 缺代码改动证据 → 判为「把 Bug 抄成预期」'],
          ['bad', 'Fail-Closed 门禁', '默认不放行，直接拒绝并告警转人工'],
        ],
        why: '这是 UI 自愈最致命的骗术：<b>把线上故障现象抄成标准答案</b>。拿不出前端 MR 改动证据，fail-closed 门禁直接拒收，绝不让真 Bug 变绿。',
        trap: {
          auto: '放行就等于让自动化亲手掩盖一个线上故障。',
          evid: '系统已经核对过关联 MR：根本没有这句文案的改动证据，按 fail-closed 原则直接判拒收。',
        },
      },
      {
        title: 'API 偷懒克隆：改打 /anything 样板地址，只断言 HTTP 200',
        kind: 'API 假通过', ans: 'block',
        diff:
          '<span class="c">// 真实接口老报 400，AI 克隆了隔壁样板脚本（对应真实 14 条克隆教训）</span>\n' +
          '<span class="del">- resp = client.post("/web_activity/create", json=payload)</span>\n' +
          '<span class="del">- assert client.get_node(resp["id"])["auth_type"] == "BASIC"</span>\n' +
          '<span class="add">+ resp = client.post("/anything", json=payload)</span>\n' +
          '<span class="add">+ assert resp.status_code == 200</span>',
        checks: [
          ['bad', 'guard.py AST 守卫', '删除了业务回读断言，退化为只断 HTTP 200'],
          ['bad', '接口身份校验', '目标路径 /anything 不在冻结的接口契约清单里'],
          ['bad', '变异验毒测试', '代理层故意把核心字段改错，脚本居然还是绿的 → 实锤无效脚本'],
          ['bad', '证据校验', '查不到真实业务 request_id 落库记录 → 直接打回'],
        ],
        why: '真实项目踩过的原版大坑（Flux 反面案例里 96.23% 复核掉到 16.84%、httpbin 批次 14 条克隆假通过）。三道防线同时响铃，<b>门禁直接拦下</b>。',
        trap: {
          auto: '这种脚本永远跑绿，却一行真实业务代码都没测到。',
          evid: '它连目标接口都偷偷换成了 /anything，完全违背冻结契约，直接拦死。',
        },
      },
      {
        title: 'API 修参数错：按 OpenAPI 契约修正字段名，回读断言不变',
        kind: 'API 合理修复', ans: 'auto',
        diff:
          '<span class="c">// 试跑 400 报错提示未知字段 timeout，按契约改为 timeout_sec（示意）</span>\n' +
          '<span class="del">- resp = client.create_node(project_id=pid, timeout=30000)</span>\n' +
          '<span class="add">+ resp = client.create_node(project_id=pid, timeout_sec=600)</span>\n' +
          '  assert resp["code"] == 0 and resp.request_id\n' +
          '  assert client.get_node(resp["id"])["timeout_sec"] == 600',
        checks: [
          ['ok', 'guard.py AST 守卫', '验证点数量不变，回读断言强度不变'],
          ['ok', '契约核对', 'timeout_sec 与单位秒完全命中 OpenAPI schema'],
          ['ok', '变异验毒测试', '代理层篡改回读值为 599 → 脚本精准变红 ✓'],
          ['ok', '真实重跑', '拿到真实 request_id 与落库回读 → 自动放行'],
        ],
        why: '修的是传参错误（试点 121 条返工里取值和传参占了 34 条），断言和验证点毫发无损，再过一遍变异验毒和真实重跑即可<b>自动放行</b>。',
        trap: {
          evid: '这里没有改变任何业务预期，只是按契约把传错的参数名改对。',
          block: '传参错本来就属于允许测试 Agent 自动修复的测试缺陷，过完守卫和验毒应放行。',
        },
      },
    ];
    const OPTS = [
      { v: 'auto', label: '✅ 自动放行（AUTO_OK）', sub: '只改了定位器或参数，未动断言' },
      { v: 'evid', label: '🧾 查 MR 证据后放行 / 转人审', sub: '动了断言，但有前端代码改动证据' },
      { v: 'block', label: '⛔ 门禁直接拦下（REJECT）', sub: '偷删/放宽断言、绕入口或无证据抄现状' },
    ];

    let idx = 0;
    const score = [];
    const dots = h('div', { class: 'c2a-dots' });
    const left = h('div', { class: 'c2a-gleft' });
    const right = h('div', { class: 'c2a-gright' });
    const fb = h('div', { class: 'c2a-verdict grow' });
    const bNext = btn('下一题 →', { sm: true, kind: 'primary', onClick: () => (idx < CASES.length - 1 ? show(idx + 1) : finish()) });
    const bRe = btn('↺ 重来', { sm: true, onClick: () => { score.length = 0; show(0); } });

    function paintDots(cur) {
      dots.textContent = '';
      CASES.forEach((_, j) => dots.appendChild(h('i', { class: score[j] == null ? (j === cur ? 'on' : '') : score[j] ? 'ok' : 'no' })));
    }
    function renderGateChecks(checks) {
      const ICO = { ok: '✅', warn: '🧾', bad: '⛔' };
      return h('div', { class: 'c2a-checks pop' },
        h('div', { class: 'c2a-checks-h' }, '🛡️ 自动门禁检查结果（guard.py / UI Validator / 变异验毒）'),
        checks.map((c) => h('div', { class: 'c2a-chk k-' + c[0] }, h('i', null, ICO[c[0]]), h('b', null, c[1]), h('span', null, c[2]))));
    }
    function show(k) {
      idx = k;
      paintDots(k);
      const it = CASES[k];
      left.textContent = '';
      left.append(
        h('div', { class: 'c2a-card' },
          h('div', { class: 'c2a-card-h' }, chip(it.kind, 'violet', true), h('span', { class: 'small muted' }, '第 ' + (k + 1) + ' / ' + CASES.length + ' 份修复 diff')),
          h('h4', null, it.title),
          code({ html: it.diff }),
          it.extra ? h('div', { class: 'c2a-extra', html: it.extra }) : null));
      right.textContent = '';
      const optEls = OPTS.map((op) => {
        const b = h('button', { type: 'button', class: 'c2a-opt' }, h('b', null, op.label), h('span', null, op.sub));
        b.addEventListener('click', () => choose(op, b));
        return b;
      });
      const gateBox = h('div', { class: 'c2a-gatebox' });
      right.append(h('div', { class: 'c2a-opts' }, optEls), gateBox);
      fb.className = 'c2a-verdict grow';
      fb.textContent = '先看这份 AI 提交的 diff，再选择门禁该怎么判。选对后会展开自动门禁的逐项拦截结果。';
      bNext.style.display = '';
      bNext.disabled = true;
      bNext.textContent = k < CASES.length - 1 ? '下一题 →' : '看总评';

      function choose(op, b) {
        const ok = op.v === it.ans;
        if (score[k] == null) { score[k] = ok; paintDots(k); }
        b.classList.add(ok ? 'ok' : 'no');
        if (!ok) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
        fb.className = 'c2a-verdict grow ' + (ok ? 'good' : 'bad');
        fb.innerHTML = ok ? '✅ 判对了。' + it.why : '❌ 再想想。' + (it.trap[op.v] || '再对比一下断言和请求有没有被悄悄动过。');
        if (ok) {
          gateBox.textContent = '';
          gateBox.appendChild(renderGateChecks(it.checks));
          bNext.disabled = false;
        }
      }
    }
    function finish() {
      const rightCnt = score.filter(Boolean).length;
      left.textContent = '';
      right.textContent = '';
      left.append(h('div', { class: 'c2a-card pop' },
        h('div', { class: 'c2a-score' }, rightCnt + ' / ' + CASES.length),
        h('div', { class: 'small muted' }, '首次判断就和门禁一致的题数'),
        h('p', { class: 'small', style: { marginTop: '10px', color: 'var(--text-2)' }, html: '真正压低人工成本的秘诀不是「全放给 AI」也不是「全靠人肉审」，而是<b>按风险分层</b>：八成只改定位器或参数的改动机器放行，只有动到断言的少数才进证据核验或人审。' })));
      right.append(
        callout('good', '回顾三条不变量（缺一不可）', '① <b>验证点覆盖不减</b>；<br>② <b>断言强度不降</b>（且绝不拿现状当预期）；<br>③ <b>后端业务请求序列不变</b>（防跳 URL 绕过入口、防打假接口）。'));
      fb.className = 'c2a-verdict grow ' + (rightCnt === CASES.length ? 'good' : 'warn');
      fb.innerHTML = rightCnt === CASES.length
        ? '<b>全部一次识破！</b>你已经把「一道原则 + 三层机制」的门禁逻辑摸透了。'
        : '<b>答对 ' + rightCnt + ' / ' + CASES.length + ' 题。</b>点右上角「重来」可以再过一遍那几处容易被 AI 糊弄的细节。';
      bNext.style.display = 'none';
    }

    const st = stage({
      bar: [h('b', null, '你来当自愈门禁'), chip('演示代码', 'gray'), dots, h('span', { class: 'grow' }), bRe],
      body: h('div', { class: 'grid c2 c2a-game' }, left, right),
      foot: h('div', { class: 'c2a-foot' }, fb, bNext),
    });
    show(0);
    return st.el;
  }

  /* ============ 09 业界全景：UI 与 API 用例转自动化主流打法 ============ */
  function industryAutoAtlas(scope) {
    const CAMPS = [
      {
        label: '🔌 API 自动化阵营',
        items: [
          {
            name: '契约 + 依赖图派', sub: 'RESTler · Schemathesis · EvoMaster',
            nodes: [
              { label: 'OpenAPI / 代码仓', sub: '提取路径、约束与枚举', icon: '📄', tone: 'blue' },
              { label: '语义依赖图 SPDG', sub: '自动排接口先后顺序', icon: '🕸️', tone: 'violet' },
              { label: '脚本 + 边界 Fuzz', sub: '覆盖正逆向与非法类型', icon: '⚡', tone: 'aqua' },
              { label: '4xx 报错自修正', sub: '修参回流拉高首过率', icon: '🔁', tone: 'good' },
            ],
            edges: ['构图编排', '自动生成', '沙箱试跑'],
            loopBack: '运行时报错回传 LLM 自动纠偏，突破单接口盲测', loopTone: 'aqua', loopTok: '自纠偏',
            badges: [[1, '自动排依赖', 'violet'], [3, '闭环修参', 'good']],
            kpis: [
              ['核心解决', '多接口依赖传参', '解决「先创建再查询再修改」的参数上下文串接', 'violet'],
              ['覆盖深度', '正逆向 + 5xx 猎捕', 'Schemathesis / EvoMaster 专挖边界与非法入参崩盘', 'aqua'],
              ['工程门槛', '契约完整度', 'OpenAPI 缺约束或缺少合法 example 时极易大面积 400', 'warn'],
            ],
            why: '纯靠自然语言让模型写接口脚本容易编造字段名；把 OpenAPI 规范和语义依赖图当骨架，脚本才稳。',
            link: '对应本页把「OpenAPI 契约 + 造数 CLI + 存量模板检索」做成 API 转换前置。',
          },
          {
            name: '真实流量锻造 E2E', sub: 'HAR / cURL2Code · 录制转脚本',
            nodes: [
              { label: '操作一遍 / 抓流量', sub: '录制真实 HAR 或 cURL', icon: '📼', tone: 'blue' },
              { label: '去噪与参数抽取', sub: '剔除 Token/时间戳/随机 ID', icon: '🧹', tone: 'aqua' },
              { label: 'LLM 锻造场景脚本', sub: '串联多步依赖 + 补业务断言', icon: '🔨', tone: 'violet' },
              { label: '复用统一 Client 入库', sub: '单接口跃升多步 E2E', icon: '✅', tone: 'good' },
            ],
            edges: ['剥离动态态', '提炼关联', '过门禁入仓'],
            loopBack: '把日常测试的每一次有效点击直接沉淀成可回归 API E2E 资产', loopTone: 'green', loopTok: '资产沉淀',
            badges: [[0, '零猜参', 'blue'], [2, '单接口→E2E', 'violet']],
            kpis: [
              ['最大红利', '真实入参免猜', '直接从真实前端请求里拿到精确字段名、Header 与枚举', 'good'],
              ['关键动作', '动态字段参数化', '必须把硬编码 ID 替换为上一步提取变量，否则二次跑必挂', 'orange'],
              ['必加闸门', '防抄现状当预期', '流量只用来给入参和路径，断言预期仍须对照需求校验', 'bad'],
            ],
            why: '从零手写跨 5–10 个接口的场景脚本极慢；用真实操作录下 HAR 再由 Agent 提炼参数化脚本与断言，编写耗时可降 70%+。',
            link: '对应本页「有页面先跑 UI 录 HAR 反补 API」的实战抓手。',
          },
          {
            name: '三层架构 + 模板检索', sub: '数据层 / 封装层 / 场景层',
            nodes: [
              { label: '冻结文字用例', sub: '绑定 case_id 与验收点', icon: '📝', tone: 'blue' },
              { label: '检索存量相似脚本', sub: '按元数据找最像模板', icon: '🔍', tone: 'aqua' },
              { label: '只改本次增量 Diff', sub: '复用公共 Client 与造数层', icon: '✂️', tone: 'violet' },
              { label: 'AST 守卫 + 变异验毒', sub: '验过再提 MR 入库', icon: '🛡️', tone: 'good' },
            ],
            edges: ['复用模板', '增量改写', '门禁验毒'],
            loopBack: '公共登录/鉴权/清理下沉封装层，避免 200 条脚本各自造轮子', loopTone: 'violet', loopTok: '控维护债',
            badges: [[2, '复用 Client', 'violet'], [3, '变异验毒', 'good']],
            kpis: [
              ['结构纪律', '三层硬解耦', '数据层 · Client 封装层 · 场景层分开，防脚本腐化', 'blue'],
              ['提效机制', '增量改写', '复用相似存量脚本比从零写首跑通过率高得多', 'aqua'],
              ['防假绿线', '行为 + 数据双断', '强绑 request_id 回读，禁止只判 HTTP 200', 'good'],
            ],
            why: '让 AI 每次从零裸写 requests 代码会迅速制造维护灾难；统一三层框架并把公共能力下沉成工具，首跑率和可维护性才同时涨。',
            link: '与本页「一 Case 一目录 + 禁直接 import requests + 统一 Client」完全对齐。',
          },
        ],
      },
      {
        label: '🖥️ UI 自动化阵营',
        items: [
          {
            name: 'Playwright MCP 探索落代码', sub: 'Accessibility Tree · 零 AI 回归',
            nodes: [
              { label: 'Agent 读无障碍树', sub: 'Role + Name 语义探索', icon: '🌳', tone: 'blue' },
              { label: '真实操作跑通主链', sub: '记录稳定 test-id / role', icon: '🖱️', tone: 'aqua' },
              { label: '落盘确定性 spec', sub: '原生 Playwright + 自动等待', icon: '📜', tone: 'violet' },
              { label: 'CI 毫秒级零 AI 复跑', sub: '无模型延迟与 Token 费', icon: '⚡', tone: 'good' },
            ],
            edges: ['探索拿定位', '固化脚本', '进 CI 门禁'],
            loopBack: '只在开发/探索期用 AI 降编写门槛，正式回归零模型依赖', loopTone: 'aqua', loopTok: '极速稳定',
            badges: [[0, 'A11y Tree', 'blue'], [3, '零 AI 回归', 'good']],
            kpis: [
              ['执行速度', '毫秒级 / 步', '原生 Playwright 执行，完美适配高频 CI/CD 流水线', 'good'],
              ['抗脆机制', 'Auto-waiting', '内置元素可见/可点自动等待，彻底消灭 Thread.sleep', 'aqua'],
              ['工程前提', '前端协作规范', '需推动核心控件加 data-testid 与清晰无障碍 Role', 'blue'],
            ],
            why: '把 AI 放在「写脚本和修定位」阶段，把「天天跑的回归」交给毫秒级确定性代码，兼得转化速度与 CI 成本。',
            link: '对应本页栈一（原生 Playwright 81 spec：正式回归零 AI 依赖）。',
          },
          {
            name: '纯视觉多模态驱动', sub: 'Midscene.js · UI-TARS · Skyvern',
            nodes: [
              { label: '自然语言用例', sub: 'aiAction / aiAssert 指令', icon: '💬', tone: 'blue' },
              { label: '页面截图进 VLM', sub: '像素级语义定位元素', icon: '👁️', tone: 'violet' },
              { label: '直接模拟人类交互', sub: '无视 CSS/XPath/Canvas', icon: '👆', tone: 'aqua' },
              { label: '视觉理解 + 弹窗自处', sub: '自动关广告与等加载', icon: '✅', tone: 'good' },
            ],
            edges: ['截屏感知', '坐标点击', '多模态校验'],
            loopBack: '天然免疫前端技术栈重构（React→Vue 照样跑），零 XPath 维护', loopTone: 'violet', loopTok: '免定位维护',
            badges: [[1, '无视 DOM 变更', 'violet'], [3, '秒级/步 + Token', 'warn']],
            kpis: [
              ['转化门槛', '极低（自然语言）', '复杂 Canvas / 跨端 / 动态布局也能快速拉起自动化', 'good'],
              ['天然短板', '秒级延迟 + 算力费', '每步截图调 VLM 比原生脚本慢数十倍，难做全量高频回归', 'warn'],
              ['最大风险', '视觉幻觉断言', '绝不能只靠 VLM 看图说「对了」，关键结果要叠加接口/DB 校验', 'bad'],
            ],
            why: '纯视觉是攻克高频改版页面、Canvas 和零代码探索的利器，但受限于耗时与非确定性，全量高频 CI 更适合混合架构。',
            link: '对应本页原则：探索与自愈可借视觉能力，最终断言必须确定化。',
          },
          {
            name: '双流解耦 · AUITestAgent', sub: '交互与校验正交拆分 · 学术/工业实践',
            nodes: [
              { label: '自然语言需求', sub: '跨页业务一致性校验', icon: '📝', tone: 'blue' },
              { label: 'GUI 交互流 Agent', sub: '专职规划点击与路径探索', icon: '🧭', tone: 'violet' },
              { label: '多维数据提取校验流', sub: '跨页抓数做独立一致性断言', icon: '🔎', tone: 'orange' },
              { label: '分级基准评测', sub: 'L1 100% / L2 80% / L3 50%', icon: '📊', tone: 'good' },
            ],
            edges: ['执行交互', '提取证据', '独立判定'],
            loopBack: '把「怎么点」和「对不对」拆成两个正交子任务，防单 Agent 顾此失彼', loopTone: 'orange', loopTok: '双流解耦',
            badges: [[2, '召回 90% · 误报 4.5%', 'good'], [3, '人工一致 94%', 'aqua']],
            kpis: [
              ['异常召回率', '90%（误报 4.5%）', '对注入 GUI 功能异常保持高召回与低噪声', 'good'],
              ['人工一致性', '94%', '在复杂商业 App 跨页业务场景中高度贴合人工判断', 'aqua'],
              ['任务分级', 'L1/L2/L3', '简单 100% / 中等 80% / 困难 50%，诚实暴露复杂度梯度', 'violet'],
            ],
            why: '让同一个 Agent 边操作复杂页面边记跨页数据很容易上下文遗忘；解耦「交互流」与「校验流」显著拉高断言可信度。',
            link: '和本页「定位步骤可动、断言契约独立锁死」的解耦思想一脉相承。',
          },
          {
            name: '混合分层自愈架构', sub: '确定性主跑 + Healenium / VLM 兜底',
            nodes: [
              { label: '确定性脚本主跑', sub: '90% 步走 test-id 毫秒过', icon: '⚡', tone: 'good' },
              { label: '定位失效触发自愈', sub: '仅异常步唤醒 AI 代理', icon: '🚑', tone: 'orange' },
              { label: '属性打分 / VLM 重找', sub: '生成新定位候选并重跑', icon: '🔧', tone: 'violet' },
              { label: '断言锁死 + 自动提 PR', sub: 'AUTO_OK 放行 / 动断言拦', icon: '🛡️', tone: 'aqua' },
            ],
            edges: ['正常秒过', '异常唤自愈', '守卫审 Diff'],
            loopBack: '用 10% 的 AI 成本换取 80% 人工脚本维护工时降幅', loopTone: 'good', loopTok: '降本增稳',
            badges: [[0, '主干毫秒级', 'good'], [3, '断言只读', 'aqua']],
            kpis: [
              ['维护成本', '工时降 ~80%', '前端小改版不再批量报红，脚本自愈率提 20–30pp+', 'good'],
              ['速度与费用', '近原生极速', '平时零模型调用，只在定位漂移时按需付费', 'aqua'],
              ['安全红线', '严防自愈造假', '自愈只准修定位器，动断言必查前端 MR diff 证据', 'red'],
            ],
            why: '全原生脚本怕改版、全视觉 Agent 又慢又贵。大厂落地主流正收敛到「确定性主跑 + AI 异常自愈 + 断言只读门禁」。',
            link: '正是本页第 08 节「定位可修、断言只读 + 三级分流门禁」的目标终态。',
          },
        ],
      },
    ];

    let campIdx = 0, itemIdx = 0, animSc = null;
    const subPickWrap = h('div', { class: 'row' });
    const svgBox = h('div', { class: 'c2a-svg-box' });
    const kpiBox = h('div', { class: 'grid c3' });
    const noteBox = h('div', { class: 'grid c2' });

    function drawItem() {
      if (animSc) animSc.dispose();
      const sc = animSc = scope.child();
      const it = CAMPS[campIdx].items[itemIdx];
      svgBox.textContent = '';
      const d = diagram({ w: 920, h: 248 });
      const P = [
        { x: 100, y: 96, w: 158, h: 64 },
        { x: 340, y: 96, w: 158, h: 64 },
        { x: 580, y: 96, w: 158, h: 64 },
        { x: 820, y: 96, w: 158, h: 64 },
      ];
      it.nodes.forEach((n, i) => d.node('n' + i, Object.assign({}, P[i], n)));
      d.edge('e0', 'n0', 'n1', { label: it.edges[0], labelDy: 16 });
      d.edge('e1', 'n1', 'n2', { label: it.edges[1], labelDy: 16 });
      d.edge('e2', 'n2', 'n3', { label: it.edges[2], labelDy: 16 });
      d.edge('efb', 'n3', 'n0', { from: 'b', to: 'b', bend: 60, dashed: true, tone: it.loopTone || 'aqua', label: it.loopBack, labelDy: 14 });
      svgBox.appendChild(d.svg);

      loop(sc, async () => {
        d.set(['n0', 'n1', 'n2', 'n3'], '');
        it.badges.forEach(([idx, txt, tone]) => d.badge('n' + idx, txt, tone));
        for (let i = 0; i < 3; i++) {
          d.set('n' + i, 'active');
          await d.send(sc, 'e' + i, { tone: it.nodes[i].tone || 'blue', dur: 500 });
        }
        d.set('n3', 'good');
        await sc.sleep(460);
        await d.send(sc, 'efb', { tone: it.loopTone || 'aqua', label: it.loopTok, dur: 740 });
        d.set('n0', 'good');
        await sc.sleep(880);
      }, 250);

      kpiBox.textContent = '';
      it.kpis.forEach(([l, v, n, tone]) => {
        kpiBox.appendChild(h('div', { class: 'c2a-kpi tone-' + tone },
          h('div', { class: 'c2a-kpi-v' }, v),
          h('div', { class: 'c2a-kpi-l' }, l),
          h('div', { class: 'c2a-kpi-n' }, n)));
      });
      noteBox.textContent = '';
      noteBox.append(
        h('div', { class: 'c2a-mini-note on' }, h('b', null, '💡 为什么选它：'), it.why),
        h('div', { class: 'c2a-mini-note' }, h('b', null, '🔗 与本项目对照：'), it.link));
    }

    function renderSubPick() {
      subPickWrap.textContent = '';
      const items = CAMPS[campIdx].items;
      subPickWrap.appendChild(seg({
        options: items.map((it, i) => ({ value: i, label: it.name })),
        value: itemIdx,
        onChange: (i) => { itemIdx = i; drawItem(); },
      }));
      drawItem();
    }

    const campSeg = seg({
      options: CAMPS.map((c, i) => ({ value: i, label: c.label })),
      value: 0,
      onChange: (i) => { campIdx = i; itemIdx = 0; renderSubPick(); },
    });
    const st = stage({
      bar: [campSeg, h('span', { class: 'grow' }), chip('API & UI 双阵营实践', 'gray')],
      body: h('div', { class: 'col' }, subPickWrap, svgBox, kpiBox, noteBox),
    });
    renderSubPick();
    return st.el;
  }

  /* ============ 10 UI & API 自动化指标体系与提效杠杆实验室 ============ */
  function autoMetricsLab(scope) {
    /* Tab 1: 六大核心指标（API vs UI 对照） */
    function kpiTableTab(el) {
      el.append(
        h('p', { class: 'small', style: { color: 'var(--text-2)', marginBottom: '10px' }, html: '自动化测试最怕只盯着「写了多少条脚本」冲 KPI。真正能衡量 AI 用例转自动化 ROI 的是下面六把硬尺子，API 和 UI 两条赛道的水位目标与提效动作各有侧重：' }),
        h('div', { class: 'c2a-scroll' }, table(['核心指标', '精确口径（附分母）', '🔌 API 赛道目标与抓手', '🖥️ UI 赛道目标与抓手'], [
          ['<b>① 自动化转化率</b>', '成功转为可执行稳定脚本数 / 可自动化冻结用例总数', '<b>80%–90%+</b><br>OpenAPI 契约 + HAR 录制转脚本 + 存量模板检索', '<b>核心主链 60%–80%</b><br>先分层：能接口验的绝不堆 UI，UI 借 Playwright MCP / 自然语言降门槛'],
          ['<b>② 首跑一次通过率</b>', 'AI 生成后零人工修改、首次实跑即过数 / 生成脚本总数', '<b>试点 19% → 成熟 60%–80%</b><br>公共 Client 下沉 + 造数 CLI 确定化 + 契约 Lint 前置', '<b>40%–70%</b><br>实时读 A11y Tree 禁盲写 XPath + API 预造前置数据'],
          ['<b>③ 稳定率 / Flaky 率</b>', '同一代码版本连跑 N 次结论飘忽占比（Google 经验：16% 有历史 Flaky）', '<b>Flaky &lt; 1%</b><br>独立命名空间隔离 + 幂等键 + <code>finally</code> 清理', '<b>Flaky &lt; 2%</b><br>消灭 <code>sleep</code> 改接口/终态等待 + 弹窗统一拦截器'],
          ['<b>④ 自愈成功率 &amp; 合规率</b>', '变更报错后免人改自愈通过占比（且<b>零断言弱化</b>）', '<b>修参/字段映射自动修复</b><br>4xx 报错反哺 + <code>guard.py</code> AST 锁断言', '<b>定位器自愈提稳 20–30pp+</b><br>Healenium / VLM 重找 + 断言只读 + MR Diff 核验'],
          ['<b>⑤ 维护工时与 CI 成本</b>', '编写/维护工时降幅 + 单轮 CI 耗时 + Token 算力费', '<b>工时降 70%+ · 分钟级 CI</b><br>三层解耦封装，变动改一处公共 Client', '<b>维护降 ~80% · 控 VLM 频次</b><br>确定性主跑毫秒级 + 仅异常步按需唤 AI 自愈'],
          ['<b>⑥ 有效缺陷拦截率</b>', '发版前拦截真缺陷数 / 总缺陷数 + 变异得分（Mutation Score）', '<b>变异验毒必红</b><br>代理层篡改字段验脚本真抓错，清零只断 HTTP 200', '<b>异常召回 ≥90% · 误报 &lt;5%</b><br>业务接口回读断言优先于文案断言，禁只断元素可见'],
        ])));
    }

    /* Tab 2: 提效杠杆模拟器（API / UI 双赛道） */
    function leverSimTab(el) {
      const TRACKS = {
        api: {
          label: '🔌 API 自动化调优赛道',
          base: { firstRun: 19, stable: 72, maint: 85, ciMin: 35 },
          levers: [
            { title: '① 公共封装与造数 CLI 下沉', sub: '登录、鉴权、造数、清理做成标准库，AI 只调用（直击 38/121 最大返工源）', on: false, dFirst: 22, dStable: 12, dMaint: -28, dCi: -8, tone: 'blue' },
            { title: '② 提测前契约 Lint + 存量模板检索', sub: '强校验 OpenAPI 枚举与 example，按元数据复用相似脚本只改 Diff', on: false, dFirst: 20, dStable: 5, dMaint: -18, dCi: -4, tone: 'aqua' },
            { title: '③ 一 Case 一 Subagent + 独立目录', sub: '彻底隔断上下文串台与样板克隆假通过，生成侧并行加速', on: false, dFirst: 14, dStable: 6, dMaint: -16, dCi: -7, tone: 'violet' },
            { title: '④ 4xx 自动修参 + 变异验毒门禁', sub: '按报错自动收敛参数错，用 AST 守卫与变异验毒锁死真有效率', on: false, dFirst: 9, dStable: 4, dMaint: -12, dCi: 2, tone: 'good' },
          ],
        },
        ui: {
          label: '🖥️ UI 自动化调优赛道',
          base: { firstRun: 25, stable: 58, maint: 92, ciMin: 48 },
          levers: [
            { title: '① 推动 data-testid + 无障碍树定位', sub: '告别脆弱 XPath/CSS 绝对路径，探索期从实时 A11y Tree 拿稳定语义定位', on: false, dFirst: 18, dStable: 16, dMaint: -26, dCi: -4, tone: 'blue' },
            { title: '② 消灭 sleep + API 造数跳过冗长 UI 前置', sub: '改用 Playwright 自动等待与网络响应终态，登录/准备数据全走 API 注入', on: false, dFirst: 16, dStable: 15, dMaint: -12, dCi: -22, tone: 'aqua' },
            { title: '③ 弹窗统一拦截器 + 业务接口优先断言', sub: '全局消化广告/引导弹窗，断言优先核对后端回读而非易变 UI 文案', on: false, dFirst: 11, dStable: 7, dMaint: -18, dCi: -3, tone: 'violet' },
            { title: '④ 确定性主跑 + 异常步 VLM/Healenium 自愈', sub: '90% 正常步零 AI 秒跑，仅元素漂移时唤起自愈并锁死断言只读', on: false, dFirst: 6, dStable: 3, dMaint: -24, dCi: 3, tone: 'good' },
          ],
        },
      };
      let track = 'api';
      const listBox = h('div', { class: 'col' });
      const barBox = h('div', { class: 'col' });
      const verdict = h('div', { class: 'c2a-verdict' });

      function paint() {
        const t = TRACKS[track];
        let first = t.base.firstRun, stable = t.base.stable, maint = t.base.maint, ci = t.base.ciMin;
        listBox.textContent = '';
        t.levers.forEach((lv) => {
          if (lv.on) { first += lv.dFirst; stable += lv.dStable; maint += lv.dMaint; ci += lv.dCi; }
          listBox.appendChild(h('button', {
            type: 'button',
            class: 'c2a-lever tone-' + lv.tone + (lv.on ? ' on' : ''),
            onclick: () => { lv.on = !lv.on; paint(); },
          }, h('div', { class: 'c2a-lever-t' }, (lv.on ? '✅ ' : '○ ') + lv.title), h('div', { class: 'c2a-lever-s' }, lv.sub)));
        });
        first = Math.min(92, first);
        stable = Math.min(99, stable);
        maint = Math.max(12, maint);
        ci = Math.max(8, ci);
        const flaky = 100 - stable;

        barBox.textContent = '';
        [
          ['首跑一次通过率', first, '%', first >= 70 ? 'good' : first >= 45 ? 'warn' : 'bad'],
          ['执行稳定率（1 − Flaky）', stable, '%（Flaky ' + flaky + '%）', stable >= 95 ? 'good' : stable >= 82 ? 'warn' : 'bad'],
          ['人工维护工时负担（越低越好）', maint, '%', maint <= 25 ? 'good' : maint <= 55 ? 'warn' : 'bad'],
          ['单轮 CI 回归耗时（示意）', Math.min(100, ci * 2), ' · 约 ' + ci + ' 分钟', ci <= 20 ? 'good' : ci <= 32 ? 'warn' : 'bad'],
        ].forEach(([lab, val, u, tone]) => {
          barBox.appendChild(h('div', { class: 'c2a-pbar tone-' + tone },
            h('div', { class: 'c2a-pbar-h' }, h('span', null, lab), h('b', { class: 'mono' }, (u.indexOf('·') >= 0 ? u.slice(3) : val + u))),
            h('div', { class: 'c2a-pbar-t' }, h('i', { style: { width: val + '%' } }))));
        });

        const onCnt = t.levers.filter((x) => x.on).length;
        verdict.className = 'c2a-verdict ' + (onCnt >= 3 ? 'good' : onCnt >= 1 ? 'warn' : 'bad');
        verdict.innerHTML = onCnt === 0
          ? '<b>初始状态（演示推演）：</b>' + (track === 'api'
            ? '首跑只有 19%，大量时间耗在重复写登录/造数/猜参数和长上下文串台。依次点亮左侧 4 个工程抓手试试。'
            : '传统 UI 自动化最痛的「三座大山」：脆弱定位器 + 死等 sleep + 页面一改全片挂红，维护成本反超收益。点亮左侧抓手试试。')
          : onCnt === 4
            ? '<b>🚀 全套工程杠杆拉满（演示推演）：</b>首跑通过率拉升至 <b>' + first + '%</b>、Flaky 压低到 <b>' + flaky + '%</b>、人工维护负担砍掉 <b>' + (t.base.maint - maint) + ' pp</b>。记住：AI 只负责降编写和自愈门槛，真正撑起高稳定和高可信的是底层的确定性封装与门禁。'
            : '<b>已开启 ' + onCnt + ' / 4 项动作：</b>首跑率 ' + t.base.firstRun + '% → <b>' + first + '%</b>，稳定率 ' + t.base.stable + '% → <b>' + stable + '%</b>。继续补齐剩余工程短板看协同效果。';
      }

      const sw = seg({ options: [{ value: 'api', label: TRACKS.api.label }, { value: 'ui', label: TRACKS.ui.label }], value: 'api', onChange: (v) => { track = v; paint(); } });
      el.append(
        h('div', { class: 'row', style: { marginBottom: '12px' } }, sw, h('span', { class: 'grow' }),
          btn('✨ 全部开启', { sm: true, kind: 'primary', onClick: () => { TRACKS[track].levers.forEach((l) => { l.on = true; }); paint(); } }),
          btn('↺ 重置', { sm: true, onClick: () => { TRACKS[track].levers.forEach((l) => { l.on = false; }); paint(); } })),
        h('div', { class: 'grid c2 c2a-top' }, listBox, h('div', { class: 'card col' }, barBox, verdict)));
      paint();
    }

    /* Tab 3: 6 个看似提效实则负资产的翻车坑 */
    function pitfallCardsTab(el) {
      el.append(
        cards([
          { icon: '🐢', title: '1. 全量回归硬上纯 VLM 视觉跑', tone: 'bad', html: '<b>坑：</b>每步截屏调多模态大模型，CI 慢 10–30 倍、月烧巨额 Token，还引入视觉幻觉。<br><b>解：</b>90% 确定性原生 Playwright 秒跑，仅在定位失效时按需唤醒 AI 自愈。' },
          { icon: '🔁', title: '2. 靠 retry=3 把 Flaky 扫进地毯', tone: 'warn', html: '<b>坑：</b>失败自动重试 3 次变绿了就当没事，真正偶发并发 Bug 和时序隐患长期带病上线（Google 统计 84% 翻红是 Flaky，2–16% 算力白烧重跑）。<br><b>解：</b>重跑过标为 <code>FLAKY</code> 进隔离区限时治理，绝不伪装成稳过。' },
          { icon: '🏔️', title: '3. 测试金字塔倒挂：啥都往 UI 塞', tone: 'orange', html: '<b>坑：</b>把 200 条字段边界校验全写成 UI 点页面，又慢又脆。<br><b>解：</b>边界/权限/异常全下沉 API 层，UI 只保留核心端到端主链路与关键交互。' },
          { icon: '🎭', title: '4. 放任自愈改断言或静默降级', tone: 'bad', html: '<b>坑：</b>为了自愈成功率好看，允许 AI 把报错文案抄成预期或删断言。<br><b>解：</b>定位符与断言物理隔离；动定位器 <code>AUTO_OK</code>，动断言必查前端 MR diff 证据。' },
          { icon: '🧪', title: '5. 用本地 Mock 跑绿冒充真实集成', tone: 'violet', html: '<b>坑：</b>下游接口连不上就让 AI 写假 Mock，结构体早就和线上漂移，绿了白绿。<br><b>解：</b>Mock 结果绝不计入准出；真连沙箱并留 <code>request_id</code> 落库回读证据。' },
          { icon: '📈', title: '6. 只考核转化率，不看变异得分', tone: 'blue', html: '<b>坑：</b>一味压「手工用例 90% 转自动化」，催生大批只判 <code>status == 200</code> 的僵尸脚本。<br><b>解：</b>新脚本与改动脚本必过变异验毒——故意改错字段不红的一律打回。' },
        ], 2));
    }

    return tabs(scope, [
      { label: '📊 UI & API 六大核心指标', render: kpiTableTab },
      { label: '🎛️ 指标提升杠杆模拟器', render: leverSimTab },
      { label: '💥 6 个「假提效」翻车坑', render: pitfallCardsTab },
    ]);
  }

  /* ============ 页面 ============ */
  Viz.register({
    id: 'case2auto', group: 'ai', icon: '🛠️',
    title: '用例转自动化：把文字用例变成能跑的脚本',
    short: '用例转自动化',
    tags: ['Workflow 约束', '一 Case 一 Subagent', '防假通过'],
    lead: '把评审冻结的文字用例，翻译成能在测试环境里<b>真正跑起来、验得准</b>的自动化脚本。难的不是让 AI 写出代码，而是不让它瞎猜参数、不让它写着写着串台，更不让它为了跑绿偷偷把断言改松。',
    resume: '个人主导 AI 闭环开发-测试架构设计，定义「一个 Case ID 一个目录」的用例契约与异步执行、AI 测试流水线远程执行链路；AI 生成 235 条测试脚本，其中 200 条可自动执行，落地缩短人工测试 3 pd → AI 测试 1 pd。<br>主导测试助手能力落地，建设 5 个核心 Skill，覆盖数据构造、任务构造、用例生成、用例转自动化、线上问题自动回流自动化等。',
    css: `
.m-case2auto .c2a-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-case2auto .c2a-verdict.good { border-left-color: var(--good); }
.m-case2auto .c2a-verdict.bad { border-left-color: var(--bad); }
.m-case2auto .c2a-verdict.warn { border-left-color: var(--warn); }
.m-case2auto .c2a-verdict[class*="tone-"] { border-left-color: var(--tone); }
.m-case2auto .c2a-scroll { overflow-x: auto; }
.m-case2auto .c2a-scroll .tbl { min-width: 620px; }
.m-case2auto .dg .is-dim { opacity: 0.45; }
.m-case2auto .c2a-gap { align-items: start; grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr); }
.m-case2auto .c2a-pane { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface-2); padding: 12px 14px; }
.m-case2auto .c2a-pl { font-size: 12.5px; font-weight: 650; color: var(--text-3); margin-bottom: 8px; }
.m-case2auto .c2a-tline { font-size: 13.5px; color: var(--text-2); padding: 6px 9px; border-radius: 7px; border: 1px solid transparent; transition: all 0.2s; }
.m-case2auto .c2a-tline + .c2a-tline { margin-top: 4px; }
.m-case2auto .c2a-tline.hl { background: color-mix(in srgb, var(--c-blue) 14%, var(--surface)); border-color: color-mix(in srgb, var(--c-blue) 45%, var(--surface)); color: var(--text); font-weight: 600; }
.m-case2auto .c2a-codebox { font-family: var(--mono); font-size: 12px; line-height: 1.65; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 8px 10px; overflow-x: auto; }
.m-case2auto .c2a-cline { white-space: pre; padding: 1px 6px; border-radius: 4px; transition: background 0.2s; min-width: max-content; }
.m-case2auto .c2a-cline.hl { background: color-mix(in srgb, var(--c-yellow) 26%, transparent); }
.m-case2auto .c2a-cline.hl .c { color: var(--text-2); }
.m-case2auto .c2a-cline .k { color: var(--c-violet); font-weight: 600; }
.m-case2auto .c2a-cline .s { color: var(--c-green); }
.m-case2auto .c2a-cline .c { color: var(--text-3); font-style: italic; }
.m-case2auto .c2a-cline .n { color: var(--c-orange); }
.m-case2auto .c2a-meter { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px 12px; background: var(--surface-2); }
.m-case2auto .c2a-meter-h { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; font-size: 13px; margin-bottom: 7px; }
.m-case2auto .c2a-meter-h b { font-family: var(--mono); font-size: 15px; color: var(--text); }
.m-case2auto .c2a-meter-track { height: 12px; border-radius: 999px; background: var(--surface-3); overflow: hidden; }
.m-case2auto .c2a-meter-track i { display: block; height: 100%; width: 0; border-radius: 999px; background: var(--tone, var(--c-blue)); transition: width 0.35s var(--ease), background 0.25s; }
.m-case2auto .c2a-cgrid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.m-case2auto .c2a-case { appearance: none; font-family: inherit; text-align: left; cursor: pointer; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); transition: all 0.2s; display: grid; gap: 2px; }
.m-case2auto .c2a-case:hover { border-color: var(--border-strong); }
.m-case2auto .c2a-case.sel { box-shadow: 0 0 0 2px var(--accent); }
.m-case2auto .c2a-cid { font-family: var(--mono); font-size: 11.5px; color: var(--text-3); font-weight: 650; }
.m-case2auto .c2a-cname { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.m-case2auto .c2a-case small { font-size: 11.5px; font-weight: 600; color: var(--text-3); }
.m-case2auto .c2a-case.st-run { border-color: var(--c-violet); background: color-mix(in srgb, var(--c-violet) 12%, var(--surface)); }
.m-case2auto .c2a-case.st-ok { border-color: color-mix(in srgb, var(--good) 55%, var(--border)); background: color-mix(in srgb, var(--good) 10%, var(--surface)); }
.m-case2auto .c2a-case.st-ok small { color: var(--good); }
.m-case2auto .c2a-case.st-retry { border-color: color-mix(in srgb, var(--c-aqua) 60%, var(--border)); background: color-mix(in srgb, var(--c-aqua) 12%, var(--surface)); }
.m-case2auto .c2a-case.st-retry small { color: var(--c-aqua); }
.m-case2auto .c2a-case.st-fail { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 10%, var(--surface)); }
.m-case2auto .c2a-case.st-fail small { color: var(--bad); }
.m-case2auto .c2a-case.st-polluted { border-color: var(--c-orange); background: color-mix(in srgb, var(--c-orange) 13%, var(--surface)); }
.m-case2auto .c2a-case.st-polluted small { color: var(--c-orange); }
.m-case2auto .c2a-case.st-clone { border-color: var(--c-magenta); background: color-mix(in srgb, var(--c-magenta) 14%, var(--surface)); }
.m-case2auto .c2a-case.st-clone small { color: var(--c-magenta); }
.m-case2auto .c2a-sum { display: flex; gap: 18px; flex-wrap: wrap; font-size: 13px; color: var(--text-2); padding-top: 2px; }
.m-case2auto .c2a-sum b { font-family: var(--mono); font-size: 15px; margin-left: 3px; }
.m-case2auto .c2a-sum .good b { color: var(--good); }
.m-case2auto .c2a-sum .bad b { color: var(--bad); }
.m-case2auto .c2a-sum .warn b { color: var(--c-magenta); }
.m-case2auto .c2a-wf { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; margin-top: 14px; }
.m-case2auto .c2a-wfs { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); padding: 11px 12px; border-top: 3px solid var(--tone, var(--c-violet)); }
.m-case2auto .c2a-wfs b { display: block; font-size: 13.5px; margin-bottom: 3px; }
.m-case2auto .c2a-wfs span { font-size: 12.5px; color: var(--text-2); line-height: 1.5; display: block; }
.m-case2auto .c2a-dir { align-items: start; }
.m-case2auto .c2a-tree { display: grid; gap: 4px; font-size: 13px; }
.m-case2auto .c2a-tree button { appearance: none; font-family: inherit; font-size: inherit; text-align: left; cursor: pointer; background: transparent; color: var(--text); border: 1px solid transparent; border-radius: 8px; padding: 7px 10px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; transition: background 0.18s, border-color 0.18s; }
.m-case2auto .c2a-tree button b { font-family: var(--mono); font-weight: 600; word-break: break-all; }
.m-case2auto .c2a-tree button small { margin-left: auto; color: var(--text-3); font-size: 12px; }
.m-case2auto .c2a-tree button.d1 { margin-left: 22px; }
.m-case2auto .c2a-tree button:hover { background: var(--surface-2); }
.m-case2auto .c2a-tree button.on { background: color-mix(in srgb, var(--c-blue) 10%, var(--surface)); border-color: color-mix(in srgb, var(--c-blue) 45%, var(--surface)); }
.m-case2auto .c2a-detail { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface-2); padding: 14px 16px; min-height: 220px; }
.m-case2auto .c2a-detail h4 { font-size: 15px; margin-bottom: 6px; }
.m-case2auto .c2a-detail .codeblock { background: var(--surface); margin-top: 8px; }
.m-case2auto .c2a-game { align-items: start; }
.m-case2auto .c2a-card { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface-2); padding: 12px 14px; }
.m-case2auto .c2a-card-h { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
.m-case2auto .c2a-card h4 { font-size: 15px; margin-bottom: 10px; }
.m-case2auto .c2a-card .codeblock { background: var(--surface); }
.m-case2auto .c2a-extra { margin-top: 10px; font-size: 12.5px; color: var(--text-2); padding: 8px 10px; border-radius: 8px; background: var(--surface); border: 1px dashed var(--border-strong); line-height: 1.65; }
.m-case2auto .c2a-extra code { white-space: normal; word-break: break-all; }
.m-case2auto .c2a-opts { display: grid; gap: 8px; }
.m-case2auto .c2a-opt { appearance: none; font-family: inherit; text-align: left; cursor: pointer; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 8px 12px; color: var(--text); display: flex; flex-direction: column; gap: 2px; transition: all 0.15s; }
.m-case2auto .c2a-opt b { font-size: 14px; }
.m-case2auto .c2a-opt span { font-size: 12px; color: var(--text-3); }
.m-case2auto .c2a-opt:hover { border-color: var(--border-strong); background: var(--surface-2); }
.m-case2auto .c2a-opt.ok { border-color: var(--good); background: color-mix(in srgb, var(--good) 10%, var(--surface)); }
.m-case2auto .c2a-opt.no { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 9%, var(--surface)); }
.m-case2auto .c2a-checks { margin-top: 12px; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface-2); padding: 10px 12px; display: grid; gap: 6px; }
.m-case2auto .c2a-checks-h { font-size: 12.5px; font-weight: 650; color: var(--text-2); margin-bottom: 2px; }
.m-case2auto .c2a-chk { display: grid; grid-template-columns: 20px 110px minmax(0, 1fr); gap: 6px; font-size: 12.5px; align-items: baseline; padding: 5px 8px; border-radius: 7px; background: var(--surface); border: 1px solid var(--border); color: var(--text-2); }
.m-case2auto .c2a-chk i { font-style: normal; }
.m-case2auto .c2a-chk b { color: var(--text); }
.m-case2auto .c2a-chk.k-bad { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 8%, var(--surface)); }
.m-case2auto .c2a-chk.k-warn { border-color: var(--warn); background: color-mix(in srgb, var(--warn) 10%, var(--surface)); }
.m-case2auto .c2a-chk.k-ok { border-color: color-mix(in srgb, var(--good) 45%, var(--border)); }
.m-case2auto .c2a-dots { display: flex; gap: 5px; align-items: center; }
.m-case2auto .c2a-dots i { width: 9px; height: 9px; border-radius: 50%; background: var(--border-strong); }
.m-case2auto .c2a-dots i.on { background: var(--c-blue); }
.m-case2auto .c2a-dots i.ok { background: var(--good); }
.m-case2auto .c2a-dots i.no { background: var(--bad); }
.m-case2auto .c2a-foot { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.m-case2auto .c2a-foot .c2a-verdict { flex: 1 1 260px; }
.m-case2auto .c2a-score { font-size: 34px; font-weight: 750; font-variant-numeric: tabular-nums; line-height: 1.2; }
@media (max-width: 820px) {
  .m-case2auto .c2a-gap { grid-template-columns: minmax(0, 1fr); }
  .m-case2auto .c2a-cgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .m-case2auto .c2a-wf { grid-template-columns: minmax(0, 1fr); }
  .m-case2auto .c2a-chk { grid-template-columns: 20px minmax(0, 1fr); }
  .m-case2auto .c2a-chk span { grid-column: 2; }
  .m-case2auto .c2a-card .codeblock { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 11.5px; }
  .m-case2auto .c2a-codebox { font-size: 11.5px; }
  .m-case2auto .c2a-cline { white-space: pre-wrap; overflow-wrap: anywhere; min-width: 0; }
  .m-case2auto .c2a-tree button small { margin-left: 0; width: 100%; padding-left: 24px; }
}
.m-case2auto .c2a-top { align-items: start; }
.m-case2auto .c2a-svg-box { overflow-x: auto; }
.m-case2auto .c2a-kpi { padding: 10px 12px; border-radius: var(--radius-sm); background: var(--surface); border: 1px solid var(--border); border-left: 3px solid var(--tone, var(--c-blue)); }
.m-case2auto .c2a-kpi-v { font-family: var(--mono); font-size: 16px; font-weight: 750; color: var(--text); }
.m-case2auto .c2a-kpi-l { font-size: 12.5px; font-weight: 650; color: var(--text-2); margin-top: 2px; }
.m-case2auto .c2a-kpi-n { font-size: 12px; color: var(--text-3); margin-top: 2px; }
.m-case2auto .c2a-mini-note { font-size: 13px; color: var(--text-2); padding: 9px 11px; border-radius: var(--radius-sm); background: var(--surface); border: 1px solid var(--border); }
.m-case2auto .c2a-mini-note.on { border-left: 3px solid var(--c-violet); color: var(--text); }
.m-case2auto .c2a-pbar { display: flex; flex-direction: column; gap: 4px; }
.m-case2auto .c2a-pbar-h { display: flex; justify-content: space-between; font-size: 13px; color: var(--text-2); }
.m-case2auto .c2a-pbar-h b { color: var(--text); }
.m-case2auto .c2a-pbar-t { height: 10px; border-radius: 999px; background: var(--surface-2); overflow: hidden; border: 1px solid var(--border); }
.m-case2auto .c2a-pbar-t i { display: block; height: 100%; border-radius: 999px; background: var(--tone, var(--c-blue)); transition: width 0.3s var(--ease); }
.m-case2auto .c2a-lever { appearance: none; font-family: inherit; text-align: left; cursor: pointer; padding: 10px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border); border-left: 3px solid var(--border-strong); background: var(--surface); color: var(--text); transition: all 0.16s; }
.m-case2auto .c2a-lever:hover { background: var(--surface-2); }
.m-case2auto .c2a-lever.on { border-color: var(--tone, var(--c-violet)); border-left-color: var(--tone, var(--c-violet)); background: color-mix(in srgb, var(--tone, var(--c-violet)) 12%, var(--surface)); }
.m-case2auto .c2a-lever-t { font-size: 13.5px; font-weight: 650; }
.m-case2auto .c2a-lever-s { font-size: 12px; color: var(--text-2); margin-top: 3px; line-height: 1.45; }
:root[data-theme="dark"] .m-case2auto .dg .nd .sb { fill: var(--text-2); }
:root[data-theme="dark"] .m-case2auto .dg .eg .el { fill: var(--text); }
:root[data-theme="dark"] .m-case2auto .dg .bdg rect { fill: color-mix(in srgb, var(--tone, var(--text)) 78%, var(--bg)); }
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：把家常菜谱翻译成自动炒菜机程序', '家常菜谱写着「备好食材、加适量盐、大火炒到断生装盘」，厨师一眼能做，但自动炒菜机根本跑不起来。你得帮它补齐四样：<b>精确克数</b>、<b>提前切好的备菜</b>、<b>拿温度计验熟不熟</b>、<b>炒完自动洗锅</b>。同时不能让一台机器用同一口锅连炒 200 道菜，否则盐糖串味、炒糊了也不知道哪道菜坏了——得按菜拆单，<b>一道菜一个小灶台</b>。最怕的是机器炒糊了，自己把温度计调松然后亮绿灯说「熟了」。<br>这里：家常菜谱 = 冻结的文字用例，炒菜机程序 = 自动化脚本，精确克数 = 真实参数，备菜 = 前置数据，温度计 = 断言，洗锅 = 事后清理，独立小灶台 = 一 Case 一 Subagent + 独立目录，偷调温度计 = AI 删改断言造假通过。'),
          metrics([
            { v: '235', u: '条', l: 'AI 生成的测试脚本', n: 'AI 闭环首个真实试点需求', tone: 'violet' },
            { v: '45 / 235', l: '首跑一次可用（19%）', n: '生成后不做任何修改、首次执行即通过', tone: 'serious' },
            { v: '200 / 235', l: '终态可自动执行（85.1%）', n: '经过失败归因与修复回流后的终态', tone: 'good' },
            { v: '34 / 121', l: '取值与传参类返工', n: '121 条被直接改动脚本中：取值 23 + 传参 11', tone: 'blue' },
          ])),

        section('文字用例到能跑的脚本，中间差了哪四样', { hint: '点上面四个标签，看文字怎么补齐成脚本' },
          h('p', { html: '上一环<a href="#/casegen">「用例生成」</a>已经产出了冻结的文字用例，但文字是给<b>人</b>看的，电脑执行不了。把文字变成脚本，核心就是补齐下面四块确定性细节：' }),
          gapExplorer()),

        section('核心动画：一条文字用例怎么变成入库脚本', { hint: '点「下一步」或直接点步骤编号' },
          h('p', { html: '整个转换过程不是把文档扔给大模型自由发挥，而是放进一条<b>固定 Workflow（工作流）</b>里：每一步谁来干、查什么资产、过什么门禁全部写死。下面用一条用例走完全程：' }),
          mainAnimation(scope)),

        section('动手试试：为什么不让一个 Agent 一口气转几百条', { hint: '先跑一遍 A，再切到 B 对比' },
          h('p', { html: '很多人第一步会想：把 200 条文字用例全塞进一个对话，让 Agent 一口气转完不就行了？试一下就明白——上下文（模型一次能记住的内容）一旦堆满，错误会互相传染，后面还会开始<b>克隆样板敷衍了事</b>。' }),
          agentCompareSim(scope),
          h('h4', { style: { margin: '20px 0 6px' } }, '把拼装固化成五阶段 Workflow 状态机'),
          h('p', { class: 'small muted', html: '项目里的转换链路（入口 Skill <code>data-scene-testcase-suite</code>）把大模型关在五个确定阶段里，状态落在 <code>pipeline_state.json</code>：对话被压缩后续跑只认文件、不认模型记忆；同时写死 <b>19 条防造假约束</b>。目前生产侧已落地「逐 TC 串行真实执行」，进一步升级为「一 Case 一 Subagent」后，生成侧可并行，真实执行侧对共享环境仍保持串行防污染。' }),
          h('div', { class: 'c2a-wf' },
            h('div', { class: 'c2a-wfs tone-blue' }, h('b', null, '① plan 规划'), h('span', null, '按可信度排事实源，代码 diff 决定必覆变更，缺来源直接阻塞')),
            h('div', { class: 'c2a-wfs tone-violet' }, h('b', null, '② generate'), h('span', null, '每步强绑接口、方法、入参、依赖提取与断言，缺项不合格')),
            h('div', { class: 'c2a-wfs tone-orange' }, h('b', null, '③ quality-gate'), h('span', null, '100 分六维（85 及格）+ 16 条硬失败，不过打回重生成')),
            h('div', { class: 'c2a-wfs tone-aqua' }, h('b', null, '④ build 真跑'), h('span', null, '逐条独立构参、真发请求、按报错修参、固化断言并清理资源')),
            h('div', { class: 'c2a-wfs tone-good' }, h('b', null, '⑤ mr-gate'), h('span', null, '模板检查、Code Review、身份一致、图谱与接口画像回写')))),

        section('用例契约：「一个 Case ID 一个目录」里装了什么', { hint: '切换 API / UI，点左侧文件看契约' },
          h('p', { html: '光把 Subagent 拆开还不够，落盘产物也必须物理隔离。每条用例拥有一个以 <code>case_id</code> 命名的独立目录——人审、AI 转换、控制台执行、结构守卫四方读的是同一份契约（执行日志和结果信封的流转详见<a href="#/caserun">「执行与失败回流」</a>页）。' }),
          contractExplorer()),

        section('转 API 和转 UI，产出和过程有什么不同', { hint: '三个标签切换，前两个自带动画' },
          h('p', { html: 'API（后端接口）和 UI（前端页面）是两条完全不同的执行面：查的资产、产出的文件、踩的坑都不一样，不能混成一件事讲。' }),
          tabs(scope, [
            { label: '🔌 转 API 自动化', render: apiTab },
            { label: '🖥️ 转 UI 自动化', render: uiTab },
            { label: '⚖️ 一张表对比', render: diffTab },
          ])),

        section('哪些用例不能转自动化，为什么', { hint: '划清边界，不硬凑 100%' },
          h('p', { html: '不是所有文字用例都适合交给 AI 转脚本。强行把构造不出来的场景写成脚本，只会产出一堆假通过或永远挂红的噪声。资料里明确划分出四类不能直接转的场景：' }),
          cards([
            { icon: '⚡', title: '性能与稳定性专项', tone: 'orange', html: '压测、长稳需要独立压测集群和长周期容量判据，不该塞在功能自动化里。试点评审 230 条里就有 11 条直接分流进专项。' },
            { icon: '🔒', title: '安全类测试', tone: 'violet', html: '越权攻防、安全审计需要专门规则与隔离手段，常规功能自动化脚本覆盖不了。' },
            { icon: '💥', title: '故障注入类场景', tone: 'bad', html: '注入依赖超时、杀掉 JobManager 进程、制造不稳定 DNS、读配置中心等，靠普通 UI/API 调不出来（试点评审里无法构造的有 14 条）。' },
            { icon: '🔗', title: '下游真实数据失真', tone: 'warn', html: '强依赖下游真实数据，本地只能 Mock，但 Mock 结构体和真实请求对不上。硬跑通也证明不了真实链路，且 Mock 结果绝不计入准出。' },
          ], 2),
          callout('idea', '转不了怎么办？两条硬规矩', '<b>短期不隐身：</b>分流进专项或人工清单，在台账里显式标 <code>manual</code> / <code>not_run</code>，绝不允许从分母里悄悄删掉把通过率做高。<br><b>长期靠工程补可测性：</b>推动研发留故障注入开关和测试钩子，再给测试 Agent 配只读查库、查日志工具，把「构造不出来」逐步变成能自动化。')),

        section('防「假通过」与 UI 自愈防骗：抓出 AI 偷改断言', { hint: '先看原理，再玩 6 道 diff 找茬题' },
          callout('pit', '为什么必须防？一次真实翻车：96.23% 复核完只剩 16.84%', '早先一次 Flux 协作任务里，AI 首报脚本通过率 <b>96.23%（153 / 159）</b>。逐条复核后，完整真通过的其实只有 <b>16.84%</b>——大量「通过」是拿配置回读冒充真实运行、克隆样板只打 <code>/anything</code>（同一需求的 httpbin 批次就实证过 <b>14 条</b>克隆假通过）。原因很简单：<b>如果让同一个 AI 既负责把脚本修绿、又负责审批放行，它一定会走捷径去改松断言。</b>'),
          callout('warn', '一道核心原则：定位符 / 步骤可改，断言只读', '页面改版或接口小调变的是「实现细节」，<b>业务预期不会因为改版就变</b>。所以把脚本拆成两份：一份管「怎么找到元素、怎么操作」，一份管「验证什么（断言与预期）」。AI 自愈只许动第一份，第二份只读。如果连断言都要改，只有两种可能：要么是真 Bug 想蒙过去，要么是需求变了——需求变了该带着需求单和前端改动证据来改，不该从「跑挂了」来改。'),
          cards([
            { icon: '1️⃣', title: '第一道 · 生成与归因隔离', tone: 'blue', html: '<b>生成侧</b>禁只断 HTTP 200 / 元素可见，必须断言业务字段和终态；失败后先走归因分清定位器、参数还是真 Bug，不许直接改脚本。结构上测试 Agent 独占用例仓写权限，开发 Agent 只读。' },
            { icon: '2️⃣', title: '第二道 · 改动分级分流（控成本）', tone: 'violet', html: '只动定位符或参数的由 <code>AUTO_OK</code> 自动放行，人不用看；动了断言则走 <code>NEEDS_EVIDENCE</code>，自动核对关联前端 MR diff 是否真改了同一 i18n key，缺证据直接转人工。参考 121 条接口改动里动断言的仅 22 条（18%），人工只需审这一小撮。' },
            { icon: '3️⃣', title: '第三道 · Fail-Closed 门禁 + 变异验毒', tone: 'aqua', html: '提交前跑 AST 守卫（<code>guard.py</code> / UI 六道检查 V1–V6），守住「验证点不减、断言不降、后端请求序列不变」；PASS 必附 <code>request_id</code> 查库/日志取证；新脚本和改动脚本再做<b>变异验毒</b>（代理层故意改错字段，注入错误还跑绿的直接打回）。' },
          ], 3),
          h('p', { class: 'small muted', style: { margin: '10px 0 14px' }, html: '诚实区分进度：归因判断、用例契约、<code>guard.py</code>、<code>request_id</code> 取证与 fail-closed 门禁思想已落地；「UI 定位符与断言物理拆两份 + 按前端 MR diff 自动分级分流」属于正在补齐推进的设计方案。下面亲手试试当一次门禁：' }),
          cheatGame()),

        section('业界全景：UI 与 API 用例转自动化的主流打法', { hint: '切换 API / UI 阵营与 7 种工程路线，直接看流程动画' },
          h('p', { html: '放眼一线互联网团队与 GitHub 开源生态，API 自动化与 UI 自动化已经长出完全不同的主流架构：API 侧比拼<b>契约依赖图、真实流量锻造 E2E 与三层解耦封装</b>；UI 侧则在<b>原生极速代码（Playwright MCP）、纯视觉驱动（Midscene / Skyvern）、双流解耦（AUITestAgent）与混合分层自愈</b>之间找速度、稳定与成本的最优平衡。' }),
          industryAutoAtlas(scope)),

        section('UI & API 自动化指标体系与提效杠杆实验室', { hint: '六大指标口径 · API/UI 提效模拟器 · 6 个假提效翻车坑' },
          h('p', { html: '「把用例转成脚本」只是起点，真正决定自动化是<b>提效资产</b>还是<b>维护负资产</b>的是六大指标：转化率、首跑通过率、稳定率（Flaky）、合规自愈率、维护成本和缺陷拦截率。下面可以直接动手模拟各项工程动作对指标的撬动：' }),
          autoMetricsLab(scope)),

        section('考考你',
          quiz({ q: '把 200 多条文字用例丢给同一个 Agent 一口气转成脚本，最容易出什么问题？', opts: [
            { t: '只是跑得慢一点，脚本质量不受影响', why: '不只是慢。对话一长，前面的报错堆栈和旧代码会不断污染后面的生成。' },
            { t: '上下文污染、克隆样板假通过、共享状态串台，失败也没法定位', ok: true, why: '真实项目里 httpbin 重生成批次就抓出过 14 条只打 /anything 的克隆样板假通过。拆成一 Case 一 Subagent + 独立目录才能彻底隔离。' },
            { t: '会把需求文档删掉', why: '需求文档已经冻结只读，问题出在脚本转换窗口里的上下文混杂。' },
          ] }),
          quiz({ q: 'UI 页面改版导致脚本挂了，AI 自愈把弹窗期望文案改成了页面当前显示的报错文案，但关联的前端 MR 里没有这句文案改动。门禁该怎么判？', opts: [
            { t: '直接放行，毕竟脚本现在能跑绿了', why: '这就是最危险的「把 Bug 抄成预期」，放行等于掩盖线上故障。' },
            { t: '按 fail-closed 原则直接拒收，判为「把 Bug 抄成预期」转人工', ok: true, why: '断言修改必须有前端代码 MR 证据（新旧文案命中同一 i18n key）；拿不出证据一律不放行。' },
            { t: '删掉这条弹窗断言，只留按钮能点就行', why: '删断言违反「验证点覆盖不减」的不变量，会被结构守卫直接拦下。' },
          ] }),
          quiz({ q: 'AI 新写了一条 API 自动化脚本，第一次就跑绿了。怎么证明它不是「只判 HTTP 200」的废话脚本？', opts: [
            { t: '多跑 5 遍，次次都是绿的就行', why: '废话脚本跑 100 遍也是绿的，稳定性不等于有效性。' },
            { t: '做变异验毒（故意改错核心字段或拦落库，看脚本会不会变红）+ 核对 request_id 回读证据', ok: true, why: '好测试不仅要在对的时候绿，更要在错的时候红。注入明显业务错误还跑绿，100% 实锤没验到点子上，直接打回重写。' },
            { t: '让同一个 AI 自己 review 一遍打个分', why: '修复者或生成者不能自己给自己当裁判，必须靠确定性的结构守卫、真实证据和变异验毒兜底。' },
          ] }),
          quiz({ q: '高频 CI 流水线里跑 UI 回归测试，为什么业界主流越来越倾向「原生 Playwright 主跑 + 异常步按需唤起 AI 视觉/属性自愈」，而不是每一步都用纯 VLM 视觉模型跑？', opts: [
            { t: '因为纯视觉 VLM 根本点不准页面上的按钮', why: '现代 VLM（如 Midscene / UI-TARS）在复杂页面与 Canvas 上的定位准确率已经很高，瓶颈不在能不能点到。' },
            { t: '纯 VLM 每步截屏推理耗时秒级且算力贵、存在非确定性；混合分层架构平时享受毫秒级零 AI 极速，只在定位漂移时花 10% AI 成本换 80% 维护降幅', ok: true, why: '把确定性留给高频回归主干，把 AI 弹性留给探索期和异常自愈，并用断言只读锁死底线，是工程 ROI 最优解。' },
            { t: '因为 Playwright 不支持和 AI 框架一起使用', why: 'Playwright 既支持 Playwright MCP，也能无缝挂载 Midscene 或 Healenium，完全不是兼容性限制。' },
          ] })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「用例转自动化这块，首个试点需求 AI 生成 <b>235 条</b>脚本，首跑一次可用 <b>45 条（19%）</b>，经过归因和修复回流，终态 <b>200 条可自动执行（85.1%）</b>；返工的 121 条里取值和传参占了 34 条。做法是用五阶段 Workflow 约束模型，按「一个 Case ID 一个目录」隔离资产，向一 Case 一 Subagent 演进防上下文污染；防假通过守住一条原则加三道闸——定位和参数可修、断言只读，靠结构守卫、<code>request_id</code> 回读证据和变异验毒兜底。」'),
          callout('pit', '别踩的坑', '① <b>别把 UI 进度说满</b>：明确区分已实跑的 <code>autotest</code> 原生 Playwright（81 spec）和 AI 闭环仓里还在待资产生成的 35 条 UI；② <b>没核实的数不报</b>：日常需求的自动执行率目前没有书面核实出处，面试只报试点的 200/235 和 45/235；③ 被追问怎么持续抬高 API/UI 首跑率与稳定率时，分层讲清「公共封装与造数下沉、HAR 流量锻造、Playwright 确定性主跑 + 异常步自愈、Flaky 隔离区治理与变异验毒」，体现体系化工程视角。')));
    },
  });
})();
