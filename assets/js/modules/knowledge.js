/* AI 测试的知识库（总览页）：三层知识、三条召回通道 */
(function () {
  'use strict';
  const { h, section, callout, btn, seg, metrics, cards, tabs, quiz, beforeAfter, code, legend, table, stage, bars, diagram, player } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }
  const demo = (t) => h('span', { class: 'kb-demo' }, t || '演示数据');
  const xs = (el) => h('div', { class: 'kb-xs kb-tcard' }, el);
  const facts = (rows) => h('dl', { class: 'kv kb-kv' }, rows.map(([k, v]) => [h('dt', null, k), h('dd', { html: v })]));

  const CH = {
    wiki: { name: 'LLM-Wiki', icon: '📘', tone: 'violet', what: '业务知识，整篇读' },
    graph: { name: 'CodeGraph', icon: '🕸️', tone: 'aqua', what: '代码关系，沿着边查' },
    live: { name: '现查 DB / 接口', icon: '🔌', tone: 'orange', what: '真实取值，实时拿' },
    vec: { name: '全塞进一个向量库', icon: '🧺', tone: 'gray', what: '切成小块，取「最像」的几段' },
  };

  /* ============ 02 动手试试：有知识库 vs 没知识库 ============ */
  function genCompare(scope) {
    const KIND = {
      guess: { tone: 'bad', tag: '🔴 靠猜' },
      wiki: { tone: 'violet', tag: '📘 LLM-Wiki' },
      graph: { tone: 'aqua', tag: '🕸️ CodeGraph' },
      live: { tone: 'orange', tag: '🔌 现查' },
      blocked: { tone: 'warn', tag: '⛔ blocked' },
    };
    const MODES = {
      none: {
        title: '用例：已下线的任务，不允许手动运行',
        tip: '没有任何资料，AI 照样能写出一份「看起来很像」的脚本。点「执行」看它能不能跑。',
        lines: [
          { c: 'POST /api/v1/task/run', k: 'guess', s: '按「跑一下任务」的字面意思编了个路径。真实接口叫 RunTaskNow。' },
          { c: '{ "task_id": 10086,', k: 'guess', s: '随手写的 ID，环境里根本没有这个任务。' },
          { c: '  "mode": "manual" }', k: 'guess', s: '参数名和取值都是想象出来的。' },
          { c: 'assert resp.status == 200', k: 'guess', s: '不知道「已下线一律拒绝」这条规则，把预期写反了。' },
        ],
        log: [
          ['', '$ POST /api/v1/task/run'], ['bad', '→ 404 接口不存在'],
          ['', '（人把路径改对，再跑）'], ['bad', '→ 400 任务 10086 不存在'],
          ['', '（人换一个真实 ID，再跑）'], ['bad', '→ 400 未知参数 mode'],
          ['', '（人把参数改对，再跑）'], ['bad', '→ 断言失败：期望成功，实际被拒绝'],
        ],
        verdict: ['bad', '<b>4 处全是编的，人陪着改了 3 轮还没过。</b>前 3 处至少会报错。最危险的是第 4 处：万一系统恰好有 bug、真的返回了成功，这条用例会「通过」，等于把 bug 当成了预期。'],
      },
      kb: {
        title: '用例：已下线的任务，不允许手动运行',
        tip: '同一条用例，这次 Agent 先去三个地方查了一圈。每一行右边写着它是从哪查来的。',
        lines: [
          { c: 'POST RunTaskNow', k: 'wiki', s: '业务文档里写着：页面上的「运行」对应接口 RunTaskNow。' },
          { c: '{ "task_id": <刚查到的已下线任务>,', k: 'live', s: '只读工具现查：环境里此刻真实存在、状态是「已下线」的任务。' },
          { c: '  "run_mode": "once" }', k: 'live', s: '生成前先查接口 spec：真实参数名是 run_mode，取值 once / backfill。' },
          { c: 'assert resp.code == <契约里的拒绝码>', k: 'wiki', s: '业务规则：已下线任务一律拒绝。预期来自规则，不来自猜。' },
          { c: '# 顺带回归：定时调度、补数据', k: 'graph', s: '这次改的提交函数还有另外两个调用方，一起回归。' },
        ],
        log: [
          ['', '查 LLM-Wiki：需求 ID → 3 篇文档'], ['ok', '→ 拿到业务规则和术语对应'],
          ['', '查 CodeGraph：提交函数的调用方'], ['ok', '→ 3 个入口'],
          ['', '现查：任务状态、接口 spec'], ['ok', '→ 拿到真值'],
          ['', '$ POST RunTaskNow'], ['ok', '→ 被拒绝，错误码和契约一致'],
          ['ok', 'PASS · 一次跑通'],
        ],
        verdict: ['good', '<b>0 处靠猜，一次跑通。</b>每个参数、每条断言都指得回来源。以后这条用例挂了，也能顺着来源查是哪条知识变了。'],
      },
      gap: {
        title: '用例：手动运行次数达到上限时的表现',
        tip: '知识库不可能什么都有。这次有一条业务规则，文档里还没写。',
        lines: [
          { c: 'POST RunTaskNow', k: 'wiki', s: '接口名查得到。' },
          { c: '{ "task_id": <现查>, "run_mode": "once" }', k: 'live', s: '参数查得到。' },
          { c: 'assert ???', k: 'blocked', s: '文档里查不到「上限是几次、超了会怎样」。按约定：查不到就不写，标 blocked。' },
        ],
        log: [
          ['', '查 LLM-Wiki：需求 ID → 3 篇文档'], ['warn', '→ 没有「次数上限」相关的规则'],
          ['warn', '这条用例标 blocked：缺业务规则，交给人'],
          ['', '（人确认规则，在 Git 里补进文档）'],
          ['', '（这条 case 加进检索回归集）'],
          ['ok', '下次生成：查到新规则 → 正常写出断言'],
        ],
        verdict: ['warn', '<b>缺知识不可怕，缺了还硬编才可怕。</b>blocked 不算失败，它会变成一次回流：补文档、加一道回归题，知识库就多了一条。'],
      },
    };
    let mode = 'none', run = null;
    const title = h('b'), script = h('div', { class: 'kb-script' }), count = h('div', { class: 'kb-count' });
    const term = h('div', { class: 'kb-term' }), verdict = h('div', { class: 'kb-verdict' });
    function reset() {
      if (run) run.dispose();
      run = scope.child();
      const m = MODES[mode];
      title.textContent = m.title;
      script.textContent = '';
      m.lines.forEach((ln) => script.appendChild(h('div', { class: 'kb-line tone-' + KIND[ln.k].tone }, h('code', null, ln.c), h('div', { class: 'kb-src' }, h('b', null, KIND[ln.k].tag), ln.s))));
      const n = (k) => m.lines.filter((ln) => (k === 'src' ? ['wiki', 'graph', 'live'].indexOf(ln.k) >= 0 : ln.k === k)).length;
      count.textContent = '';
      count.append(
        h('span', { class: n('guess') ? 'bad' : '' }, '靠猜 ', h('b', null, String(n('guess')))),
        h('span', null, '有来源 ', h('b', null, String(n('src')))),
        h('span', null, 'blocked ', h('b', null, String(n('blocked')))));
      term.textContent = '';
      term.appendChild(h('div', { class: 'hint' }, '点右上角「▶ 执行」，看这份脚本跑起来会怎样。'));
      verdict.className = 'kb-verdict';
      verdict.textContent = m.tip;
    }
    async function go() {
      reset();
      const sc = run, m = MODES[mode];
      term.textContent = '';
      for (const [cls, text] of m.log) {
        await sc.sleep(cls ? 520 : 360);
        term.appendChild(h('div', { class: 'fade-in ' + cls }, text));
      }
      await sc.sleep(300);
      verdict.className = 'kb-verdict ' + m.verdict[0];
      verdict.innerHTML = m.verdict[1];
    }
    const pick = seg({
      options: [{ value: 'none', label: '没有知识库' }, { value: 'kb', label: '有知识库' }, { value: 'gap', label: '有知识库，但缺一条' }],
      value: 'none', onChange: (v) => { mode = v; reset(); },
    });
    const st = stage({
      bar: [pick, h('span', { class: 'grow' }), demo('脚本和返回都是示意'), btn('▶ 执行', { kind: 'primary', sm: true, onClick: go })],
      body: h('div', { class: 'grid c2 kb-cmp' },
        h('div', null, h('div', { class: 'kb-cap' }, '✍️ AI 写出来的脚本：', title), script, count),
        h('div', null, h('div', { class: 'kb-cap' }, '▶️ 执行过程'), term)),
      foot: verdict,
    });
    reset();
    return st.el;
  }

  /* ============ 03 三层知识：三个会动的小图 ============ */
  function layerWiki(el, sc) {
    const d = diagram({ w: 860, h: 190, maxWidth: 860 });
    d.node('ag', { x: 88, y: 85, w: 140, h: 60, label: '测试 Agent', sub: '带着需求 ID', icon: '🤖', tone: 'blue' });
    d.node('idx', { x: 330, y: 85, w: 140, h: 60, shape: 'doc', label: 'index.md', sub: '先看目录', tone: 'violet' });
    d.node('doc', { x: 572, y: 85, w: 160, h: 60, shape: 'doc', label: '整篇 markdown', sub: '一个需求 ID ≈ 3 篇', tone: 'violet' });
    d.node('ctx', { x: 785, y: 85, w: 116, h: 60, label: '上下文', sub: '完整，不切碎', tone: 'gray' });
    d.edge('e1', 'ag', 'idx', { label: '需求 ID', labelDy: -14 });
    d.edge('e2', 'idx', 'doc', { label: '按路径', labelDy: -14 });
    d.edge('e3', 'doc', 'ctx');
    d.note('n', { x: 440, y: 160, text: '文档放在 Git 仓库里：改动要评审，有版本，能 diff', tone: 'violet', temp: false });
    el.append(d.svg,
      facts([
        ['存什么', '业务规则、业务逻辑、术语对应、历史上踩过的坑。写给人看的文字。'],
        ['怎么取', '先读索引，再按路径把对应的文档<b>整篇</b>读进来。不切块，不算相似度。'],
        ['用来干什么', '给用例生成提供前置的业务知识：这个功能该怎么表现、哪些情况是例外。'],
        ['为什么这样', '一条规则和它的例外经常隔着几行。切开了，模型只看到一半。'],
      ]),
      h('p', { class: 'small muted', style: { marginTop: '8px' } }, '内部怎么写入、怎么查、怎么体检，下一页「LLM-Wiki」单独讲。'));
    let n = 0;
    loop(sc, async () => {
      n = n % 3 + 1;
      if (n === 1) d.badge('ctx', '');
      await d.send(sc, 'e1', { tone: 'blue', label: '需求 ID', dur: 650 });
      d.set('idx', 'active');
      await d.send(sc, 'e2', { tone: 'violet', label: '路径 ' + n, dur: 650 });
      d.set('idx', ''); d.set('doc', 'active');
      await d.send(sc, 'e3', { tone: 'violet', label: '整篇', r: 13, dur: 650 });
      d.set('doc', '');
      d.badge('ctx', n + ' 篇', 'violet');
    }, 500);
  }
  function layerGraph(el, sc) {
    const d = diagram({ w: 860, h: 230, maxWidth: 860 });
    d.node('f', { x: 105, y: 115, w: 170, h: 60, label: '被改的函数', sub: '任务提交（示意）', icon: '✏️', tone: 'red' });
    d.node('c1', { x: 390, y: 45, w: 170, h: 46, label: '手动运行入口', tone: 'aqua' });
    d.node('c2', { x: 390, y: 115, w: 170, h: 46, label: '定时调度入口', tone: 'aqua' });
    d.node('c3', { x: 390, y: 185, w: 170, h: 46, label: '补数据入口', tone: 'aqua' });
    d.node('s1', { x: 700, y: 45, w: 220, h: 46, label: '要回归：手动运行场景', tone: 'violet' });
    d.node('s2', { x: 700, y: 115, w: 220, h: 46, label: '要回归：定时调度场景', tone: 'violet' });
    d.node('s3', { x: 700, y: 185, w: 220, h: 46, label: '要回归：补数据场景', tone: 'violet' });
    d.edge('a1', 'f', 'c1', { fromOff: -14, label: '被谁调用' });
    d.edge('a2', 'f', 'c2');
    d.edge('a3', 'f', 'c3', { fromOff: 14 });
    d.edge('b1', 'c1', 's1', { label: '波及' });
    d.edge('b2', 'c2', 's2');
    d.edge('b3', 'c3', 's3');
    el.append(d.svg,
      facts([
        ['存什么', '代码和方法之间的调用关系、血缘关系。节点是函数和接口，边是「谁调用谁」。'],
        ['怎么取', '从被改的地方出发，沿着边走一两跳。答案是一串关系，不是一段文字。'],
        ['用来干什么', '影响面分析：这次改动会波及哪些已有场景，哪些用例要回归。'],
        ['为什么这样', '「需求改了哪段代码、该跑哪些用例」这种对应关系，不写在任何一篇文档里，文本检索查不到。'],
      ]),
      h('p', { class: 'small muted', style: { marginTop: '8px' } }, '图怎么建、怎么查，后面的「CodeGraph」页单独讲。'));
    loop(sc, async () => {
      d.reset(); d.badge('f', '');
      d.set('f', 'hot');
      await sc.sleep(500);
      d.send(sc, 'a1', { tone: 'red', dur: 700 }); d.send(sc, 'a3', { tone: 'red', dur: 700 });
      await d.send(sc, 'a2', { tone: 'red', dur: 700 });
      d.set(['c1', 'c2', 'c3', 'a1', 'a2', 'a3'], 'active');
      d.badge('f', '3 个调用方', 'aqua');
      await sc.sleep(350);
      d.send(sc, 'b1', { tone: 'aqua', dur: 700 }); d.send(sc, 'b3', { tone: 'aqua', dur: 700 });
      await d.send(sc, 'b2', { tone: 'aqua', dur: 700 });
      d.set(['s1', 's2', 's3', 'b1', 'b2', 'b3'], 'active');
      await sc.sleep(1800);
    }, 400);
  }
  function layerLive(el, sc) {
    const d = diagram({ w: 860, h: 230, maxWidth: 860 });
    d.node('ag', { x: 90, y: 100, w: 150, h: 60, label: '测试 Agent', sub: '要填真实参数', icon: '🤖', tone: 'blue' });
    d.node('tool', { x: 340, y: 100, w: 180, h: 60, label: '只读查询工具', sub: '查库 · 调接口', icon: '🔌', tone: 'orange' });
    d.node('db', { x: 650, y: 48, w: 200, h: 60, shape: 'db', label: '数据库', sub: '表结构 · 字段枚举', tone: 'gray' });
    d.node('api', { x: 650, y: 158, w: 200, h: 56, label: '接口 spec', sub: '真实参数 · 真实返回', tone: 'gray' });
    d.edge('q', 'ag', 'tool', { both: true });
    d.edge('t1', 'tool', 'db', { both: true, fromOff: -12 });
    d.edge('t2', 'tool', 'api', { both: true, fromOff: 12 });
    d.note('n', { x: 215, y: 190, text: '知识库里只记「去哪查」，不存数据副本', tone: 'orange', temp: false });
    el.append(d.svg,
      facts([
        ['存什么', '不存。表结构、字段枚举、接口的真实参数和返回，这些会变的东西都不抄进知识库。'],
        ['怎么取', '只读工具直接查数据库、调接口，拿此刻的真值。查不到就是没有。'],
        ['用来干什么', '构造真实的请求、任务和数据：ID 是真的，参数名是真的，枚举值是真的。'],
        ['为什么这样', '抄一份就多一个会过期的副本。错一个字符，请求就失败。'],
      ]));
    let turn = 0;
    loop(sc, async () => {
      turn += 1;
      const e = turn % 2 ? 't1' : 't2', n = turn % 2 ? 'db' : 'api';
      d.set(['db', 'api', 'tool'], '');
      await d.send(sc, 'q', { tone: 'blue', label: '查', dur: 600 });
      d.set('tool', 'active');
      await d.send(sc, e, { tone: 'blue', label: '查', dur: 600 });
      d.set(n, 'active');
      await sc.sleep(300);
      await d.send(sc, e, { tone: 'orange', label: '真值', r: 13, dur: 600, reverse: true });
      await d.send(sc, 'q', { tone: 'orange', label: '真值', r: 13, dur: 600, reverse: true });
      await sc.sleep(500);
    }, 300);
  }

  /* ============ 04 核心动画：分流 + 回流 ============ */
  function mainAnimation(scope) {
    const d = diagram({ w: 960, h: 520 });
    d.group('gK', { x: 384, y: 75, w: 246, h: 340, label: '知识库 · 三层', tone: 'gray' });
    d.node('ag', { x: 82, y: 245, w: 134, h: 64, label: '测试 Agent', sub: '要写用例', icon: '🤖', tone: 'blue' });
    d.node('rt', { x: 236, y: 245, w: 112, h: 84, shape: 'diamond', label: '先分流', sub: '哪类问题', tone: 'blue' });
    d.node('lv', { x: 492, y: 140, w: 182, h: 56, label: '现查 DB / 接口', sub: '真实取值 · 实时拿', icon: '🔌', tone: 'orange' });
    d.node('cg', { x: 492, y: 245, w: 182, h: 56, label: 'CodeGraph', sub: '代码关系 · 图', icon: '🕸️', tone: 'aqua' });
    d.node('wk', { x: 492, y: 350, w: 182, h: 60, label: 'LLM-Wiki', sub: '业务知识 · Git 仓库', icon: '📘', tone: 'violet' });
    d.node('cx', { x: 715, y: 245, w: 120, h: 70, shape: 'doc', label: '证据包', sub: '每条事实\n都带来源', tone: 'gray' });
    d.node('gen', { x: 870, y: 145, w: 120, h: 56, label: '生成用例', sub: '只用查到的', icon: '✍️', tone: 'blue' });
    d.node('run', { x: 870, y: 255, w: 120, h: 56, label: '执行', sub: '跑脚本', icon: '▶️', tone: 'blue' });
    d.node('fa', { x: 870, y: 365, w: 120, h: 56, label: '失败归因', sub: '必须标原因', icon: '🔎', tone: 'red' });
    d.node('rg', { x: 715, y: 462, w: 140, h: 52, shape: 'doc', label: '检索回归集', sub: '下次必须查得到', tone: 'green' });
    d.edge('g0', 'ag', 'gen', { from: 't', to: 't', bend: 170, dashed: true, tone: 'red', label: '没有知识库：直接猜', labelDy: -10 });
    d.edge('in', 'ag', 'rt');
    d.edge('r_lv', 'rt', 'lv', { tone: 'orange', label: '现在的真实值', labelDx: -10 });
    d.edge('r_cg', 'rt', 'cg', { tone: 'aqua', label: '谁影响谁' });
    d.edge('r_wk', 'rt', 'wk', { tone: 'violet', label: '规则 / 口径' });
    d.edge('o_lv', 'lv', 'cx', { toOff: -20 });
    d.edge('o_cg', 'cg', 'cx');
    d.edge('o_wk', 'wk', 'cx', { fromOff: -12, toOff: 20 });
    d.edge('c_gen', 'cx', 'gen', { from: 't', to: 'l' });
    d.edge('g_run', 'gen', 'run');
    d.edge('r_fa', 'run', 'fa', { label: '失败' });
    d.edge('fb', 'fa', 'wk', { tone: 'violet', toOff: 14, label: '回流：改文档' });
    d.edge('f_rg', 'fa', 'rg', { from: 'b', to: 'r', tone: 'green', label: '加一道回归题' });
    d.edge('rg_wk', 'rg', 'wk', { from: 'l', to: 'b', dashed: true, tone: 'green', label: '验证：还查得到吗' });

    const KB = ['lv', 'cg', 'wk', 'rt', 'cx', 'in', 'r_lv', 'r_cg', 'r_wk', 'o_lv', 'o_cg', 'o_wk', 'c_gen'];
    const BACK = ['fa', 'rg', 'r_fa', 'fb', 'f_rg', 'rg_wk'];
    const NODES = ['ag', 'rt', 'lv', 'cg', 'wk', 'cx', 'gen', 'run', 'fa', 'rg'];
    function base(guess) {
      d.reset();
      NODES.forEach((id) => d.badge(id, ''));
      d.label('gen', '生成用例', '只用查到的');
      d.set('g0', guess || 'hidden');
      d.set(BACK, 'dim');
    }
    const tk = (tone, label, dur) => ({ tone, label, r: 13, dur: dur || 700 });
    const got = (ids) => {
      const B = { wk: ['3 篇', 'violet'], cg: ['3 个调用方', 'aqua'], lv: ['实时真值', 'orange'] };
      ids.forEach((id) => { d.set(id, 'active'); d.badge(id, B[id][0], B[id][1]); });
    };

    const st = stage({
      bar: [h('b', null, '示意需求：手动运行任务'), demo(), h('span', { class: 'grow' }),
        legend([{ tone: 'violet', label: '业务规则', shape: 'dot' }, { tone: 'aqua', label: '代码关系', shape: 'dot' }, { tone: 'orange', label: '真实取值', shape: 'dot' }, { tone: 'red', label: '靠猜 / 失败', shape: 'dot' }])],
      body: d.svg,
    });

    player(scope, {
      stage: st, autoMs: 7000,
      steps: [
        {
          short: '没有知识库', title: '先看反面：没有知识库，Agent 只能靠猜',
          desc: '大模型很会写字，但它没见过你们公司的系统。让它给「手动运行任务」写用例，它不知道真实接口叫什么、参数有哪些、哪些状态不让运行。它不会停下来说「我不知道」，而是<b>编一个看起来很像的</b>。',
          enter(ctx) {
            base('active');
            d.set(KB, 'off');
            d.label('gen', '生成用例', '全靠猜');
            d.note('q', { x: 20, y: 348, anchor: 'start', tone: 'blue', text: '写一条用例，至少要知道三件事（示意）：\n① 「手动运行」有哪些业务规则？\n② 这次改的函数，还有谁在调用？\n③ 环境里真实的任务 ID、参数取值是什么？' });
            (async () => {
              for (let n = 1; n <= 3; n++) {
                await d.send(ctx.scope, 'g0', tk('red', '猜', 950));
                d.set('gen', 'bad'); d.badge('gen', '猜 ' + n + ' 处', 'bad');
              }
              await d.send(ctx.scope, 'g_run', { tone: 'red', dur: 500 });
              d.set('run', 'bad'); d.badge('run', '跑不通', 'bad');
              d.note('r', { x: 20, y: 442, anchor: 'start', tone: 'bad', text: '路径是编的，参数是猜的，规则是想象的\n脚本跑不通。更糟的是跑通了，但验错了东西' });
            })();
          },
        },
        {
          short: '必查 + 分流', title: '两条硬规则：必须查；查之前先分清是哪类问题',
          desc: '第一条规则把「靠猜」这条路堵死：在 Skill（给 Agent 的操作手册）里写死，<b>知识库是唯一事实依据</b>，生成前必须先查接口 spec（接口的说明书）。第二条规则是<b>先分流</b>：问题分三类，三类知识存的地方不一样，查法也不一样。',
          enter(ctx) {
            base('off');
            d.set(['ag', 'gK'], 'active');
            d.note('ban', { x: 800, y: 78, anchor: 'end', tone: 'bad', text: '✕ 这条路堵死了\nSkill 里写死：不能猜' });
            d.note('q', { x: 20, y: 350, anchor: 'start', tone: 'blue', text: '先分类，再去查：\n问「规则 / 口径」→ LLM-Wiki\n问「谁影响谁」→ CodeGraph\n问「现在的真实值」→ 现查 DB / 接口' });
            (async () => {
              for (const [lab, tone, e, n] of [['规则', 'violet', 'r_wk', 'wk'], ['关系', 'aqua', 'r_cg', 'cg'], ['取值', 'orange', 'r_lv', 'lv']]) {
                await d.send(ctx.scope, 'in', tk(tone, lab, 450));
                d.set('rt', 'hot');
                await d.send(ctx.scope, e, tk(tone, lab, 650));
                d.set([e, n], 'active');
              }
              d.set('rt', 'active');
            })();
          },
        },
        {
          short: '规则 → Wiki', title: '问业务规则：走 LLM-Wiki，整篇读',
          desc: '「手动运行有哪些前置条件」是业务规则。这类知识写在 Git 仓库的 markdown 文档里。Agent 按需求 ID 找到对应的文档，<b>整篇读进来</b>，不切成小块。一个需求 ID 大约指向 3 篇文档：占的上下文多一些，换来内容一定相关，规则和它的例外不会被拆开。',
          enter(ctx) {
            base();
            d.set(['lv', 'cg', 'r_lv', 'r_cg', 'o_lv', 'o_cg'], 'dim');
            d.set('r_wk', 'active');
            d.note('a', { x: 20, y: 150, anchor: 'start', tone: 'violet', text: '问题（示意）：\n「手动运行」有哪些业务规则？\n属于「规则 / 口径」→ LLM-Wiki' });
            (async () => {
              await d.route(ctx.scope, ['in', 'r_wk'], tk('violet', '规则', 600));
              d.set('wk', 'hot');
              for (let n = 1; n <= 3; n++) { await ctx.sleep(380); d.badge('wk', '读 ' + n + ' 篇', 'violet'); }
              d.set('wk', 'active');
              d.note('b', { x: 20, y: 350, anchor: 'start', tone: 'violet', text: '需求 ID → 索引 → 对应文档\n整篇读，不切块\n文档在 Git 里：有评审、有版本、能 diff' });
              d.set('o_wk', 'active');
              await d.send(ctx.scope, 'o_wk', tk('violet', '整篇', 700));
              d.set('cx', 'active'); d.badge('cx', '1 / 3', 'violet');
            })();
          },
        },
        {
          short: '关系 → 图', title: '问「谁影响谁」：走 CodeGraph，沿着边找',
          desc: '「这次改的函数还有谁在调用」，一段文字回答不了，答案是一串<b>「谁 → 谁」的关系</b>。这类知识存成一张图：节点是函数和接口，边是调用和血缘（数据从哪来、到哪去）。从被改的地方出发，沿着边走一两跳，就知道哪些已有场景会被波及。',
          enter(ctx) {
            base();
            d.set(['lv', 'r_lv', 'o_lv'], 'dim');
            got(['wk']); d.set(['o_wk', 'cx'], 'active'); d.badge('cx', '1 / 3', 'violet');
            d.set('r_cg', 'active');
            d.note('a', { x: 20, y: 150, anchor: 'start', tone: 'aqua', text: '问题（示意）：\n这次改的函数，还有谁在调用？\n属于「关系」→ CodeGraph' });
            (async () => {
              await d.route(ctx.scope, ['in', 'r_cg'], tk('aqua', '关系', 600));
              d.set('cg', 'hot');
              for (let n = 1; n <= 3; n++) { await ctx.sleep(380); d.badge('cg', n + ' 个调用方', 'aqua'); }
              d.set('cg', 'active');
              d.note('b', { x: 20, y: 350, anchor: 'start', tone: 'aqua', text: '查到 3 个调用方（示意）：\n手动运行、定时调度、补数据\n这三个场景都要回归' });
              d.set('o_cg', 'active');
              await d.send(ctx.scope, 'o_cg', tk('aqua', '关系', 700));
              d.badge('cx', '2 / 3', 'aqua');
            })();
          },
        },
        {
          short: '取值 → 现查', title: '问「现在的真实值」：不存知识库，直接查',
          desc: '任务 ID、表结构、字段枚举、接口的真实参数，这些东西<b>随时在变</b>，而且错一个字符请求就失败。所以它们不抄进知识库，Agent 用只读工具直接查数据库、调接口，拿此刻的真值。知识库里只记「去哪查」。',
          enter(ctx) {
            base();
            got(['wk', 'cg']); d.set(['o_wk', 'o_cg', 'cx'], 'active'); d.badge('cx', '2 / 3', 'aqua');
            d.set('r_lv', 'active');
            d.note('a', { x: 20, y: 150, anchor: 'start', tone: 'orange', text: '问题（示意）：\n环境里真实的任务 ID、参数枚举是什么？\n属于「真实取值」→ 现查' });
            (async () => {
              await d.route(ctx.scope, ['in', 'r_lv'], tk('orange', '取值', 600));
              d.set('lv', 'hot');
              await ctx.sleep(900);
              d.set('lv', 'active'); d.badge('lv', '实时真值', 'orange');
              d.note('b', { x: 20, y: 350, anchor: 'start', tone: 'orange', text: '只读工具查库、调接口\n查到什么就是什么，查不到就是没有\n知识库里只记「去哪查」，不存副本' });
              d.set('o_lv', 'active');
              await d.send(ctx.scope, 'o_lv', tk('orange', '真值', 700));
              d.badge('cx', '3 / 3', 'good');
            })();
          },
        },
        {
          short: '带着证据生成', title: '三路汇合：每个参数、每条断言都指得回来源',
          desc: '三条通道查回来的东西汇成一个「证据包」，Agent 只用里面的内容写用例。要是有一条查不到呢？按约定<b>标 blocked、交给人</b>，不允许硬编。',
          enter(ctx) {
            base();
            got(['wk', 'cg', 'lv']);
            d.note('a', { x: 20, y: 150, anchor: 'start', tone: 'gray', text: '业务规则 ← LLM-Wiki\n影响面 ← CodeGraph\n参数取值 ← 现查' });
            (async () => {
              d.set(['o_lv', 'o_cg', 'o_wk'], 'active');
              d.send(ctx.scope, 'o_lv', tk('orange', '取值', 700));
              d.send(ctx.scope, 'o_cg', tk('aqua', '关系', 700));
              await d.send(ctx.scope, 'o_wk', tk('violet', '规则', 700));
              d.set('cx', 'active'); d.badge('cx', '3 / 3', 'good');
              d.set('c_gen', 'active');
              await d.send(ctx.scope, 'c_gen', tk('blue', '证据', 650));
              d.set('gen', 'good'); d.badge('gen', '0 处猜', 'good');
              await d.send(ctx.scope, 'g_run', { tone: 'good', dur: 500 });
              d.set('run', 'good'); d.badge('run', 'PASS', 'good');
              d.note('b', { x: 20, y: 350, anchor: 'start', tone: 'warn', text: '要是有一条查不到？\n标 blocked，交给人，不硬编\n（这会触发下一步的回流）' });
            })();
          },
        },
        {
          short: '失败 → 回流', title: '跑挂了一条：归因指向知识，就去改知识',
          desc: '不是每条都能过。失败的用例必须标原因：产品缺陷、脚本问题、环境问题……只要原因是<b>知识缺失、知识错误或过期</b>，就走回流：<b>谁的 case 因为知识失败，谁就去 Git 里改那篇文档</b>，同时把这条 case 加进「检索回归集」。',
          dur: 8500,
          enter(ctx) {
            base();
            d.set(BACK, '');
            d.set('rg_wk', 'dim');
            d.set(['ag', 'rt', 'in', 'lv', 'cg', 'r_lv', 'r_cg', 'r_wk', 'o_lv', 'o_cg'], 'dim');
            (async () => {
              await d.send(ctx.scope, 'g_run', { tone: 'red', dur: 450 });
              d.set('run', 'bad'); d.badge('run', 'FAIL', 'bad');
              d.set('r_fa', 'bad');
              await d.send(ctx.scope, 'r_fa', { tone: 'red', dur: 450 });
              d.set('fa', 'hot');
              d.note('why', { x: 20, y: 150, anchor: 'start', tone: 'bad', text: '归因结果（示意）：\n不是代码 bug，也不是脚本写错\n是文档里的规则过期了 → 知识错误' });
              await ctx.sleep(550);
              d.set(['fa', 'fb'], 'active');
              await d.send(ctx.scope, 'fb', { tone: 'violet', label: '改文档', dur: 700 });
              d.set('wk', 'good'); d.badge('wk', '已修订', 'good');
              d.set('f_rg', 'active');
              await d.send(ctx.scope, 'f_rg', { tone: 'green', label: '+1 题', dur: 550 });
              d.set('rg', 'good'); d.badge('rg', '+1 题', 'good');
              d.note('who', { x: 20, y: 360, anchor: 'start', tone: 'good', text: '谁来改？谁的 case 失败，谁改\n改哪里？Git 里对应的那篇文档\n还要做？把这条 case 加进检索回归集' });
            })();
          },
        },
        {
          short: '回归验证', title: '下一次生成：必须能查到修订后的内容',
          desc: '改完文档不算完。回归集里的每道题都会反复跑：<b>同样的问题再问一遍，必须能查到修订后的内容</b>。这样知识库越用越准，不会改了这里、坏了那里。至于知识库到底有没有用，看三个数：召回相关性（该查到的查到没有）、补知识后采纳率和一次通过率的变化、失败归因里「召回错」的占比。',
          dur: 9500,
          enter(ctx) {
            base();
            d.set(BACK, '');
            d.set(['fa', 'r_fa', 'fb', 'f_rg'], 'dim');
            d.set(['lv', 'cg', 'r_lv', 'r_cg', 'o_lv', 'o_cg'], 'dim');
            d.set('rg', 'good'); d.badge('rg', '+1 题', 'good');
            d.set('wk', 'good'); d.badge('wk', '已修订', 'good');
            d.set('rg_wk', 'flow');
            d.note('a', { x: 20, y: 150, anchor: 'start', tone: 'green', text: '回归集里的题反复跑：\n同一个问题再问一遍\n必须查到修订后的内容' });
            d.note('m', { x: 20, y: 360, anchor: 'start', tone: 'blue', text: '知识库有没有用，看三个数：\n① 召回相关性\n② 补知识后，采纳率 / 一次通过率的变化\n③ 失败归因里「召回错」的占比' });
            loop(ctx.scope, async () => {
              d.set(['gen', 'run', 'cx'], ''); d.badge('run', '');
              await d.send(ctx.scope, 'rg_wk', { tone: 'green', label: '回归题', dur: 800 });
              await d.route(ctx.scope, ['in', 'r_wk'], tk('violet', '规则', 520));
              await d.send(ctx.scope, 'o_wk', tk('violet', '新版', 600));
              d.set('cx', 'active');
              await d.send(ctx.scope, 'c_gen', tk('blue', '证据', 550));
              d.set('gen', 'good');
              await d.send(ctx.scope, 'g_run', { tone: 'good', dur: 450 });
              d.set('run', 'good'); d.badge('run', 'PASS', 'good');
              await ctx.sleep(1600);
            }, 500);
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 05 动手试试：问题分拣台 ============ */
  function sortDesk() {
    const QS = [
      { q: '「手动运行任务」有哪些前置条件？哪些状态下不允许运行？', short: '运行规则', kind: 'wiki', out: {
        wiki: '按需求 ID 找到讲「手动运行」的那篇文档，整篇读。规则、例外、流程都在同一页里，不会只看到半条。',
        graph: '图里存的是「谁调用谁」，没有「为什么不让运行」。查回来一串函数名，规则还是得猜。',
        live: '数据库里只有一个个任务此刻的状态，没有「规则」。看再多数据，也推不出产品是怎么规定的。',
        vec: '规则被切成小块：「允许运行的状态」在这一块，「例外情况」在下一块。只召回了前一块，用例就漏掉例外。' } },
      { q: '这次改了任务提交的函数，会影响到哪些已有的场景？', short: '改动影响面', kind: 'graph', out: {
        graph: '从被改的函数出发，沿着调用边走一两跳：手动运行、定时调度、补数据都调了它。这三个场景都要回归。',
        wiki: '文档不会跟着每次代码改动更新。而且「需求、代码、用例」之间的对应关系，本来就不写在任何一篇文档里。',
        live: '能查到数据，查不到调用关系。数据库不知道哪个函数调了哪个函数。',
        vec: '向量库会凑出几段「看起来相关」的文字，但没有一条是调用关系。影响面只能靠猜，漏测就出在这。' } },
      { q: '测试环境里，现在有哪些能用的任务 ID 和项目 ID？', short: '可用的 ID', kind: 'live', out: {
        live: '只读工具直接查，拿到此刻真实存在的 ID。查到什么就是什么。',
        wiki: '文档里就算写过 ID，也是写文档那天的。任务早被删了，请求一发就报「不存在」。',
        graph: '图里是代码的结构，没有环境里的数据。',
        vec: '召回到某篇旧文档里的示例 ID。看着很像真的，一跑就报错。' } },
      { q: '同一个字段名，在不同引擎、不同 Region 下是一个意思吗？', short: '同名字段的口径', kind: 'wiki', out: {
        wiki: '这是业务口径。按模块目录找到对应引擎的那篇文档整篇读，路径本身就说明了「这是谁的口径」。',
        vec: '同名字段在不同引擎 / Region / 版本下含义完全不同，文字却几乎一样。向量只比「像不像」，很可能拿回来另一个引擎的口径。',
        graph: '图里看得到这个字段在哪被读、在哪被写，看不到它的业务含义。',
        live: '能查到字段现在的值，查不到这个值「意味着什么」。' } },
      { q: '某张表的状态字段，现在有哪几个枚举值？', short: '字段枚举', kind: 'live', out: {
        live: '表结构、字段枚举属于「不允许猜」的事实，直接查库拿真值。',
        wiki: '往文档里抄一份枚举，就多了一个会过期的副本。文档里应该只写「去哪查」。',
        graph: '代码图能告诉你哪里用了这个字段，但库里实际有哪些值，要问数据库。',
        vec: '枚举表被切块后，可能只拿到前半张，也可能拿到旧版本的那张。' } },
      { q: '页面上点一下「运行」，网关的 Action 对应后端哪个接口？参数是怎么一路传下去的？', short: '网关到后端的链路', kind: 'graph', out: {
        graph: '网关 Action 和后端接口的映射、参数在多个接口之间怎么传，都是「边」。顺着边走就能看全。',
        wiki: '文档可能写了主流程。但中间转了几手、哪个参数改了名，一般写不全，也容易过期。',
        live: '调一次接口只能看到入口和出口，中间怎么传的看不到。',
        vec: '能召回几段提到「运行」的文字，拼不出一条完整的调用链。' } },
    ];
    const ORDER = ['wiki', 'graph', 'live', 'vec'];
    let i = 0, first = [], done = false;
    const dots = h('div', { class: 'kb-dots' });
    const qEl = h('div', { class: 'kb-q' });
    const chBox = h('div', { class: 'kb-chs' });
    const out = h('div', { class: 'kb-out' });
    const lanes = h('div', { class: 'kb-lanes' });
    const foot = h('div', { class: 'kb-verdict' });
    const bNext = btn('下一题 →', { kind: 'primary', sm: true, onClick: () => { if (i < QS.length - 1) { i += 1; paint(); } else { done = true; paint(); } } });
    const bRe = btn('↺ 重来', { sm: true, onClick: () => { i = 0; first = []; done = false; paint(); } });
    const chBtn = {};
    ORDER.forEach((k) => {
      chBtn[k] = h('button', { type: 'button', class: 'kb-ch tone-' + CH[k].tone, onclick: () => pick(k) }, h('b', null, CH[k].icon + ' ' + CH[k].name), h('span', null, CH[k].what));
      chBox.appendChild(chBtn[k]);
    });
    function showOut(k) {
      const cur = QS[i], ok = k === cur.kind;
      out.className = 'kb-out ' + (ok ? 'good' : 'bad');
      out.innerHTML = '<b>' + (ok ? '✅ ' : '❌ ') + '走「' + CH[k].name + '」会怎样：</b>' + cur.out[k];
      ORDER.forEach((x) => chBtn[x].classList.toggle('peek', x === k));
    }
    function pick(k) {
      if (done) return;
      const cur = QS[i];
      if (first[i] == null) {
        first[i] = k;
        if (k !== cur.kind) { chBtn[k].classList.remove('shake'); void chBtn[k].offsetWidth; chBtn[k].classList.add('shake'); }
        paint(k);
      } else showOut(k);
    }
    function paint(show) {
      const score = QS.filter((x, n) => first[n] === x.kind).length;
      dots.textContent = '';
      QS.forEach((x, n) => dots.appendChild(h('i', { class: first[n] == null ? (n === i && !done ? 'cur' : '') : first[n] === x.kind ? 'ok' : 'no' }, String(n + 1))));
      dots.appendChild(h('span', { class: 'small muted' }, '分对 ' + score + ' / ' + QS.length));
      lanes.textContent = '';
      ['wiki', 'graph', 'live'].forEach((k) => {
        const items = QS.map((x, n) => (x.kind === k && first[n] != null ? h('span', { class: 'kb-pill ' + (first[n] === k ? 'ok' : 'no') }, (first[n] === k ? '✓ ' : '✗ ') + x.short) : null));
        lanes.appendChild(h('div', { class: 'kb-lane tone-' + CH[k].tone }, h('h5', null, CH[k].icon + ' ' + CH[k].name), items.some(Boolean) ? items : h('span', { class: 'small muted' }, '答过的题会落到这里')));
      });
      if (done) {
        qEl.textContent = '';
        qEl.append(h('small', null, '分完了'), h('b', null, '6 道题，你第一次就分对了 ' + score + ' 道。'));
        chBox.style.display = 'none';
        out.className = 'kb-out good';
        out.innerHTML = '<b>规律其实就三句：</b>问「规则、口径、为什么」→ 读文档（LLM-Wiki）；问「谁调用谁、改了会波及谁」→ 查图（CodeGraph）；问「此刻的真实值」→ 现查，不存副本。<br>「全塞进一个向量库」在哪道题上都不是最好的选择：它只会回答「哪段文字最像」，而这三类问题要的分别是完整、关系和实时。';
        foot.className = 'kb-verdict good';
        foot.textContent = '下面每条泳道里各落了 2 道题：三类问题，三条通道。';
        bNext.disabled = true;
        return;
      }
      chBox.style.display = '';
      const cur = QS[i];
      qEl.textContent = '';
      qEl.append(h('small', null, '第 ' + (i + 1) + ' 题 / ' + QS.length + ' · Agent 写用例时冒出来的问题（示意）'), h('b', null, cur.q));
      ORDER.forEach((k) => {
        chBtn[k].classList.remove('right', 'wrong', 'peek');
        if (first[i] != null) {
          if (k === cur.kind) chBtn[k].classList.add('right');
          else if (k === first[i]) chBtn[k].classList.add('wrong');
        }
      });
      bNext.disabled = first[i] == null;
      bNext.textContent = i < QS.length - 1 ? '下一题 →' : '看总结 →';
      if (first[i] == null) {
        out.className = 'kb-out';
        out.textContent = '这个问题该去哪查？点上面四个里的一个。';
        foot.className = 'kb-verdict';
        foot.textContent = '选错了也没关系，会告诉你走那条路会发生什么。';
      } else {
        showOut(show || first[i]);
        foot.className = 'kb-verdict ' + (first[i] === cur.kind ? 'good' : 'bad');
        foot.textContent = (first[i] === cur.kind ? '分对了。' : '应该走「' + CH[cur.kind].name + '」。') + '另外三个也可以点点看，各自会出什么问题。';
      }
    }
    const st = stage({
      bar: [dots, h('span', { class: 'grow' }), demo('题目是示意'), bRe, bNext],
      body: h('div', null, qEl, chBox, out, lanes),
      foot,
    });
    paint();
    return st.el;
  }

  /* ============ 06 一个向量库的六个坑 ============ */
  function pitExplorer(scope) {
    const PITS = [
      { t: '切块把结构切碎', ex: '一张接口参数表：表头切在上一块，参数行切在下一块。一个函数、一条完整的业务口径也一样会被切开。', bad: '模型拿到一行没有表头的参数，不知道哪一列是什么，只能猜。', fix: 'wiki', how: '整篇读，不切块。表格、规则和它的例外永远在一起。' },
      { t: '长得像，不等于业务上对', ex: '同名字段在不同引擎、不同 Region、不同版本下含义完全不同，文字却几乎一样。', bad: '向量检索只比「像不像」，很可能拿回来另一个引擎的口径，而且看起来理直气壮。', fix: 'wiki', how: '按模块目录和需求 ID 定位。路径本身就说明了「这是谁的口径」。' },
      { t: '说法对不上', ex: '人说「跑一下任务」，文档里写的是 RunTaskNow。', bad: '两边的说法对不上，容易搜不到，或者搜到别的东西。', fix: 'wiki', how: '在索引和文档里把术语对应写清楚；接口名这类精确词，查 spec。' },
      { t: '不会说「没有」', ex: '去查一个根本不存在的符号。', bad: '相似度检索永远凑得出「最像的前几名」。模型以为有，接着往下编。', fix: 'live', how: '事实类问题走精确查询：查不到就是没有，明明白白告诉模型。', num: 'none' },
      { t: '更新有延迟', ex: '文档改了，向量索引要重新切块、重新计算才能跟上。', bad: '中间这段时间查到的还是旧内容，而且没人知道它是旧的。', fix: 'live', how: '会变的真实数据不存副本，现查。文档这边，markdown 改完合入就生效，不用重建索引。' },
      { t: '关系不在任何一篇文档里', ex: '「这个需求改了哪段代码、该跑哪些用例」，这种对应关系本来就没写在哪篇文档里。', bad: '没有东西可以召回。检索算法再强也没用。', fix: 'graph', how: '代码关系交给 CodeGraph；需求、代码、用例之间用 ID 一一挂上。', num: 'link' },
    ];
    const box = h('div', { class: 'kb-pit-d card' });
    let cur = null;
    const list = h('div', { class: 'kb-pit-l' });
    const bs = PITS.map((p, i) => {
      const b = h('button', { type: 'button', onclick: () => show(i) }, h('i', null, String(i + 1)), p.t);
      list.appendChild(b);
      return b;
    });
    function show(i) {
      if (cur) cur.dispose();
      cur = scope.child();
      bs.forEach((b, j) => b.classList.toggle('on', i === j));
      const p = PITS[i], c = CH[p.fix];
      box.textContent = '';
      box.append(...[
        h('h4', null, '坑 ' + (i + 1) + '：' + p.t),
        facts([['场景', p.ex], ['后果', p.bad]]),
        p.num === 'none' ? h('div', { class: 'kb-pit-n' },
          h('div', { class: 'small muted' }, '团队口径 · CodeGraph MVP 试点里的一次实测：查一个不存在的符号'),
          bars(cur, { max: 63, items: [
            { label: '模糊相似查询', value: 63, display: '硬返回 63 个「长得像」的', tone: 'bad' },
            { label: '精确搜索（rg）', value: 0, display: '0 命中，用时 0.2 秒', tone: 'good' },
          ] })) : null,
        p.num === 'link' ? h('div', { class: 'kb-pit-n' },
          h('div', { class: 'small muted' }, '做过的一轮需求影响面评测（按需求单统计）'),
          bars(cur, { max: 58, items: [
            { label: '评测总数', value: 58, display: '58 项', tone: 'gray' },
            { label: '其中无法验证', value: 33, display: '33 项', tone: 'bad' },
          ] }),
          h('div', { class: 'small', style: { marginTop: '6px', color: 'var(--text-2)' } }, '根因不是算法弱，是需求单上没绑 MR（代码合并请求）、缺 PRD（需求文档）。')) : null,
        h('div', { class: 'kb-pit-f tone-' + c.tone }, h('b', null, '分层之后谁来接：' + c.icon + ' ' + c.name), h('span', null, p.how)),
      ].filter(Boolean));
      if (cur && box.animate) box.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 260 });
    }
    show(0);
    return h('div', { class: 'kb-pits' }, list, box);
  }

  /* ============ 07 动手试试：回流闭环 ============ */
  function flowBack(scope) {
    const ROWS = [
      { id: 'TC-01', sym: '期望被拒绝，实际返回成功', cause: '产品缺陷', act: '带证据提给研发' },
      { id: 'TC-02', sym: '断言里的错误码和实际对不上', cause: '知识过期', kb: 1,
        diff: '<span class="c"># 业务规则/手动运行任务.md</span>\n<span class="del">- 已下线任务：拒绝，错误码 TASK_OFFLINE</span>\n<span class="add">+ 已下线任务：拒绝，错误码 TASK_STATUS_INVALID</span>',
        reg: '手动运行被拒绝时，返回什么错误码？' },
      { id: 'TC-03', sym: '请求超时，环境连不上', cause: '环境问题', act: '环境恢复后重跑' },
      { id: 'TC-04', sym: '查不到「次数上限」，被标了 blocked', cause: '知识缺失', kb: 1,
        diff: '<span class="c"># 业务规则/手动运行任务.md</span>\n<span class="add">+ ## 次数上限</span>\n<span class="add">+ 同一任务每天最多手动运行 N 次，超出后拒绝并提示</span>',
        reg: '手动运行有没有次数上限？超了会怎样？' },
      { id: 'TC-05', sym: '两篇文档对同一条规则写得不一样', cause: '知识错误', kb: 1,
        diff: '<span class="c"># 业务规则/补数据.md</span>\n<span class="del">- 已下线任务可以补数据</span>\n<span class="add">+ 已下线任务不能补数据</span>\n<span class="c"># 旧说法标「已过期」，保留不删</span>',
        reg: '已下线的任务能不能补数据？' },
      { id: 'TC-06', sym: '脚本里的参数拼错了', cause: '测试缺陷', act: '回给测试 Agent 修脚本' },
    ];
    const body = h('tbody');
    const tbl = h('table', { class: 'tbl kb-tbl' }, h('thead', null, h('tr', null, ['用例', '失败现象', '归因', '处理进度'].map((c) => h('th', null, c)))), body);
    const msg = h('div', { class: 'kb-verdict' });
    const diffBox = h('div', { class: 'kb-diff' });
    const regList = h('ol', { class: 'kb-reg' });
    const regN = h('b', null, '0');
    let run = null, phase = 0;
    const paint = () => {
      body.textContent = '';
      ROWS.forEach((r) => {
        r.cEl = h('td', null, r.shown ? h('span', { class: 'kb-cause' + (r.kb ? ' kb' : '') }, r.cause) : h('span', { class: 'muted' }, '未归因'));
        r.nEl = h('td', { class: 'small' }, r.note || '');
        r.tr = h('tr', { class: r.cls || '' }, h('td', { class: 'mono' }, r.id), h('td', null, r.sym), r.cEl, r.nEl);
        body.appendChild(r.tr);
      });
    };
    const setNote = (r, t) => { r.note = t; r.nEl.textContent = t; r.nEl.classList.remove('pop'); void r.nEl.offsetWidth; r.nEl.classList.add('pop'); };
    const bs = [
      btn('① 给每条失败标原因', { kind: 'primary', sm: true, onClick: () => step(1) }),
      btn('② 改 Git 里的文档', { sm: true, onClick: () => step(2) }),
      btn('③ 加进检索回归集', { sm: true, onClick: () => step(3) }),
      btn('④ 重新生成', { sm: true, onClick: () => step(4) }),
    ];
    const b0 = btn('↺ 重来', { sm: true, onClick: () => step(0) });
    const sync = () => bs.forEach((b, k) => { b.disabled = phase !== k; });
    const kbRows = () => ROWS.filter((r) => r.kb);
    async function step(n) {
      if (run) run.dispose();
      const sc = run = scope.child();
      if (n === 0) {
        ROWS.forEach((r) => { r.shown = false; r.cls = ''; r.note = ''; });
        phase = 0; paint(); sync();
        diffBox.textContent = ''; diffBox.appendChild(h('div', { class: 'small muted' }, '第 ② 步会在这里看到文档的改动。'));
        regList.textContent = ''; regN.textContent = '0';
        msg.className = 'kb-verdict';
        msg.textContent = '一轮跑完，挂了 6 条（演示数据）。它们长得都像「失败」，但原因完全不同。点 ① 开始。';
      } else if (n === 1) {
        phase = 1; sync();
        for (const r of ROWS) {
          r.tr.classList.add('scan');
          await sc.sleep(230);
          r.shown = true; r.cls = r.kb ? 'hit' : 'pass';
          r.tr.className = r.cls;
          r.cEl.textContent = '';
          r.cEl.appendChild(h('span', { class: 'pop kb-cause' + (r.kb ? ' kb' : '') }, r.cause));
          if (!r.kb) setNote(r, r.act);
        }
        msg.className = 'kb-verdict warn';
        msg.innerHTML = '<b>6 条里有 3 条是知识的问题：</b>一条过期、一条缺失、一条两篇文档打架。另外 3 条各走各的路：产品缺陷提给研发，环境问题重跑，脚本问题回给测试 Agent。只有知识类的才走回流。';
      } else if (n === 2) {
        phase = 2; sync();
        for (const r of kbRows()) {
          diffBox.textContent = '';
          diffBox.appendChild(code({ html: r.diff }));
          if (diffBox.firstChild.animate) diffBox.firstChild.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 300 });
          setNote(r, '这条 case 的负责人改了文档，提了 MR');
          await sc.sleep(1300);
        }
        msg.className = 'kb-verdict';
        msg.innerHTML = '<b>谁的 case，谁改。</b>没有专职的「知识库管理员」。改动走 Git 的评审流程，有版本、能回滚。两篇打架的那条：按权威顺序定谁对，旧说法标过期，不直接删。';
      } else if (n === 3) {
        phase = 3; sync();
        let k = 0;
        for (const r of kbRows()) {
          await sc.sleep(520);
          k += 1; regN.textContent = String(k);
          regList.appendChild(h('li', { class: 'pop' }, r.reg));
          setNote(r, '已加进检索回归集');
        }
        msg.className = 'kb-verdict';
        msg.innerHTML = '<b>每修一条知识，就多一道回归题。</b>题目就是当时没答上来的那个问题，标准答案是「必须查到修订后的那篇文档」。';
      } else {
        phase = 4; sync();
        for (const r of kbRows()) {
          await sc.sleep(520);
          r.cls = 'fixed'; r.tr.className = 'fixed';
          setNote(r, '重新生成：查到修订内容 ✓');
        }
        msg.className = 'kb-verdict good';
        msg.innerHTML = '<b>闭环了。</b>同样的问题再问一遍，这次查得到。以后谁改文档把这条改坏了，回归集会第一时间红。';
      }
    }
    const st = stage({ bar: [bs, h('span', { class: 'grow' }), b0], body: h('div', { class: 'kb-xs' }, tbl), foot: msg });
    step(0);
    return h('div', { class: 'grid c2 kb-flow' }, st.el,
      h('div', { class: 'col' },
        h('div', { class: 'card' }, h('h4', null, 'Git 里的改动 ', demo('示意')), diffBox),
        h('div', { class: 'card' }, h('h4', null, '检索回归集：', regN, ' 道题'), regList,
          h('p', { class: 'small muted' }, '回归集是一批固定的问题。每次改了知识库都重新问一遍，确认该查到的还查得到。'))));
  }

  /* ============ 09 排查三问 ============ */
  function triage() {
    const QS = [
      { q: '该用的那条知识，库里有吗？', no: ['知识缺失 / 过期', '库里根本没有，或者是旧的。走回流：谁的 case 谁补文档，再加一道回归题。'] },
      { q: '库里有。那这次查回来的结果里，有它吗？', no: ['没召回到', '常见原因：分流走错了通道；这一页没被任何索引指到（孤立页）；链接断了；术语和别称对不上；过滤条件筛错了；被一堆噪声淹没。'] },
      { q: '查回来了。那模型写用例时，用了它吗？', no: ['召回了但没用', '在提示词里加硬约束，把关键规则整理成结构化表格，生成后做引用回查：没标来源的结论打回重写。'] },
    ];
    const END = ['不是知识库的问题', '知识在，也查到了，也用了。去看生成和执行环节：是脚本写错了，还是产品真的有 bug。'];
    const box = h('div', { class: 'kb-tri' });
    let ans = [];
    function paint() {
      box.textContent = '';
      let stop = false;
      QS.forEach((x, i) => {
        if (stop || i > ans.length) return;
        const a = ans[i];
        box.appendChild(h('div', { class: 'kb-tri-q fade-in' }, h('i', null, '问 ' + (i + 1)), h('b', null, x.q),
          h('span', { class: 'row' },
            btn('有 / 是', { sm: true, class: a === true ? 'on' : '', onClick: () => { ans = ans.slice(0, i); ans[i] = true; paint(); } }),
            btn('没有 / 不是', { sm: true, class: a === false ? 'on' : '', onClick: () => { ans = ans.slice(0, i); ans[i] = false; paint(); } }))));
        if (a === false) { stop = true; box.appendChild(h('div', { class: 'kb-tri-r warn fade-in' }, h('b', null, '定位：' + x.no[0]), x.no[1])); }
      });
      if (!stop && ans.length === QS.length) box.appendChild(h('div', { class: 'kb-tri-r good fade-in' }, h('b', null, '定位：' + END[0]), END[1]));
      if (ans.length) box.appendChild(h('div', null, btn('↺ 重新排查', { sm: true, onClick: () => { ans = []; paint(); } })));
    }
    paint();
    return box;
  }

  /* ============ 页面 ============ */
  Viz.register({
    id: 'knowledge', group: 'ai', icon: '🧠',
    title: 'AI 测试的知识库：三层知识、三条召回通道',
    short: '知识库总览',
    tags: ['知识工程', '分层召回', '回流闭环'],
    lead: '让 AI 写测试用例，最怕它<b>编参数、猜业务规则</b>。知识库管的就是这件事。做法是先分清问的是哪类问题，再去对的地方查：业务规则读文档，代码关系查图，真实取值当场查。',
    resume: '主导测试助手能力落地，建设 5 个核心 Skill，覆盖数据构造，任务构造，用例生成，用例转自动化，线上问题自动回流自动化等。<span class="muted">（知识库是这几个 Skill 共用的地基，简历里没有单独写一行。）</span>',
    css: `
.m-knowledge .kb-demo { font-size: 11.5px; font-weight: 500; color: var(--text-3); border: 1px dashed var(--border-strong); border-radius: 999px; padding: 0 8px; white-space: nowrap; }
.m-knowledge .kb-xs { overflow-x: auto; }
.m-knowledge .kb-tcard { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 6px 10px; }
.m-knowledge .kb-tcard .tbl { min-width: 560px; }
.m-knowledge .kb-tcard .tbl td:first-child { white-space: nowrap; font-weight: 600; }
.m-knowledge .kb-kv { margin: 12px 0 0; }
.m-knowledge .kb-kv dt { font-weight: 600; }
.m-knowledge .kb-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-knowledge .kb-verdict.good { border-left-color: var(--good); }
.m-knowledge .kb-verdict.bad { border-left-color: var(--bad); }
.m-knowledge .kb-verdict.warn { border-left-color: var(--warn); }
.m-knowledge .kb-cmp { align-items: start; }
.m-knowledge .kb-cap { font-size: 12.5px; color: var(--text-2); margin-bottom: 8px; display: flex; gap: 6px; flex-wrap: wrap; }
.m-knowledge .kb-cap b { color: var(--text); }
.m-knowledge .kb-script { display: grid; gap: 6px; }
.m-knowledge .kb-line { padding: 7px 10px 8px; border-radius: var(--radius-sm); border: 1px solid color-mix(in srgb, var(--tone) 30%, var(--border)); border-left: 3px solid var(--tone); background: color-mix(in srgb, var(--tone) 6%, var(--surface)); }
.m-knowledge .kb-line code { display: block; background: none; border: 0; padding: 0; white-space: pre-wrap; word-break: break-word; font-size: 12.5px; color: var(--text); }
.m-knowledge .kb-src { margin-top: 3px; font-size: 12.5px; color: var(--text-2); line-height: 1.5; }
.m-knowledge .kb-src b { color: color-mix(in srgb, var(--tone) 70%, var(--text)); margin-right: 6px; white-space: nowrap; }
.m-knowledge .kb-count { display: flex; gap: 16px; flex-wrap: wrap; font-size: 13px; color: var(--text-2); margin-top: 10px; }
.m-knowledge .kb-count b { font-family: var(--mono); font-size: 15px; color: var(--text); }
.m-knowledge .kb-count .bad, .m-knowledge .kb-count .bad b { color: color-mix(in srgb, var(--bad) 74%, var(--text)); }
.m-knowledge .kb-term { font-family: var(--mono); font-size: 12.5px; line-height: 1.7; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px 12px; min-height: 228px; }
.m-knowledge .kb-term div { color: var(--text-2); }
.m-knowledge .kb-term .hint { color: var(--text-3); font-family: var(--sans); }
.m-knowledge .kb-term .ok { color: color-mix(in srgb, var(--good) 78%, var(--text)); font-weight: 600; }
.m-knowledge .kb-term .bad { color: color-mix(in srgb, var(--bad) 74%, var(--text)); font-weight: 600; }
.m-knowledge .kb-term .warn { color: color-mix(in srgb, var(--serious) 78%, var(--text)); font-weight: 600; }
.m-knowledge .kb-dots { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.m-knowledge .kb-dots i { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-size: 11px; font-family: var(--mono); font-weight: 700; background: var(--surface-3); color: var(--text-2); border: 1px solid var(--border); }
.m-knowledge .kb-dots i.cur { border-color: var(--accent); color: var(--text); background: var(--surface); }
.m-knowledge .kb-dots i.ok { background: color-mix(in srgb, var(--good) 22%, var(--surface)); border-color: var(--good); color: var(--text); }
.m-knowledge .kb-dots i.no { background: color-mix(in srgb, var(--bad) 18%, var(--surface)); border-color: var(--bad); color: var(--text); }
.m-knowledge .kb-q { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface-2); padding: 12px 14px; }
.m-knowledge .kb-q small { display: block; color: var(--text-3); font-size: 12px; }
.m-knowledge .kb-q b { font-size: 16px; line-height: 1.5; }
.m-knowledge .kb-chs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
.m-knowledge .kb-ch { appearance: none; font-family: inherit; text-align: left; cursor: pointer; padding: 9px 11px; border-radius: 11px; border: 1.5px solid color-mix(in srgb, var(--tone) 40%, var(--border)); background: color-mix(in srgb, var(--tone) 7%, var(--surface)); color: var(--text); transition: transform 0.12s, border-color 0.15s, background 0.15s, box-shadow 0.15s; }
.m-knowledge .kb-ch:hover { border-color: var(--tone); }
.m-knowledge .kb-ch:active { transform: translateY(1px); }
.m-knowledge .kb-ch b { display: block; font-size: 13.5px; }
.m-knowledge .kb-ch span { display: block; font-size: 12px; color: var(--text-2); line-height: 1.4; margin-top: 1px; }
.m-knowledge .kb-ch.right { border-color: var(--good); background: color-mix(in srgb, var(--good) 12%, var(--surface)); }
.m-knowledge .kb-ch.wrong { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 10%, var(--surface)); }
.m-knowledge .kb-ch.peek { box-shadow: 0 0 0 3px color-mix(in srgb, var(--text-3) 30%, transparent); }
.m-knowledge .kb-out { margin-top: 10px; min-height: 76px; padding: 11px 13px; border-radius: var(--radius-sm); border: 1px dashed var(--border-strong); font-size: 14px; color: var(--text-2); }
.m-knowledge .kb-out b { color: var(--text); }
.m-knowledge .kb-out.good { border-style: solid; border-color: color-mix(in srgb, var(--good) 60%, var(--border)); background: color-mix(in srgb, var(--good) 7%, var(--surface)); }
.m-knowledge .kb-out.bad { border-style: solid; border-color: color-mix(in srgb, var(--bad) 55%, var(--border)); background: color-mix(in srgb, var(--bad) 6%, var(--surface)); }
.m-knowledge .kb-lanes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
.m-knowledge .kb-lane { border: 1px solid color-mix(in srgb, var(--tone) 35%, var(--border)); border-radius: var(--radius-sm); padding: 8px 10px; min-height: 66px; background: color-mix(in srgb, var(--tone) 5%, var(--surface)); display: flex; flex-wrap: wrap; gap: 6px; align-content: flex-start; }
.m-knowledge .kb-lane h5 { margin: 0; font-size: 12.5px; width: 100%; }
.m-knowledge .kb-pill { font-size: 12px; font-weight: 600; padding: 1px 9px; border-radius: 999px; border: 1px solid var(--border-strong); background: var(--surface); animation: pop 0.35s var(--ease); }
.m-knowledge .kb-pill.ok { border-color: var(--good); }
.m-knowledge .kb-pill.no { border-color: var(--bad); color: color-mix(in srgb, var(--bad) 74%, var(--text)); }
.m-knowledge .kb-pits { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 14px; align-items: start; }
.m-knowledge .kb-pit-l { display: grid; gap: 6px; }
.m-knowledge .kb-pit-l button { appearance: none; font-family: inherit; font-size: 13.5px; font-weight: 600; text-align: left; cursor: pointer; display: flex; align-items: center; gap: 9px; padding: 8px 11px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text-2); transition: all 0.15s; }
.m-knowledge .kb-pit-l button i { font-style: normal; flex: none; width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; font-size: 11px; font-family: var(--mono); background: var(--surface-3); color: var(--text-2); }
.m-knowledge .kb-pit-l button:hover { border-color: var(--border-strong); color: var(--text); }
.m-knowledge .kb-pit-l button.on { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 7%, var(--surface)); color: var(--text); }
.m-knowledge .kb-pit-l button.on i { background: var(--bad); color: var(--surface); }
.m-knowledge .kb-pit-d { min-height: 250px; }
.m-knowledge .kb-pit-d h4 { margin-bottom: 0; }
.m-knowledge .kb-pit-n { margin-top: 12px; padding: 10px 12px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); display: grid; gap: 8px; }
.m-knowledge .kb-pit-f { margin-top: 12px; padding: 9px 12px; border-radius: var(--radius-sm); font-size: 13.5px; background: color-mix(in srgb, var(--tone) 9%, var(--surface)); border: 1px solid color-mix(in srgb, var(--tone) 38%, var(--border)); color: var(--text-2); }
.m-knowledge .kb-pit-f b { display: block; color: var(--text); }
.m-knowledge .kb-flow { align-items: start; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); }
.m-knowledge .kb-tbl { min-width: 520px; }
.m-knowledge .kb-tbl td { padding: 7px 10px; transition: background 0.25s, opacity 0.25s; }
.m-knowledge .kb-tbl tr.scan td { background: color-mix(in srgb, var(--c-blue) 14%, transparent); }
.m-knowledge .kb-tbl tr.pass td { opacity: 0.5; }
.m-knowledge .kb-tbl tr.hit td { background: color-mix(in srgb, var(--c-violet) 9%, transparent); }
.m-knowledge .kb-tbl tr.fixed td { background: color-mix(in srgb, var(--good) 10%, transparent); }
.m-knowledge .kb-cause { display: inline-block; font-size: 12px; font-weight: 650; padding: 0 8px; border-radius: 6px; border: 1px solid var(--border-strong); color: var(--text-2); white-space: nowrap; }
.m-knowledge .kb-cause.kb { border-color: var(--c-violet); color: color-mix(in srgb, var(--c-violet) 75%, var(--text)); background: color-mix(in srgb, var(--c-violet) 9%, var(--surface)); }
.m-knowledge .kb-diff .codeblock { white-space: pre-wrap; }
.m-knowledge .kb-reg { margin: 6px 0 8px; padding-left: 1.3em; font-size: 13.5px; min-height: 24px; }
.m-knowledge .kb-tri { display: grid; gap: 10px; }
.m-knowledge .kb-tri-q { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); }
.m-knowledge .kb-tri-q i { font-style: normal; font-size: 11.5px; font-family: var(--mono); color: var(--text-3); border: 1px solid var(--border); border-radius: 6px; padding: 0 6px; }
.m-knowledge .kb-tri-q b { flex: 1; min-width: 200px; }
.m-knowledge .kb-tri-r { padding: 10px 12px; border-radius: var(--radius-sm); font-size: 14px; color: var(--text-2); margin-left: 18px; }
.m-knowledge .kb-tri-r b { display: block; color: var(--text); }
.m-knowledge .kb-tri-r.warn { background: color-mix(in srgb, var(--warn) 12%, var(--surface)); border: 1px solid color-mix(in srgb, var(--warn) 55%, var(--border)); }
.m-knowledge .kb-tri-r.good { background: color-mix(in srgb, var(--good) 9%, var(--surface)); border: 1px solid color-mix(in srgb, var(--good) 50%, var(--border)); }
.m-knowledge .kb-nw { white-space: nowrap; }
.m-knowledge .dg .eg .el-bg { opacity: 1; }
.m-knowledge .dg .eg.is-off .el { fill: var(--text-3); opacity: 0.48; }
:root[data-theme="dark"] .m-knowledge .dg .is-dim { opacity: 0.58; }
:root[data-theme="dark"] .m-knowledge .dg .nd .sb { fill: var(--text-2); }
:root[data-theme="dark"] .m-knowledge .dg .bdg rect { fill: color-mix(in srgb, var(--tone, var(--text)) 72%, var(--bg)); }
:root[data-theme="dark"] .m-knowledge .kb-pit-l button.on i { background: color-mix(in srgb, var(--bad) 78%, var(--bg)); color: var(--text); }
:root[data-theme="dark"] .m-knowledge .codeblock .n { color: color-mix(in srgb, var(--c-orange) 76%, var(--text)); }
@media (max-width: 820px) {
  .m-knowledge .kb-chs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .m-knowledge .kb-lanes, .m-knowledge .kb-pits, .m-knowledge .kb-flow { grid-template-columns: 1fr; }
  .m-knowledge .kb-tri-r { margin-left: 0; }
}
@media (max-width: 720px) {
  .m-knowledge .kb-xs::before { content: "← 左右滑动看全表 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 4px; }
  .m-knowledge .codeblock { white-space: pre-wrap; word-break: break-word; }
  .m-knowledge .bar-row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .m-knowledge .bar-row .bl { text-align: left; font-weight: 600; }
  .m-knowledge .bar-row .bt { height: auto; flex-wrap: wrap; gap: 4px 8px; }
  .m-knowledge .bar-row .bf { flex: none; max-width: calc(100% - 84px); }
  .m-knowledge .bar-row .bn { flex-basis: 100%; white-space: normal; line-height: 1.4; }
}
@media (max-width: 540px) {
  .m-knowledge .pager { grid-template-columns: 1fr; }
}
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：新同事第一天上班', '新同事很聪明，但对公司一无所知。你让他干活，他会遇到三种问题，去三个不同的地方找答案：<br>① 「报销的规矩是什么」→ 翻<b>员工手册</b>，而且要把那一章从头读完，不能只看半句；<br>② 「这件事改了会牵连谁」→ 看<b>组织架构图</b>，顺着连线找；<br>③ 「3 号会议室现在空着吗」→ <b>走过去看一眼</b>。手册上就算写过，也是印手册那天的事。<br>要是把手册、架构图、会议室预订表全撕成纸条扔进一个箱子，每次摸几张「看着最像」的出来，他照着干，迟早出事。<br>这里：新同事 = 大模型，员工手册 = LLM-Wiki，组织架构图 = CodeGraph，走过去看一眼 = 现查数据库和接口，那个装纸条的箱子 = 一个向量库打天下。'),
          metrics([
            { v: '3', u: '层', l: '知识按类型分层', n: '业务知识 / 代码关系 / 真实取值，存法和查法都不同', tone: 'violet' },
            { v: '≈ 3', u: '篇', l: '一个需求 ID 指向的文档数', n: '整篇读进上下文：占得多，但一定相关', tone: 'blue' },
            { v: '63 → 0', l: '查一个不存在的符号', n: '团队口径 · CodeGraph MVP 试点：模糊查询硬返回 63 个相似符号，精确搜索 0 命中', tone: 'orange' },
            { v: '约 70', u: '%', l: '用例采纳率（整体）', n: 'AI 生成的用例评审后保留的比例；知识库服务的下游指标，不是它单独的功劳', tone: 'aqua' },
          ]),
          callout('info', '先把分工说清楚', '通用的用例生成底座和知识库基础设施由横向团队提供。数据平台这一侧的<b>业务 Wiki、代码关系图、真实参数查询</b>，以及怎么分流、怎么回流，是本域自己做的。8 月上线，用在测试方案生成、用例转自动化和业务逻辑理解上。')),

        section('动手试试：同一条用例，有没有知识库差多少', { hint: '切换三种情况，各点一次「执行」' },
          h('p', { html: '「知识库」听起来很虚。直接看结果：让 AI 给「手动运行任务」写一条接口用例，三种情况下它写出来的东西完全不一样。' }),
          genCompare(scope),
          callout('info', '这不是想象出来的问题', 'AI 闭环试点需求里，AI 首跑之后被返工的脚本有 <b>121 条</b>，其中<b>取值和传参类占 34 条</b>：ID 不对、参数名不对、枚举值不对。这一类问题，靠的就是「不让它猜」。')),

        section('三层知识：存的地方不一样，查法也不一样', { hint: '点标签切换，每个都是会动的' },
          h('p', { html: 'Agent 需要的知识分三类。分开放的原因很简单：它们对「准」的要求不一样。业务规则要<b>完整</b>，代码关系要<b>连得上</b>，真实取值要<b>是此刻的</b>。' }),
          tabs(scope, [
            { label: '📘 业务知识 → LLM-Wiki', render: layerWiki },
            { label: '🕸️ 代码关系 → CodeGraph', render: layerGraph },
            { label: '🔌 真实取值 → 现查', render: layerLive },
          ])),

        section('核心动画：一个问题进来，怎么分流，又怎么回流', { hint: '点「下一步」，或直接点上面的步骤' },
          h('p', { html: '下面用一个示意需求把整条链路走一遍：从「没有知识库会怎样」开始，到三类问题各走各的路，再到失败之后知识怎么被修好。' }),
          mainAnimation(scope)),

        section('动手试试：问题分拣台', { hint: '6 道题，你来决定每个问题去哪查' },
          h('p', { html: '现在换你当「分流器」。每道题四个选项：三条正经通道，外加一个偷懒选项「全塞进一个向量库」。答完可以再点其它选项，看看走错路会发生什么。' }),
          sortDesk()),

        section('为什么不能「一个向量库打天下」', { hint: '最早就是这么做的，踩了六个坑' },
          h('p', { html: '向量库的做法是：把所有资料切成小块，每块算成一串数字（向量），提问时找「数字上最接近」的几块。这就是常说的传统 RAG。最初的知识库就是这么建的，后来发现在测试场景里召回不准。点左边逐个看。' }),
          pitExplorer(scope)),

        section('动手试试：一条失败，怎么变成一条知识', { hint: '按 ① ② ③ ④ 的顺序点' },
          h('p', { html: '知识库不是建完就完的，它靠<b>失败</b>来长大。关键是把「回流」和「失败归因」绑在一起：每条失败都要标原因，原因指向知识的，就必须改知识。' }),
          flowBack(scope),
          h('h4', { style: { margin: '20px 0 8px' } }, '失败归因只是其中一条路：知识一共从四个口子流回来'),
          xs(table(['回流通道', '什么时候触发', '怎么做'], [
            ['变更驱动', '有人改了某个模块', '同一轮里评估要不要更新对应知识，<b>7 天内复核</b>'],
            ['操作经验', '操作中发现了文档没写的东西', '同一轮补进<b>原来那一条</b>，不新建重复页面'],
            ['需求准出', '一个需求测完、准备上线', '需求单上绑齐需求文档、技术方案、MR、测试方案和报告；AI 起草文档改动，提 MR，<b>人审后入库</b>'],
            ['失败归因', '用例因为知识错 / 缺而失败', '<b>谁的 case 谁修</b>，并加一道检索回归题'],
          ]))),

        section('怎么保证 AI「必查」，而不是想起来才查',
          h('p', { html: '有了知识库，AI 也可能懒得查，直接凭印象写。所以「查」不能靠自觉，要写成硬规则。' }),
          cards([
            { icon: '📌', title: '规则写死在 Skill 里', html: 'Skill 是给 Agent 的操作手册。里面写死一句：<b>业务知识库是唯一事实依据，不能猜</b>。', tone: 'violet' },
            { icon: '🔍', title: '生成前强制查接口 spec', html: '写任何一个请求之前，先把这个接口的说明查出来。参数名、枚举、必填项都以它为准。', tone: 'orange' },
            { icon: '⛔', title: '查不到就标 blocked', html: '知识缺失时<b>显式标 blocked</b>，交给人。不允许硬编一个凑数。', tone: 'red' },
            { icon: '🧾', title: '生成后引用回查', html: '写出来的每条事实都要指得回来源。没有来源的结论，打回重写。', tone: 'aqua' },
          ], 4),
          h('div', { style: { marginTop: '12px' } }, code({ html: '<span class="c"># 用例生成 Skill 里的硬规则（示意，意思对，原文不是这几句）</span>\n<span class="n">1.</span> 业务知识库是<span class="hl">唯一事实依据</span>。知识库里没有的，不许凭常识补。\n<span class="n">2.</span> 写任何请求之前，<span class="hl">先查这个接口的 spec</span>；参数名、枚举、必填项以 spec 为准。\n<span class="n">3.</span> 查不到 → 这条用例标 <span class="k">blocked</span>，写明缺的是什么，交给人。\n<span class="n">4.</span> 每个参数、每条断言都标出来源：哪篇文档 / 哪条调用边 / 哪次查询。' })),
          callout('idea', '冷启动先建什么', '知识库不可能一天建全。最先建的是<b>接口契约</b>和<b>高频业务场景</b>这两块，因为这两块最容易让模型编参数。')),

        section('怎么知道知识库有没有用', { hint: '四层指标 + 排查三问 + 一个还没跑完的实验' },
          tabs(scope, [
            {
              label: '四层指标', render(el) {
                el.append(
                  h('p', { html: '「感觉变准了」不算数。从里到外分四层量，每层回答一个问题。' }),
                  xs(table(['层', '回答什么问题', '看什么', '现在的数'], [
                    ['召回层', '该查到的查到没有', '在一批标准答案上算命中率；噪声占多少；不存在的东西能不能老实说「没有」', '团队口径 · CodeGraph MVP：锚点召回 <span class="kb-nw"><b>90 / 90</b></span>，负例 <span class="kb-nw"><b>3 / 3</b></span>，单仓 P95 <span class="kb-nw"><b>9.9 秒</b></span>'],
                    ['引用层', '写出来的东西有没有出处', '生成内容里「没有来源的事实」占多少，对照目录自动校验', '<span class="muted">暂无数据</span>'],
                    ['任务层', '只靠知识库能不能把活干完', '不给额外上下文，Agent 能否跑通；带知识和不带知识，采纳率差多少', '<span class="muted">还没有干净的数</span>'],
                    ['健康层', '知识库自己烂没烂', '断掉的链接、逾期没复核的条目、没人指向的孤立页', '2026-11-02 体检：断链 <b>0</b>，逾期 <b>49</b>，孤立页 <b>11</b>，重复 ID <b>5</b>'],
                  ])),
                  h('p', { class: 'small muted', style: { marginTop: '8px' } }, 'P95 的意思：100 次查询里，95 次都能在这个时间内返回。'));
              },
            },
            {
              label: '排查三问（可以点）', render(el) {
                el.append(
                  h('p', { html: '用例因为「知识不对」挂了，到底是哪一环的问题？固定问三个问题，从前往后排。自己点点看。' }),
                  triage());
              },
            },
            {
              label: 'A/B 实验（规划中）', render(el) {
                el.append(
                  callout('warn', '先说实话：现在还没有数', '「分层方案比传统 RAG 好多少」「知识库单独贡献了多少」，目前是定性结论，没有干净的对比数据。现在能确定的只有整体水位：用例采纳率整体约 70%，需求渗透率 100%。下面是准备怎么证明，不是已经证明了什么。'),
                  cards([
                    { icon: '🧪', title: '三组对照，只换召回方式', html: '同一批题、同一个模型、同一份测试方案。A 组：传统 RAG（统一切块 + 取最像的几段）；B 组：市面通用方案（切块 + 召回 + 重排）；C 组：分层方案。', tone: 'blue' },
                    { icon: '🗂️', title: '题目分三桶', html: '事实型、关系型、业务逻辑型分开看。三类问题三条通道各有优势，混在一起算平均会被抹平。', tone: 'violet' },
                    { icon: '📏', title: '四层指标一起报', html: '召回层（标准片段在不在结果里）、生成层（人审改动率）、执行层（一次可用率、最终可执行率）、<b>成本层</b>（token 占用、单条耗时）。', tone: 'aqua' },
                    { icon: '🏁', title: '怎么算赢', html: '分层方案在关系型和事实型两桶上明显优于纯 RAG，业务逻辑型不变差，才算赢。样本先做 50–100 条，不够显著就只报方向。', tone: 'orange' },
                  ], 2),
                  h('p', { class: 'small muted', style: { marginTop: '10px' } }, '成本必须一起报：分层方案是用上下文换相关性，不能只晒好看的那一半。'));
              },
            },
          ])),

        section('踩过的坑，和接下来要补的',
          beforeAfter({
            beforeTag: '最初', afterTag: '现在',
            before: { title: '一个向量库', html: '<ul><li>所有资料切块、算向量，按相似度取前几段</li><li>看执行轨迹发现：召回了<b>大量无关文档</b>，既撑爆上下文，又把模型带偏</li><li>查不存在的东西也能返回一堆（63 个）</li></ul>' },
            after: { title: '三层知识，三条通道', html: '<ul><li>业务知识整篇读，一个需求 ID ≈ 3 篇</li><li>代码关系沿着图找</li><li>真实取值现查，查不到就是没有（0 命中）</li><li>回流和失败归因绑在一起</li></ul>' },
          }),
          h('div', { style: { height: '12px' } }),
          beforeAfter({
            beforeTag: '现在的短板', afterTag: '下一步',
            before: { title: '保鲜靠人自觉', html: '<ul><li>规定每 30 天例行复核一次</li><li>2026-11-02 体检脚本实测：逾期没维护的 <b>49 条</b>，孤立页 <b>11 个</b>，重复 ID <b>5 个</b></li><li>两篇文档打架时，目前还是人工看</li></ul>' },
            after: { title: '事件触发 + 写入时检查', html: '<ul><li>MR 合入、版本发布时<b>自动开一个待复核任务</b>，不等人想起来</li><li>新知识写入时自动查相似条目：是覆盖还是新增，冲突的进人工评审队列</li><li>会话里验证过的接口画像、场景关系，由 MR 门禁自动回写</li></ul>' },
          }),
          callout('pit', '为什么主动晒 49 / 11 / 5', '断链是 0，因为有单元测试守着。另外三个数不好看，但它们恰好证明了一件事：<b>靠人自觉来保鲜，撑不住</b>。这比说一句「我们有定期维护机制」可信得多。')),

        section('考考你',
          quiz({ q: 'Agent 要给「手动运行」写用例，需要知道测试环境里现在有哪些能用的任务 ID。该去哪拿？', opts: [
            { t: '去业务文档里找一个示例 ID', why: '文档里的 ID 是写文档那天的。任务可能早就被删了，请求一发就报「不存在」。' },
            { t: '用只读工具直接查数据库或接口', ok: true, why: '会变的事实不存副本，现查。查到什么就是什么，查不到就是没有。' },
            { t: '去向量库里搜「任务 ID」，取最像的几条', why: '会召回几段提到 ID 的旧文字。向量检索永远凑得出结果，但它不知道哪个 ID 现在还活着。' },
          ] }),
          quiz({ q: '一条用例失败了，归因结论是「文档里的规则过期了」。接下来应该怎样？', opts: [
            { t: '记下来，等知识库管理员下个月统一更新', why: '没有专职管理员，也不等。回流和失败归因是绑在一起的。' },
            { t: '这条 case 的负责人去 Git 改对应的文档，并把这条 case 加进检索回归集', ok: true, why: '谁的 case 谁改。加进回归集是为了保证：下次再问同样的问题，必须能查到修订后的内容。' },
            { t: '在提示词里加一句「请注意规则可能已更新」', why: '知识本身还是错的。下一个需求、下一个人照样会踩。' },
          ] }),
          quiz({ q: '知识库里查不到某条业务规则，Agent 应该怎么办？', opts: [
            { t: '按常识补一个最可能的规则，先把用例写出来', why: '这就是「猜业务规则」。猜错了用例会验错东西，比没有用例更危险。' },
            { t: '把这条用例标 blocked，写明缺什么，交给人', ok: true, why: '查不到就不写。blocked 会触发一次回流：人确认规则、补进文档、加回归题。' },
            { t: '放宽相似度，多召回一些内容再看', why: '知识不在库里，召回再多也只是更多噪声，还会把模型带偏。' },
          ] })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「知识库我没有做成一个向量库，而是按知识类型分了 <b>3 层、3 条通道</b>：业务知识用 LLM-Wiki 放在 Git 里，一个需求 ID 大约指向 3 篇文档、整篇读；代码关系查 CodeGraph；真实参数直接查库查接口。回流和失败归因绑在一起，谁的 case 因为知识失败，谁改文档并加一道回归题。Skill 里写死知识库是唯一事实依据，查不到就标 blocked。」'),
          callout('pit', '别踩的坑', '被问「有数据证明比传统 RAG 好吗」，不要编。照实说：目前是定性结论，依据是执行轨迹里看到的无关召回；量化要靠同一批题上的 A/B 对照，方案已经设计好了。再主动补一句体检数据（逾期 49、孤立页 11），说明知道短板在哪。')));
    },
  });
})();
