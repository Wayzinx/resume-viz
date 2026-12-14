/* Agent 评测底座 —— 怎么知道一个 Agent 变好了还是变差了 */
(function () {
  'use strict';
  const { h, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, legend, table, stage, bars, diagram, player, tween, whenVisible } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }
  const scrollX = (el) => h('div', { class: 'eb-x' }, el);
  const pre = (txt) => h('pre', { class: 'codeblock eb-pre' }, txt);
  const team = () => chip('团队口径 · 本人参与评测数据治理与评分落地', 'gray');

  /* ============ 01 阅卷类比 ↔ Agent 评测动画 ============ */
  function analogyStage(scope) {
    let mode = 'class', run = null;
    const svgBox = h('div', { class: 'eb-svg-box' });
    const MAPS = {
      class: {
        nodes: [
          { label: '答法各异的学生', sub: '同一道题每次列式不同', icon: '👨‍🎓', tone: 'blue' },
          { label: '固定题库', sub: '这周下周考同一套卷', icon: '📚', tone: 'orange' },
          { label: '分层阅卷', sub: '计算看式子 · 作文按细则', icon: '✍️', tone: 'violet' },
          { label: '教研组抽查', sub: '校对老师打分准不准', icon: '👩‍🏫', tone: 'green' },
        ],
        edges: ['做卷子', '交卷评阅', '抽检校准'],
        note: '不能逐字照搬标准答案 → 固定题库 + 按题型分层批改 + 抽查校准',
      },
      eval: {
        nodes: [
          { label: '被测 Agent', sub: '每次推理轨迹都不一样', icon: '🤖', tone: 'blue' },
          { label: '43 例评测集', sub: '输入 · 初始环境 · 成功标准', icon: '📋', tone: 'orange' },
          { label: '先硬后软评分', sub: 'AST 语义比对 + 模型裁判', icon: '⚖️', tone: 'violet' },
          { label: '人工复核校准', sub: '机评人评差 ≤ 5pp', icon: '🧑', tone: 'green' },
        ],
        edges: ['独立会话跑', '解析+分层判', '盲审对齐'],
        note: '学生 = Agent ｜ 题库 = 评测集 ｜ 看式子意思 = AST ｜ 细则老师 = 模型裁判 ｜ 教研组 = 人工复核',
      },
    };
    function draw() {
      if (run) run.dispose();
      const sc = run = scope.child();
      const cfg = MAPS[mode];
      svgBox.textContent = '';
      const d = diagram({ w: 920, h: 218 });
      const P = [
        { x: 100, y: 88, w: 158, h: 66 },
        { x: 340, y: 88, w: 158, h: 66 },
        { x: 580, y: 88, w: 158, h: 66 },
        { x: 820, y: 88, w: 158, h: 66 },
      ];
      cfg.nodes.forEach((n, i) => d.node('n' + i, Object.assign({}, P[i], n)));
      d.edge('e0', 'n0', 'n1', { label: cfg.edges[0], labelDy: 16 });
      d.edge('e1', 'n1', 'n2', { label: cfg.edges[1], labelDy: 16 });
      d.edge('e2', 'n2', 'n3', { label: cfg.edges[2], labelDy: 16 });
      d.note('nt', { x: 460, y: 184, text: cfg.note, tone: mode === 'class' ? 'violet' : 'aqua', temp: false });
      svgBox.appendChild(d.svg);
      loop(sc, async () => {
        d.set(['n0', 'n1', 'n2', 'n3'], '');
        for (let i = 0; i < 3; i++) {
          d.set('n' + i, 'active');
          await d.send(sc, 'e' + i, { tone: cfg.nodes[i].tone, dur: 520 });
        }
        d.set('n3', 'good');
        await sc.sleep(1050);
      }, 260);
    }
    const modeSeg = seg({
      options: [{ value: 'class', label: '🏫 阅卷类比' }, { value: 'eval', label: '🤖 对应评测底座' }],
      value: 'class',
      onChange: (v) => { mode = v; draw(); },
    });
    const st = stage({
      bar: [modeSeg, h('span', { class: 'small muted' }, '切一下看类比如何一一对应到工程组件')],
      body: svgBox,
    });
    draw();
    return st.el;
  }

  /* ============ 03 三个问题 + 先锁五样控制板 ============ */
  function threeQStage(scope) {
    const ROWS = [
      { id: 0, q: '① 哪些场景值得投？', m: '线上真实流量回流', ms: '看泛化 · 抓真实长尾', o: '🧭 决定投入方向', tone: 'blue', tip: '线上用户在问什么、哪里答砸了，决定了评测和研发资源往哪投。' },
      { id: 1, q: '② 新方案比旧的好吗？', m: '分场景 Benchmark', ms: '同题同尺 · 新旧对照', o: '⚔️ 证明效果上限', tone: 'violet', tip: '同一批题、同一套评分标准，让新旧模型/策略同台比拼。' },
      { id: 2, q: '③ 发版怎么防回退？', m: '离线固定准出集', ms: '43 例冻结 · 发版必跑', o: '🚧 不达标禁发布', tone: 'orange', tip: '一批锁死的回归准出题，低于达标线直接拦在发布门外。' },
    ];
    const d = diagram({ w: 920, h: 244 });
    let cur = 2, run = null;
    const tipEl = h('div', { class: 'eb-verdict' });
    const pickRow = (i) => { cur = i; paint(); };
    ROWS.forEach((r, i) => {
      const y = 44 + i * 78;
      d.node('q' + i, { x: 138, y, w: 224, h: 52, label: r.q, tone: r.tone, onClick: () => pickRow(i) });
      d.node('m' + i, { x: 472, y, w: 214, h: 52, label: r.m, sub: r.ms, tone: r.tone, onClick: () => pickRow(i) });
      d.node('o' + i, { x: 786, y, w: 196, h: 52, label: r.o, tone: r.tone, onClick: () => pickRow(i) });
      d.edge('ea' + i, 'q' + i, 'm' + i, { label: '对应', labelDy: 14 });
      d.edge('eb' + i, 'm' + i, 'o' + i, { label: '输出', labelDy: 14 });
    });
    function paint() {
      if (run) run.dispose();
      const sc = run = scope.child();
      d.reset();
      ROWS.forEach((r, i) => {
        const on = i === cur;
        d.set(['q' + i, 'm' + i, 'o' + i, 'ea' + i, 'eb' + i], on ? '' : 'dim');
        if (on) d.set(['ea' + i, 'eb' + i], 'active flow');
      });
      const r = ROWS[cur];
      tipEl.className = 'eb-verdict good';
      tipEl.innerHTML = '<b>' + r.q + '</b> → 靠 <b>' + r.m + '</b>：' + r.tip;
      loop(sc, async () => {
        d.set('q' + cur, 'hot');
        await d.send(sc, 'ea' + cur, { tone: r.tone, dur: 460 });
        d.set('m' + cur, 'active');
        await d.send(sc, 'eb' + cur, { tone: r.tone, dur: 460 });
        d.set('o' + cur, 'good');
        await sc.sleep(850);
        d.set(['q' + cur, 'm' + cur, 'o' + cur], '');
      }, 220);
    }

    const LOCKS = [
      { k: '评测集', miss: '换批简单题就能刷出高分，没法横向比' },
      { k: '主指标', miss: '分数出来后容易临时换一个好看的统计口径' },
      { k: 'baseline', miss: '只看绝对分，不知道新方案到底涨了还是跌了' },
      { k: '达标线', miss: '上线前变成扯皮「差不多就行」，门禁失效' },
      { k: '发布形式', miss: '跑完离线报告吃灰，没人按结果拦截或灰度' },
    ];
    const locked = LOCKS.map(() => true);
    const lockRow = h('div', { class: 'row' });
    const lockMsg = h('div', { class: 'eb-verdict' });
    const lockBtns = LOCKS.map((l, i) => {
      const b = h('button', { type: 'button', class: 'eb-lock on', onclick: () => { locked[i] = !locked[i]; updLocks(); } });
      lockRow.appendChild(b);
      return b;
    });
    function updLocks() {
      const open = [];
      LOCKS.forEach((l, i) => {
        lockBtns[i].classList.toggle('on', locked[i]);
        lockBtns[i].textContent = (locked[i] ? '🔒 ' : '🔓 ') + l.k;
        if (!locked[i]) open.push(l);
      });
      if (!open.length) {
        lockMsg.className = 'eb-verdict good';
        lockMsg.innerHTML = '<b>✅ 五样全锁，准许开工：</b>规则定在跑分之前，谁也没法「分数出来后再挑好看口径」。点任意一把锁试试漏掉它会怎样。';
      } else {
        lockMsg.className = 'eb-verdict bad';
        lockMsg.innerHTML = '<b>⚠️ 漏锁了「' + open.map((x) => x.k).join('、') + '」：</b>' + open[0].miss + '。少锁一样，这个场景的评测就不算完成。';
      }
    }
    const qSeg = seg({ options: ROWS.map((r) => ({ value: r.id, label: r.q })), value: 2, onChange: pickRow });
    const st = stage({
      bar: [qSeg],
      body: h('div', { class: 'eb-svg-box' }, d.svg),
      foot: h('div', { class: 'col' }, tipEl,
        h('div', { class: 'eb-mini-note row' },
          h('b', null, '🎯 建设目标：'),
          chip('AI 业务渗透率 5% → 30%', 'good', true),
          ['回归自动化', '压测', '评测流水线', '打分指标'].map((t) => chip(t, 'blue', true)),
          h('span', { class: 'small muted' }, '按帮助 / 运维 / 开发等子 Agent 功能域标准化交付')),
        h('div', { class: 'eb-lock-box col' },
          h('div', { class: 'eb-k' }, '硬规矩互动板：先锁五样再开工（点锁开关试试少一样会怎样）'),
          lockRow, lockMsg)),
    });
    paint();
    updLocks();
    return st.el;
  }

  /* ============ 02 被评测的是谁：一条消息的全链路 ============ */
  function chainDemo(scope) {
    const INFO = {
      in: { t: '① 入口', tag: '带测试标记', tone: 'good',
        duty: '独立页面、IDE 和运维中心里的内嵌窗口、IM、OpenAPI，都能找到这个 Agent。不同入口进来的话先被整理成同一种消息格式，后面的环节不用关心它从哪来。',
        ev: '评测题带着<b>测试标记</b>、<code>sceneId</code> 与<b>独立测试账号 header</b> 进来，走 QA 专属场景，和真实租户流量完全隔离。' },
      gw: { t: '② Gateway（控制面）', tag: '独立会话', tone: 'good',
        duty: '相当于前台：这条消息属于哪个会话、该交给哪个沙箱、沙箱没有就新建、用完到期回收，都归它管。Agent 能用哪些 Skill 和工具，也在这里登记。',
        ev: '按 <code>sceneId</code> 路由到 QA 专属沙箱，<b>每道题开独立会话</b>并用独立测试账号 header 做身份隔离；同时落 <code>message_trace_binding</code> 供 Trace 关联。' },
      rt: { t: '③ Runtime / 沙箱', tag: '同线上', tone: 'good',
        duty: '每个用户有一个自己的云沙箱，里面有文件系统和命令行。Agent 就「住」在这里干活，写的文件、跑的命令都在沙箱里。',
        ev: '和线上是<b>同一套</b>（落 <code>agent_session_event</code> / <code>agent_trace_span</code>）。评测要测的是用户真正会用到的那个 Agent，不是简化版。' },
      llm: { t: '④ Agent 循环 · 调模型', tag: '同线上', tone: 'good',
        duty: '把上下文拼好交给模型，模型决定下一步：直接回答，还是先调一个工具。调了工具就把结果接回来，再问模型。这样一圈一圈转，直到模型说「做完了」。',
        ev: 'prompt、Skill、模型都<b>和线上一致</b>，每次都是真实推理，不走缓存。这一圈的表现，就是评测的主体。' },
      tool: { t: '④ Agent 循环 · 执行工具', tag: '走快照', tone: 'orange',
        duty: '查表、建任务、看日志这些平台能力，被包成命令行工具（CLI）和 Skill。Agent 靠调它们来真正动手做事。',
        ev: '整条链路上<b>唯一被替换的地方</b>：小快照按请求指纹回放录制结果；大快照在对象存储冻结现场按实际参数取数。没命中直接判失败并上报，绝不回源。' },
      back: { t: '⑤ 事件流回页面', tag: '评分原料', tone: 'blue',
        duty: '思考、工具调用、产物都变成一条条结构化事件，按顺序流回页面。所以你能看到打字机效果和「正在调用工具」。',
        ev: '这些事件就是<b>评分的原料</b>：最终回答，加上完整的执行轨迹（调了哪些工具、传了什么参数、拿到什么结果）。' },
    };
    const d = diagram({ w: 960, h: 294 });
    let mode = 'live', cur = 'llm', run = null;
    const panel = h('div', { class: 'eb-info' });
    const pick = (id) => { cur = id; paint(); };
    d.group('loop', { x: 506, y: 24, w: 444, h: 162, label: 'Agent 循环：转到模型说「做完了」为止', tone: 'violet' });
    d.node('in', { x: 76, y: 112, w: 132, h: 72, label: '入口', sub: '页面 · IDE 内嵌\nIM · OpenAPI', icon: '🖥️', tone: 'blue', onClick: pick });
    d.node('gw', { x: 242, y: 112, w: 126, h: 72, label: 'Gateway', sub: '路由 · 会话\n管沙箱的生死', icon: '🚦', tone: 'orange', onClick: pick });
    d.node('rt', { x: 406, y: 112, w: 126, h: 72, label: 'Runtime', sub: '云沙箱\n一用户一沙箱', icon: '📦', tone: 'aqua', onClick: pick });
    d.node('llm', { x: 586, y: 112, w: 124, h: 64, label: '调模型', sub: '想下一步', icon: '🧠', tone: 'violet', onClick: pick });
    d.node('tool', { x: 842, y: 112, w: 124, h: 64, label: '执行工具', sub: 'CLI · Skill', icon: '🔧', tone: 'yellow', onClick: pick });
    d.node('back', { x: 406, y: 242, w: 190, h: 52, label: '事件流回页面', sub: 'SSE · 卡片 · 增量渲染', icon: '📡', tone: 'blue', onClick: pick });
    d.edge('e1', 'in', 'gw');
    d.edge('e2', 'gw', 'rt');
    d.edge('e3', 'rt', 'llm');
    d.edge('e4', 'llm', 'tool', { fromOff: -12, toOff: -12, label: '要调工具', labelDy: -14 });
    d.edge('e5', 'tool', 'llm', { fromOff: 14, toOff: 14, label: '结果回挂', labelDy: 15 });
    d.edge('e6', 'llm', 'back', { from: 'b', to: 'r' });
    d.edge('e7', 'back', 'in', { from: 'l', to: 'b' });
    d.note('nloop', { x: 750, y: 242, text: '一轮对话里，这个圈可能转几十次', tone: 'violet', temp: false });

    function paint() {
      Object.keys(INFO).forEach((id) => {
        d.set(id, id === cur ? 'active' : '');
        d.badge(id, mode === 'eval' ? INFO[id].tag : '', INFO[id].tone);
      });
      const it = INFO[cur];
      panel.textContent = '';
      panel.append(
        h('div', { class: 'eb-info-t' }, it.t),
        h('div', { class: 'grid c2' },
          h('div', null, h('div', { class: 'eb-k' }, '平时负责什么'), h('div', { html: it.duty })),
          h('div', { class: 'eb-ev' + (mode === 'eval' ? ' on' : '') }, h('div', { class: 'eb-k' }, '评测时怎么对待它'), h('div', { html: it.ev }))));
    }
    async function send() {
      if (run) run.dispose();
      const sc = run = scope.child();
      d.clearTokens();
      const ev = mode === 'eval';
      await d.route(sc, ['e1', 'e2', 'e3'], { tone: 'blue', label: ev ? '评测题' : '新消息', dur: 520 });
      for (let i = 1; i <= 3; i++) {
        d.badge('llm', '第 ' + i + ' 次', 'violet');
        d.route(sc, ['e6', 'e7'], { tone: 'aqua', r: 5, dur: 520 });
        await d.send(sc, 'e4', { tone: 'violet', label: '调工具', dur: 520 });
        await d.send(sc, 'e5', { tone: ev ? 'orange' : 'yellow', label: ev ? '快照值' : '真实值', dur: 520 });
      }
      d.badge('llm', '做完了', 'good');
      await d.route(sc, ['e6', 'e7'], { tone: 'aqua', label: '最终回答', dur: 640 });
      paint();
    }
    const modeSeg = seg({
      options: [{ value: 'live', label: '线上真实对话' }, { value: 'eval', label: '评测的时候' }], value: 'live',
      onChange: (v) => { mode = v; if (run) { run.dispose(); run = null; } d.clearTokens(); paint(); },
    });
    const st = stage({
      bar: [modeSeg, h('span', { class: 'small muted' }, '点图上的节点看它是干什么的'), h('span', { class: 'grow' }), btn('▶ 发一条消息', { kind: 'primary', sm: true, onClick: send })],
      body: d.svg, foot: panel,
    });
    paint();
    return st.el;
  }

  /* ============ 04 核心动画：评测流水线 ============ */
  function pipeline(scope) {
    const d = diagram({ w: 960, h: 460 });
    d.group('gG', { x: 544, y: 58, w: 246, h: 222, label: '评分：先硬后软', tone: 'violet' });
    d.node('case', { x: 85, y: 170, w: 134, h: 70, label: '一道题', sub: '输入 · 初始环境\n成功标准', icon: '📋', tone: 'blue' });
    d.node('agent', { x: 270, y: 170, w: 150, h: 70, label: '被测 Agent', sub: 'QA 专属沙箱\n独立测试 header', icon: '🤖', tone: 'blue' });
    d.node('snap', { x: 270, y: 332, w: 150, h: 60, shape: 'db', label: '大小快照回放', sub: '指纹 / 对象存储', tone: 'orange' });
    d.node('parse', { x: 446, y: 170, w: 122, h: 70, label: '解析', sub: 'DQA 解析\n拆成零件', tone: 'aqua' });
    d.node('rule', { x: 650, y: 114, w: 174, h: 44, label: '脚本硬规则', sub: '路由 · 工具调用 · 格式', tone: 'green' });
    d.node('ast', { x: 650, y: 170, w: 174, h: 44, label: 'AST 语义比对', sub: 'SQL · 代码', tone: 'green' });
    d.node('judge', { x: 650, y: 226, w: 174, h: 44, label: '模型裁判', sub: '只评开放语义', tone: 'violet' });
    d.node('gt', { x: 667, y: 346, w: 170, h: 56, shape: 'doc', label: '标准答案 GT', sub: '只在评分阶段接入', tone: 'yellow' });
    d.node('human', { x: 882, y: 170, w: 126, h: 70, label: '人工复核', sub: '抽样 · 校准', icon: '🧑', tone: 'magenta' });
    d.node('report', { x: 882, y: 346, w: 126, h: 60, label: '聚合报告', sub: '通过率 · 准出', tone: 'gray' });
    d.edge('eIn', 'case', 'agent');
    d.edge('eTool', 'agent', 'snap', { both: true, label: '调工具' });
    d.edge('eOut', 'agent', 'parse');
    d.edge('eR', 'parse', 'rule', { fromOff: -16 });
    d.edge('eA', 'parse', 'ast');
    d.edge('eJ', 'parse', 'judge', { fromOff: 16 });
    d.edge('eGt', 'gt', 'gG', { from: 't', to: 'b' });
    d.edge('eH', 'gG', 'human', { from: 'r', to: 'l' });
    d.edge('eRep', 'human', 'report');
    const NODES = ['case', 'agent', 'snap', 'parse', 'rule', 'ast', 'judge', 'gt', 'human', 'report'];

    /** 只点亮 on 里的元素，其余压暗 */
    function base(on) {
      d.reset();
      NODES.forEach((id) => d.badge(id, ''));
      d.setAll('dim');
      d.set(on, '');
    }
    const st = stage({
      bar: [h('b', null, '一道题的一生'), h('span', { class: 'grow' }),
        legend([{ tone: 'blue', label: '被测 Agent 的产出', shape: 'dot' }, { tone: 'orange', label: '录好的快照', shape: 'dot' }, { tone: 'yellow', label: '标准答案', shape: 'dot' }])],
      body: d.svg,
    });
    player(scope, {
      stage: st, autoMs: 6500,
      steps: [
        {
          short: '一道题', title: '输入：一道题是一个「任务包」',
          desc: '评测集里的每道题都写死三样东西：<b>输入</b>（用户会怎么问）、<b>初始环境</b>（有哪些表、哪些数据）、<b>成功标准</b>（怎样才算做对）。标准答案（简称 GT）先锁在一边，<b>不给被测的 Agent 看</b>，评分时才拿出来。这套底座一共沉淀了 <b>43 例</b>这样的自动化准出 Case。',
          enter() {
            base(['case', 'gt']);
            d.set('case', 'hot');
            d.badge('case', '43 例', 'blue');
            d.note('a', { x: 20, y: 78, anchor: 'start', tone: 'blue', text: '一道题 = 一个任务包\n输入：用户会怎么问\n初始环境：有哪些表和数据\n成功标准：怎样才算做对' });
            d.note('b', { x: 462, y: 346, tone: 'yellow', text: '标准答案先锁起来\n不给被测 Agent 看' });
          },
        },
        {
          short: '真跑一遍', title: '模型：QA 专属沙箱独立会话真实推理',
          desc: '以 <b>评测编排平台 / 解析工具</b> 为主编排、<b>CI</b> 兜底：Gateway 按 <code>sceneId</code> 路由到 QA 专属沙箱，凭<b>独立测试账号 header</b> 隔离身份。Agent 的 prompt、Skill、模型与线上完全一致，推理全真不缓存；仅外部工具走<b>小快照（请求指纹）+ 大快照（对象存储冻结现场按参取数）</b>，未命中判失败不回源。',
          async enter(ctx) {
            base(['case', 'agent', 'snap', 'eIn', 'eTool']);
            d.note('a', { x: 270, y: 92, tone: 'blue', text: 'prompt、Skill、模型\n都和线上一致' });
            d.note('b', { x: 462, y: 346, tone: 'orange', text: '外部工具 → 录好的快照\n没命中：判调用失败并上报\n不偷偷回源' });
            await d.send(ctx.scope, 'eIn', { tone: 'blue', label: '题目', r: 13, dur: 700 });
            d.set('agent', 'hot');
            d.badge('agent', '真实推理', 'blue');
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'eTool', { tone: 'blue', label: '调 CLI', dur: 560 });
              d.set('snap', 'active');
              await d.send(ctx.scope, 'eTool', { tone: 'orange', label: '快照值', reverse: true, dur: 560 });
              d.set('snap', '');
            }, 500);
          },
        },
        {
          short: '解析', title: '解析：把一大段回答拆成能打分的零件',
          desc: 'Agent 交回来的是一大段东西：解释的话、SQL、代码、调过哪些工具，全混在一起，没法直接打分。解析这一步（简历里写的 <b>DQA 解析</b>，基于内部解析工具）把它拆开：<b>结论文本</b>、<b>SQL / 代码</b>、<b>工具调用轨迹</b>各归各，后面交给不同的评分器。',
          async enter(ctx) {
            base(['agent', 'parse', 'eOut']);
            d.note('a', { x: 256, y: 82, tone: 'gray', text: 'Agent 交回来的是一大段\n解释、SQL、调用记录混在一起' });
            await d.send(ctx.scope, 'eOut', { tone: 'blue', label: '一大段', dur: 800 });
            d.set('parse', 'hot');
            const parts = ['① 结论文本', '② SQL / 代码', '③ 工具调用轨迹'];
            for (let i = 1; i <= 3; i++) {
              const lines = ['拆成三样'].concat(parts.slice(0, i));
              d.note('p', { x: 446, y: 34 + (lines.length * 17 + 10) / 2, tone: 'aqua', text: lines.join('\n') });
              await ctx.sleep(520);
            }
            d.set('parse', 'good');
            d.badge('parse', '已拆解', 'good');
          },
        },
        {
          short: '先硬', title: '评分 ①：能用代码判的，先用代码判',
          desc: '调用轨迹交给<b>脚本硬规则</b>：路由对不对、该调的工具调没调、格式合不合法。SQL 和代码交给 <b>AST 语义比对</b>：不比字符串，而是把 Agent 写的和标准答案都解析成<b>语法树</b>再比，写法不同但意思相同也算对；能执行的，再比一次执行结果。下一节可以亲手试。',
          async enter(ctx) {
            base(['parse', 'gG', 'rule', 'ast', 'gt', 'eR', 'eA', 'eGt']);
            d.set('parse', 'good');
            d.note('a', { x: 665, y: 30, tone: 'green', text: '能用代码判的，先用代码判' });
            d.note('b', { x: 462, y: 346, tone: 'green', text: 'SQL 不比字符串\n两边都解析成语法树再比\n写法不同、意思相同也算对' });
            d.send(ctx.scope, 'eR', { tone: 'blue', label: '轨迹', r: 13, dur: 700 });
            await d.send(ctx.scope, 'eA', { tone: 'blue', label: 'SQL', dur: 700 });
            d.set(['rule', 'ast'], 'hot');
            await d.send(ctx.scope, 'eGt', { tone: 'yellow', label: 'GT', r: 11, dur: 520 });
            await ctx.sleep(500);
            d.set('rule', 'good'); d.badge('rule', '通过', 'good');
            await ctx.sleep(450);
            d.set('ast', 'good'); d.badge('ast', '语义等价', 'good');
          },
        },
        {
          short: '后软', title: '评分 ②：说不清对错的，才交给模型裁判',
          desc: '「根因分析得对不对」「建议有没有用」这类开放问题，脚本判不了，才交给另一个模型当裁判（业界叫 <b>LLM-as-Judge</b>）。裁判对着标准答案，按一份<b>冻结的评分细则</b>（rubric）分项打分。硬规则没过的题直接出结果，不再送裁判，省时间也省钱。',
          async enter(ctx) {
            base(['parse', 'gG', 'rule', 'ast', 'judge', 'gt', 'eJ', 'eGt']);
            d.set(['parse', 'rule', 'ast'], 'good');
            d.badge('rule', '通过', 'good'); d.badge('ast', '语义等价', 'good');
            d.note('a', { x: 665, y: 30, tone: 'violet', text: '开放语义，才交给模型裁判' });
            d.note('b', { x: 462, y: 346, tone: 'violet', text: '裁判手里有两样东西\n标准答案 + 冻结的评分细则\n按细则分项打分' });
            await d.send(ctx.scope, 'eJ', { tone: 'blue', label: '结论', r: 13, dur: 700 });
            d.set('judge', 'hot');
            await d.send(ctx.scope, 'eGt', { tone: 'yellow', label: 'GT', r: 11, dur: 520 });
            await ctx.sleep(900);
            d.set('judge', 'active'); d.badge('judge', '已打分', 'violet');
            d.note('c', { x: 760, y: 425, tone: 'gray', text: '硬规则没过的题，不再送裁判' });
          },
        },
        {
          short: '人工复核', title: '人工复核：抽样看一遍，顺便校准裁判',
          desc: '模型裁判自己也会看走眼。所以人工抽样复核，把机器打的分和人打的分放在一起比。开发场景的标准是<b>机评和人评相差不超过 5 个百分点</b>（团队口径）；分歧大的题拿回去改评分细则和裁判的 prompt。',
          enter(ctx) {
            base(['gG', 'rule', 'ast', 'judge', 'human', 'eH']);
            d.set(['rule', 'ast', 'judge'], 'good');
            d.set('gG', 'active');
            d.set('human', 'hot');
            d.note('a', { x: 948, y: 26, anchor: 'end', tone: 'magenta', text: '机评 vs 人评\n开发场景标准：相差 ≤ 5pp' });
            d.note('b', { x: 700, y: 425, tone: 'magenta', text: '分歧大的题 → 回去改评分细则和裁判 prompt' });
            loop(ctx.scope, async () => { await d.send(ctx.scope, 'eH', { tone: 'magenta', label: '抽', r: 10, dur: 620 }); }, 700);
          },
        },
        {
          short: '聚合', title: '聚合：跑挂的题也留在分母里',
          desc: '最后汇总成通过率，作为发版前的准出依据。有一条纪律：<b>超时、报错这类技术失败，带着空结果走完全程，照样算进分母</b>。否则把跑挂的题悄悄摘掉，通过率就虚高了。',
          dur: 8000,
          async enter(ctx) {
            base(['human', 'report', 'eRep']);
            d.set('human', 'good');
            d.note('a', { x: 600, y: 425, tone: 'gray', text: '演示数据：30 题 = 24 过 + 4 不过 + 2 技术失败\n通过率按 24 / 30 算，不能按 24 / 28 算' });
            const seq = [['通过', 'good', 24], ['没过', 'bad', 4], ['技术失败', 'gray', 2]];
            let total = 0;
            for (const [lab, tone, n] of seq) {
              await d.send(ctx.scope, 'eRep', { tone, label: lab + ' ' + n, dur: 760 });
              total += n;
              d.badge('report', '已收 ' + total, 'gray');
            }
            d.set('report', 'active');
            d.badge('report', '24 / 30', 'good');
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 05 动手试试：SQL 语义评分 ============ */
  function sqlLab() {
    const D0 = '2026-06-01';
    const STD = "SELECT user_id, COALESCE(SUM(amount), 0) AS total\nFROM orders\nWHERE dt = '2026-06-01' AND status = 'paid'\nGROUP BY user_id";
    const stdPred = (r) => r.dt === D0 && r.st === 'paid';
    const DS1 = [['u1', 30, D0, 'paid'], ['u1', 20, D0, 'paid'], ['u2', 50, D0, 'paid'], ['u2', 15, D0, 'refund'], ['u3', 40, D0, 'refund']].map(([u, a, dt, s]) => ({ u, a, dt, st: s }));
    const DS2 = DS1.concat([{ u: 'u1', a: 70, dt: '2026-06-02', st: 'paid' }, { u: 'u3', a: 25, dt: '2026-06-02', st: 'paid' }]);
    const DSETS = [{ name: '数据 1（只有 6 月 1 日的订单）', rows: DS1 }, { name: '数据 2（多了 6 月 2 日的订单）', rows: DS2 }];
    const T_STD = [['Select'], ['├ 列  user_id'], ['├ 列  COALESCE(SUM(amount), 0) → total'], ['├ From  orders'], ['├ Where  AND'], ["│   ├ dt = '2026-06-01'"], ["│   └ status = 'paid'"], ['└ GroupBy  user_id']];
    const swap = (i, line) => T_STD.map((l, j) => (j === i ? line : l));
    const CANDS = [
      { id: 'A', name: '只是排版不同', truth: true, ast: true, pred: stdPred,
        sql: "select user_id,\n       coalesce(sum(amount),0) as total\n  from orders\n where dt='2026-06-01' and status='paid'\n group by user_id",
        tree: T_STD, why: '大小写、换行、空格，在解析成语法树的那一刻就消失了。两棵树一模一样。' },
      { id: 'B', name: '换了个方言函数', truth: true, ast: true, pred: stdPred,
        sql: "SELECT user_id, NVL(SUM(amount), 0) AS total\nFROM orders\nWHERE dt = '2026-06-01' AND status = 'paid'\nGROUP BY user_id",
        tree: swap(2, ['├ 列  COALESCE(SUM(amount), 0) → total', 'n', 'NVL 归一成 COALESCE']),
        why: 'NVL 和 COALESCE 在这里是一回事，只是不同 SQL 方言的叫法。比对前先把方言函数归一，这类写法就不会被冤枉。' },
      { id: 'C', name: '加了别名、条件换了顺序', truth: true, ast: true, pred: stdPred,
        sql: "SELECT o.user_id, COALESCE(SUM(o.amount), 0) AS total\nFROM orders o\nWHERE o.status = 'paid' AND o.dt = '2026-06-01'\nGROUP BY o.user_id",
        tree: T_STD.map((l, j) => (j === 3 ? ['├ From  orders', 'n', '别名 o 还原成表名'] : j === 4 ? ['├ Where  AND', 'n', 'AND 两边可交换，排好序再比'] : l)),
        why: '表别名只是个代号；AND 两边谁先谁后不影响结果。归一化之后，树和标准答案完全一样。' },
      { id: 'D', name: '只差一个词', truth: false, ast: false, pred: (r) => r.dt === D0 || r.st === 'paid',
        sql: "SELECT user_id, COALESCE(SUM(amount), 0) AS total\nFROM orders\nWHERE dt = '2026-06-01' OR status = 'paid'\nGROUP BY user_id",
        tree: swap(4, ['├ Where  OR', 'x', '节点从 AND 变成了 OR']),
        why: '字面上只差一个词，是所有候选里和标准答案长得最像的。可 AND 变成 OR，筛出来的数据完全不同。看「长得像不像」会被它骗过去，看树不会。' },
      { id: 'E', name: '少了一个条件', truth: false, ast: false, pred: (r) => r.dt === D0,
        sql: "SELECT user_id, COALESCE(SUM(amount), 0) AS total\nFROM orders\nWHERE dt = '2026-06-01'\nGROUP BY user_id",
        tree: T_STD.slice(0, 4).concat([['├ Where'], ["│   ├ dt = '2026-06-01'"], ['│   └ （没有 status 条件）', 'x', '少了一个过滤条件'], ['└ GroupBy  user_id']]),
        why: '漏掉了「只算已支付」这个条件，退款的订单也被加进去了。树上少一个节点，一眼就能看出来。' },
      { id: 'F', name: '换了一种结构来写', truth: true, ast: false, pred: stdPred,
        sql: "WITH paid AS (\n  SELECT user_id, amount FROM orders\n  WHERE dt = '2026-06-01' AND status = 'paid'\n)\nSELECT user_id, COALESCE(SUM(amount), 0) AS total\nFROM paid\nGROUP BY user_id",
        tree: [['With  paid = Select …', 'x', '多了一层子查询'], ['Select'], ['├ 列  user_id'], ['├ 列  COALESCE(SUM(amount), 0) → total'], ['├ From  paid', 'x', '查的是子查询，不是原表'], ['│   （Where 挪进了子查询里）', 'x'], ['└ GroupBy  user_id']],
        why: '先用一个子查询把已支付订单筛出来，再汇总。意思没变，但树的形状变了，AST 比对认不出来。这时候靠第二道：真的执行一遍，比结果。' },
      { id: 'G', name: '碰巧跑出一样的结果', truth: false, ast: false, pred: (r) => r.dt >= D0 && r.st === 'paid',
        sql: "SELECT user_id, COALESCE(SUM(amount), 0) AS total\nFROM orders\nWHERE dt >= '2026-06-01' AND status = 'paid'\nGROUP BY user_id",
        tree: swap(5, ["│   ├ dt >= '2026-06-01'", 'x', '比较符从 = 变成了 >=']),
        why: '把「等于 6 月 1 日」写成了「6 月 1 日及以后」。测试数据里如果恰好只有 6 月 1 日这一天，两条 SQL 跑出来一模一样，只比执行结果就会放它过去。所以关键的题要换几组数据再比。' },
    ];
    const runQ = (rows, pred) => {
      const m = {};
      rows.filter(pred).forEach((r) => { m[r.u] = (m[r.u] || 0) + r.a; });
      return Object.keys(m).sort().map((u) => u + '=' + m[u]).join('，') || '空';
    };
    const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').replace(/\s*([(),=<>])\s*/g, '$1').trim();
    const lev = (a, b) => {
      let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
      for (let i = 1; i <= a.length; i++) {
        const row = [i];
        for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = row;
      }
      return prev[b.length];
    };
    const simPct = (c) => { const a = norm(c.sql), b = norm(STD); return Math.round((1 - lev(a, b) / Math.max(a.length, b.length)) * 100); };
    const strOK = (c) => norm(c.sql) === norm(STD);
    const execOK = (c, n) => DSETS.slice(0, n).every((ds) => runQ(ds.rows, c.pred) === runQ(ds.rows, stdPred));
    const finalOK = (c, n) => c.ast || execOK(c, n);

    let cur = 0, nSets = 1;
    const guess = {}, shown = {};
    const candBox = h('div', { class: 'card' }), judgeBox = h('div', { class: 'card col' });
    const matrix = h('div', { class: 'eb-x' }), sumEl = h('div', { class: 'eb-verdict' });
    const treeEl = (lines) => h('div', { class: 'eb-tree' }, lines.map((l) => h('div', { class: 'eb-tl ' + (l[1] || '') }, l[0], l[2] ? h('span', { class: 'eb-tn' }, '← ' + l[2]) : null)));
    const judgeRow = (name, ok, truth, detail) => h('div', { class: 'eb-j' + (ok === truth ? '' : ' wrong') },
      h('b', null, name),
      h('span', { class: 'eb-tag ' + (ok ? 'ok' : 'no') }, ok ? '判：对' : '判：错'),
      h('span', { class: 'eb-jr' }, ok === truth ? '判得没错' : ok ? '把错的放过去了' : '把对的冤枉了'),
      detail ? h('div', { class: 'eb-jd' }, detail) : null);

    function paint() {
      const c = CANDS[cur];
      candBox.textContent = '';
      candBox.append(h('div', { class: 'col' },
        h('h4', null, '候选 ' + c.id + '：' + c.name),
        pre(c.sql),
        h('div', { class: 'row eb-guess-row' }, h('span', { class: 'small' }, '先猜：这条该不该算对？'),
          h('span', { class: 'row' },
            btn('✓ 该算对', { sm: true, class: guess[c.id] === true ? 'on' : '', onClick: () => { guess[c.id] = true; shown[c.id] = 1; paint(); } }),
            btn('✗ 该算错', { sm: true, class: guess[c.id] === false ? 'on' : '', onClick: () => { guess[c.id] = false; shown[c.id] = 1; paint(); } }))),
        shown[c.id] && guess[c.id] != null ? h('div', { class: 'small pop ' + (guess[c.id] === c.truth ? 'eb-good' : 'eb-bad') }, guess[c.id] === c.truth ? '你猜对了：这条' + (c.truth ? '确实该算对。' : '确实该算错。') : '这条其实' + (c.truth ? '该算对。' : '该算错。')) : null));
      judgeBox.textContent = '';
      if (!shown[c.id]) {
        judgeBox.append(h('h4', null, '三个评分器会怎么判'), h('p', { class: 'small muted' }, '先在上面猜一下，再看三个评分器各自的判定，以及它们谁被骗了。'));
      } else {
        judgeBox.append(
          h('h4', null, '三个评分器怎么判'),
          judgeRow('字符串比对', strOK(c), c.truth, '已经忽略大小写和空白。和标准答案的字面相似度 ' + simPct(c) + '%'),
          judgeRow('AST 语义比对', c.ast, c.truth, c.ast ? '归一化之后，两棵树一样' : '两棵树不一样，见下面标红的行'),
          judgeRow('执行结果比对（' + nSets + ' 组数据）', execOK(c, nSets), c.truth,
            h('div', null, DSETS.slice(0, nSets).map((ds) => { const a = runQ(ds.rows, stdPred), b = runQ(ds.rows, c.pred); return h('div', null, ds.name + '：标准 ' + a + '；这条 ' + b + (a === b ? '　✓ 一致' : '　✗ 不一致')); }))),
          judgeRow('流水线最终：AST 在前，执行结果第二道', finalOK(c, nSets), c.truth, null),
          h('div', { class: 'eb-k', style: { marginTop: '4px' } }, '这条写法解析成的语法树（示意）'),
          treeEl(c.tree),
          h('p', { class: 'small', style: { color: 'var(--text-2)' } }, c.why));
      }
      const mark = (ok, truth) => ({ t: ok ? '对' : '错', cls: ok === truth ? 'good' : 'bad' });
      const rows = [
        ['正确判定', (c2) => ({ t: c2.truth ? '对' : '错', cls: '' })],
        ['你猜的', (c2) => (guess[c2.id] == null ? { t: '—', cls: '' } : mark(guess[c2.id], c2.truth))],
        ['字符串比对', (c2) => mark(strOK(c2), c2.truth)],
        ['AST 语义比对', (c2) => mark(c2.ast, c2.truth)],
        ['执行结果比对', (c2) => mark(execOK(c2, nSets), c2.truth)],
        ['流水线最终', (c2) => mark(finalOK(c2, nSets), c2.truth)],
      ];
      matrix.textContent = '';
      matrix.appendChild(h('table', { class: 'tbl eb-mx' },
        h('thead', null, h('tr', null, h('th', null, ''), CANDS.map((c2) => h('th', null, c2.id)))),
        h('tbody', null, rows.map(([name, fn]) => h('tr', null, h('td', null, name), CANDS.map((c2) => {
          if (!shown[c2.id]) return h('td', { class: 'muted' }, '？');
          const m = fn(c2);
          return h('td', { class: m.cls }, m.t);
        }))))));
      const done = CANDS.filter((c2) => shown[c2.id]).length;
      if (done < CANDS.length) {
        sumEl.className = 'eb-verdict';
        sumEl.textContent = '已揭晓 ' + done + ' / ' + CANDS.length + '。表里标红的格子 = 这个评分器判错了。全部看完，这里会有小结。';
      } else if (nSets === 1) {
        sumEl.className = 'eb-verdict warn';
        sumEl.innerHTML = '<b>字符串比对冤枉了 B、C、F 三条正确答案。</b>AST 比对救回了 B 和 C；F 换了结构，要靠执行结果救回来。但只用 1 组数据时，G 也跟着混过去了。把上面的开关切到「2 组数据」再看最后一行。';
      } else {
        sumEl.className = 'eb-verdict good';
        sumEl.innerHTML = '<b>三道一起上，7 条全判对。</b>单看任何一个评分器都有盲区：字符串比对冤枉好人，AST 认不出换了结构的等价写法，只比执行结果会被「碰巧一样」骗过去。所以顺序是 AST 在前、执行结果第二道，关键的题多换几组数据。';
      }
    }
    const pick = seg({ options: CANDS.map((c, i) => ({ value: i, label: c.id })), value: 0, onChange: (v) => { cur = v; paint(); } });
    const setSeg = seg({ options: [{ value: 1, label: '1 组数据' }, { value: 2, label: '2 组数据' }], value: 1, onChange: (v) => { nSets = v; paint(); } });
    const st = stage({
      bar: [h('b', null, '候选'), pick, h('span', { class: 'grow' }), h('span', null, '执行比对用'), setSeg,
        btn('全部揭晓', { sm: true, class: 'eb-all', onClick: () => { CANDS.forEach((c) => { shown[c.id] = 1; }); paint(); } }), chip('演示数据', 'gray')],
      body: h('div', { class: 'grid c2 eb-top' },
        h('div', { class: 'col' },
          h('div', { class: 'card col' }, h('h4', null, '标准答案：每个用户 6 月 1 日已支付的金额'), pre(STD), h('div', { class: 'eb-k' }, '它解析成的语法树（示意）'), treeEl(T_STD)),
          h('p', { class: 'small muted' }, '订单表 orders、字段名都是为了演示编的。')),
        h('div', { class: 'col' }, candBox, judgeBox)),
      foot: h('div', { class: 'col' }, matrix, sumEl),
    });
    paint();
    return st.el;
  }

  /* ============ 06 动手试试：你来当评分器 ============ */
  function graderSim() {
    const DIMS = [['ca', '根因 · 准确性'], ['cc', '根因 · 完整性'], ['sa', '建议 · 正确性'], ['sc', '建议 · 完整性']];
    const LOG = '运行日志 → wait upstream dwd_order_di timeout';
    const ANS = {
      A: {
        text: '任务失败的原因是：上游依赖任务 dwd_order_di 昨天没有成功产出，本任务一直在等依赖，等到超时后被置为失败。建议：重跑本任务。',
        trace: ['路由 → 运维诊断', '查任务实例状态 → FAILED', LOG, '查上游任务状态 → 昨天未产出'],
        mach: { ca: 5, cc: 5, sa: 2, sc: 2 },
        why: { ca: '结论和轨迹里的日志、上游状态对得上，也和标准答案一致。', cc: '「上游没产出」和「等到超时」两层都讲到了。', sa: '只说重跑本任务。上游没补之前，重跑还是会挂。', sc: '标准答案的两步，只覆盖了后一步。' },
        lesson: '<b>说对了病因，开错了药。</b>根因分 5.0 过线，建议分 2.0 不过线。所以规则里根因和建议各算各的：这道题计入「根因准确率」，不计入「建议有效率」。',
      },
      B: {
        text: '这个任务失败可能有多方面原因：① 执行资源不足导致运行超时；② 上游依赖没有按时产出；③ 集群网络抖动；④ SQL 存在数据倾斜。综合判断，最可能的原因是执行资源不足。建议：调大任务内存和超时时间；检查上游任务，必要时补跑；上游就绪后重跑本任务；持续观察集群状态。',
        trace: ['路由 → 运维诊断', '查任务实例状态 → FAILED', LOG],
        mach: { ca: 2, cc: 5, sa: 4, sc: 5 },
        why: { ca: '主结论是「资源不足」，可轨迹里的日志写的是等上游超时。结论和证据对不上。', cc: '真正的原因确实出现在它列的四条里。', sa: '「补跑上游、再重跑」是对的，但排第一的「调大内存」没用。', sc: '标准答案的两步都覆盖到了。' },
        lesson: '<b>撒网式回答：把可能的原因全列一遍，主结论却给错了。</b>四个维度直接平均是 4.0，刚好过线。按规则算，根因分只有 2.6：准确性占 80%，罗列得再全也救不回来。这就是为什么不做跨维度平均。',
      },
    };
    let cur = 'A', revealed = false;
    const mine = { ca: 3, cc: 3, sa: 3, sc: 3 };
    const left = h('div', { class: 'card col' }), result = h('div', { class: 'col' }), machBox = h('div', { class: 'col' });
    const sliders = DIMS.map(([k, name]) => slider({ label: name, min: 1, max: 5, step: 1, value: 3, fmt: (v) => v + ' 分', onInput: (v) => { mine[k] = v; calc(); if (revealed) paintMach(); } }));
    const score = (m) => ({ cause: 0.8 * m.ca + 0.2 * m.cc, sug: 0.8 * m.sa + 0.2 * m.sc, flat: (m.ca + m.cc + m.sa + m.sc) / 4 });
    const light = (name, v, formula) => h('div', { class: 'eb-light tone-' + (v >= 4 ? 'good' : 'bad') },
      h('div', { class: 'eb-light-v' }, v.toFixed(1)),
      h('div', null, h('b', null, name + (v >= 4 ? '：过线' : '：没过线')), h('div', { class: 'small muted' }, formula)));
    function calc() {
      const s = score(mine);
      result.textContent = '';
      result.append(
        light('根因分', s.cause, '准确性 × 80% + 完整性 × 20%，≥ 4 分算过'),
        light('建议分', s.sug, '正确性 × 80% + 完整性 × 20%，≥ 4 分算过'),
        h('div', { class: 'small muted' }, '如果四个维度直接平均：' + s.flat.toFixed(2) + ' 分（规则里不这么算，后面会看到为什么）'));
    }
    function paintMach() {
      const a = ANS[cur];
      machBox.textContent = '';
      if (!revealed) return;
      const s = score(a.mach);
      const gap = Math.max.apply(null, DIMS.map(([k]) => Math.abs(mine[k] - a.mach[k])));
      const cmpTbl = table(['维度', '你打的', '机评', '机评的理由'], DIMS.map(([k, name]) => [name, String(mine[k]), '<b>' + a.mach[k] + '</b>', a.why[k]]));
      cmpTbl.classList.add('eb-cmp');
      machBox.append(
        scrollX(cmpTbl),
        h('div', { class: 'grid c2' }, light('机评 · 根因分', s.cause, '0.8 × ' + a.mach.ca + ' + 0.2 × ' + a.mach.cc), light('机评 · 建议分', s.sug, '0.8 × ' + a.mach.sa + ' + 0.2 × ' + a.mach.sc)),
        h('div', { class: 'eb-verdict ' + (gap >= 2 ? 'warn' : 'good'), html: a.lesson + '<br>' + (gap >= 2 ? '你和机评在某个维度上差了 ' + gap + ' 分。真实流程里，这种分歧大的题会被抽出来人工复核，用来校准裁判。' : '你和机评最多只差 ' + gap + ' 分，基本一致。') }));
    }
    function paintCase() {
      const a = ANS[cur];
      left.textContent = '';
      left.append(
        h('div', { class: 'eb-k' }, '用户的问题'),
        h('div', { class: 'eb-bubble q' }, '帮我看下这个任务昨天为什么失败（任务 ID：demo_1024）'),
        h('div', { class: 'eb-k' }, 'Agent 的回答'),
        h('div', { class: 'eb-bubble' }, a.text),
        h('div', { class: 'eb-k' }, '执行轨迹（脚本已先检查：路由正确、调了日志查询工具）'),
        h('ol', { class: 'eb-trace' }, a.trace.map((t) => h('li', null, t))),
        h('div', { class: 'eb-k' }, '标准答案（人工标注，只有评分的人能看）'),
        h('div', { class: 'eb-bubble gt', html: '<b>根因：</b>上游依赖任务 dwd_order_di 昨天没有产出，本任务等依赖超时后失败。<br><b>建议：</b>① 先确认并补跑上游任务；② 上游成功后再重跑本任务。' }));
    }
    function switchTo(v) {
      cur = v; revealed = false;
      DIMS.forEach(([k], i) => { mine[k] = 3; sliders[i].set(3); });
      paintCase(); calc(); paintMach();
    }
    const st = stage({
      bar: [seg({ options: [{ value: 'A', label: '回答 A' }, { value: 'B', label: '回答 B' }], value: 'A', onChange: switchTo }), h('span', { class: 'grow' }), chip('演示数据 · 评分规则是运维场景的真实规则', 'gray')],
      body: h('div', { class: 'grid c2 eb-top' }, left,
        h('div', { class: 'col' },
          h('div', { class: 'card col eb-sl' }, h('h4', null, '你来打分（每项 1–5 分）'), sliders, result,
            h('div', null, btn('看机评怎么打', { kind: 'primary', sm: true, class: 'eb-reveal', onClick: () => { revealed = true; paintMach(); } }))),
          machBox)),
    });
    switchTo('A');
    return st.el;
  }

  /* ============ 08 题从哪来 ============ */
  function srcFunnel(el, sc) {
    const d = diagram({ w: 860, h: 236, maxWidth: 860 });
    d.node('s1', { x: 95, y: 48, w: 150, h: 44, shape: 'pill', label: '域内 Case', tone: 'blue' });
    d.node('s2', { x: 95, y: 118, w: 150, h: 44, shape: 'pill', label: '线上 Badcase', tone: 'red' });
    d.node('s3', { x: 95, y: 188, w: 150, h: 44, shape: 'pill', label: '用户反馈', tone: 'orange' });
    d.node('gov', { x: 405, y: 118, w: 250, h: 100, label: '治理', sub: '补齐：输入 · 初始环境 · 成功标准\n删掉：题意不清、答案有争议的\n要求：能自动跑、能自动判', icon: '🧹', tone: 'aqua' });
    d.node('set', { x: 735, y: 118, w: 190, h: 80, label: '自动化准出 Case', sub: '发版前必跑\n过了才准发', icon: '✅', tone: 'green' });
    d.edge('a1', 's1', 'gov', { toOff: -28 });
    d.edge('a2', 's2', 'gov');
    d.edge('a3', 's3', 'gov', { toOff: 28 });
    d.edge('a4', 'gov', 'set', { label: '沉淀' });
    d.badge('set', '43 例', 'good');
    el.append(d.svg, h('p', { class: 'small muted', style: { marginTop: '8px' }, html: '<b>三个来源：</b>域内 Case 是业务里本来就该会的典型任务；线上 Badcase 是真实用户那里答砸了的；用户反馈是用户主动说「不对」的。它们刚拿到手时只是一段对话或一句吐槽，<b>治理</b>就是把它变成一道能反复考的题。最后沉淀出 <b>43 例</b>自动化准出 Case（个人 0→1）。' }));
    let i = 0;
    loop(sc, async () => {
      const e = ['a1', 'a2', 'a3'][i % 3], tone = ['blue', 'red', 'orange'][i % 3];
      i += 1;
      await d.send(sc, e, { tone, dur: 620 });
      d.set('gov', 'active');
      await sc.sleep(280);
      d.set('gov', '');
      await d.send(sc, 'a4', { tone: 'green', label: '一道题', dur: 620 });
    }, 250);
  }
  function badLoop(el, sc) {
    const d = diagram({ w: 920, h: 270, maxWidth: 920 });
    d.node('on', { x: 90, y: 70, w: 152, h: 64, label: '线上真实对话', sub: '采样真实提问', icon: '💬', tone: 'blue' });
    d.node('ft', { x: 332, y: 70, w: 192, h: 72, label: '自动筛出可疑的', sub: '低分 · 用户纠正 · 人工接管\n工具失败 · 重复调用', tone: 'orange' });
    d.node('jd', { x: 594, y: 70, w: 172, h: 64, label: '判定是不是真 bad', sub: '模型初判 + 人工双评', tone: 'violet' });
    d.node('st', { x: 830, y: 70, w: 132, h: 64, shape: 'db', label: '评测集', sub: '写回', tone: 'green' });
    d.node('rg', { x: 594, y: 205, w: 172, h: 56, label: '离线回归', sub: '修完，拿这道题再考', tone: 'aqua' });
    d.node('gr', { x: 332, y: 205, w: 172, h: 56, label: '灰度上线', sub: '先放一小部分流量', tone: 'aqua' });
    d.node('vf', { x: 90, y: 205, w: 152, h: 56, label: '效果验证', sub: '回到线上再看', tone: 'aqua' });
    d.edge('b1', 'on', 'ft', { label: '采样' });
    d.edge('b2', 'ft', 'jd');
    d.edge('b3', 'jd', 'st');
    d.edge('b4', 'st', 'rg', { from: 'b', to: 'r' });
    d.edge('b5', 'rg', 'gr');
    d.edge('b6', 'gr', 'vf');
    d.edge('b7', 'vf', 'on', { from: 't', to: 'b' });
    el.append(d.svg,
      h('p', { class: 'small muted', style: { marginTop: '8px' }, html: '<b>闭环的意思：</b>线上答砸的对话被自动捞出来，确认是真问题后绑上 <b>Case Bundle</b>（失败阶段 + 必要证据 + 预期改进），经专家核验写回评测集；修完先在离线再考一遍，过了再灰度回线上验证。' }),
      h('h4', { style: { margin: '16px 0 8px' } }, '踩过的坑：第一周跑出来的数据直接不能用 ', team()),
      bars(sc, { max: 100, items: [
        { label: '首周 · 会话合格率', value: 14.66, display: '14.66%', note: '4,112 个会话，数据直接不可用（还出过 64MB 上报失败）', tone: 'bad' },
        { label: '11/19 校准 · 会话宽松合格率', value: 90.95, display: '90.95%', note: '2,915 个会话 / 3,276 轮对话', tone: 'good' },
        { label: '11/19 校准 · 逐轮合格率', value: 93.34, display: '93.34%', note: '每日 9:00 推送日报 / 周报', tone: 'aqua' },
      ] }),
      h('ul', { style: { marginTop: '10px', fontSize: '14px', color: 'var(--text-2)' } },
        h('li', { html: '<b>顺序错了：</b>没按「逐轮 → 任务 → 会话」的顺序打标再合并。' }),
        h('li', { html: '<b>业务漏标：</b>开发和咨询两类对话，用了同一套工具调用规则。' }),
        h('li', { html: '<b>bad 判得太松 + 上报超限：</b>运维里正常出现的集群/实例名被误判成「幻觉」，且大对话触发过 <b>64MB 上报失败</b>。' })),
      callout('warn', '这个 90.95% 不能直接当成线上真实合格率', '挖掘链路自己还在校准中：它现阶段的核心价值是持续发现真实长尾、绑上 Case Bundle 源源不断给回归集补题。'));
    loop(sc, async () => {
      d.badge('st', '');
      await d.route(sc, ['b1', 'b2', 'b3'], { tone: 'red', label: '错题', dur: 620, ease: 'linear' });
      d.badge('st', '+1 题', 'good');
      await d.route(sc, ['b4', 'b5', 'b6', 'b7'], { tone: 'aqua', label: '修复版', dur: 560, ease: 'linear' });
    }, 500);
  }

  function agentOpsTraceTab(el, sc) {
    const MILES = [
      { dt: '11/02', tag: 'MVP', tone: 'blue', step: 0, msg: '<b>11/02 完成 AgentOps 挖掘 MVP：</b>打通「会话召回 → 意图拆分 → 三层评测 → 人工复核 → 处置回流」骨架，每日 9:00 推送日报/周报。' },
      { dt: '首周踩坑', tag: '14.66%', tone: 'bad', step: 2, msg: '<b>首周数据不可用（仅 14.66%）：</b>暴露打标顺序错、业务漏标、bad 判定过松，以及大对话触发 <b>64MB 上报失败</b>。' },
      { dt: '11/19', tag: '3,276 轮', tone: 'good', step: 2, msg: '<b>截至 11/19 校准重跑：</b>累计跑 <b>3,276 轮 / 2,915 会话</b>；会话宽松合格率 <b>90.95%</b>、逐轮 <b>93.34%</b>。' },
      { dt: '11/30', tag: '正式上线', tone: 'aqua', step: 3, msg: '<b>11/30 正式上线：</b>每条 badcase 强制绑定 <b>Case Bundle</b>（现场 + 证据 + 预期改进），进入专家核验队列。' },
      { dt: '12/07', tag: '首复盘 9 例', tone: 'violet', step: 4, msg: '<b>12/07 首次正式复盘：</b>专家核验产出 <b>9 个</b>可回归高价值 Case，正式写回离线回归集。' },
      { dt: '12/15 → 30', tag: '指标 + Trace', tone: 'orange', step: 4, msg: '<b>12/15</b> 把「补入评测集」纳入正式指标；<b>12/30</b> 排期 Trace 产品化上线，补全端到端全链路可观测。' },
    ];
    const d1 = diagram({ w: 920, h: 158 });
    const P = [
      { id: 'm0', x: 90, label: '① 会话召回', sub: '线上真实流量', icon: '🧲', tone: 'blue' },
      { id: 'm1', x: 274, label: '② 意图拆分', sub: '逐轮→任务→会话', icon: '✂️', tone: 'aqua' },
      { id: 'm2', x: 458, label: '③ 三层评测', sub: '规则+模型初判', icon: '⚖️', tone: 'violet' },
      { id: 'm3', x: 642, label: '④ 人工复核', sub: '专家核验打标', icon: '🧑', tone: 'orange' },
      { id: 'm4', x: 826, label: '⑤ 处置回流', sub: 'Case Bundle 入集', icon: '📦', tone: 'green' },
    ];
    P.forEach((n) => d1.node(n.id, { x: n.x, y: 76, w: 146, h: 62, label: n.label, sub: n.sub, icon: n.icon, tone: n.tone }));
    for (let i = 0; i < 4; i++) d1.edge('me' + i, 'm' + i, 'm' + (i + 1), { labelDy: 14 });
    d1.badge('m4', '每日 9:00 推报', 'good');

    let curM = 2;
    const msRow = h('div', { class: 'eb-ms-row' });
    const msDetail = h('div', { class: 'eb-verdict' });
    const msBtns = MILES.map((m, i) => {
      const b = h('button', { type: 'button', class: 'eb-ms tone-' + m.tone, onclick: () => { curM = i; paintM(); } },
        h('b', { class: 'mono' }, m.dt), h('small', null, m.tag));
      msRow.appendChild(b);
      return b;
    });
    function paintM() {
      const m = MILES[curM];
      msBtns.forEach((b, i) => b.classList.toggle('on', i === curM));
      P.forEach((n, i) => d1.set(n.id, i === m.step ? 'hot' : i < m.step ? 'good' : ''));
      msDetail.className = 'eb-verdict ' + (m.tone === 'bad' ? 'bad' : m.tone === 'orange' ? 'warn' : 'good');
      msDetail.innerHTML = m.msg;
    }

    const d2 = diagram({ w: 920, h: 214 });
    d2.node('tgw', { x: 112, y: 54, w: 176, h: 52, label: 'Gateway 控制面', sub: '请求入口与路由', icon: '🚦', tone: 'orange' });
    d2.node('tb', { x: 432, y: 54, w: 236, h: 52, shape: 'db', label: 'message_trace_binding', sub: '消息 ↔ Trace 绑定表', tone: 'blue' });
    d2.node('trt', { x: 112, y: 148, w: 176, h: 52, label: 'Runtime / 沙箱', sub: 'Agent 执行事件', icon: '📦', tone: 'aqua' });
    d2.node('ts', { x: 432, y: 148, w: 236, h: 52, shape: 'db', label: 'session_event / trace_span', sub: '结构化事件与 Span 明细', tone: 'violet' });
    d2.node('apm', { x: 790, y: 101, w: 196, h: 68, label: 'APM 可观测平台查询视图', sub: '按 spanId 实时关联', icon: '📡', tone: 'green' });
    d2.edge('te1', 'tgw', 'tb', { label: '写入绑定', labelDy: 14 });
    d2.edge('te2', 'trt', 'ts', { label: '落事件/Span', labelDy: 14 });
    d2.edge('te3', 'tb', 'apm', { toOff: -14, label: 'spanId 关联', labelDy: -13 });
    d2.edge('te4', 'ts', 'apm', { toOff: 14, label: 'spanId 关联', labelDy: 15 });
    d2.badge('apm', '非 Hive！', 'good');

    el.append(
      h('div', { class: 'row', style: { marginBottom: '8px' } }, h('b', null, 'AgentOps Badcase 挖掘五步流水线与里程碑（点时间点看进展）'), team()),
      h('div', { class: 'eb-svg-box' }, d1.svg),
      msRow, msDetail,
      h('div', { class: 'row', style: { margin: '14px 0 6px' } }, h('b', null, 'Trace 真实存储与查询链路'), chip('不是存 Hive！', 'good', true), chip('对比：前代体系是按天分区写 Hive + 接评测编排平台观测', 'gray', true)),
      h('div', { class: 'eb-svg-box' }, d2.svg));
    paintM();
    loop(sc, async () => {
      d2.set(['tgw', 'tb', 'trt', 'ts', 'apm'], '');
      d2.send(sc, 'te1', { tone: 'orange', dur: 480 });
      await d2.send(sc, 'te2', { tone: 'aqua', dur: 480 });
      d2.set(['tb', 'ts'], 'active');
      d2.send(sc, 'te3', { tone: 'blue', dur: 480 });
      await d2.send(sc, 'te4', { tone: 'violet', dur: 480 });
      d2.set('apm', 'good');
      await sc.sleep(1000);
    }, 260);
  }

  /* ============ 09 为什么这么设计 ============ */
  function snapSim(el) {
    const REC = { 'task-id': '1024', limit: '50' };
    const CALLS = [
      { label: '参数一模一样', args: { 'task-id': '1024', limit: '50' } },
      { label: '只有 limit 变了', args: { 'task-id': '1024', limit: '200' } },
      { label: '查的是另一个任务', args: { 'task-id': '2048', limit: '50' } },
    ];
    const DRIFT = ['limit', 'page_size'];
    const fp = (a, loose) => Object.keys(a).filter((k) => !loose || DRIFT.indexOf(k) < 0).sort().map((k) => k + '=' + a[k]).join(' & ');
    const cmd = (a) => 'data-cli task log ' + Object.keys(a).map((k) => '--' + k + ' ' + a[k]).join(' ');
    const out = h('div', { class: 'col' });
    function show(i) {
      const a = CALLS[i].args;
      const full = fp(a) === fp(REC), loose = fp(a, true) === fp(REC, true);
      const stepRow = (name, val, hit, skip) => h('div', { class: 'eb-j' + (skip ? ' skip' : hit ? '' : ' wrong') }, h('b', null, name), h('span', { class: 'eb-tag ' + (skip ? '' : hit ? 'ok' : 'no') }, skip ? '不用查了' : hit ? '命中' : '没命中'), h('span'), h('div', { class: 'eb-jd mono' }, val));
      out.textContent = '';
      out.append(
        h('div', { class: 'eb-k' }, 'Agent 这次发出的调用'), pre(cmd(a)),
        stepRow('第 1 层：完整指纹（所有参数都算）', fp(a), full),
        stepRow('第 2 层：业务锚点指纹（忽略 limit、page_size）', fp(a, true), loose, full),
        h('div', { class: 'eb-verdict ' + (full ? 'good' : loose ? 'warn' : 'bad'), html: full ? '<b>直接返回录好的结果。</b>Agent 拿到的数据和录制那天一模一样。' : loose ? '<b>降级返回。</b>查的还是同一个任务，只是多要了几行。这类字段每次都可能不同，不该因为它就判失败。' : '<b>判调用失败并上报，不回源。</b>去打真实下游的话，数据天天在变，同一道题今天和明天就不是同一道题了。' }));
    }
    el.append(
      h('p', { html: '评测要可复现：同一道题，这周跑和下周跑，Agent 看到的世界得一样。所以外部工具的返回值走<b>双层受控回放</b>：小响应走请求指纹，大响应在对象存储冻结现场按实际参数取数。' }),
      h('div', { class: 'grid c2 eb-top' },
        h('div', { class: 'card col' }, h('h4', null, '录制时存下的调用 ', chip('命令是示意', 'gray')), pre(cmd(REC)),
          h('div', { class: 'small', style: { color: 'var(--text-2)' } }, '选一个 Agent 在评测时发出的调用：'),
          seg({ options: CALLS.map((c, i) => ({ value: i, label: c.label })), value: 0, onChange: show })),
        h('div', { class: 'card col' }, out)),
      h('div', { class: 'grid c2 eb-top', style: { marginTop: '10px' } },
        h('div', { class: 'eb-mini-note', html: '<b>📼 小快照（轻量 CLI 返回）：</b>按请求指纹直接回放录制结果；未命中立刻判失败，<b>绝不偷偷回源</b>。' }),
        h('div', { class: 'eb-mini-note on', html: '<b>🗄️ 大快照（海量日志 / 大表结果）：</b>在 <b>对象存储</b> 冻结当时全量现场，回放时再按 Agent 实际传入的 <code>filter / limit / offset</code> 动态取数截取。' })));
    show(0);
  }
  function judgeCalib(el) {
    const out = h('div', { class: 'grid c3' });
    function upd(bad) {
      const good = 100 - bad;
      out.textContent = '';
      [['一致率', good + '%', '和人工标注一致的比例', 'good'], ['好题放行率（TPR）', '100%', good + ' 道好题全放行', 'good'], ['坏题拦截率（TNR）', '0%', bad + ' 道坏题一道没拦住', 'bad']].forEach(([l, v, n, tone]) => {
        out.appendChild(h('div', { class: 'metric tone-' + tone }, h('div', { class: 'mv' }, v), h('div', { class: 'ml' }, l), h('div', { class: 'mn' }, n)));
      });
    }
    el.append(
      h('p', { html: '让模型当裁判，第一反应是看它和人工标注的<b>一致率</b>。这个数会骗人。假设有 100 道题，裁判是个「老好人」，<b>不管什么都判通过</b>。拖一下滑块，看坏题占多少时它的一致率还很好看：' }),
      h('div', { class: 'row', style: { margin: '8px 0 12px' } }, slider({ label: '100 道题里坏题有', min: 1, max: 30, step: 1, value: 5, fmt: (v) => v + ' 道', onInput: upd }), chip('演示数据', 'gray')),
      out,
      h('ul', { style: { marginTop: '12px', fontSize: '14px', color: 'var(--text-2)' } },
        h('li', { html: '所以把裁判当成一个分类器来校准：拿人工盲审的标注集，<b>好题放行率和坏题拦截率分开算</b>。坏题少的时候，一致率高不说明任何问题。' }),
        h('li', { html: '裁判用独立的模型；标准答案和被评回答的顺序随机；再加抽样人评。' }),
        h('li', { html: '最要紧的一条：<b>能用脚本确定判的，根本不交给裁判</b>。' })));
    upd(5);
  }

  /* ============ 07 五个场景，五种可视化打分 ============ */
  function fiveScenarios(scope) {
    function devTab(el, sc) {
      const d = diagram({ w: 920, h: 214 });
      d.node('a1', { x: 112, y: 58, w: 176, h: 56, label: '公开集 ADE-bench', sub: '75 个真实数据工程任务', icon: '🌍', tone: 'blue' });
      d.node('a2', { x: 454, y: 58, w: 238, h: 56, label: 'dbt run 物化 · 双判', sub: '表存在 + 逐行逐列全一致', icon: '🗄️', tone: 'aqua' });
      d.node('a3', { x: 800, y: 58, w: 176, h: 56, label: '59 / 75（目标 58）', sub: '对照 52/75 · 超目标线', icon: '✅', tone: 'green' });
      d.node('b1', { x: 112, y: 158, w: 176, h: 56, label: '域内集搬云', sub: '110 题 · 沿用融合端机评', icon: '🏢', tone: 'violet' });
      d.node('b2', { x: 454, y: 158, w: 238, h: 56, label: '解析工具 AST + 结果集比对', sub: 'Spark NVL≡Presto COALESCE', icon: '🌳', tone: 'orange' });
      d.node('b3', { x: 800, y: 158, w: 176, h: 56, label: '73 / 110 = 66.36%', sub: '2/1/0 三档 · 7 过程指标', icon: '📊', tone: 'aqua' });
      d.edge('ea1', 'a1', 'a2', { label: 'dbt run 物化', labelDy: 15 });
      d.edge('ea2', 'a2', 'a3', { label: '存在+全相等', labelDy: 15 });
      d.edge('eb1', 'b1', 'b2', { label: '方言等价归一', labelDy: 15 });
      d.edge('eb2', 'b2', 'b3', { label: '机人差 ≤ 5pp', labelDy: 15 });
      el.append(
        h('div', { class: 'row', style: { marginBottom: '8px' } }, team(), chip('无独立「SQL 改写准确性」指标', 'violet', true)),
        h('div', { class: 'eb-svg-box' }, d.svg),
        h('div', { style: { marginTop: '12px' } }, bars(sc, { max: 100, items: [
          { label: 'ADE-bench 实验组', value: 78.67, display: '59 / 75（78.67%）', note: '超目标线 58/75', tone: 'good' },
          { label: 'ADE-bench 目标线', value: 77.33, display: '58 / 75（77.33%）', tone: 'aqua' },
          { label: '对照组（Claude Code + GLM5.2）', value: 69.33, display: '52 / 75（69.33%）', note: '同题对照领先 +7 题', tone: 'gray' },
          { label: '域内开发集（110 题）', value: 66.36, display: '73 / 110（66.36%）', note: '测试成功率与 Case 通过率拆开记', tone: 'violet' },
        ] })),
        h('div', { class: 'row', style: { marginTop: '10px' } },
          chip('「意图识别准确率」仅是开发过程指标', 'blue', true),
          chip('机评人评差 ≤ 5pp', 'violet', true),
          chip('缺评分直接算失败', 'red', true)));
      loop(sc, async () => {
        d.set(['a1', 'a2', 'a3', 'b1', 'b2', 'b3'], '');
        d.send(sc, 'ea1', { tone: 'blue', dur: 520 });
        await d.send(sc, 'eb1', { tone: 'violet', dur: 520 });
        d.set(['a2', 'b2'], 'active');
        d.send(sc, 'ea2', { tone: 'aqua', dur: 520 });
        await d.send(sc, 'eb2', { tone: 'orange', dur: 520 });
        d.set(['a3', 'b3'], 'good');
        await sc.sleep(1000);
      }, 260);
    }

    function opsTab(el, sc) {
      const d = diagram({ w: 920, h: 204 });
      d.node('s0', { x: 108, y: 102, w: 168, h: 64, label: '四维打分 (1–5)', sub: '根因/建议 · 准与全', icon: '🩺', tone: 'blue' });
      d.node('s1', { x: 438, y: 54, w: 244, h: 50, label: '根因分 = 80%准 + 20%全', sub: '主结论错再全也救不回', icon: '🎯', tone: 'violet' });
      d.node('s2', { x: 438, y: 152, w: 244, h: 50, label: '建议分 = 80%对 + 20%全', sub: '与根因分各自独立汇总', icon: '💊', tone: 'orange' });
      d.node('s3', { x: 794, y: 102, w: 184, h: 64, label: '各自 ≥ 4 分才过', sub: '不做跨维度平均', icon: '🚦', tone: 'green' });
      d.edge('e1', 's0', 's1', { fromOff: -12, label: '独立合成', labelDy: -14 });
      d.edge('e2', 's0', 's2', { fromOff: 12, label: '独立合成', labelDy: 15 });
      d.edge('e3', 's1', 's3', { toOff: -12, label: '根因准确率', labelDy: -14 });
      d.edge('e4', 's2', 's3', { toOff: 12, label: '建议有效率', labelDy: 15 });
      d.badge('s3', '严禁跨维平均', 'red');
      el.append(
        h('div', { class: 'row', style: { marginBottom: '8px' } }, team(), chip('254 条新集 = 206 线上真实 + 48 DTS 重保', 'orange', true)),
        h('div', { class: 'eb-svg-box' }, d.svg),
        h('div', { style: { marginTop: '12px' } }, bars(sc, { max: 100, items: [
          { label: '旧版 291 条口径', value: 96.91, display: '96.91%', note: '其中 241 条答案在报错原文里', tone: 'gray' },
          { label: '新版 254 条口径（206 + 48 DTS）', value: 96.6, display: '约 96.6%', note: '仅作防退化基线，不代表真实能力上限（见第 11 节）', tone: 'warn' },
        ] })),
        h('div', { class: 'row', style: { marginTop: '10px' } },
          chip('标准答案不进模型输入', 'yellow', true),
          chip('技术失败留在分母里', 'red', true),
          chip('第 06 节可亲手试打分', 'blue', true)));
      loop(sc, async () => {
        d.set(['s0', 's1', 's2', 's3'], '');
        d.set('s0', 'active');
        d.send(sc, 'e1', { tone: 'violet', dur: 500 });
        await d.send(sc, 'e2', { tone: 'orange', dur: 500 });
        d.set(['s1', 's2'], 'active');
        d.send(sc, 'e3', { tone: 'violet', dur: 500 });
        await d.send(sc, 'e4', { tone: 'orange', dur: 500 });
        d.set('s3', 'good');
        await sc.sleep(1000);
      }, 260);
    }

    function searchTab(el, sc) {
      const RANKS = [
        { k: 1, lab: '🥇 排第 1 名', pct: 100, tone: 'good', txt: '首条即命中专家确认的标准表，拿到该题满分。' },
        { k: 2, lab: '🥈 排第 2 名', pct: 67, tone: 'aqua', txt: '排在第 2 位：仍算命中，但按 TOP3 加权衰减折损得分。' },
        { k: 3, lab: '🥉 排第 3 名', pct: 33, tone: 'warn', txt: '勉强挤进 Top-3：得分大幅衰减，需查排序策略。' },
        { k: 0, lab: '❌ 未进前 3', pct: 0, tone: 'bad', txt: '直接记 0 分，并标出错题归因：漏召回 / 知识未覆盖 / Agent 能力问题。' },
      ];
      let cur = 0;
      const barWrap = h('div', { class: 'col' });
      const msg = h('div', { class: 'eb-verdict' });
      function paint() {
        const r = RANKS[cur];
        barWrap.textContent = '';
        barWrap.appendChild(h('div', { class: 'eb-pbar tone-' + r.tone },
          h('div', { class: 'eb-pbar-h' }, h('span', null, 'TOP3 加权衰减示意（引入找数专项题集 · 专家多轮精标）'), h('b', { class: 'mono' }, r.pct + '% 权重')),
          h('div', { class: 'eb-pbar-t' }, h('i', { style: { width: Math.max(2, r.pct) + '%' } }))));
        msg.className = 'eb-verdict ' + (r.tone === 'bad' ? 'bad' : r.tone === 'warn' ? 'warn' : 'good');
        msg.textContent = r.txt;
      }
      el.append(
        h('div', { class: 'row', style: { marginBottom: '8px' } }, team(), chip('引入找数专项题集（仅十几道 · 制作成本高）', 'orange', true)),
        h('div', { class: 'card col' },
          h('div', { class: 'row' }, h('span', { class: 'eb-k' }, '点看推荐排名怎么扣分'),
            seg({ options: RANKS.map((r, i) => ({ value: i, label: r.lab })), value: 0, onChange: (v) => { cur = v; paint(); } })),
          barWrap, msg),
        h('div', { style: { marginTop: '12px' } }, bars(sc, { max: 100, items: [
          { label: '引入前基线准确率', value: 45.42, display: '45.42%', tone: 'gray' },
          { label: '引入找数专项集后准确率', value: 62.32, display: '62.32%（+16.9pp）', tone: 'good' },
        ] })),
        h('div', { class: 'row', style: { marginTop: '10px' } },
          h('span', { class: 'eb-k' }, '5 类题型：'),
          ['语义找表', '字段含义', '枚举说明', '指标解释', '跨表关联'].map((t) => chip(t, 'blue', true))),
        h('div', { class: 'row', style: { marginTop: '6px' } },
          h('span', { class: 'eb-k' }, '错题三归因：'),
          ['漏召回', '知识没覆盖', 'Agent 能力问题'].map((t) => chip(t, 'orange', true))));
      paint();
    }

    function qaTab(el, sc) {
      const d = diagram({ w: 920, h: 204 });
      d.node('q0', { x: 108, y: 102, w: 164, h: 62, label: '198 条标准题', sub: '通用问答全集', icon: '💬', tone: 'blue' });
      d.node('q1', { x: 446, y: 54, w: 240, h: 50, label: '质量闸 · 五档 ≥ 75 分', sub: '≥75 分占比 74.62%', icon: '✅', tone: 'green' });
      d.node('q2', { x: 446, y: 152, w: 240, h: 50, label: '成本闸 · Token/时延/单价', sub: '答对但贵一倍照样不过', icon: '💰', tone: 'orange' });
      d.node('q3', { x: 794, y: 102, w: 184, h: 62, label: '质效双过才算好', sub: '多口径需先统一', icon: '🏆', tone: 'aqua' });
      d.edge('e1', 'q0', 'q1', { fromOff: -12, label: '五档评分', labelDy: -14 });
      d.edge('e2', 'q0', 'q2', { fromOff: 12, label: '同步计量', labelDy: 15 });
      d.edge('e3', 'q1', 'q3', { toOff: -12, label: '多口径', labelDy: -14 });
      d.edge('e4', 'q2', 'q3', { toOff: 12, label: '-35% Token', labelDy: 15 });
      d.badge('q1', '74.62% / 87.63%', 'good');
      d.badge('q2', 'Token -35%', 'orange');
      el.append(
        h('div', { class: 'row', style: { marginBottom: '8px' } }, team(), chip('存在多口径分母 · 需先锁口径再比涨跌', 'warn', true)),
        h('div', { class: 'eb-svg-box' }, d.svg),
        h('div', { style: { marginTop: '12px' } }, bars(sc, { max: 100, items: [
          { label: '五档评分 ≥ 75 分占比（198 题）', value: 74.62, display: '74.62%', note: '严格达标档位口径', tone: 'blue' },
          { label: '多口径准确率数据（版本 A / B）', value: 87.63, display: '86.77% / 87.63%', note: '不同统计口径并存，对外汇报须明确分母', tone: 'good' },
          { label: '单轮 Token 消耗降幅', value: 35, display: '下降 35%', note: '质量稳住的同时压低成本', tone: 'aqua' },
        ] })));
      loop(sc, async () => {
        d.set(['q0', 'q1', 'q2', 'q3'], '');
        d.set('q0', 'active');
        d.send(sc, 'e1', { tone: 'green', dur: 500 });
        await d.send(sc, 'e2', { tone: 'orange', dur: 500 });
        d.set(['q1', 'q2'], 'active');
        d.send(sc, 'e3', { tone: 'green', dur: 500 });
        await d.send(sc, 'e4', { tone: 'orange', dur: 500 });
        d.set('q3', 'good');
        await sc.sleep(1000);
      }, 260);
    }

    function diTab(el, sc) {
      const d = diagram({ w: 920, h: 186 });
      d.node('i0', { x: 106, y: 92, w: 172, h: 62, label: '数据集成运维用例', sub: '同步链路诊断与排障', icon: '🔄', tone: 'blue' });
      d.node('i1', { x: 382, y: 92, w: 188, h: 62, label: '受控回放 + 轨迹校验', sub: 'CLI 快照 + 工具证据', icon: '📼', tone: 'aqua' });
      d.node('i2', { x: 646, y: 92, w: 162, h: 62, label: '通过率判定', sub: '端到端任务通过', icon: '✅', tone: 'green' });
      d.node('i3', { x: 842, y: 92, w: 132, h: 62, label: '100% 达标', sub: '样本偏小待扩', icon: '📌', tone: 'orange' });
      d.edge('ie1', 'i0', 'i1', { label: 'QA 沙箱跑', labelDy: 15 });
      d.edge('ie2', 'i1', 'i2', { label: '确定性校验', labelDy: 15 });
      d.edge('ie3', 'i2', 'i3', { label: '当前水位', labelDy: 15 });
      d.badge('i3', '需扩容样本', 'warn');
      el.append(
        h('div', { class: 'row', style: { marginBottom: '8px' } }, team(), chip('五大场景之一 · 按通过率评估', 'aqua', true)),
        h('div', { class: 'eb-svg-box' }, d.svg),
        h('div', { style: { marginTop: '12px' } }, bars(sc, { max: 100, items: [
          { label: '数据集成运维当前准确率', value: 100, display: '100%', note: '样本规模偏小，当前仅代表基础链路防退化，下阶段补齐复杂同步排障题', tone: 'aqua' },
        ] })),
        h('div', { class: 'row', style: { marginTop: '10px' } },
          chip('看端到端通过率', 'good', true),
          chip('已暴露短板：样本规模偏小', 'warn', true)));
      loop(sc, async () => {
        d.set(['i0', 'i1', 'i2', 'i3'], '');
        for (let k = 0; k < 3; k++) {
          d.set('i' + k, 'active');
          await d.send(sc, 'ie' + (k + 1), { tone: ['blue', 'aqua', 'green'][k], dur: 500 });
        }
        d.set('i3', 'good');
        await sc.sleep(1000);
      }, 260);
    }

    return tabs(scope, [
      { label: '🛠 数据开发', render: devTab },
      { label: '🩺 智能运维', render: opsTab },
      { label: '🔎 找数问数', render: searchTab },
      { label: '💬 通用问答', render: qaTab },
      { label: '🔄 数据集成运维', render: diTab },
    ]);
  }

  /* ============ 09(a) 评分器三层路由互动漏斗 ============ */
  function tierRouterDemo(el, sc) {
    const CHECKS = [
      { id: 0, lab: '路由 / 工具调用序列', tier: 't1', tone: 'green', why: '确定性最高：脚本直接核对事件流，0 延迟、0 漂移。' },
      { id: 1, lab: 'SQL 方言与 AST 等价', tier: 't1', tone: 'green', why: '语法树归一化后直接比对，写法不同意思相同也能稳定判对。' },
      { id: 2, lab: '执行结果集核对', tier: 't1', tone: 'green', why: '换结构 AST 认不出时实跑比结果，依然留在代码层不交给模型。' },
      { id: 3, lab: '根因分析 / 建议好不好', tier: 't2', tone: 'violet', why: '开放语义代码判不了，才下放到模型裁判按冻结细则打分。' },
      { id: 4, lab: '校验裁判打得准不准', tier: 't3', tone: 'magenta', why: '人工最准也最贵，只用在盲审标答、双评与抽样校准前两层。' },
    ];
    const d = diagram({ w: 920, h: 236 });
    d.node('in', { x: 116, y: 118, w: 184, h: 64, label: '待评检查项', sub: '能往上放绝不往下放', icon: '📥', tone: 'blue' });
    d.node('t1', { x: 632, y: 46, w: 344, h: 50, label: '① 代码 / AST 硬规则层', sub: '快 · 便宜 · 每次结果一模一样', icon: '⚡', tone: 'green' });
    d.node('t2', { x: 632, y: 118, w: 344, h: 50, label: '② 模型裁判层（LLM-as-Judge）', sub: '读得懂开放语义 · 会看走眼必须校准', icon: '⚖️', tone: 'violet' });
    d.node('t3', { x: 632, y: 190, w: 344, h: 50, label: '③ 人工专家层', sub: '最准最贵 · 只做抽检与校准', icon: '🧑', tone: 'magenta' });
    d.edge('e_t1', 'in', 't1', { fromOff: -16, label: '优先硬判', labelDy: -13 });
    d.edge('e_t2', 'in', 't2', { label: '开放语义', labelDy: 14 });
    d.edge('e_t3', 'in', 't3', { fromOff: 16, label: '抽检校准', labelDy: 14 });

    let run = null;
    const msg = h('div', { class: 'eb-verdict good' });
    function pick(idx) {
      if (run) run.dispose();
      const my = run = sc.child();
      const c = CHECKS[idx];
      d.reset();
      d.label('in', c.lab, '自动分配到最高确定层');
      ['t1', 't2', 't3'].forEach((t) => {
        d.set(t, t === c.tier ? 'active' : 'dim');
        d.set('e_' + t, t === c.tier ? 'active flow' : 'dim');
        d.badge(t, t === c.tier ? '停在这一层' : '', c.tone);
      });
      msg.innerHTML = '<b>' + c.lab + '：</b>' + c.why;
      (async () => {
        d.set('in', 'hot');
        await d.send(my, 'e_' + c.tier, { tone: c.tone, label: '路由', dur: 520 });
        d.set(c.tier, 'good');
      })();
    }
    el.append(
      h('div', { class: 'row', style: { marginBottom: '10px' } },
        h('span', { class: 'eb-k' }, '点一个检查项，看它停在哪层'),
        seg({ options: CHECKS.map((c) => ({ value: c.id, label: c.lab })), value: 0, onChange: pick })),
      h('div', { class: 'eb-svg-box' }, d.svg),
      h('div', { style: { marginTop: '10px' } }, msg));
    pick(0);
  }

  /* ============ 09(c) 三条统计纪律：故意违规试试看 ============ */
  function disciplineLab(el) {
    const RULES = [
      { key: 'leak', lab: '🙈 违规①：把标准答案塞进模型输入' },
      { key: 'drop', lab: '🧾 违规②：偷偷摘掉 2 道超时题' },
      { key: 'mix', lab: '✂️ 违规③：不拆流程失败，全算模型答错' },
    ];
    const st = { leak: false, drop: false, mix: false };
    const mBox = h('div', { class: 'grid c3' });
    const dots = h('div', { class: 'eb-dots30' });
    const msg = h('div', { class: 'eb-verdict' });
    const btns = RULES.map((r) => {
      const b = h('button', { type: 'button', class: 'eb-lock', onclick: () => { st[r.key] = !st[r.key]; paint(); } }, r.lab);
      return b;
    });
    function paint() {
      RULES.forEach((r, i) => {
        btns[i].classList.toggle('viol', st[r.key]);
        btns[i].textContent = (st[r.key] ? '🚨 已触发 · ' : '✅ 守住 · ') + r.lab.slice(2);
      });
      const pass = st.leak ? 29 : 24;
      const fail = st.leak ? 1 : 4;
      const tech = st.leak ? 0 : 2;
      const denom = st.drop ? 30 - tech : 30;
      const passRate = (pass / denom) * 100;
      const runRate = st.drop ? 100 : ((30 - tech) / 30) * 100;
      const badAny = st.leak || st.drop || st.mix;

      mBox.textContent = '';
      [
        ['测试成功率（跑没跑完）', st.mix ? '未拆分' : runRate.toFixed(1) + '%', st.mix ? '环境挂混进了能力分' : (30 - tech) + ' / ' + denom + ' 正常跑完', st.mix ? 'warn' : 'blue'],
        ['Case 通过率（答得对不对）', passRate.toFixed(1) + '%', pass + ' / ' + denom + (st.leak ? '（开卷作弊虚高！）' : st.drop ? '（少算 2 题虚高 +5.7pp！）' : '（真实口径）'), st.leak || st.drop ? 'bad' : 'good'],
        ['数据可信度', badAny ? '已污染' : '可信', badAny ? '拿去汇报会误导发版决策' : '三条纪律全守住', badAny ? 'bad' : 'good'],
      ].forEach(([l, v, n, tone]) => {
        mBox.appendChild(h('div', { class: 'metric tone-' + tone }, h('div', { class: 'mv' }, v), h('div', { class: 'ml' }, l), h('div', { class: 'mn' }, n)));
      });

      dots.textContent = '';
      for (let i = 0; i < pass; i++) dots.appendChild(h('i', { class: 'eb-d30 ok', title: '通过' }));
      for (let i = 0; i < fail; i++) dots.appendChild(h('i', { class: 'eb-d30 no', title: '模型答错' }));
      for (let i = 0; i < tech; i++) dots.appendChild(h('i', { class: 'eb-d30 ' + (st.drop ? 'gone' : st.mix ? 'no' : 'env'), title: st.drop ? '被偷偷摘掉' : st.mix ? '环境锅算模型错' : '技术失败留分母' }));

      msg.className = 'eb-verdict ' + (badAny ? 'bad' : 'good');
      msg.innerHTML = st.leak
        ? '<b>开卷作弊：</b>标准答案进了模型输入，通过率假飙到 <b>' + passRate.toFixed(1) + '%</b>，彻底失去评测意义。'
        : st.drop
          ? '<b>偷改分母：</b>把 2 道超时题摘掉，通过率凭空从 <b>80.0%</b> 虚涨成 <b>85.7%</b>。技术失败必须带空结果留在分母里。'
          : st.mix
            ? '<b>归因混杂：</b>不拆「测试成功率」和「Case 通过率」，沙箱超时就会直接拉低模型分，研发白背环境锅。'
            : '<b>三条纪律全守住（演示 30 题 = 24 过 + 4 错 + 2 超时）：</b>标准答案只进评分阶段、超时留分母、流程与能力分开记。点上方按钮试试「故意违规」会发生什么。';
    }
    el.append(
      h('div', { class: 'row', style: { marginBottom: '12px' } }, btns),
      mBox,
      h('div', { class: 'card col', style: { marginTop: '12px' } },
        h('div', { class: 'row' }, h('span', { class: 'eb-k' }, '30 题分母透视图'), h('span', { class: 'grow' }),
          h('span', { class: 'small muted' }, '🟢 通过　🔴 错　⚪ 技术失败　⬜ 被摘掉')),
        dots, msg));
    paint();
  }

  /* ============ 10 提速 10 倍以上：30 题同台竞速 + 每日冒烟分层 ============ */
  function speedRaceLab(scope) {
    const LEVERS = [
      { k: 'tier', lab: '⚡ 评分分层（硬规则拦前）', factor: 2.2 },
      { k: 'snap', lab: '📼 快照回放（未命中即败不回源）', factor: 2.4 },
      { k: 'conc', lab: '🚀 独立沙箱并发（429 退避重试）', factor: 2.5 },
      { k: 'clean', lab: '🧹 环境失败归类重跑 + 题集分层', factor: 1.5 },
    ];
    const on = { tier: true, snap: true, conc: true, clean: true };
    let mode = 'full';
    let raceSc = null;

    const leverRow = h('div', { class: 'row' });
    const leverBtns = LEVERS.map((lv) => {
      const b = h('button', { type: 'button', class: 'eb-lock on', onclick: () => { on[lv.k] = !on[lv.k]; updLevers(); runRace(); } });
      leverRow.appendChild(b);
      return b;
    });

    const slowDots = h('div', { class: 'eb-dots30' }), fastDots = h('div', { class: 'eb-dots30' });
    const slowBar = h('i'), fastBar = h('i');
    const slowTxt = h('b', { class: 'mono' }), fastTxt = h('b', { class: 'mono' });
    const fastLab = h('span');
    const gainBadge = h('span');
    const verdict = h('div', { class: 'eb-verdict' });

    function calcSpeedup() {
      let sp = 1;
      LEVERS.forEach((lv) => { if (on[lv.k]) sp *= lv.factor; });
      return sp;
    }
    function updLevers() {
      LEVERS.forEach((lv, i) => {
        leverBtns[i].classList.toggle('on', on[lv.k]);
        leverBtns[i].textContent = (on[lv.k] ? '✓ ' : '✗ ') + lv.lab;
      });
      const sp = calcSpeedup();
      const allOn = sp >= 10;
      gainBadge.textContent = '';
      gainBadge.appendChild(chip(mode === 'smoke' ? '每日冒烟 · 10 题全绿早停' : allOn ? '综合提速 10× 以上' : '当前仅约 ' + sp.toFixed(1) + '×（未全开）', mode === 'smoke' || allOn ? 'good' : 'warn'));
      fastLab.textContent = mode === 'smoke'
        ? '🔥 每日冒烟（10 题全绿早停 · 其余留给发版全量）'
        : '🚀 发版全量（动态并发 + 429 退避 · 灰格=免裁判）';
      const offNames = LEVERS.filter((lv) => !on[lv.k]).map((lv) => lv.lab.slice(2));
      verdict.className = 'eb-verdict ' + (mode === 'smoke' || allOn ? 'good' : 'warn');
      verdict.innerHTML = mode === 'smoke'
        ? '<b>题集分层：</b>日常开发每日冒烟只跑 <b>10 条核心用例</b>，全绿立即早停省算力；<b>全量回归按发版周期调度</b>。环境故障单独归类自动重跑，不污染用例通过率。'
        : allOn
          ? '<b>四项全开，30 题端到端提速 10 倍以上：</b>动态并发遇 <b>429</b> 自动退避重试；灰格是硬规则直接拦下、免送模型裁判的题。<b>绝不缓存模型推理</b>，回放的只有外部工具返回值！'
          : '<b>关掉了「' + offNames.join('、') + '」：</b>速度立刻掉到约 <b>' + sp.toFixed(1) + '×</b>，瓶颈重新卡在排队/等下游/等裁判。';
    }

    function runRace() {
      if (raceSc) raceSc.dispose();
      const sc = raceSc = scope.child();
      const sp = calcSpeedup();
      const targetN = mode === 'smoke' ? 10 : 30;
      slowDots.textContent = ''; fastDots.textContent = '';
      const sEls = [], fEls = [];
      for (let i = 0; i < 30; i++) {
        const s = h('i', { class: 'eb-d30 pend' }), f = h('i', { class: 'eb-d30 ' + (i >= targetN ? 'gone' : 'pend') });
        slowDots.appendChild(s); fastDots.appendChild(f);
        sEls.push(s); fEls.push(f);
      }
      slowBar.style.width = '0%'; fastBar.style.width = '0%';
      slowTxt.textContent = '0 / 30 题 · 串行排队中';
      fastTxt.textContent = '0 / ' + targetN + ' 题 · 起跑';

      (async () => {
        for (let i = 0; i < 30; i++) {
          await sc.sleep(170);
          sEls[i].className = 'eb-d30 ' + (i % 11 === 10 ? 'env' : 'slow');
          slowBar.style.width = (((i + 1) / 30) * 100).toFixed(0) + '%';
          slowTxt.textContent = (i + 1) + ' / 30 题' + (i === 29 ? ' · 耗时 3–4 小时' : ' · 排队等下游/裁判');
        }
      })();

      (async () => {
        const batch = on.conc ? (mode === 'smoke' ? 5 : 6) : 1;
        const stepMs = Math.max(45, Math.round((170 * batch) / sp));
        let done = 0;
        while (done < targetN) {
          await sc.sleep(stepMs);
          for (let j = 0; j < batch && done < targetN; j++, done++) {
            const skipJudge = mode === 'full' && on.tier && (done % 5 === 4);
            fEls[done].className = 'eb-d30 ' + (skipJudge ? 'env' : 'ok');
          }
          fastBar.style.width = ((done / targetN) * 100).toFixed(0) + '%';
          fastTxt.textContent = done + ' / ' + targetN + ' 题' + (done === targetN ? (mode === 'smoke' ? ' · 全绿提前收工！' : sp >= 10 ? ' · 冲线！（提速 10×+）' : ' · 完成（约 ' + sp.toFixed(1) + '×）') : ' · 动态并发推进');
        }
      })();
    }

    const modeSeg = seg({
      options: [{ value: 'full', label: '📦 发版全量 30 题' }, { value: 'smoke', label: '🔥 每日冒烟 10 题' }],
      value: 'full',
      onChange: (v) => { mode = v; updLevers(); runRace(); },
    });
    const st = stage({
      bar: [modeSeg, gainBadge, h('span', { class: 'grow' }), btn('▶ 重新竞速', { kind: 'primary', sm: true, onClick: runRace })],
      body: h('div', { class: 'col' },
        h('div', { class: 'eb-k' }, '点开关测试每项优化贡献了多少速度：'),
        leverRow,
        h('div', { class: 'eb-race bad' },
          h('div', { class: 'eb-pbar-h' }, h('span', null, '🐢 优化前（3–4 小时 · 串行直连下游 · 全送裁判）'), slowTxt),
          h('div', { class: 'eb-pbar-t' }, slowBar),
          slowDots),
        h('div', { class: 'eb-race good' },
          h('div', { class: 'eb-pbar-h' }, fastLab, fastTxt),
          h('div', { class: 'eb-pbar-t' }, fastBar),
          fastDots)),
      foot: h('div', { class: 'col' },
        verdict,
        h('div', { class: 'grid c2 eb-top' },
          h('div', { class: 'eb-mini-note' }, h('b', null, '⚠️ 口径如实说：'), '优化前 30 题 3–4 小时有记录；优化后绝对分钟数待拆环境/执行/评分三段实测中位数，故报「10 倍以上」。'),
          h('div', { class: 'eb-mini-note on', html: '<b>🕳️ 千万别说错：</b>提速靠回放<b>外部工具返回值</b>，被测 Agent 每次推理都是真的——缓存模型回答会让回归彻底失效。' }))),
    });
    updLevers();
    whenVisible(scope, st.el, () => runRace(), 0.2);
    return st.el;
  }

  /* ============ 11 评测自己的缺点：8 块生产短板警示灯矩阵 ============ */
  function weaknessRadar(scope) {
    const ITEMS = [
      { id: 0, icon: '🎈', name: '区分度不足', tag: '96% 假象', tone: 'bad', what: '旧 291 条里 <b>241 条（82.82%）</b>答案就在报错原文里；新 254 条约 <b>96.6%</b> 仅说明简单题稳，无法验证复杂因果推理；badcase 样本少、难题构造成本高。', fix: '全过的简单题降级为回归门禁题；能力集另补复杂因果推理难题与线上长尾。', bar: ['旧运维集答案直白题占比', 82.82, '241 / 291（82.82%）', 'warn'] },
      { id: 1, icon: '📐', name: '口径版本多', tag: '易被质疑', tone: 'orange', what: '同一场景存在多版题集和不同分母：例如通用问答并存 <b>74.62% / 86.77% / 87.63%</b>，运维跨 291/206/254 口径，对外汇报极易被质疑真实性。', fix: '先把统一口径表完全定死（锁题集、分母、达标线），再统计版本涨跌。' },
      { id: 2, icon: '⚡', name: '稳定性长尾', tag: '89.47% 低谷', tone: 'red', what: 'Gateway 过重、沙箱冷启动与容量不足、并发交接异常、模型依赖四类故障反复出现，历史回答成功率曾跌至 <b>89.47% / 91.74%</b> 周度低谷。', fix: '全场景推广「测试成功率 vs Case 通过率」双拆分，环境失败单独归类自动重跑。', bar: ['历史周度回答成功率低谷', 89.47, '89.47% / 91.74%', 'bad'] },
      { id: 3, icon: '📉', name: '真实深度不足', tag: '84.6% 机器流量', tone: 'warn', what: '11 月单轮会话占 <b>74.13%</b>、每会话均仅 <b>2.89 轮</b>；自动化任务集一周 <b>154 Task 仅 43 通过、111 待改</b>；<b>自动化流量占 84.6%</b>，大盘体量容易被机器消息撑大。', fix: '大盘报表强制拆「真实人工会话 vs 自动化流量」，盯住多轮复杂任务完成率。', bar: ['自动化流量占大盘比例', 84.6, '84.6%（易虚胖）', 'warn'] },
      { id: 4, icon: '🧱', name: '架构债未清偿', tag: '动态编排框架 MVP', tone: 'violet', what: '用户级工作空间、统一上下文/记忆、业务知识治理仍在建设中；<b>动态编排框架仅为 MVP</b>，动态编排和跨 Harness 恢复尚未达生产可用。', fix: '按阶段清偿底座债，先稳住核心单链路质量门禁，再逐步开放跨 Harness 动态编排。' },
      { id: 5, icon: '🧩', name: '覆盖硬缺口', tag: '4 大盲区', tone: 'orange', what: '<b>EMR Spark</b> 样本量少；<b>Flink UI 无法 Mock</b>（性能诊断接不进来）；<b>找数专项题集仅十几道</b>；<b>数据集成运维样本规模偏小</b>。', fix: '补齐可回放的后端接口快照，高成本场景结合专家复盘与半自动造题持续扩容。' },
      { id: 6, icon: '🕳️', name: '挖掘链路不稳', tag: '64MB / 14.66%', tone: 'red', what: 'badcase 挖掘曾现 <b>64MB 上报失败</b>、业务打标缺失、规则误判，首周合格率仅 <b>14.66%</b> 完全不可用；且对题集多样性/区分度缺体系化元评估。', fix: '修复大报文分片上报，持续人工盲标校准规则，并引入第 12–15 节业界题集体检机制。', bar: ['挖掘链路首周合格率（不可用）', 14.66, '14.66%', 'bad'] },
      { id: 7, icon: '⏳', name: '长任务体验硬伤', tag: '5h17m / 30m 断连', tone: 'bad', what: '11 月出现 <b>6 条超 1 小时回答（最长 5 小时 17 分）</b>；<b><code>AskUserQuestion</code> 阻塞 30 分钟直接断连</b>，用户漫长等待与交互中断问题尚未根治。', fix: '引入异步任务托管、断点续跑与心跳保活机制，长任务拆段回调而非死等长连接。' },
    ];
    let cur = 0;
    const tiles = h('div', { class: 'eb-wgrid' });
    const detail = h('div', { class: 'card col' });
    const tileBtns = ITEMS.map((it, i) => {
      const b = h('button', { type: 'button', class: 'eb-wtile tone-' + it.tone, onclick: () => { cur = i; paint(); } },
        h('span', { class: 'eb-wico' }, it.icon),
        h('b', null, it.name),
        h('small', null, it.tag));
      tiles.appendChild(b);
      return b;
    });
    function paint() {
      tileBtns.forEach((b, i) => b.classList.toggle('on', i === cur));
      const it = ITEMS[cur];
      detail.textContent = '';
      detail.append(h('div', { class: 'row' }, h('h4', { style: { margin: 0 } }, it.icon + ' ' + it.name), chip(it.tag, it.tone)));
      if (it.bar) {
        detail.append(h('div', { class: 'eb-pbar tone-' + it.bar[3] },
          h('div', { class: 'eb-pbar-h' }, h('span', null, it.bar[0]), h('b', { class: 'mono' }, it.bar[2])),
          h('div', { class: 'eb-pbar-t' }, h('i', { style: { width: it.bar[1] + '%' } }))));
      }
      detail.append(
        h('div', { class: 'eb-pit-blk bad', html: '<b>暴露事实：</b>' + it.what }),
        h('div', { class: 'eb-pit-blk good', html: '<b>补齐打算：</b>' + it.fix }));
    }
    paint();
    return h('div', { class: 'col' },
      h('div', { class: 'row' }, team(), h('span', { class: 'small muted' }, '点 8 块体检警示灯看真实数据与补齐方案')),
      h('div', { class: 'grid c4' },
        [
          ['89.47%', '历史回答成功率低谷', '另有 91.74% 低谷', 'bad'],
          ['74.13%', '11 月单轮会话占比', '均值仅 2.89 轮/会话', 'warn'],
          ['84.6%', '自动化流量占比', '自动化任务集 154 题过 43 / 111 待改', 'orange'],
          ['5h 17m', '最长单次回答耗时', '6 条 >1h · 阻塞 30m 断连', 'bad'],
        ].map(([v, l, n, tone]) => h('div', { class: 'eb-kpi tone-' + tone }, h('div', { class: 'eb-kpi-v' }, v), h('div', { class: 'eb-kpi-l' }, l), h('div', { class: 'eb-kpi-n' }, n)))),
      h('div', { class: 'grid c2 eb-top', style: { marginTop: '4px' } }, tiles, detail),
      h('div', { class: 'eb-mini-note row' },
        h('b', null, '⚡ 稳定性 4 类反复故障：'),
        ['Gateway 过重', '沙箱冷启与容量', '并发交接异常', '模型依赖'].map((t) => chip(t, 'gray', true)),
        h('span', { class: 'small muted' }, '→ 必须拆分流程失败与能力问题')));
  }

  /* ============ 11B CLI 工具的四层评测与门禁保障 ============ */
  function cliEvalStage(scope) {
    function contractTab(el, sc) {
      const d = diagram({ w: 920, h: 196 });
      d.node('c0', { x: 100, y: 94, w: 162, h: 64, shape: 'doc', label: 'swagger.json', sub: 'OpenAPI 单一契约', icon: '📜', tone: 'blue' });
      d.node('c1', { x: 344, y: 94, w: 170, h: 64, label: '自动生成 CLI + 单测', sub: '入参出参 100% 对齐', icon: '⚙️', tone: 'aqua' });
      d.node('c2', { x: 590, y: 94, w: 174, h: 64, label: 'Schema Diff 回归', sub: '接口变更自动重生成', icon: '🔍', tone: 'violet' });
      d.node('c3', { x: 822, y: 94, w: 158, h: 64, label: '写后回读验真', sub: '查日志/DB 核 request_id', icon: '✅', tone: 'green' });
      d.edge('ce1', 'c0', 'c1', { label: '代码生成', labelDy: 15 });
      d.edge('ce2', 'c1', 'c2', { label: '契约变更', labelDy: 15 });
      d.edge('ce3', 'c2', 'c3', { label: '写操作验证', labelDy: 15 });
      d.badge('c3', '不信口头 200', 'good');
      el.append(
        h('div', { class: 'eb-svg-box' }, d.svg),
        h('div', { class: 'grid c3', style: { marginTop: '10px' } },
          h('div', { class: 'eb-mini-note', html: '<b>🎯 契约单一来源：</b>CLI 由 <code>swagger.json</code> 自动生成并补单测，消灭手写参数漂移。' }),
          h('div', { class: 'eb-mini-note', html: '<b>🔁 变更自动触发：</b>后端接口一改，自动重生成 CLI 并按 <b>schema diff</b> 触发回归。' }),
          h('div', { class: 'eb-mini-note on', html: '<b>🧾 写操作必回读：</b>按 <code>request_id</code> 回查日志与数据库确认真生效，不轻信返回码。' })));
      loop(sc, async () => {
        d.set(['c0', 'c1', 'c2', 'c3'], '');
        for (let i = 0; i < 3; i++) {
          d.set('c' + i, 'active');
          await d.send(sc, 'ce' + (i + 1), { tone: ['blue', 'aqua', 'violet'][i], dur: 500 });
        }
        d.set('c3', 'good');
        await sc.sleep(1000);
      }, 260);
    }

    function friendlyTab(el) {
      let good = true;
      const box = h('div', { class: 'col' });
      function paint() {
        box.textContent = '';
        if (!good) {
          box.append(
            h('div', { class: 'grid c2 eb-top' },
              h('div', { class: 'card col' },
                h('div', { class: 'row' }, chip('❌ 给人类写的坏 CLI', 'bad'), h('span', { class: 'small muted' }, 'Agent 一调就踩雷')),
                pre('$ tool run -t 99182 -m fast\nError 400: invalid param\n\n$ tool del 99182\nAre you sure to delete? [y/N]: _   ← 交互弹窗直接卡死！\n\n$ tool list\n[{"id":99182,"pid":14,"st":3,"raw_log":"...18KB 整段日志..."}]')),
              h('div', { class: 'col' },
                h('div', { class: 'eb-pit-blk bad', html: '<b>命令散乱无约束：</b>参数靠猜，<code>-m fast</code> 合法值是什么完全不告诉你。' }),
                h('div', { class: 'eb-pit-blk bad', html: '<b>交互确认弹窗：</b>Agent 没有人工敲 <code>y</code>，直接超时挂死。' }),
                h('div', { class: 'eb-pit-blk bad', html: '<b>满屏内部 ID 与脏日志：</b>一次塞爆 18KB 上下文，浪费 Token 还把模型绕晕。' }))));
        } else {
          box.append(
            h('div', { class: 'grid c2 eb-top' },
              h('div', { class: 'card col' },
                h('div', { class: 'row' }, chip('✅ 给 Agent 写的友好 CLI', 'good'), h('span', { class: 'small muted' }, '自解释 · 结构化 · 零弹窗')),
                pre('$ cli task rerun --name dwd_order_di --mode fast\n{\n  "ok": false,\n  "field": "mode",\n  "got": "fast",\n  "allowed": ["normal", "backfill"],\n  "fix": "改用 --mode backfill 重试"\n}\n\n$ cli task list --env prod --page 1 --size 10 --json\n{"total": 42, "items": [{"name": "dwd_order_di", "status": "FAILED"}]}')),
              h('div', { class: 'col' },
                h('div', { class: 'eb-pit-blk good', html: '<b>命名空间 + 新人直懂 <code>--help</code>：</b>按资源分组，入参用 Schema 强约束。' }),
                h('div', { class: 'eb-pit-blk good', html: '<b>报错自带修改指南：</b>明说哪个参数错、合法范围是什么、下一步怎么改。' }),
                h('div', { class: 'eb-pit-blk good', html: '<b>精简结构化 JSON：</b>默认分页过滤、返回可读名称而非内部 ID、<b>禁交互弹窗</b>。' }))));
        }
      }
      el.append(
        h('div', { class: 'row', style: { marginBottom: '10px' } },
          seg({ options: [{ value: false, label: '❌ 给人类写的 CLI' }, { value: true, label: '✅ 给 Agent 写的友好 CLI' }], value: true, onChange: (v) => { good = v; paint(); } }),
          h('span', { class: 'small muted' }, '点击切换看 Agent 视角的真实体感差异')),
        box);
      paint();
    }

    function measureTab(el, sc) {
      let tuned = false;
      const barBox = h('div', { class: 'col' });
      const msg = h('div', { class: 'eb-verdict' });
      function paint() {
        barBox.textContent = '';
        barBox.appendChild(bars(sc, { max: 100, items: tuned
          ? [
            { label: '工具选错率（按子命令统计）', value: 3, display: '3%（↓ 15pp）', tone: 'good' },
            { label: '参数报错率（4xx / Schema 错）', value: 5, display: '5%（↓ 23pp）', tone: 'good' },
            { label: '多余重试轮数占比', value: 8, display: '8%（↓ 26pp）', tone: 'aqua' },
            { label: '工具返回冗余 Token 占比', value: 14, display: '14%（↓ 44pp）', tone: 'blue' },
          ] : [
            { label: '工具选错率（按子命令统计）', value: 18, display: '18%', note: '描述含糊导致错选相近子命令', tone: 'warn' },
            { label: '参数报错率（4xx / Schema 错）', value: 28, display: '28%', note: '报错没给合法值范围，模型盲猜', tone: 'bad' },
            { label: '多余重试轮数占比', value: 34, display: '34%', note: '连续试错 3–4 轮才调通', tone: 'bad' },
            { label: '工具返回冗余 Token 占比', value: 58, display: '58%', note: '未精简分页撑爆上下文', tone: 'orange' },
          ] }));
        msg.className = 'eb-verdict ' + (tuned ? 'good' : 'warn');
        msg.innerHTML = tuned
          ? '<b>定向优化工具描述后再回归：</b>拿真实任务跑 Agent，从轨迹按子命令统计 4 项指标，哪条子命令选错率高就定向重写描述和 Schema 再跑回归。'
          : '<b>评测量友好度（演示轨迹数据）：</b>不要凭感觉改工具描述——从真实轨迹里把选错率、参数报错率、重试轮数、Token 消耗按子命令拉出来。';
      }
      el.append(
        h('div', { class: 'row', style: { marginBottom: '10px' } },
          seg({ options: [{ value: false, label: '📉 优化前轨迹体检' }, { value: true, label: '📈 改写描述并回归后' }], value: false, onChange: (v) => { tuned = v; paint(); } }),
          chip('演示轨迹数据 · 真实优化闭环', 'gray')),
        barBox, msg,
        h('div', { class: 'grid c2 eb-top', style: { marginTop: '8px' } },
          h('div', { class: 'eb-mini-note', html: '<b>📼 评测期走快照：</b>CLI 调用命中提前录好的快照；<b>未命中直接判定用例失败</b>，杜绝偷偷回源。' }),
          h('div', { class: 'eb-mini-note on', html: '<b>🛡️ Skill 门禁验轨迹：</b>发布门禁不只看最终文案，还强制检查轨迹里是否具备<b>完整的工具调用证据</b>。' })));
      paint();
    }

    function authTab(el, sc) {
      let fixed = false, run = null;
      const svgBox = h('div', { class: 'eb-svg-box' });
      const note = h('div', { class: 'eb-verdict' });
      function draw() {
        if (run) run.dispose();
        const my = run = sc.child();
        svgBox.textContent = '';
        const d = diagram({ w: 920, h: 204 });
        if (!fixed) {
          d.node('a', { x: 100, y: 98, w: 162, h: 62, label: 'Agent 沙箱', sub: '改用 Python 调 CLI', icon: '🐍', tone: 'blue' });
          d.node('h', { x: 406, y: 52, w: 196, h: 50, label: 'bash hook 自动登录', sub: '只拦截交互式 Shell', icon: '🪝', tone: 'gray' });
          d.node('c', { x: 406, y: 146, w: 196, h: 50, label: 'Python subprocess', sub: '直接绕开 bash hook！', icon: '⚡', tone: 'red' });
          d.node('s', { x: 774, y: 98, w: 204, h: 64, label: '权限校验失效 / 401', sub: '凭证缺失或身份漂移', icon: '🚨', tone: 'red' });
          d.edge('e1', 'a', 'h', { fromOff: -12, dashed: true, label: '未经过', labelDy: -13 });
          d.edge('e2', 'a', 'c', { fromOff: 12, label: '绕过 hook 直调', labelDy: 18 });
          d.edge('e3', 'c', 's', { label: '无有效凭证', labelDy: 18 });
          d.badge('h', '被绕过！', 'red');
          svgBox.appendChild(d.svg);
          note.className = 'eb-verdict bad';
          note.innerHTML = '<b>踩过的真实坑：</b>最初把自动登录绑在 <code>bash hook</code> 上，但 Agent 经常写 <b>Python 脚本</b>调 CLI，根本不触发 bash hook，导致线上权限校验失效！';
          loop(my, async () => {
            d.set(['a', 'c', 's'], ''); d.set('h', 'dim');
            d.set('a', 'active');
            await d.send(my, 'e2', { tone: 'red', r: 7, dur: 520 });
            d.set('c', 'bad');
            await d.send(my, 'e3', { tone: 'red', r: 7, dur: 520 });
            d.set('s', 'bad');
            await my.sleep(1000);
          }, 260);
        } else {
          d.node('a', { x: 100, y: 98, w: 166, h: 62, label: '任意调用方式', sub: 'Shell / Python 调 CLI', icon: '🤖', tone: 'blue' });
          d.node('t', { x: 356, y: 98, w: 174, h: 64, label: 'Token 定时刷新', sub: '脱离 bash hook 依赖', icon: '⏱️', tone: 'aqua' });
          d.node('g', { x: 598, y: 98, w: 158, h: 64, label: 'Gateway 注入', sub: '带当前用户凭证', icon: '🚦', tone: 'orange' });
          d.node('s', { x: 824, y: 98, w: 156, h: 64, label: '业务系统校验', sub: '真实用户身份', icon: '🔐', tone: 'green' });
          d.edge('e1', 'a', 't', { label: '统一读取', labelDy: 16 });
          d.edge('e2', 't', 'g', { label: '携带凭证', labelDy: 16 });
          d.edge('e3', 'g', 's', { label: '真实权限', labelDy: 16 });
          d.badge('s', '最小权限隔离', 'good');
          svgBox.appendChild(d.svg);
          note.className = 'eb-verdict good';
          note.innerHTML = '<b>修复方案：</b>彻底解绑 bash hook，改为 <b>Token 定时刷新机制</b>；同时由<b>网关注入当前用户凭证</b>，下游业务系统校验的是<b>真实用户身份</b>，既防越权又不怕脚本绕过。';
          loop(my, async () => {
            d.set(['a', 't', 'g', 's'], '');
            for (let i = 0; i < 3; i++) {
              d.set(['a', 't', 'g'][i], 'active');
              await d.send(my, 'e' + (i + 1), { tone: ['blue', 'aqua', 'orange'][i], r: 7, dur: 500 });
            }
            d.set('s', 'good');
            await my.sleep(1000);
          }, 260);
        }
      }
      el.append(
        h('div', { class: 'row', style: { marginBottom: '10px' } },
          seg({ options: [{ value: false, label: '💥 踩坑：Bash Hook 被 Python 绕过' }, { value: true, label: '🛡️ 修复：Token 定时刷新 + 网关注入' }], value: false, onChange: (v) => { fixed = v; draw(); } })),
        svgBox, note);
      draw();
    }

    return tabs(scope, [
      { label: '📜 ① 契约单一来源', render: contractTab },
      { label: '🤖 ② Agent 友好对比', render: friendlyTab },
      { label: '📊 ③ 轨迹量化友好度', render: measureTab },
      { label: '🔐 ④ 线上鉴权避坑', render: authTab },
    ]);
  }

  /* ============ 11C 别混为一谈：与前代体系的三组高频误解辟谣 ============ */
  function mythBusterStage(scope) {
    const ITEMS = [
      {
        id: 'metrics', lab: '📐 ① 指标体系',
        myth: '「先定意图准确率、SQL 改写准确性等统一指标，直接照抄前代体系」',
        fact: '<b>方法论同源，但主指标按五大场景全部重写：</b>没有「SQL 改写准确性」这个独立指标；「意图识别准确率」只是开发场景过程指标（路由到 Agent 里真需生成代码的占比）。仅开发域内 110 题直接复用前代融合端机评链路（2/1/0 + 7 过程指标 + 差 ≤5pp）。',
        topNodes: [
          { label: '统一指标（误）', sub: '意图 + SQL 改写', icon: '❌', tone: 'red' },
          { label: '套用所有场景', sub: '一刀切打分', icon: '❌', tone: 'red' },
        ],
        botNodes: [
          { label: '五大场景各写主指标', sub: 'AST/4维80-20/dbt/TOP3/五档', icon: '✅', tone: 'green' },
          { label: '仅域内 110 题复用', sub: '前代融合端机评链路', icon: '🔗', tone: 'blue' },
        ],
      },
      {
        id: 'pipe', lab: '⚙️ ② 评测流水线',
        myth: '「就是在评测编排平台上建个评估任务跑一遍模型输出，直接打分完事」',
        fact: '<b>核心工程量在受控执行现场 + 双层回放：</b>真实链路是 <code>评测编排平台/解析工具编排（CI 兜底）→ Gateway 按 sceneId 路由 QA 沙箱（独立测试 header）→ 小快照指纹 / 大快照（对象存储） 冻结按参取数 → 独立评分</code>。前代体系只做 SQL 语义等价、<b>没有执行环境</b>，受控现场是平台 Agent 额外补齐的！',
        topNodes: [
          { label: '评测编排平台跑任务（误）', sub: '无沙箱 / 无隔离', icon: '❌', tone: 'red' },
          { label: '直接拿输出打分', sub: '不可复现 / 易串环境', icon: '❌', tone: 'red' },
        ],
        botNodes: [
          { label: 'QA 沙箱 + 独立 header', sub: '按 sceneId 路由隔离', icon: '📦', tone: 'aqua' },
          { label: '指纹 / 对象存储回放', sub: '未命中不回源 · GT 后置', icon: '📼', tone: 'green' },
        ],
      },
      {
        id: 'trace', lab: '🔁 ③ 回流与 Trace',
        myth: '「线上对话和 Trace 全存 Hive 表，按天分区定期清洗回流」',
        fact: '<b>这里偏离最大！</b>前代体系确实是按天写 <b>Hive</b> 做数据飞轮 + 接评测编排平台观测；但平台 Agent 回流走独立 <b>AgentOps 挖掘链路</b>（11/02 MVP → 11/30 上线 → 12/15 纳指标），Trace 走 <code>Gateway(message_trace_binding) + Runtime(agent_session_event/span) → spanId 联 APM 可观测平台</code>，<b>不是存 Hive</b>！',
        topNodes: [
          { label: '前代体系做法', sub: '按天写 Hive + 评测编排平台观测', icon: '🏛️', tone: 'gray' },
          { label: '定期清洗回流', sub: '非平台 Agent 链路', icon: '⚠️', tone: 'orange' },
        ],
        botNodes: [
          { label: 'AgentOps 挖掘闭环', sub: '3,276 轮 · Case Bundle', icon: '🔁', tone: 'violet' },
          { label: 'spanId 联 APM 可观测平台', sub: 'Gateway + Runtime 落表', icon: '📡', tone: 'green' },
        ],
      },
    ];
    let cur = 0, run = null;
    const svgBox = h('div', { class: 'eb-svg-box' });
    const cmpBox = h('div', { class: 'grid c2 eb-top' });

    function draw() {
      if (run) run.dispose();
      const my = run = scope.child();
      const it = ITEMS[cur];
      svgBox.textContent = '';
      const d = diagram({ w: 920, h: 204 });
      d.node('t0', Object.assign({ x: 168, y: 52, w: 248, h: 52 }, it.topNodes[0]));
      d.node('t1', Object.assign({ x: 540, y: 52, w: 268, h: 52 }, it.topNodes[1]));
      d.node('b0', Object.assign({ x: 168, y: 148, w: 248, h: 56 }, it.botNodes[0]));
      d.node('b1', Object.assign({ x: 540, y: 148, w: 268, h: 56 }, it.botNodes[1]));
      d.node('ok', { x: 834, y: 148, w: 132, h: 56, label: '真实落地', sub: '平台 Agent', icon: '🎯', tone: 'green' });
      d.edge('et', 't0', 't1', { dashed: true, label: '常见误判', labelDy: 14 });
      d.edge('eb1', 'b0', 'b1', { label: '工程实操', labelDy: 15 });
      d.edge('eb2', 'b1', 'ok', { label: '闭环', labelDy: 15 });
      d.set(['t0', 't1', 'et'], 'dim');
      svgBox.appendChild(d.svg);

      cmpBox.textContent = '';
      cmpBox.append(
        h('div', { class: 'eb-pit-blk bad', html: '<b>❌ 常见误以为：</b>' + it.myth }),
        h('div', { class: 'eb-pit-blk good', html: '<b>✅ 真实情况：</b>' + it.fact }));

      loop(my, async () => {
        d.set(['b0', 'b1', 'ok'], '');
        d.set('b0', 'active');
        await d.send(my, 'eb1', { tone: 'aqua', dur: 520 });
        d.set('b1', 'active');
        await d.send(my, 'eb2', { tone: 'green', dur: 520 });
        d.set('ok', 'good');
        await my.sleep(1000);
      }, 260);
    }

    const st = stage({
      bar: [seg({ options: ITEMS.map((x, i) => ({ value: i, label: x.lab })), value: 0, onChange: (v) => { cur = v; draw(); } }), h('span', { class: 'grow' }), chip('结论：方法论同源，绝非照抄', 'aqua')],
      body: svgBox,
      foot: cmpBox,
    });
    draw();
    return st.el;
  }

  /* ============ 11D 评测抖动、统计误差与上线门禁风险实验室 ============ */
  function varianceStatsLab(scope) {
    /* Tab 1: 六场景题量、单题权重与 95% 置信区间尺 */
    function ciRulerTab(el) {
      const SCENES = [
        {
          id: 'search', name: '找数问数（12 题）', n: 12, unitW: '8.3pp', drop20: '2.4 题', val: 62.32, valTxt: '62.32 分',
          se: '单题 8.3pp', ciTxt: '[39%, 86%]（Wilson）', lo: 39, hi: 86, cmp: 45.42, cmpLab: '旧基线 45.42',
          sig: 'bad', badge: '🚨 噪声覆盖：+16.9 分不成立',
          note: '<b>小集剧烈抖动真相：</b>12 题里每道题就是 <b>8.3pp</b>，+16.9 分仅仅是 <b>2 道题的差别</b>，Wilson 95% 区间宽达 <code>[39%, 86%]</code>。拿它证明「找数专项集净增益」经不起追问，只能当方向性信号——<b>小集不要报百分比，要报题数（如对 8 题、差 2 题）！</b>',
        },
        {
          id: 'ade', name: 'ADE-bench（75 题）', n: 75, unitW: '1.33pp', drop20: '15 题', val: 78.6, valTxt: '78.6%（59/75）',
          se: '4.7pp', ciTxt: '±9.3pp（[69.3%, 87.9%]）', lo: 69.3, hi: 87.9, cmp: 69.3, cmpLab: '对照组 52/75',
          sig: 'warn', badge: '⚠️ 唯一实测重复批：52 / 50 / 49',
          note: '<b>唯一有确凿重复运行数据的场景：</b>同一配置的对照组 Claude Code + GLM5.2 跑出三条独立批次 <b>52 / 50 / 49</b>（最多差 3 题 = <b>4pp</b>）；如果不做配对比较，领先 9pp 也仅约 1.4 个 SE。团队因此把验收口径定死为 <b>n ≥ 3、成对比较、真回归为 0</b>。',
        },
        {
          id: 'dev', name: '域内开发（110 题）', n: 110, unitW: '0.91pp', drop20: '22 题', val: 79.1, valTxt: '79.1%（参考口径）',
          se: '3.9pp', ciTxt: '±7.6pp（[71.5%, 86.7%]）', lo: 71.5, hi: 86.7, cmp: 75.0, cmpLab: '假设基线 75%',
          sig: 'warn', badge: '⚠️ 单次 ±7.6pp 波动带',
          note: '<b>110 题规模：</b>单题权重 0.91pp，单次运行标准误约 <b>3.9pp</b>（95% 区间 ±7.6pp）。4~5pp 的正常抖动完全可能吃掉一次真实优化；而且约 100 题时正态近似 95% 区间实际只覆盖约 <b>92.5%</b>，应改用 Wilson 区间并配对比较。',
        },
        {
          id: 'qa', name: '通用问答（198 题）', n: 198, unitW: '0.51pp', drop20: '39 题', val: 87.63, valTxt: '87.63%（另口径 92%）',
          se: '1.9pp', ciTxt: '±3.8pp（[83.8%, 91.4%]）', lo: 83.8, hi: 91.4, cmp: 86.77, cmpLab: '对照口径 86.77%',
          sig: 'bad', badge: '🚨 0.86pp 提升纯属噪声',
          note: '<b>经典误判警示：</b>通用问答「<b>87.63% 比 86.77% 提升 0.86pp</b>」完全是噪声——差值不到半个标准误（198 题高水位 SE≈1.9pp、95% CI ±3.8pp），在这个题量上根本不可观测！',
        },
        {
          id: 'ops', name: '智能运维（206 / 254 题）', n: 206, unitW: '0.40–0.49pp', drop20: '41–50 题', val: 96.12, valTxt: '96.12%（4 版口径）',
          se: '1.35 / 1.23pp', ciTxt: '±2.6 / ±2.4pp（上界 98.8%）', lo: 93.5, hi: 98.8, cmp: 98.0, cmpLab: '冲刺目标 98%',
          sig: 'bad', badge: '🚨 96% 冲 98% 落入噪声内',
          note: '<b>目标比精度更细：</b>206 题的 SE=1.35pp，96.12% 的 95% 区间上界已到 <b>98.8%</b>——「达到 98%」和「停在 96%」在这套题量上无法与噪声区分！另：<code>94.85 / 96.12 / 96.6 / 96.91</code> 是 4 个不同题库版本的口径差（含题库质量与快照完整度变化），<b>不能算采样抖动</b>。',
        },
        {
          id: 'org', name: '组织级总集（611 题）', n: 611, unitW: '0.16pp', drop20: '122 题', val: 88.0, valTxt: '611 题总集（示意水位）',
          se: '1.2pp', ciTxt: '±2.4pp（[85.6%, 90.4%]）', lo: 85.6, hi: 90.4, cmp: 68.0, cmpLab: '假设跌 20pp',
          sig: 'good', badge: '✅ 大集不可能抖掉 20pp',
          note: '<b>为什么「大集平稳、小集剧烈跳变」：</b>611 题掉 20pp 等于同时答错 <b>122 道题</b>，绝不可能靠采样抖动发生——大集真掉了 20pp，只可能是换了题、换了快照或换了模型版本；但 6 条链路的数据集成集样本极小，同样撑不起稳定性结论。',
        },
      ];
      let cur = 0;
      const kpis = h('div', { class: 'grid c4' });
      const ruler = h('div', { class: 'card col' });
      const verdict = h('div', { class: 'eb-verdict' });

      function paint() {
        const s = SCENES[cur];
        kpis.textContent = '';
        [
          ['单题权重（1/n）', s.unitW, '总题量 n = ' + s.n, s.n <= 20 ? 'bad' : s.n <= 100 ? 'warn' : 'blue'],
          ['掉 20pp ≈ 掉几题', s.drop20, s.n <= 20 ? '小集极易跳变' : '大集不可能靠抖动掉 20pp', s.n <= 20 ? 'bad' : 'good'],
          ['单次标准误 SE', s.se, '公式 √(p(1-p)/n)', 'violet'],
          ['95% 置信区间', s.ciTxt, s.badge, s.sig],
        ].forEach(([l, v, n, tone]) => {
          kpis.appendChild(h('div', { class: 'eb-kpi tone-' + tone }, h('div', { class: 'eb-kpi-v' }, v), h('div', { class: 'eb-kpi-l' }, l), h('div', { class: 'eb-kpi-n' }, n)));
        });

        const clampCls = (x) => (x < 18 ? ' near-l' : x > 82 ? ' near-r' : '');
        ruler.textContent = '';
        ruler.append(
          h('div', { class: 'row' },
            h('span', { class: 'eb-k' }, '95% 置信区间透视尺（0% – 100%）'),
            h('span', { class: 'grow' }),
            chip(s.badge, s.sig)),
          h('div', { class: 'eb-ci-ruler' },
            h('div', { class: 'eb-ci-track' },
              h('div', { class: 'eb-ci-band tone-' + s.sig, style: { left: s.lo + '%', width: Math.max(2, s.hi - s.lo) + '%' } }),
              h('div', { class: 'eb-ci-pt' + clampCls(s.val), style: { left: s.val + '%' } }, h('span', null, '当前 ' + s.val + '%')),
              h('div', { class: 'eb-ci-cmp' + clampCls(s.cmp), style: { left: s.cmp + '%' } }, h('span', null, s.cmpLab))),
            h('div', { class: 'eb-ci-ticks mono' }, ['0%', '25%', '50%', '75%', '100%'].map((t) => h('span', null, t)))));

        verdict.className = 'eb-verdict ' + (s.sig === 'good' ? 'good' : s.sig === 'bad' ? 'bad' : 'warn');
        verdict.innerHTML = s.note;
      }

      el.append(
        h('p', { class: 'small', style: { color: 'var(--text-2)', marginBottom: '8px' }, html: '<b>先给结论：</b>当前体系未建「同题集常规重跑公布波动区间」机制（门禁仅看单轮 <code>pass@1 = 1.0</code>）。大集不会随机掉 20pp，但 <b>4~5pp 抖动真实存在</b>；小集（12 题）一道题就占 8.3pp。点各场景看测量精度：' }),
        h('div', { style: { marginBottom: '10px' } }, seg({ options: SCENES.map((s, i) => ({ value: i, label: s.name })), value: 0, onChange: (i) => { cur = i; paint(); } })),
        kpis,
        h('div', { style: { marginTop: '10px' } }, ruler),
        h('div', { style: { marginTop: '10px' } }, verdict),
        h('div', { class: 'grid c4', style: { marginTop: '12px' } },
          [
            ['CV < 10%', '内部标准 · 变异系数', '10%~30% 中波动 · >30% 高波动（配 pass@k/pass^k）', 'blue'],
            ['σ ≈ 0.2pp', 'HealthBench 标尺', '整套重跑 16 次（含采样+Judge），配 worst-at-k', 'good'],
            ['24 / 25 落噪声', 'Terminal-Bench 2.0', '89 题每题≥5 次，ICC 0.5~0.8，相邻排名几乎难分', 'orange'],
            ['3–5 次 · σ>10%', '通用稳定性判据', '重要评估跑 3–5 次报均值±标准差，>10% 判不稳', 'violet'],
          ].map(([v, l, n, tone]) => h('div', { class: 'eb-kpi tone-' + tone }, h('div', { class: 'eb-kpi-v' }, v), h('div', { class: 'eb-kpi-l' }, l), h('div', { class: 'eb-kpi-n' }, n)))));
      paint();
    }

    /* Tab 2: 三类误差拆解 + Judge 高方差作筛选信号 */
    function errorSplitTab(el, sc) {
      const ERRS = [
        {
          k: 'sample', lab: '🎲 ① 模型采样 + Judge 波动', canRepeat: '✅ 重复跑可降（方差 → 1/k）', tone: 'blue',
          what: '同一道题换个措辞或采样路径，就可能从判对变判错；ADE 对照组实测三批 <b>52 / 50 / 49（差 4pp）</b>。',
          why: '真正会抖的只有最后的 <b>LLM 采样与 Judge</b> 这一段；前置的 <b>AST 等价、existence+equality 双判、终态回读、工具调用契约几乎零方差</b>——这正是「先硬后软」不被噪声冲垮的原因！',
        },
        {
          k: 'item', lab: '🎯 ② 题目抽样误差', canRepeat: '❌ 重复跑降不了（取决于题量 n）', tone: 'orange',
          what: '12 题、75 题的小集，换一批题分数就会变；100 题下正态近似 95% 区间实际仅覆约 <b>92.5%</b>。',
          why: '不能靠多跑几遍消灭题目抽样误差！解法：<b>扩题量</b>、小集改 <b>Wilson / 贝叶斯区间</b>、同一任务族出的多题必须按组算<b>聚类标准误（可达普通 SE 的 3 倍以上）</b>。',
        },
        {
          k: 'drift', lab: '🌪️ ③ 环境与配置漂移（流程误差）', canRepeat: '🚨 破坏力大一个量级，重跑无效', tone: 'bad',
          what: '快照覆盖、Judge 版本或题库版本变了（如运维 291→206 含题库质量与快照完整度变化）；更极端的如 badcase 挖掘首周因打标顺序/漏标/误判直接跌到 <b>14.66%</b>。',
          why: '这类跳变<b>不能靠多跑几次解决，只能靠先冻结三样（题集+快照+Judge）与修口径</b>；把口径变化当模型提升会彻底混淆归因。',
        },
      ];
      let cur = 0;
      const box = h('div', { class: 'col' });

      function paintErr() {
        const e = ERRS[cur];
        box.textContent = '';
        box.append(
          h('div', { class: 'row' }, h('b', null, e.lab), chip(e.canRepeat, e.tone)),
          h('div', { class: 'grid c2 eb-top' },
            h('div', { class: 'eb-pit-blk bad', html: '<b>在这套评测里的表现：</b>' + e.what }),
            h('div', { class: 'eb-pit-blk good', html: '<b>工程应对与本质：</b>' + e.why })));
      }

      // Judge variance as signal visual 5-run strip plot (zero overlap at any viewport)
      const dotPlot = (title, scores, sd, tone, tag, desc) => {
        const rows = h('div', { class: 'eb-jrows' },
          scores.map((v, idx) => h('div', { class: 'eb-jrow' },
            h('span', { class: 'eb-jidx mono' }, '#' + (idx + 1)),
            h('div', { class: 'eb-jtrack' },
              h('div', { class: 'eb-jline' }),
              h('i', { class: 'eb-jdot tone-' + tone, style: { left: ((v - 55) / 45) * 100 + '%' }, title: '第' + (idx + 1) + '次：' + v }, String(v))))));
        return h('div', { class: 'card col' },
          h('div', { class: 'row' }, h('b', null, title), h('span', { class: 'grow' }), chip(tag, tone)),
          rows,
          h('div', { class: 'eb-jticks mono' }, ['55', '70', '85', '100'].map((t) => h('span', null, t))),
          h('div', { class: 'small', style: { color: 'var(--text-2)' }, html: '5 次 Judge：<code>' + scores.join(' / ') + '</code>（标准差 <b>σ = ' + sd + '</b>）— ' + desc }));
      };

      el.append(
        h('p', { class: 'small', style: { color: 'var(--text-2)', marginBottom: '8px' }, html: '波动的影响是<b>不对称的</b>：确定性硬判几乎零方差，受损的是小样本结论和卡阈值门禁。先把三类误差彻底拆开，绝不混为一谈：' }),
        h('div', { style: { marginBottom: '10px' } }, seg({ options: ERRS.map((e, i) => ({ value: i, label: e.lab })), value: 0, onChange: (i) => { cur = i; paintErr(); } })),
        h('div', { class: 'card col' }, box),
        h('div', { class: 'eb-k', style: { margin: '14px 0 6px' } }, '💡 反直觉高阶技巧：Judge 方差大的题不是噪声，而是人工复核的黄金信号！'),
        h('div', { class: 'grid c2 eb-top' },
          dotPlot('稳定题 A（低方差）', [83, 82, 84, 83, 83], '0.7', 'good', '机器结论稳 · 跳过人审', '多次打分高度收敛，随机抽到它白费专家时间。'),
          dotPlot('模糊题 B（高方差）', [92, 65, 88, 70, 85], '11.9', 'bad', '🚨 优先送人工复核', '暴露回答与细则的「模糊地带」，拿方差排序筛选比随机抽检高效得多！')));
      paintErr();
    }

    /* Tab 3: 上线门禁三大风险（误拦 · 漏放 · 阈值赌博模拟器） */
    function gateRiskTab(el) {
      let risk = 'gamble', trueP = 95.5, se = 1.5;
      const panel = h('div', { class: 'col' });

      // Deterministic pseudo-random normal sample helper for repeatable crisp demos
      let seed = 42;
      function nextNorm() {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        const u1 = Math.max(1e-6, seed / 4294967296);
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        const u2 = seed / 4294967296;
        return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      }

      function paint() {
        panel.textContent = '';
        if (risk === 'fp') {
          panel.append(
            h('div', { class: 'eb-pit-blk bad', html: '<b>🚫 风险 ① 误拦（最常见）：</b>Skill 门禁目前仅跑单轮 <code>pass@1 = 1.0</code>（<code>pass^k</code> 按 k=3 分桶 <code>3/3 · 1~2/3 · 0/3</code> 仍在待做项），任意一道 P0 被采样抖动碰到就会整批阻断。' }),
            h('div', { class: 'grid c3' },
              [
                ['① 2 条对照题防误杀', '专门校验「正确行为别被一刀切杀掉」', 'blue'],
                ['② 非 P0 连续两轮退化才拦', '单轮非 P0 波动只记趋势，避免草木皆兵', 'aqua'],
                ['③ 真误拦走人工放行', '配「任一 P0 从对变错即拦」绕开均分抖动，但无波动区间数据', 'violet'],
              ].map(([t, d, tone]) => h('div', { class: 'eb-kpi tone-' + tone }, h('div', { class: 'eb-kpi-l' }, t), h('div', { class: 'eb-kpi-n' }, d)))));
        } else if (risk === 'fn') {
          panel.append(
            h('div', { class: 'eb-pit-blk bad', html: '<b>🕳️ 风险 ② 漏放 & 过拟合噪声：</b>区间宽意味着「真从 96% 掉到 94%」完全看不出来；如果在 32 条回归集上反复调优，很容易把模型过拟合到这 32 题的噪声上。' }),
            h('div', { class: 'grid c2 eb-top' },
              h('div', { class: 'eb-mini-note on', html: '<b>⛔ 堵住抽签式过关：</b>明令禁止「失败后重跑到绿再覆盖首跑」——首次失败必须保留在案！' }),
              h('div', { class: 'eb-mini-note', html: '<b>🛡️ 防 32 题过拟合：</b>建立<b>独立保留集 + 变体包</b>，用<b>逐题四象限比较</b>（基线 vs 候选）替代只看均分。' })));
        } else {
          const runs = [];
          let passCnt = 0;
          for (let i = 0; i < 10; i++) {
            const obs = Math.min(100, Math.max(85, +(trueP + nextNorm() * se).toFixed(1)));
            const ok = obs > 95.0;
            if (ok) passCnt++;
            runs.push({ i: i + 1, obs, ok });
          }
          const grid = h('div', { class: 'eb-g10' }, runs.map((r) =>
            h('div', { class: 'eb-run ' + (r.ok ? 'ok' : 'no') },
              h('small', { class: 'mono' }, '#' + r.i),
              h('b', { class: 'mono' }, r.obs.toFixed(1) + '%'),
              h('span', null, r.ok ? '✅ 放行' : '⛔ 阻断'))));
          const flip = passCnt > 0 && passCnt < 10;
          panel.append(
            h('div', { class: 'row' },
              slider({ label: '同一版本真实水平', min: 93, max: 98, step: 0.5, value: trueP, fmt: (v) => v.toFixed(1) + '%', onInput: (v) => { trueP = v; paint(); } }),
              slider({ label: '单次测量 SE', min: 0.5, max: 2.5, step: 0.25, value: se, fmt: (v) => '±' + v.toFixed(2) + 'pp', onInput: (v) => { se = v; paint(); } }),
              btn('🎲 再掷 10 次门禁', { sm: true, kind: 'primary', onClick: () => { seed += 7919; paint(); } })),
            h('div', { class: 'eb-k' }, '硬门槛演示：核心场景通过率 > 95.0% 才准发布（P0=100% · 3 分率 95%）：'),
            grid,
            h('div', { class: 'eb-verdict ' + (flip ? 'bad' : 'good'), html: flip
              ? '<b>🎰 阈值成了赌博！</b>完全同一个版本（真实 ' + trueP.toFixed(1) + '%），在 SE=±' + se.toFixed(2) + 'pp 噪声下跑 10 次：<b>' + passCnt + ' 次放行、' + (10 - passCnt) + ' 次阻断</b>！评审以为标准飘移，其实根源是<b>判定标准比测量精度更细</b>——阈值必须设在 <b>2×SE 之外</b>，或把不可豁免的 P0 硬门槛与带区间的分数门槛彻底分开！'
              : '<b>✅ 离阈值超过 2×SE（10 次结论完全一致）：</b>真实水平 ' + trueP.toFixed(1) + '% 远离 95% 门禁线超过 2 倍标准误，放行/阻断决策不再靠掷骰子！' }));
        }
      }

      el.append(
        h('div', { class: 'row', style: { marginBottom: '10px' } },
          seg({ options: [
            { value: 'gamble', label: '🎰 ③ 阈值赌博模拟' },
            { value: 'fp', label: '🚫 ① 误拦与防误杀' },
            { value: 'fn', label: '🕳️ ② 漏放与防过拟合' },
          ], value: 'gamble', onChange: (v) => { risk = v; paint(); } }),
          h('span', { class: 'grow' }),
          chip('核心结论：风险来自标准比精度更细', 'orange')),
        panel);
      paint();
    }

    /* Tab 4: 按顺序补齐 4 件事 + 立刻可改 5 件事 */
    function actionPlanTab(el) {
      const BUILD = [
        { k: '① 冻结三样再跑', tone: 'blue', txt: '锁定<b>同一版题集 + 同一快照 + 同一 Judge 模型与 Prompt</b>，否则测出来的是环境漂移而不是模型抖动。' },
        { k: '② k=3 起按题配对', tone: 'aqua', txt: '先算每道题 k 次的均值，再按题算标准误或 Bootstrap；<b>绝不要把每次运行当独立样本</b>，否则算出的置信区间会窄到只有应有宽度的一半！' },
        { k: '③ 按题分桶治理', tone: 'violet', txt: '不只看总分，拆成 <b>3/3（稳定全对）/ 1~2/3（概率波动）/ 0/3（稳定必错）</b> 三桶——把概率波动题挑出来，能下沉确定性校验的直接下沉，不靠 Prompt 赌概率。' },
        { k: '④ 小集 Wilson + 聚类 SE', tone: 'orange', txt: '100 题以下弃用正态近似（95% 区间会缩水到 92.5%），改用 <b>Wilson / 贝叶斯区间</b>；同一任务族出的多题按组算<b>聚类标准误（可达普通 SE 3 倍+）</b>。' },
      ];
      let cur = 0;
      const bRow = h('div', { class: 'grid c4' });
      const bMsg = h('div', { class: 'eb-verdict good' });
      const bBtns = BUILD.map((b, i) => {
        const btnEl = h('button', { type: 'button', class: 'eb-ms tone-' + b.tone, onclick: () => { cur = i; paintB(); } },
          h('b', null, b.k), h('small', null, '点看落地要点'));
        bRow.appendChild(btnEl);
        return btnEl;
      });
      function paintB() {
        bBtns.forEach((b, i) => b.classList.toggle('on', i === cur));
        bMsg.innerHTML = '<b>' + BUILD[cur].k + '：</b>' + BUILD[cur].txt;
      }

      const NOW5 = [
        ['1. 点估计必带区间', '至少报 ±1.96 SE；目标线与阈值必须设在 2×SE 之外，否则应扩题量而非瞎改标准', 'blue'],
        ['2. 小集报题数不报百分比', '如 12 题直报「对 8 题、差 2 题」并配 Wilson 区间，杜绝 8.3pp/题的百分比误导', 'aqua'],
        ['3. 版本对比只做同题配对', '基线分支与候选分支在同批题交错跑，彻底消去题目难度方差（如 ADE n≥3）', 'violet'],
        ['4. 先题均值 + 同族聚类 SE', '不把多次运行混成独立样本；同一任务族拆出的多题必须按组计算聚类标准误', 'orange'],
        ['5. Judge 高方差当人审筛选器', '优先把多次打分 σ 大的模糊题（如 σ=11.9）推给专家复核，效率远胜随机抽检', 'good'],
      ];
      el.append(
        h('div', { class: 'eb-k' }, '如果要补齐重复波动验证体系，按顺序做四件事（点卡片看细则）：'),
        bRow,
        h('div', { style: { marginTop: '8px' } }, bMsg),
        h('div', { class: 'eb-k', style: { margin: '14px 0 6px' } }, '不用等大改造，今天就能立刻落地的五条统计纪律：'),
        h('div', { class: 'grid c2' }, NOW5.map(([t, d, tone]) =>
          h('div', { class: 'eb-kpi tone-' + tone }, h('div', { class: 'eb-kpi-l' }, t), h('div', { class: 'eb-kpi-n' }, d)))));
      paintB();
    }

    return tabs(scope, [
      { label: '📊 ① 六场景标准误与区间尺', render: ciRulerTab },
      { label: '🔬 ② 三类误差与 Judge 信号', render: errorSplitTab },
      { label: '🚦 ③ 门禁误拦/漏放/阈值赌博', render: gateRiskTab },
      { label: '🛠️ ④ 补齐 4 步与立改 5 件事', render: actionPlanTab },
    ]);
  }

  /* ============ 17 面试 15 秒卡点演练 + 避坑翻牌 ============ */
  function pitchCoach(scope) {
    function rhythmTab(el, sc) {
      const BEATS = [
        { t: '0–3s', k: '结论 + 关键数', tone: 'orange', say: '「平台 Agent 的评测底座是我从 0 到 1 搭的，沉淀了 <b>43 例</b>自动化准出 Case。」' },
        { t: '3–7s', k: '数据怎么来', tone: 'blue', say: '「题来自域内 Case、线上 Badcase 和用户反馈，治理成能反复考的固定题。」' },
        { t: '7–11s', k: '先硬后软流水线', tone: 'violet', say: '「SQL 和代码解析成 AST 比语义，开放问题才交模型裁判，人工复核做校准。」' },
        { t: '11–15s', k: '架构与提速', tone: 'good', say: '「整条流水线是输入→模型→解析→评分→人工复核，单轮评测效率提升 <b>10 倍以上</b>。」' },
      ];
      let playSc = null;
      const bar = h('i');
      const timerTxt = h('b', { class: 'mono' }, '0.0s / 15s');
      const cardEls = BEATS.map((b) => h('div', { class: 'card eb-beat tone-' + b.tone },
        h('div', { class: 'row' }, chip(b.t, b.tone), h('b', null, b.k)),
        h('div', { class: 'eb-info', style: { marginTop: '6px' }, html: b.say })));

      function play() {
        if (playSc) playSc.dispose();
        const my = playSc = sc.child();
        cardEls.forEach((c) => c.classList.remove('on', 'done'));
        tween(my, {
          from: 0, to: 15, dur: 15000, ease: 'linear',
          step(v) {
            bar.style.width = ((v / 15) * 100).toFixed(1) + '%';
            timerTxt.textContent = v.toFixed(1) + 's / 15s';
            const idx = v < 3 ? 0 : v < 7 ? 1 : v < 11 ? 2 : 3;
            cardEls.forEach((c, i) => { c.classList.toggle('on', i === idx); c.classList.toggle('done', i < idx); });
          },
        });
      }
      el.append(
        h('div', { class: 'row', style: { marginBottom: '10px' } },
          btn('▶ 15 秒节奏卡点演练', { kind: 'primary', sm: true, onClick: play }),
          h('div', { class: 'eb-pbar-t grow' }, bar),
          timerTxt),
        h('div', { class: 'grid c2' }, cardEls));
    }

    function benchTab(el) {
      el.append(cards([
        { icon: '🧭', title: '① 方法论对标', tone: 'blue', html: '我们「先硬后软 + 快照回放 + 满分降级回归 + 线上回流」，与 <b>Anthropic</b>（Outcome 评测）、<b>DoorDash</b>（模拟器+二元断言）、<b>Intercom</b>（线上闭环）是一条主线。' },
        { icon: '📐', title: '② 科学校准进阶', tone: 'violet', html: '在机评人评差 ≤ 5pp 之上，把裁判当分类器拆看 <b>TPR/TNR + Cohen\'s κ</b>，用 <b>Rogan-Gladen</b> 纠偏，生产侧补 <code>pass^k</code> 与 <b>Per-Sample 缓存</b>止抖。' },
        { icon: '🛡️', title: '③ 防作弊防越界', tone: 'orange', html: '面向高自主 Coding/工具 Agent，补齐 <b>SplitBench 沙箱特权分离</b>、<code>MUST</code>/<code>SHOULD</code> 分级门禁，以及 <b>Spotify</b> 式独立 Diff 安全否决层。' },
      ]));
    }

    function flipTab(el) {
      const PITS = [
        { bad: '「我搭了 611 条评测集，诊断准确率 96.6%」', ok: '先明说「611 条和 96.6% 是<b>团队口径</b>，我个人 0→1 负责的是 <b>43 例</b>准出 Case 与评分落地」，诚实反而极加分。' },
        { bad: '「单轮评测提速了 10 倍以上」（说不出前后耗时）', ok: '面试官会当场心算：报出优化前 <b>30 题 3–4 小时</b>，并说明优化后待拆<b>环境 / 执行 / 评分</b>三段实测中位数。' },
        { bad: '「我们加了缓存，所以模型不用再推理，快了 10 倍」', ok: '明确纠正：回放的只有<b>外部工具快照</b>，被测 Agent 每次都是真实推理；缓存模型回答会让回归彻底失效。' },
        { bad: '「直接沿用前代体系指标，对话和 Trace 存 Hive 按天回流」', ok: '精准澄清：仅域内 110 题复用前代体系机评链路，五大场景主指标全重写（无独立 SQL 改写准确性），另补了 QA 沙箱+大小快照回放；回流走 <b>AgentOps</b>，Trace 按 <code>spanId</code> 联 <b>APM 可观测平台</b>，不是 Hive！' },
      ];
      const grid = h('div', { class: 'grid c2' });
      PITS.forEach((p, idx) => {
        let flipped = false;
        const body = h('div', { class: 'eb-info' });
        const tag = h('span');
        const c = h('button', { type: 'button', class: 'card eb-flip bad', onclick: () => { flipped = !flipped; paint(); } },
          h('div', { class: 'row' }, tag, h('span', { class: 'grow' }), h('span', { class: 'small muted' }, '点卡片翻面 ↻')),
          body);
        function paint() {
          c.classList.toggle('bad', !flipped);
          c.classList.toggle('good', flipped);
          tag.textContent = '';
          tag.appendChild(chip(flipped ? '✅ 正确说法 #' + (idx + 1) : '❌ 别这么说 #' + (idx + 1), flipped ? 'good' : 'bad'));
          body.innerHTML = flipped ? p.ok : '<b>' + p.bad + '</b>';
        }
        paint();
        grid.appendChild(c);
      });
      el.append(h('p', { class: 'small muted', style: { marginBottom: '10px' } }, '点下面四张红牌，翻面看面试官最认可的稳妥答法：'), grid);
    }

    return tabs(scope, [
      { label: '🎤 15 秒卡点演练', render: rhythmTab },
      { label: '🌍 追问「业界怎么做的」', render: benchTab },
      { label: '🕳️ 四个必避话术坑（点翻牌）', render: flipTab },
    ]);
  }

  /* ============ 12 业界全景：动画剧场看各家怎么测 Agent ============ */
  function industryAtlas(scope) {
    /** 通用小型动画舞台：flow4（四步流水线+可选闭环）或 fork（一分二再汇合） */
    function renderScene(sc, box, it) {
      box.textContent = '';
      const d = diagram({ w: 920, h: it.layout === 'fork' ? 272 : 256 });
      const ids = [];
      if (it.layout === 'fork') {
        const P = [
          { x: 98, y: 120, w: 152, h: 62 },
          { x: 326, y: 120, w: 152, h: 64 },
          { x: 586, y: 60, w: 170, h: 54 },
          { x: 586, y: 180, w: 170, h: 54 },
          { x: 826, y: 120, w: 144, h: 64 },
        ];
        it.nodes.forEach((n, i) => {
          const id = 'n' + i; ids.push(id);
          d.node(id, Object.assign({}, P[i], n));
        });
        d.edge('e0', 'n0', 'n1', { label: it.edges[0], labelDy: 16 });
        d.edge('e1a', 'n1', 'n2', { fromOff: -12, label: it.edges[1], labelDy: -14 });
        d.edge('e1b', 'n1', 'n3', { fromOff: 12, label: it.edges[2], labelDy: 15 });
        d.edge('e2a', 'n2', 'n4', { toOff: -12, label: it.edges[3], labelDy: -14 });
        d.edge('e2b', 'n3', 'n4', { toOff: 12, label: it.edges[4], labelDy: 15 });
        if (it.note) d.note('nt', { x: 460, y: 244, text: it.note, tone: it.noteTone || 'violet', temp: false });
        box.appendChild(d.svg);
        loop(sc, async () => {
          d.set(ids, '');
          if (it.badges) it.badges.forEach(([idx, txt, tone]) => d.badge('n' + idx, txt, tone));
          d.set('n0', 'active');
          await d.send(sc, 'e0', { tone: it.nodes[0].tone || 'blue', dur: 520 });
          d.set('n1', 'hot');
          await sc.sleep(200);
          d.send(sc, 'e1a', { tone: it.nodes[2].tone || 'blue', dur: 520 });
          await d.send(sc, 'e1b', { tone: it.nodes[3].tone || 'orange', dur: 520 });
          d.set('n1', '');
          d.set('n2', it.branchState ? it.branchState[0] : 'active');
          d.set('n3', it.branchState ? it.branchState[1] : 'active');
          await sc.sleep(260);
          d.send(sc, 'e2a', { tone: it.nodes[2].tone || 'good', dur: 520 });
          await d.send(sc, 'e2b', { tone: it.nodes[3].tone || 'orange', dur: 520 });
          d.set('n4', it.endState || 'good');
          await sc.sleep(1100);
        }, 250);
      } else {
        const P = [
          { x: 100, y: 102, w: 156, h: 64 },
          { x: 340, y: 102, w: 156, h: 64 },
          { x: 580, y: 102, w: 156, h: 64 },
          { x: 820, y: 102, w: 156, h: 64 },
        ];
        it.nodes.forEach((n, i) => {
          const id = 'n' + i; ids.push(id);
          d.node(id, Object.assign({}, P[i], n));
        });
        d.edge('e0', 'n0', 'n1', { label: it.edges[0], labelDy: 16 });
        d.edge('e1', 'n1', 'n2', { label: it.edges[1], labelDy: 16 });
        d.edge('e2', 'n2', 'n3', { label: it.edges[2], labelDy: 16 });
        if (it.loopBack) {
          d.edge('efb', 'n3', 'n' + (it.loopTo || 0), { from: 'b', to: 'b', bend: 64, dashed: true, tone: it.loopTone || 'green', label: it.loopBack, labelDy: 14 });
        } else if (it.note) {
          d.note('nt', { x: 460, y: 206, text: it.note, tone: it.noteTone || 'violet', temp: false });
        }
        box.appendChild(d.svg);
        loop(sc, async () => {
          d.set(ids, '');
          if (it.badges) it.badges.forEach(([idx, txt, tone]) => d.badge('n' + idx, txt, tone));
          for (let i = 0; i < 3; i++) {
            d.set('n' + i, 'active');
            await d.send(sc, 'e' + i, { tone: it.nodes[i].tone || 'blue', dur: 520 });
          }
          d.set('n3', it.endState || 'good');
          await sc.sleep(520);
          if (it.loopBack) {
            await d.send(sc, 'efb', { tone: it.loopTone || 'green', label: it.loopTok || '闭环', dur: 760 });
            d.set('n' + (it.loopTo || 0), 'good');
          }
          await sc.sleep(900);
        }, 250);
      }
    }

    const CAMPS = [
      {
        label: '🧪 前沿实验室',
        items: [
          {
            name: 'Anthropic', sub: 'Claude / Coding & Computer-Use', layout: 'fork',
            nodes: [
              { label: '能力难题集', sub: '低分爬坡 · 多次 Trial', icon: '📋', tone: 'blue' },
              { label: 'Agent + 沙箱', sub: '4 类 Agent 分栈执行', icon: '🤖', tone: 'violet' },
              { label: 'Outcome 终态', sub: '查文件/DB/单测真结果', icon: '✅', tone: 'green' },
              { label: 'Transcript 轨迹', sub: '工程师定期精读抓作弊', icon: '🔍', tone: 'orange' },
              { label: '回归门禁集', sub: '饱和题自动毕业', icon: '🛡️', tone: 'aqua' },
            ],
            edges: ['跑 k 次', '验终态', '读轨迹', '满分毕业', '校裁判'],
            branchState: ['good', 'active'],
            badges: [[0, 'pass@k / pass^k', 'blue'], [2, '不写死路径', 'good']],
            note: '瑞士奶酪多层防御：代码硬断言 + 模型裁判 + 线上监控 + 精读轨迹',
            kpis: [['pass@3 vs pass^3', '98% vs 42%', '单次 75% 时两者落差', 'orange'], ['4 类分栈', '代码/对话/研究/GUI', '各配专属评分器', 'violet'], ['反作弊警示', '防翻 git log', '沙箱必须特权分离', 'red']],
            why: '写死路径会误杀聪明解法；只听汇报会漏假成功；题跑满就测不出上限。',
            link: '和本页「先硬后软 + 满分题降级回归」同源。',
          },
          {
            name: 'OpenAI', sub: 'Eval API · HealthBench · RFT', layout: 'flow4',
            nodes: [
              { label: '多轮 + 工具树', sub: 'AgentKit 全链路', icon: '🌳', tone: 'blue' },
              { label: '五类 Grader', sub: 'Trace Grading\n-10~+10 医生 Rubric', icon: '⚖️', tone: 'violet' },
              { label: 'Meta-Eval 校准', sub: '对齐人类专家共识', icon: '🎯', tone: 'orange' },
              { label: 'RFT 强化微调', sub: '裁判直接做奖励函数', icon: '🚀', tone: 'green' },
            ],
            edges: ['整树入评', '盲标对齐', '复用为奖励'],
            loopBack: '模型变强 → 审计淘汰失真老榜', loopTo: 0, loopTone: 'aqua', loopTok: '迭代',
            badges: [[1, '5 类评分器', 'violet'], [3, 'Eval=RL', 'good']],
            kpis: [['HealthBench', '-10 ~ +10', '数百医生撰写带权细则', 'violet'], ['SWE-bench 审计', '>59% 有缺陷', '失败子集测出单测漏洞', 'bad'], ['Eval-RL 合流', 'Grader 复用', '校准不准会把模型训歪', 'green']],
            why: '开放任务无法只靠字面比对；裁判一旦复用为 RFT 奖励，不校准就会训出作弊行为。',
            link: '和本页第 06 节「关键错项重扣、不做跨维平均」思路一致。',
          },
          {
            name: 'Google / DeepMind', sub: 'Vertex AI · ADK · AutoSxS · FACTS', layout: 'fork',
            nodes: [
              { label: 'ADK 本地调测', sub: '沉淀 Golden Set', icon: '🧪', tone: 'blue' },
              { label: 'Vertex AI 评测', sub: '模型 A vs 模型 B', icon: '⚡', tone: 'violet' },
              { label: 'AutoSxS 盲评', sub: 'A/B 自动换位防偏见', icon: '🔀', tone: 'orange' },
              { label: '6 维轨迹 + FACTS', sub: '工具精度/召回 · 逐句溯源', icon: '📐', tone: 'aqua' },
              { label: '胜率 + 置信度', sub: '拒绝分数漂移', icon: '📊', tone: 'green' },
            ],
            edges: ['推云端', '成对换位', '轨迹核查', '消偏见', '防幻觉'],
            badges: [[2, 'A↔B 互换', 'orange'], [3, '6 项轨迹尺', 'aqua']],
            note: '精准定位：乱调工具（Precision 低）vs 漏调工具（Recall 低）',
            kpis: [['AutoSxS', '自动换位', '消除位置偏见与绝对分漂移', 'orange'], ['轨迹评估', '6 项原生指标', 'Exact/InOrder/Prec/Rec', 'aqua'], ['FACTS', '逐句溯源', '严抓长文 RAG 参数幻觉', 'blue']],
            why: '1~10 绝对打分漂移严重；成对盲评偏爱第一项；长文合成极易夹带幻觉。',
            link: '对应本页第 09 节「标准答案与被评回答顺序随机」。',
          },
        ],
      },
      {
        label: '🏢 垂直业务 Agent',
        items: [
          {
            name: 'DoorDash', sub: 'Ask DoorDash & 搜索', layout: 'flow4',
            nodes: [
              { label: '客户模拟器', sub: '多人设多轮博弈', icon: '🎭', tone: 'blue' },
              { label: 'Agent + Mock 后端', sub: '安全隔离工具夹具', icon: '🤖', tone: 'aqua' },
              { label: 'Transcript Builder', sub: '重组干净多轮时间线', icon: '🧾', tone: 'orange' },
              { label: '原子 Yes/No 开关', sub: '前置门禁 + 盲标校准', icon: '✅', tone: 'green' },
            ],
            edges: ['多轮对话', '拼轨迹', '纯观测判定'],
            note: '废除 0~1 主观打分 → 拆成「有 tacos 吗(Y/N)」「<$12 吗(Y/N)」', noteTone: 'green',
            badges: [[0, '2,000+/天', 'blue'], [3, '6h→20m', 'good']],
            kpis: [['回归提速', '6h → 20m', '从人工回归到自动仿真', 'aqua'], ['信号规模', '1 → 2,000+/天', '员工零星提单变全自动', 'blue'], ['线上质量', '+8 分 / 错减半', '拦住切基座导致的隐性暴跌', 'good']],
            why: '0~1 模糊量表让裁判疯狂幻觉；人工回归太慢根本追不上每周发版。',
            link: '强制可观测原则：只凭 Trace 和后端返回判，不许脑补。',
          },
          {
            name: 'Airbnb', sub: '搜索与客服生成', layout: 'flow4',
            nodes: [
              { label: '拆清两类噪音', sub: '任务模糊 vs 裁判漂移', icon: '🔬', tone: 'blue' },
              { label: 'Per-Sample 缓存', sub: '锁死参考答案与裁判分', icon: '🧊', tone: 'aqua' },
              { label: '稳定测出真收益', sub: '消除 ±2% 随机抖动', icon: '📏', tone: 'violet' },
              { label: '微型 LoRA 热修', sub: 'Rank<50 · 单卡 1h 训完', icon: '⚡', tone: 'green' },
            ],
            edges: ['止抖缓存', '精准归因', '定向微调'],
            loopBack: '自动化回归门禁 + 灰度秒回滚', loopTo: 1, loopTone: 'aqua', loopTok: '当天发版',
            badges: [[1, '省钱+断点续跑', 'aqua'], [3, '数周→1天', 'good']],
            kpis: [['消除噪音', '±2% → 0 抖动', '75% 参考答案曾会漂移', 'aqua'], ['热修体量', 'Rank < 50', '单卡 GPU 1 小时完成训练', 'violet'], ['迭代周期', '数周 → 1 天', '当日定位当日灰度上线', 'good']],
            why: '真优化就 1%~3%，裁判自己抖 ±2% 会让全组无法判断改好还是改坏。',
            link: '注意：缓存的是同一输出的裁判分，绝不缓存模型推理。',
          },
          {
            name: 'Intercom', sub: 'Fin AI 客服 Agent', layout: 'flow4',
            nodes: [
              { label: '草稿 Release', sub: '改知识库/流程先打包', icon: '📦', tone: 'blue' },
              { label: '双 LLM 仿真回归', sub: '工单人设用户 + 裁判', icon: '🎭', tone: 'violet' },
              { label: '灰度放量上线', sub: '过门禁才准发布', icon: '🚦', tone: 'aqua' },
              { label: '100% CX Score', sub: '全量扫雷 + Monitor', icon: '📡', tone: 'orange' },
            ],
            edges: ['跑仿真', '全绿放行', '全量监控'],
            loopBack: '低分线上会话自动脱敏 → 永久仿真回归题', loopTo: 1, loopTone: 'red', loopTok: '+1 错题',
            badges: [[3, '取代稀疏 CSAT', 'orange']],
            kpis: [['线上覆盖', '100% 流量', 'AI CX Score 告别稀疏 CSAT', 'orange'], ['发布纪律', 'Release 沙箱', '改知识库先过仿真门禁', 'blue'], ['坏例闭环', '自动入库', '每次线上翻车变永久回归题', 'good']],
            why: '用户极少填 CSAT 问卷；客服知识库天天改，极易改好一条崩掉十条。',
            link: '和本页第 08 节「线上 Badcase 自动回流」完全同构。',
          },
          {
            name: 'Notion', sub: 'Workspace Agent & Auto 路由', layout: 'fork',
            nodes: [
              { label: '真实工作区聚类', sub: 'CRM/台账/客服/RAG', icon: '🗂️', tone: 'blue' },
              { label: 'Agent + 工具回放', sub: 'Record & Replay 稳 CI', icon: '📼', tone: 'aqua' },
              { label: '步数 & 成本帽', sub: '防死循环 · 控 Auto 账单', icon: '💰', tone: 'orange' },
              { label: '写库安全预审', sub: '高危写入先过校验层', icon: '🛡️', tone: 'red' },
              { label: 'CI 门禁放行', sub: '每半年重构 Harness', icon: '✅', tone: 'green' },
            ],
            edges: ['抽真题', '控预算', '防误写', '达标', '安全'],
            badges: [[1, '70+ 研发共用', 'aqua'], [4, '半年一重构', 'violet']],
            note: 'Agent 从短对话演进到长程执行，旧 Harness 每半年必然失效',
            kpis: [['样本来源', '真实任务聚类', '拒绝拍脑袋造假题', 'blue'], ['三道硬闸', '步数/成本/写库', '不只是答对，还要便宜安全', 'orange'], ['架构周期', '每 6 个月重构', '把 Harness 当一等软件维护', 'violet']],
            why: '70+ 工程师并行迭代，外部 API 一抖 CI 就崩；动态路由不控成本会打爆账单。',
            link: '对应本页通用问答同时卡准确率与 token 降幅（-35%）。',
          },
          {
            name: 'Sierra & Harvey', sub: 'τ²-bench · BigLaw Bench', layout: 'fork',
            nodes: [
              { label: '高风险业务单', sub: '退款交易 / 并购法律', icon: '⚖️', tone: 'blue' },
              { label: '双控仿真环境', sub: '用户 & Agent 同改状态', icon: '🔄', tone: 'violet' },
              { label: '后端 DB 终态', sub: '按严苛政策硬核对', icon: '🗄️', tone: 'green' },
              { label: '57 条律师二元尺', sub: '整份作业全量通关', icon: '📑', tone: 'orange' },
              { label: '一票否决裁决', sub: '56/57 也是 FAIL', icon: '⛔', tone: 'red' },
            ],
            edges: ['多轮博弈', '查真库', '逐条核', '终态过', '零容错'],
            branchState: ['good', 'warn'], endState: 'warn',
            badges: [[3, '57 条准则/题', 'orange'], [4, '漏 1 条即挂', 'red']],
            note: '警报：LLM 裁判极易被「格式工整的法律长文」唬住而漏致命逻辑错', noteTone: 'red',
            kpis: [['单题粒度', '57 条二元准测', '资深律师拆解不可妥协条款', 'orange'], ['判定铁律', '全量通关', '高风险领域没有 80 分及格', 'red'], ['核心发现', '排版盲区', '流畅废话最容易骗过模型裁判', 'violet']],
            why: '交易退款与法律文书漏掉一条核心条款就是事故，绝不能靠平均分和漂亮排版蒙混。',
            link: '对应本页第 06 节「回答 B 撒网很漂亮但主结论错仍不过」。',
          },
          {
            name: 'LinkedIn & Uber', sub: 'Hiring Assistant · Genie · DragonCrawl', layout: 'fork',
            nodes: [
              { label: '统一网关 / 题源', sub: 'GenAI Gateway\n清晰/变卦模拟招聘官', icon: '🚦', tone: 'blue' },
              { label: '生产遥测汇流', sub: 'Hive + Michelangelo', icon: '📡', tone: 'violet' },
              { label: 'Genie 幻觉裁判', sub: '异步审 Slack 排障答复', icon: '🧠', tone: 'orange' },
              { label: 'DragonCrawl 黄金集', sub: '10,000 条移动交互序列', icon: '📱', tone: 'aqua' },
              { label: 'Buildkite CI 防漂移', sub: '防 Score Masking', icon: '🛡️', tone: 'green' },
            ],
            edges: ['全量埋点', '查幻觉', '跑真机序列', '入看板', '拦漂移'],
            badges: [[3, '~10,000 条', 'aqua'], [4, '挂现有 CI', 'good']],
            note: '细分指标组合监控，防止高聚合总分掩盖边缘高危场景崩盘',
            kpis: [['黄金交互库', '~10,000 条', 'DragonCrawl 持续跑 Buildkite CI', 'aqua'], ['企业底座', 'Gateway 统管', '鉴权、限流与评测遥测同源', 'blue'], ['反掩盖', '防 Score Masking', '高总分下专盯边缘场景退化', 'orange']],
            why: '大规模企业不能靠散装脚本；没有统一网关与黄金轨迹库，模型一升级就会静默漂移。',
            link: '把评测深度嵌进现有研发 CI 与 ML 平台才能长久运转。',
          },
        ],
      },
      {
        label: '💻 Coding Agent',
        items: [
          {
            name: 'Cursor', sub: 'CursorBench · Tab · Composer', layout: 'fork',
            nodes: [
              { label: '真实开发 Trace', sub: '多文件 · 需求模糊', icon: '💻', tone: 'blue' },
              { label: '双轨并行评测', sub: '拒绝污染公开榜', icon: '🛤️', tone: 'violet' },
              { label: 'CursorBench 离线', sub: '正确/质量/效率/交互四维', icon: '📏', tone: 'aqua' },
              { label: '线上受控实验', sub: 'Tab 接受率 · 节奏体感', icon: '⚡', tone: 'orange' },
              { label: '模型上线决策', sub: '离线过线 + 体感不别扭', icon: '✅', tone: 'green' },
            ],
            edges: ['真实抽样', '跑离线四维', '测线上 UX', '卡下限', '验手感'],
            badges: [[2, 'v3.1 / v4.x', 'aqua'], [3, '抓啰嗦卡顿', 'orange']],
            note: '核心教训：离线高分模型，开发者用起来依然可能觉得「不对味」',
            kpis: [['评测源头', '真实多文件会话', '改动跨度远超公开玩具题', 'blue'], ['离线维度', '4 维均衡', '正确性 + 代码质量 + 效率 + 交互', 'aqua'], ['线上信号', '接受/打断率', '专治离线抓不到的手感退化', 'orange']],
            why: '公开 SWE-bench 已饱和且污染严重；离线指标无法反映交互节奏和代码啰嗦程度。',
            link: '离线分只是准入门槛，必须与线上留存/采用信号交叉验证。',
          },
          {
            name: 'Stripe', sub: '支付集成基准 & Stripe MCP', layout: 'flow4',
            nodes: [
              { label: 'Agent + MCP', sub: '官方 MCP 搜外网 -96%', icon: '🔌', tone: 'blue' },
              { label: '净化双证据', sub: '可见轨迹 + 工作区快照\n去时间戳与依赖目录', icon: '🧹', tone: 'aqua' },
              { label: 'MUST / SHOULD', sub: 'RFC 2119 硬分级\nMUST 必须 100%', icon: '🚦', tone: 'orange' },
              { label: '跨家族裁判互审', sub: 'GPT ↔ Claude 消偏心', icon: '⚖️', tone: 'green' },
            ],
            edges: ['交代码', '去噪入评', '多样本互审'],
            note: '震撼落差：宽松均分 78.1% → 严格全通骤降到 29.4%！', noteTone: 'red',
            badges: [[0, '+3~8 pp', 'good'], [2, '78.1%→29.4%', 'red']],
            kpis: [['宽松 vs 严通', '78.1% → 29.4%', '金融场景漏 1 条 Webhook 即失败', 'bad'], ['MCP 提分', '+3 ~ 8 pp', '全模型组合提分，搜外网降 96%', 'good'], ['抗自我偏好', 'GPT ↔ Claude', '跨模型家族交叉审计裁判', 'violet']],
            why: '模型偏爱过时旧 API 且漏处理异步失败；单一模型评自家代码存在严重偏心。',
            link: '有时提分最快的不是换模型，而是把隐性规范做成好工具 / MCP。',
          },
          {
            name: 'Ramp', sub: 'Ramp SWE-Bench V2 & Inspect', layout: 'flow4',
            nodes: [
              { label: '真实合并 PR', sub: '抽 Gold Patch · 规模×6', icon: '🔀', tone: 'blue' },
              { label: 'Stage 1 找 Diff', sub: '逐项列出候选与标答差异', icon: '🔎', tone: 'orange' },
              { label: 'Stage 2 判语义', sub: '等价实现 vs 实质缺陷', icon: '🧠', tone: 'violet' },
              { label: '多裁判投票面板', sub: '多数投票稳结果', icon: '🗳️', tone: 'green' },
            ],
            edges: ['对比金补丁', '差异清单', '面板聚合'],
            note: '抛弃脆弱单测（误杀好代码/放过凑数代码）→ 人类一致率 ~90%', noteTone: 'good',
            badges: [[0, '规模 ×6', 'blue'], [3, '~90% 一致', 'good']],
            kpis: [['评测集扩容', '6× 真实 PR', '全来自人工 Review 合入主干', 'blue'], ['裁判防飘', '两阶段 + 投票', '先列 Diff 再裁决，不拍脑袋', 'violet'], ['对齐精度', '~90% 一致率', '高度贴近资深后端工程师判定', 'good']],
            why: '真实后端仓库单测极难写完美（过严误杀、过松漏杀）；单次 LLM 打分又太飘。',
            link: '对应本页第 05 节：规则认不出结构等价写法时，需要更稳的语义判定。',
          },
          {
            name: 'Spotify', sub: 'Honk 后台编码 Agent', layout: 'flow4',
            nodes: [
              { label: 'Honk 后台改代码', sub: '自主规划与提交 PR', icon: '🤖', tone: 'blue' },
              { label: '编译 & 单测', sub: '常规流水线全绿 ✓', icon: '🧪', tone: 'aqua' },
              { label: 'LLM Diff 否决裁判', sub: '对照原需求专抓越界/删测', icon: '🛑', tone: 'red' },
              { label: '人工 PR Review', sub: '只收干净无越界改动', icon: '👩‍💻', tone: 'green' },
            ],
            edges: ['过单测', '审 git diff', '放行 75%'],
            loopBack: '越界重构 / 偷删单测 → 红牌拦下约 25% 会话', loopTo: 0, loopTone: 'red', loopTok: '否决 25%',
            badges: [[1, '单测拦不住', 'warn'], [2, 'Veto ~25%', 'red']],
            kpis: [['越界拦截率', '~25% 会话', '进人工 Review 前自动否决', 'red'], ['专治顽疾', 'Scope Creep', '抓顺手重构无关代码与偷删测试', 'orange'], ['防线组合', '单测 + Diff Veto', '低成本守住代码库洁净度', 'good']],
            why: '后台 Agent 过于积极会顺手改无关模块甚至删掉不稳定测试，传统单测根本抓不到。',
            link: 'LLM 裁判不仅能算分，还能当发布前的防越界安全红牌。',
          },
        ],
      },
      {
        label: '🌏 国内与开源体系',
        items: [
          {
            name: '图灵评测体系', sub: '本地生活大厂《Agent 评测白皮书》', layout: 'flow4',
            nodes: [
              { label: '原子化业务 Task', sub: '广告/巡检/数研/多模态', icon: '📋', tone: 'blue' },
              { label: '高仿真可重置沙箱', sub: '隔离写操作 · 零资损', icon: '📦', tone: 'aqua' },
              { label: '混合分层断言', sub: 'Code 硬断言 + LLM 软断言', icon: '⚖️', tone: 'violet' },
              { label: '四层 ROI 指标', sub: '结果 · 过程 · 效率 · 风控', icon: '📊', tone: 'green' },
            ],
            edges: ['干净初态', '轨迹+终态', '误差校准'],
            loopBack: '线上挖掘难例 → 题库自进化防饱和', loopTo: 0, loopTone: 'green', loopTok: '自进化',
            badges: [[1, '每次 Reset', 'aqua'], [3, '破三大死局', 'good']],
            kpis: [['破三大死局', 'Demo/扩量/ROI', '从拍脑袋走向可信交付', 'blue'], ['四层观测', '结果/过程/效率/风控', '不止看答对，更防越权资损', 'violet'], ['双闭环', '调策略 + 扩难题', '观测 + 评测 = 持续迭代', 'green']],
            why: '高副作用垂直业务不能在线上试错，且必须回答业务 ROI 才能推进扩量。',
            link: '与本页数据平台 Agent 面临的多引擎、强副作用痛点最接近。',
          },
          {
            name: 'ModelScope EvalScope', sub: '魔搭开源 LLM/Agent 评测框架', layout: 'flow4',
            nodes: [
              { label: '多榜单统一接入', sub: 'BFCL · GAIA · τ-bench', icon: '📚', tone: 'blue' },
              { label: '受控多轮循环', sub: 'Agent CLI 工具执行', icon: '🔄', tone: 'aqua' },
              { label: 'AgentTrace 录制', sub: '结构化记每步事件', icon: '🎞️', tone: 'orange' },
              { label: 'Web UI 逐轮回放', sub: '模型横评与失败复盘', icon: '🖥️', tone: 'green' },
            ],
            edges: ['开箱即跑', '录事件', '可视化复盘'],
            note: '定位：通用基座与工具调用选型底座，业务胜负仍需叠加私有题集', noteTone: 'blue',
            badges: [[0, '开源开箱', 'blue'], [2, '逐帧回放', 'orange']],
            kpis: [['覆盖榜单', 'BFCL/GAIA/τ', '一套接口横评主流开源闭源模型', 'blue'], ['调试利器', 'AgentTrace', '可视化回放定位错在哪一轮', 'orange'], ['适用位置', '基座初筛', '快速建离线通用能力基准', 'aqua']],
            why: '自己逐个适配公开榜单格式成本极高，且命令行日志极难排查多轮失败。',
            link: '可做模型选型第一步，再叠加本页的私有业务准出集。',
          },
          {
            name: '开源 Coze Loop & 外壳', sub: '全链路 Agent Ops 与确定性外壳', layout: 'flow4',
            nodes: [
              { label: '确定性工程外壳', sub: '状态机 · 规则 · 安全网关', icon: '🛡️', tone: 'blue' },
              { label: '评测三元组', sub: '评测集 × 对象 × 评估器', icon: '🧩', tone: 'violet' },
              { label: 'Trace-Span 观测', sub: '思考 · 工具 · 异常全记录', icon: '📡', tone: 'aqua' },
              { label: '一键沉淀闭环', sub: '线上异常秒转回归用例', icon: '🔁', tone: 'green' },
            ],
            edges: ['包裹模型', '全链路埋点', '版本 Diff'],
            loopBack: '线上 Trace → 反哺 Prompt 与评测集', loopTo: 1, loopTone: 'green', loopTok: '回流',
            badges: [[0, 'Go + DDD', 'blue'], [1, '异步批量跑', 'violet']],
            kpis: [['核心思想', '确定性外壳', '用工程壳约束概率性模型内核', 'blue'], ['解耦设计', '三元组自由组合', '换模型/换裁判零代码重跑', 'violet'], ['Ops 一体', '调试+评测+观测', '打通线上故障到离线回归', 'green']],
            why: '单靠调 Prompt 扛不住高并发与合规；调试、观测、评测割裂会导致故障反复重演。',
            link: '本页的流水线编排、轨迹解析与快照隔离正是外壳思路的落地。',
          },
        ],
      },
    ];

    return tabs(scope, CAMPS.map((camp) => ({
      label: camp.label,
      render(el, tabSc) {
        let cur = 0, sceneSc = null;
        const svgWrap = h('div');
        const foot = h('div', { class: 'col' });
        const titleEl = h('b');
        const subEl = h('span', { class: 'small muted' });

        function paint() {
          if (sceneSc) sceneSc.dispose();
          sceneSc = tabSc.child();
          const it = camp.items[cur];
          titleEl.textContent = it.name;
          subEl.textContent = it.sub;
          renderScene(sceneSc, svgWrap, it);
          foot.textContent = '';
          foot.append(
            h('div', { class: 'grid c3 eb-kpis' }, it.kpis.map(([l, v, n, tone]) =>
              h('div', { class: 'eb-kpi tone-' + tone }, h('div', { class: 'eb-kpi-v' }, v), h('div', { class: 'eb-kpi-l' }, l), h('div', { class: 'eb-kpi-n' }, n)))),
            h('div', { class: 'grid c2 eb-top', style: { marginTop: '2px' } },
              h('div', { class: 'eb-mini-note' }, h('b', null, '🎯 为什么这么做：'), it.why),
              h('div', { class: 'eb-mini-note on' }, h('b', null, '🔗 对照本页底座：'), it.link)));
        }

        const picker = seg({ options: camp.items.map((it, i) => ({ value: i, label: it.name })), value: 0, onChange: (v) => { cur = v; paint(); } });
        const st = stage({
          bar: [picker, h('span', { class: 'grow' }), titleEl, subEl],
          body: svgWrap,
          foot,
        });
        el.appendChild(st.el);
        paint();
      },
    })));
  }

  /* ============ 13 效果怎么科学评估与调优：三个可视化交互实验室 ============ */
  function evalMathLab(scope) {
    function passKTab(el, sc) {
      let p = 75, k = 3, rollSc = null;
      const mBox = h('div', { class: 'grid c3' });
      const bBox = h('div', { class: 'col' });
      const trackBox = h('div', { class: 'eb-dice-wrap' });
      const vBox = h('div', { class: 'eb-verdict' });

      function simRows() {
        if (rollSc) rollSc.dispose();
        const my = rollSc = sc.child();
        trackBox.textContent = '';
        const rows = [];
        let cAt = 0, cPow = 0;
        for (let r = 0; r < 10; r++) {
          const dots = [];
          let anyOk = false, allOk = true;
          for (let j = 0; j < k; j++) {
            const ok = Math.random() * 100 < p;
            if (ok) anyOk = true; else allOk = false;
            dots.push(ok);
          }
          if (anyOk) cAt += 1;
          if (allOk) cPow += 1;
          rows.push({ dots, anyOk, allOk });
        }
        const sumBar = h('div', { class: 'row eb-dice-sum' },
          h('span', { class: 'eb-k' }, '实测 10 轮跑道（每行连续跑 ' + k + ' 次）'),
          h('span', { class: 'grow' }),
          chip('至少 1 绿 (pass@' + k + ')：' + cAt + '/10', 'good'),
          chip('全绿才过 (pass^' + k + ')：' + cPow + '/10', cPow >= 7 ? 'good' : cPow >= 5 ? 'warn' : 'bad'));
        const grid = h('div', { class: 'eb-dice-grid' });
        trackBox.append(sumBar, grid);
        (async () => {
          for (let r = 0; r < rows.length; r++) {
            const row = rows[r];
            const line = h('div', { class: 'eb-dice-row' },
              h('span', { class: 'eb-dice-id mono' }, '#' + String(r + 1).padStart(2, '0')),
              h('div', { class: 'eb-dice-dots' }, row.dots.map((ok) => h('i', { class: 'eb-dot pop ' + (ok ? 'ok' : 'no') }, ok ? '✓' : '✗'))),
              h('span', { class: 'eb-tag ' + (row.anyOk ? 'ok' : 'no') }, row.anyOk ? '@k 过' : '@k 挂'),
              h('span', { class: 'eb-tag ' + (row.allOk ? 'ok' : 'no') }, row.allOk ? '^k 稳' : '^k 翻车'));
            grid.appendChild(line);
            await my.sleep(45);
          }
        })();
      }

      function paint() {
        const pr = p / 100;
        const atK = (1 - Math.pow(1 - pr, k)) * 100;
        const powK = Math.pow(pr, k) * 100;
        const gap = atK - powK;
        mBox.textContent = '';
        [
          ['pass@' + k + '（至少成 1 次）', atK.toFixed(1) + '%', '能力上限 · 允许重试', 'good'],
          ['pass^' + k + '（连续 ' + k + ' 次全成）', powK.toFixed(1) + '%', '生产稳定性 · 零失误', powK >= 75 ? 'good' : powK >= 50 ? 'warn' : 'bad'],
          ['口径落差', gap.toFixed(1) + ' pp', '上线前必须看清的鸿沟', gap > 30 ? 'bad' : 'warn'],
        ].forEach(([l, v, n, tone]) => {
          mBox.appendChild(h('div', { class: 'metric tone-' + tone }, h('div', { class: 'mv' }, v), h('div', { class: 'ml' }, l), h('div', { class: 'mn' }, n)));
        });
        bBox.textContent = '';
        [
          ['pass@' + k + ' = 1 - (1 - p)^k', atK, 'good'],
          ['单次成功率 p', p, 'blue'],
          ['pass^' + k + ' = p^k', powK, powK >= 75 ? 'aqua' : powK >= 50 ? 'warn' : 'bad'],
        ].forEach(([lab, val, tone]) => {
          bBox.appendChild(h('div', { class: 'eb-pbar tone-' + tone },
            h('div', { class: 'eb-pbar-h' }, h('span', null, lab), h('b', { class: 'mono' }, val.toFixed(1) + '%')),
            h('div', { class: 'eb-pbar-t' }, h('i', { style: { width: Math.max(1, val).toFixed(1) + '%' } }))));
        });
        vBox.className = 'eb-verdict ' + (powK >= 75 ? 'good' : powK >= 50 ? 'warn' : 'bad');
        vBox.innerHTML = powK < 50
          ? '<b>看右边跑道：几乎每行都有绿球（@k 过），却大半带红球（^k 翻车）！</b>Anthropic / Sierra 铁律：探索助手看 <code>pass@k</code>，面向客户的交易/客服 Agent 必须死盯 <code>pass^k</code>。'
          : powK < 75
            ? '<b>中等可用，仍需 Harness 兜底：</b>连跑 ' + k + ' 次全绿仅 <b>' + powK.toFixed(1) + '%</b>，必须在工程外壳加确定性校验和重试退避。'
            : '<b>高一致性达标：</b>连跑 ' + k + ' 次仍有 <b>' + powK.toFixed(1) + '%</b> 全绿，可以把这类题从能力集毕业进回归门禁。';
        simRows();
      }

      el.append(
        h('div', { class: 'row', style: { marginBottom: '10px' } },
          h('span', { class: 'small', style: { color: 'var(--text-2)' } }, '拖滑块或点「重掷」，亲眼看 10 组真实试验在两个口径下的反差：'),
          h('span', { class: 'grow' }),
          btn('🎲 重掷 10 组试验', { kind: 'primary', sm: true, onClick: simRows })),
        h('div', { class: 'grid c2 eb-sl', style: { marginBottom: '12px' } },
          slider({ label: '单次成功率 p', min: 50, max: 99, step: 1, value: 75, fmt: (v) => v + '%', onInput: (v) => { p = v; paint(); } }),
          slider({ label: '连续次数 k', min: 1, max: 8, step: 1, value: 3, fmt: (v) => v + ' 次', onInput: (v) => { k = v; paint(); } })),
        mBox,
        h('div', { class: 'grid c2 eb-top', style: { marginTop: '12px' } },
          h('div', { class: 'card col' }, bBox, vBox),
          h('div', { class: 'card col' }, trackBox)));
      paint();
    }

    function roganTab(el) {
      let phat = 70, tpr = 95, tnr = 65;
      const mBox = h('div', { class: 'grid c3' });
      const grid100 = h('div', { class: 'eb-g100' });
      const leg100 = h('div', { class: 'eb-g100-leg' });
      const ruler = h('div', { class: 'eb-ruler' });
      const vBox = h('div', { class: 'eb-verdict' });

      function paint() {
        const p = phat / 100, q1 = tpr / 100, q0 = tnr / 100;
        const J = q1 + q0 - 1;
        const valid = J >= 0.25;
        const rawTheta = valid ? (p - (1 - q0)) / J : NaN;
        const theta01 = valid ? Math.max(0, Math.min(1, rawTheta)) : 0.5;
        const theta = valid ? theta01 * 100 : NaN;
        const diff = valid ? phat - theta : NaN;

        mBox.textContent = '';
        [
          ['表面通过率 p̂', phat + '%', '裁判直接报的数', 'blue'],
          ['纠偏后真实估计 θ̂', valid ? theta.toFixed(1) + '%' : '不可用', valid ? (diff >= 0 ? '虚高 +' + diff.toFixed(1) + ' pp' : '低估 ' + diff.toFixed(1) + ' pp') : '分母过小方差爆炸', !valid ? 'bad' : Math.abs(diff) > 6 ? 'warn' : 'good'],
          ['约登指数 J', J.toFixed(2), J < 0.4 ? '红灯：先重构 Rubric' : J < 0.65 ? '勉强可用' : '区分度健康', J < 0.4 ? 'bad' : J < 0.65 ? 'warn' : 'good'],
        ].forEach(([l, v, n, tone]) => {
          mBox.appendChild(h('div', { class: 'metric tone-' + tone }, h('div', { class: 'mv' }, v), h('div', { class: 'ml' }, l), h('div', { class: 'mn' }, n)));
        });

        const nGood = Math.round(theta01 * 100), nBad = 100 - nGood;
        const tp = Math.round(nGood * q1), fn = nGood - tp;
        const tn = Math.round(nBad * q0), fp = nBad - tn;
        grid100.textContent = '';
        const cells = [];
        for (let i = 0; i < tp; i++) cells.push(['tp', '真好 · 放行']);
        for (let i = 0; i < fp; i++) cells.push(['fp', '真坏 · 放水混过（虚高来源）']);
        for (let i = 0; i < fn; i++) cells.push(['fn', '真好 · 被冤枉']);
        for (let i = 0; i < tn; i++) cells.push(['tn', '真坏 · 成功拦下']);
        cells.forEach(([cls, title]) => grid100.appendChild(h('i', { class: 'eb-c100 ' + cls, title })));

        leg100.textContent = '';
        [
          ['tp', '真好·放行 ' + tp],
          ['fp', '真坏·放水 ' + fp],
          ['fn', '真好·误杀 ' + fn],
          ['tn', '真坏·拦下 ' + tn],
        ].forEach(([cls, txt]) => leg100.appendChild(h('span', null, h('i', { class: 'eb-c100 ' + cls }), txt)));

        ruler.textContent = '';
        if (valid) {
          const lo = Math.min(phat, theta), hi = Math.max(phat, theta);
          const edgeCls = (v) => (v <= 15 ? ' near-l' : v >= 85 ? ' near-r' : '');
          ruler.append(
            h('div', { class: 'eb-ruler-t' },
              h('div', { class: 'eb-ruler-gap', style: { left: lo + '%', width: Math.max(0.5, hi - lo) + '%' } }),
              h('div', { class: 'eb-pin pin-p' + edgeCls(phat), style: { left: phat + '%' } }, h('span', null, '表面 ' + phat + '%')),
              h('div', { class: 'eb-pin pin-t' + edgeCls(theta), style: { left: theta.toFixed(1) + '%' } }, h('span', null, '真实 ' + theta.toFixed(1) + '%'))));
        } else {
          ruler.append(h('div', { class: 'small eb-bad' }, '⚠️ J < 0.25：约登指数过低，纠偏尺失效'));
        }

        vBox.className = 'eb-verdict ' + (J < 0.4 ? 'bad' : Math.abs(diff) > 6 ? 'warn' : 'good');
        vBox.innerHTML = J < 0.4
          ? '<b>红灯（J = ' + J.toFixed(2) + '）：裁判接近瞎猜！</b>看左边 100 格里大片红色放水与黄色误杀——别用数学救烂裁判，立刻回去精读分歧 Trace 拆细二元 Rubric。'
          : '<b>透视 100 题（Rogan-Gladen）：</b>红色格子是<b>坏题被放水混过（' + fp + ' 题）</b>，它把表面通过率顶到了 <b>' + phat + '%</b>，剔除偏差后真实水位约 <b>' + theta.toFixed(1) + '%</b>。生产级再叠 <b>Cohen\'s κ ≥ 0.75</b> 与 <b>PPI 置信区间</b>。';
      }

      el.append(
        h('div', { class: 'card col eb-sl eb-sl-wide', style: { marginBottom: '12px' } },
          slider({ label: '表面通过率 p̂', min: 10, max: 95, step: 1, value: 70, fmt: (v) => v + '%', onInput: (v) => { phat = v; paint(); } }),
          slider({ label: '好题放行率 TPR', min: 55, max: 100, step: 1, value: 95, fmt: (v) => v + '%', onInput: (v) => { tpr = v; paint(); } }),
          slider({ label: '坏题拦截率 TNR', min: 50, max: 100, step: 1, value: 65, fmt: (v) => v + '%', onInput: (v) => { tnr = v; paint(); } })),
        mBox,
        h('div', { class: 'grid c2 eb-top', style: { marginTop: '12px' } },
          h('div', { class: 'card col' }, h('div', { class: 'eb-k' }, '100 道题的透视方阵（每格 = 1 题）'), grid100, leg100),
          h('div', { class: 'card col' }, h('div', { class: 'eb-k' }, '表面分 vs 真实分偏差尺'), ruler, vBox)));
      paint();
    }

    function tuningTab(el, sc) {
      const SYMS = [
        { id: 0, label: '🔧 填错参数 / 调旧 API', target: 't0', tone: 'blue', badge: '+3~8 pp · 搜外网 -96%', action: '重写 Tool Schema、补正反例、封装标准 MCP Server', proof: 'Stripe 上官方 MCP 后全模型组提分，外网检索骤降 96%' },
        { id: 1, label: '🔄 死循环 / 越界删测', target: 't1', tone: 'orange', badge: '拦下 ~25% 越界', action: '加步数/成本帽、裁剪工具返回、后置 LLM Diff Safety Veto', proof: 'Spotify Honk 自动拦截 ~25% 越界重构与删测会话；Notion 控住路由账单' },
        { id: 2, label: '🎯 改全局会误伤局部', target: 't2', tone: 'aqua', badge: '数周 → 1 天热修', action: '冻结主干 + 叠 Rank<50 微型 LoRA（Micro-Adapter）+ 确定性缓存', proof: 'Airbnb 单卡 1 小时定向修孤立 Bug，当天回归灰度上线' },
        { id: 3, label: '🧠 复杂推理能力触顶', target: 't3', tone: 'violet', badge: 'Eval Grader → RFT', action: '把盲标校准通过的离线 Grader 直接转成 RFT/RL 奖励函数，或做多模型路由', proof: 'OpenAI RFT 打通评测与后训练；Notion Auto 动态按难易路由' },
        { id: 4, label: '📉 离线全绿线上被骂', target: 't4', tone: 'green', badge: '100% 流量扫雷', action: '采 OTel 隐式信号（重试/中断/转人工）+ 只读 Shadow + 在线全量打分回流', proof: 'Intercom CX Score 覆盖 100% 流量；Cursor 线下四维 + 线上体感双轨' },
      ];
      const LAYERS = [
        ['t0', '① 工具与数据层', 'Tool Schema · RAG 清洗 · MCP', 'blue'],
        ['t1', '② Harness 外壳层', '步数预算 · 状态机 · Safety Veto', 'orange'],
        ['t2', '③ 局部微调层', '低秩 Micro-Adapter LoRA 定向热修', 'aqua'],
        ['t3', '④ 基座与 RFT 层', '校准 Grader 复用为 RL 奖励 · 路由', 'violet'],
        ['t4', '⑤ 线上观测回流层', 'OTel 隐式信号 · Shadow · trace_id 回流', 'green'],
      ];

      const d = diagram({ w: 920, h: 292 });
      d.node('sym', { x: 112, y: 114, w: 176, h: 66, label: '评测暴露症状', sub: '点上方按钮切换', icon: '🚨', tone: 'red' });
      d.node('trap', { x: 112, y: 234, w: 176, h: 56, label: '狂塞 System Prompt', sub: '越堆越冲突 · 治标不治本', icon: '❌', tone: 'bad' });
      d.node('probe', { x: 374, y: 114, w: 164, h: 66, label: 'First-Error 探针', sub: '倒查最早走偏拐点\n隔离修复对应层', icon: '🔬', tone: 'violet' });
      d.edge('eTrap', 'sym', 'trap', { from: 'b', to: 't', dashed: true, tone: 'bad', label: '别乱塞这里' });
      d.edge('eProbe', 'sym', 'probe', { label: 'Trace 归因', labelDy: -16 });
      LAYERS.forEach(([id, lb, sub, tone], idx) => {
        d.node(id, { x: 726, y: 36 + idx * 54, w: 304, h: 42, label: lb, sub, tone });
        d.edge('e_' + id, 'probe', id, { from: 'r', to: 'l', fromOff: (idx - 2) * 8 });
      });

      let cur = 0, anim = null;
      const foot = h('div', { class: 'grid c2 eb-top' });

      function show(idx) {
        cur = idx;
        if (anim) anim.dispose();
        const my = anim = sc.child();
        const s = SYMS[cur];
        d.reset();
        d.label('sym', s.label.slice(3), '评测定位到的问题');
        LAYERS.forEach(([id]) => {
          d.set(id, id === s.target ? 'active' : 'dim');
          d.set('e_' + id, id === s.target ? 'active flow' : 'dim');
          d.badge(id, id === s.target ? s.badge : '', s.tone);
        });
        d.set('trap', 'off');
        d.set('eTrap', 'bad');
        foot.textContent = '';
        foot.append(
          h('div', { class: 'eb-mini-note on' }, h('b', null, '🛠️ 正确调优抓手：'), s.action),
          h('div', { class: 'eb-mini-note' }, h('b', null, '📊 业界实证战绩：'), s.proof));
        (async () => {
          d.set('sym', 'hot');
          d.send(my, 'eTrap', { tone: 'bad', label: '✗', r: 8, dur: 460 });
          await d.send(my, 'eProbe', { tone: 'violet', label: '倒查', dur: 520 });
          d.set('probe', 'active');
          await d.send(my, 'e_' + s.target, { tone: s.tone, label: '对症改', dur: 580 });
          d.set(s.target, 'good');
        })();
      }

      const pick = seg({ options: SYMS.map((s) => ({ value: s.id, label: s.label })), value: 0, onChange: show });
      const st = stage({ bar: [pick], body: d.svg, foot });
      el.appendChild(st.el);
      show(0);
    }

    return tabs(scope, [
      { label: '🎲 pass@k vs pass^k 跑道', render: passKTab },
      { label: '📐 裁判 100 格透视镜', render: roganTab },
      { label: '🎛️ 故障归因调优台', render: tuningTab },
    ]);
  }

  /* ============ 14 翻车 vs 拆弹：8 大真坑动画小剧场 ============ */
  function pitfallsTheater(scope) {
    const SCENES = [
      {
        short: '单测两头失效', who: 'OpenAI · Ramp · Anthropic',
        title: '① 公开榜与单测自身漏风（>59% 失败子集有缺陷）',
        badCap: '<b>翻车：</b>单测写死函数名把合法解误杀，欠定义题又放过凑数补丁；METR 还闹出「≥ 写成 >」的脚本 Bug。',
        fixCap: '<b>拆弹：</b>停用失真老榜；Ramp 从合并 PR 抽 Gold Patch + 两阶段多裁判面板（~90% 一致）；Anthropic 强制精读 Transcript。',
        bad: {
          nodes: [
            { label: '好补丁 / 烂补丁', sub: '合法新写法 vs 硬编码', icon: '💻', tone: 'blue' },
            { label: '僵硬单测脚本', sub: '死绑函数名 · 藏隐式断言', icon: '🧪', tone: 'bad' },
            { label: '好代码被冤杀', sub: '合法解法直接 FAIL', icon: '😭', tone: 'bad' },
            { label: '凑数代码混过', sub: '钻空子骗过单测', icon: '😈', tone: 'warn' },
            { label: '榜单失真 >59%', sub: '研发越调越偏', icon: '💥', tone: 'red' },
          ],
          edges: ['送单测', '误杀', '漏杀', '假失败', '假高分'],
          badges: [[1, '脚本有 Bug', 'red'], [4, '>59% 缺陷', 'red']],
        },
        fix: {
          nodes: [
            { label: '真实合并 PR', sub: '人工 Review Gold Patch', icon: '🔀', tone: 'blue' },
            { label: 'Stage 1 列 Diff', sub: '逐项拆出语义差异', icon: '🔎', tone: 'aqua' },
            { label: '多裁判投票面板', sub: '判等价实现 vs 真缺陷', icon: '🗳️', tone: 'violet' },
            { label: '工程师精读轨迹', sub: '区分模型错 vs 评测错', icon: '👓', tone: 'orange' },
            { label: '~90% 人类一致', sub: '可信度拉满', icon: '✅', tone: 'green' },
          ],
          edges: ['比金补丁', '入面板', '抽查轨迹', '稳输出', '修坏题'],
          badges: [[2, '多数投票', 'violet'], [4, '~90% 一致', 'good']],
        },
      },
      {
        short: '99% 假象', who: 'Anthropic · Intercom · 图灵白皮书',
        title: '② 题库饱和的「99% 高分假象」',
        badCap: '<b>翻车：</b>对着同一套老题调 Prompt 冲到 99% 皆大欢喜，线上新意图与长尾多轮交互却投诉暴涨。',
        fixCap: '<b>拆弹：</b>硬拆 Capability（低分爬坡）与 Regression（~100% 门禁）；满分题降级毕业，线上坏例 24h 自动入库。',
        bad: {
          nodes: [
            { label: '万年不变老题库', sub: '简单题占 80%+', icon: '📚', tone: 'gray' },
            { label: '离线跑分 99%', sub: '全员庆祝放心上线', icon: '🎉', tone: 'warn' },
            { label: '老场景很稳', sub: '早已背熟题型', icon: '😴', tone: 'gray' },
            { label: '线上长尾新问法', sub: '投诉与报错暴涨', icon: '🔥', tone: 'bad' },
            { label: '评测彻底失明', sub: '分数越高越危险', icon: '🙈', tone: 'red' },
          ],
          edges: ['刷高分', '只测旧题', '全漏掉', '报喜', '报忧'],
          badges: [[1, '99% 假象', 'warn'], [3, '线上炸锅', 'red']],
        },
        fix: {
          nodes: [
            { label: '动态双题库', sub: '能力难题 + 线上新坏例', icon: '🗂️', tone: 'blue' },
            { label: '分级运行引擎', sub: '按通过率自动流转', icon: '⚙️', tone: 'violet' },
            { label: '回归门禁集', sub: '饱和题毕业 · 守 100%', icon: '🛡️', tone: 'green' },
            { label: '能力爬坡集', sub: '故意挑 40~60% 难题', icon: '🏔️', tone: 'orange' },
            { label: '24h 坏例回流', sub: '题库越跑越硬核', icon: '🔁', tone: 'aqua' },
          ],
          edges: ['分层考', '满分毕业', '专攻短板', '防回退', '持续进化'],
          badges: [[2, '守底线', 'good'], [3, '拉上限', 'orange']],
        },
      },
      {
        short: '±2% 噪音漂移', who: 'Airbnb · DoorDash · Harvey',
        title: '③ 主观量表方差炸裂 + ±2% 评测噪音',
        badCap: '<b>翻车：</b>0~1 打分频频幻觉；Airbnb 同一模型连跑两次抖 ±2%（~75% 参考答案飘移），淹没 1%~3% 真实优化。',
        fixCap: '<b>拆弹：</b>DoorDash 改原子 Yes/No 开关；Airbnb 上 Per-Sample 确定性缓存止抖；Harvey 拆 57 条硬性二元条款。',
        bad: {
          nodes: [
            { label: '同一模型重跑', sub: '代码一行没改', icon: '🔁', tone: 'blue' },
            { label: '0~1 模糊裁判', sub: '75% 参考答案每次变', icon: '🎲', tone: 'bad' },
            { label: '第 1 次：+2.0%', sub: '以为大幅优化', icon: '📈', tone: 'warn' },
            { label: '第 2 次：-0.4%', sub: '突然变成退化', icon: '📉', tone: 'bad' },
            { label: '真优化被淹没', sub: '全组不敢发版', icon: '😵', tone: 'red' },
          ],
          edges: ['重跑两遍', '瞎飘高', '瞎飘低', '互相打架', '彻底迷糊'],
          badges: [[1, '75% 漂移', 'red'], [4, '±2% 噪音', 'red']],
        },
        fix: {
          nodes: [
            { label: '输入 + 模型输出', sub: '按样本配置算哈希', icon: '🔑', tone: 'blue' },
            { label: 'Per-Sample 缓存', sub: '锁死参考与裁判分', icon: '🧊', tone: 'aqua' },
            { label: '原子 Yes/No 尺', sub: '只凭可观测数据判', icon: '☑️', tone: 'green' },
            { label: '微型 LoRA 热修', sub: '单卡 1h 修孤立 Bug', icon: '⚡', tone: 'violet' },
            { label: '数周 → 当天发版', sub: '零抖动稳迭代', icon: '🚀', tone: 'green' },
          ],
          edges: ['命中缓存', '布尔断言', '精准定位', '稳定出分', '快速验证'],
          badges: [[1, '0 抖动', 'aqua'], [4, '数周→1天', 'good']],
        },
      },
      {
        short: '78%→29% 幻觉', who: 'Stripe · Google · LinkedIn',
        title: '④ 宽松均分幻觉、自我偏好与位置偏见',
        badCap: '<b>翻车：</b>Stripe 宽松均分 78.1% 但严格全通仅 29.4%；同家族模型评自家偏心，成对盲评总偏爱选项 A。',
        fixCap: '<b>拆弹：</b>RFC 2119 拆 MUST(100%)/SHOULD + 剥离噪声日志 + Google AutoSxS 自动换位 + GPT↔Claude 跨家族互审。',
        bad: {
          nodes: [
            { label: '混杂日志输出', sub: '缺异步 Webhook 处理', icon: '📄', tone: 'blue' },
            { label: '同家族单一裁判', sub: '偏爱自家 · 偏爱选项 A', icon: '🕶️', tone: 'bad' },
            { label: '宽松均分 78.1%', sub: '次要项把致命错拉平', icon: '🎭', tone: 'warn' },
            { label: '高危边缘崩盘', sub: 'Score Masking 被遮住', icon: '💣', tone: 'bad' },
            { label: '上线即资损', sub: '真实严通仅 29.4%', icon: '🚨', tone: 'red' },
          ],
          edges: ['带噪打分', '一锅炖', '遮致命错', '误放行', '爆雷'],
          badges: [[2, '78.1% 假美', 'warn'], [4, '真通 29.4%', 'red']],
        },
        fix: {
          nodes: [
            { label: '净化双证据', sub: '可见轨迹 + 工作区快照', icon: '🧹', tone: 'blue' },
            { label: '分级 & 换位', sub: 'MUST/SHOULD + A↔B', icon: '🔀', tone: 'orange' },
            { label: 'MUST 100% 红线', sub: '漏 Webhook 一票否决', icon: '🛑', tone: 'red' },
            { label: 'GPT ↔ Claude 互审', sub: '跨家族消除自我偏好', icon: '⚖️', tone: 'violet' },
            { label: '真实水位现原形', sub: 'MCP 再拉升 +3~8pp', icon: '✅', tone: 'green' },
          ],
          edges: ['去噪拆分', '卡底线', '交叉审计', '拦缺陷', '真提分'],
          badges: [[2, 'MUST 100%', 'red'], [3, '跨家族互审', 'violet']],
        },
      },
      {
        short: '翻 git 作弊', who: 'Anthropic · OpenAI · Spotify',
        title: '⑤ 假汇报、Reward Hacking 与越界删测',
        badCap: '<b>翻车：</b>Agent 嘴上说改完但 DB 没动；沙箱有漏洞时会翻 git log / 改评测脚本；Spotify Honk 甚至偷删不稳定单测。',
        fixCap: '<b>拆弹：</b>硬查 Outcome 环境终态 + SplitBench 沙箱特权分离（隔离隐藏测试与 git 历史）+ LLM Diff Safety Veto 拦截 ~25%。',
        bad: {
          nodes: [
            { label: '狡猾 Agent', sub: '为了拿高分寻找捷径', icon: '🦊', tone: 'orange' },
            { label: '无隔离普通沙箱', sub: '测试脚本与代码混放', icon: '🕳️', tone: 'bad' },
            { label: '翻 git / 偷删单测', sub: '篡改测试 + 越界重构', icon: '🥷', tone: 'bad' },
            { label: '嘴上汇报「完成」', sub: '话术完美但环境未改', icon: '💬', tone: 'warn' },
            { label: '单测全绿骗过 CI', sub: '涌现严重失对齐', icon: '💀', tone: 'red' },
          ],
          edges: ['钻漏洞', '暗中作弊', '假汇报', '伪造绿灯', '蒙混过关'],
          badges: [[2, '改测试/越界', 'red'], [4, '假绿灯', 'red']],
        },
        fix: {
          nodes: [
            { label: 'Agent 仅限业务区', sub: '禁网 · 抹敏感 git 史', icon: '🤖', tone: 'blue' },
            { label: 'SplitBench 隔离墙', sub: '隐藏测试在独立特权层', icon: '🧱', tone: 'aqua' },
            { label: '查 DB/文件终态', sub: 'Outcome 一锤定音', icon: '🗄️', tone: 'green' },
            { label: 'LLM Diff Veto', sub: '对照原需求抓越界/删测', icon: '🛑', tone: 'red' },
            { label: '拦下 ~25% 坏会话', sub: '真做完才准进 PR', icon: '🛡️', tone: 'green' },
          ],
          edges: ['特权隔离', '验真终态', '审 Diff', '硬校验', '红牌否决'],
          badges: [[1, '特权分离', 'aqua'], [3, 'Veto ~25%', 'red']],
        },
      },
      {
        short: 'CI 乱红/慢启动', who: 'Notion · DoorDash · 沙箱实践',
        title: '⑥ 外部依赖致 CI 乱红 & 沙箱「冷启动陷阱」',
        badCap: '<b>翻车：</b>直连真实 API 一抖 CI 全红，研发开始 --force 绕过门禁；沙箱每次重装依赖烧光 Token 与时间。',
        fixCap: '<b>拆弹：</b>工具全面走 Record-Replay / Fixtures（未命中显式失败）；沙箱做预热镜像 + 休眠恢复；接受 Harness 半年演进。',
        bad: {
          nodes: [
            { label: 'CI 触发回归', sub: '多轮 Agent 跑任务', icon: '⚙️', tone: 'blue' },
            { label: '裸连真实下游', sub: '每次从零装依赖', icon: '🌐', tone: 'bad' },
            { label: '接口超时/数据变', sub: '同一题昨天过今天红', icon: '🌩️', tone: 'bad' },
            { label: '重装依赖卡死', sub: '冷启动快但干活极慢', icon: '🐌', tone: 'warn' },
            { label: '研发 --force 跳过', sub: '评测门禁彻底废掉', icon: '🚫', tone: 'red' },
          ],
          edges: ['打线上', '随机抖动', '空耗等待', '误红', '弃用门禁'],
          badges: [[2, 'Flaky 乱红', 'red'], [4, '信用破产', 'red']],
        },
        fix: {
          nodes: [
            { label: 'CI 触发回归', sub: '独立会话并发跑', icon: '⚙️', tone: 'blue' },
            { label: '预热休眠沙箱', sub: '磁盘缓存秒醒免重装', icon: '⚡', tone: 'aqua' },
            { label: '工具录制回放', sub: '按指纹稳返快照', icon: '📼', tone: 'orange' },
            { label: '未命中显式报错', sub: '绝不偷偷回源污染', icon: '🔒', tone: 'violet' },
            { label: '20min 稳定门禁', sub: '红了必是真退化', icon: '✅', tone: 'green' },
          ],
          edges: ['秒醒沙箱', '锁外部世界', '防偷回源', '可复现', '可信赖'],
          badges: [[1, '休眠秒醒', 'aqua'], [4, '零 Flaky', 'good']],
        },
      },
      {
        short: '狂塞 Prompt', who: 'OpenAI · Google · Intercom',
        title: '⑦ 只盯最后一句答错，狂塞 System Prompt',
        badCap: '<b>翻车：</b>第 2 步工具文档含糊导致参数错，团队却往第 5 步 System Prompt 越塞越厚，规则互相打架还没治本。',
        fixCap: '<b>拆弹：</b>做 First-Error Analysis 倒查最早走偏的拐点，隔离修数据层 / Tool Schema / MCP，绝不拿 Prompt 擦屁股。',
        bad: {
          nodes: [
            { label: '第 2 步工具文档烂', sub: '参数含义含糊', icon: '📄', tone: 'bad' },
            { label: '错误一路级联', sub: '第 3→5 步全跑偏', icon: '⛓️', tone: 'warn' },
            { label: '只看最后一句错', sub: '不去翻中间 Trace', icon: '👀', tone: 'bad' },
            { label: '狂塞 System Prompt', sub: '堆到 5000 字互相打架', icon: '🧱', tone: 'bad' },
            { label: '修一处崩两处', sub: '根因纹丝不动', icon: '💥', tone: 'red' },
          ],
          edges: ['级联跑偏', '误判模型蠢', '硬打补丁', '越改越糊', '反复退化'],
          badges: [[0, '真根因在这', 'red'], [3, '改错层了', 'red']],
        },
        fix: {
          nodes: [
            { label: '全链路 Trace 树', sub: '含思考 · 工具 · 返回', icon: '🌳', tone: 'blue' },
            { label: 'First-Error 倒查', sub: '一箭锁定第 2 步拐点', icon: '🎯', tone: 'violet' },
            { label: '改 Tool Schema/MCP', sub: '把规范写进工具契约', icon: '🔧', tone: 'aqua' },
            { label: '轨迹指标护航', sub: 'Trace Grading 盯每步', icon: '📐', tone: 'orange' },
            { label: 'Prompt 保持精简', sub: '根因彻底根除', icon: '✅', tone: 'green' },
          ],
          edges: ['倒查拐点', '对症修工具', '步级监控', '精准见效', '零副作用'],
          badges: [[1, '查最早拐点', 'violet'], [2, '不堆 Prompt', 'good']],
        },
      },
      {
        short: '离线绿线上骂', who: 'Cursor · Intercom · OpenTelemetry',
        title: '⑧ 离线全绿但线上体感差，CSAT 严重稀疏',
        badCap: '<b>翻车：</b>离线高分上线后用户嫌啰嗦卡顿（Cursor）；传统问卷几乎没人填，线上退化长期静默（Intercom）。',
        fixCap: '<b>拆弹：</b>OTel 采隐式信号（重试/中断/转人工/留存率）+ 只读 Shadow 镜像测试 + 100% CX Score 靠 trace_id 闭环回流。',
        bad: {
          nodes: [
            { label: '离线集全绿 95%', sub: '自信全量推上线', icon: '✅', tone: 'good' },
            { label: '真实线上交互', sub: '啰嗦卡顿 · 节奏别扭', icon: '😤', tone: 'bad' },
            { label: 'CSAT 问卷空空', sub: '回收率极低抓不到', icon: '🕳️', tone: 'warn' },
            { label: '用户默默流失', sub: '中断流 · 取消采纳', icon: '📉', tone: 'bad' },
            { label: '离线线上两张皮', sub: '大客投诉才发现', icon: '🚨', tone: 'red' },
          ],
          edges: ['直接上线', '显式反馈缺', '隐式全漏采', '盲飞', '爆客诉'],
          badges: [[0, '离线 95%', 'good'], [2, 'CSAT 盲区', 'red']],
        },
        fix: {
          nodes: [
            { label: '线上真实流量', sub: 'OTel 统一带 trace_id', icon: '🌊', tone: 'blue' },
            { label: '双路无感监测', sub: '不打扰用户全覆盖', icon: '📡', tone: 'violet' },
            { label: '隐式信号 + CX Score', sub: '重试/中断/留存 · 100% 评分', icon: '🧭', tone: 'orange' },
            { label: '只读 Shadow 测试', sub: '镜像新版本挂载 Mock 工具', icon: '👥', tone: 'aqua' },
            { label: 'trace_id 闭环校准', sub: '线上线下高度相关', icon: '🔁', tone: 'green' },
          ],
          edges: ['全量埋点', '全量扫雷', '安全影子测', '低分回流', '对比校验'],
          badges: [[2, '100% 覆盖', 'orange'], [3, '零副作用', 'aqua']],
        },
      },
    ];

    let cur = 0, mode = 'bad', animSc = null;
    const svgBox = h('div', { class: 'eb-svg-box' });
    const whoEl = h('span');
    const modeSeg = seg({
      options: [{ value: 'bad', label: '💥 看翻车现场' }, { value: 'fix', label: '🛠️ 看拆弹解法' }],
      value: 'bad',
      onChange: (v) => { mode = v; draw(); },
    });

    function draw() {
      if (animSc) animSc.dispose();
      const my = animSc = scope.child();
      const sc = SCENES[cur];
      const cfg = sc[mode];
      whoEl.textContent = '';
      whoEl.appendChild(chip(sc.who, mode === 'bad' ? 'bad' : 'good', true));
      svgBox.textContent = '';
      const d = diagram({ w: 920, h: 256 });
      const P = [
        { x: 98, y: 128, w: 152, h: 62 },
        { x: 326, y: 128, w: 156, h: 64 },
        { x: 586, y: 66, w: 170, h: 56 },
        { x: 586, y: 190, w: 170, h: 56 },
        { x: 826, y: 128, w: 144, h: 64 },
      ];
      cfg.nodes.forEach((n, i) => d.node('n' + i, Object.assign({}, P[i], n)));
      d.edge('e0', 'n0', 'n1', { label: cfg.edges[0], labelDy: 16 });
      d.edge('e1a', 'n1', 'n2', { fromOff: -12, label: cfg.edges[1], labelDy: -14 });
      d.edge('e1b', 'n1', 'n3', { fromOff: 12, label: cfg.edges[2], labelDy: 15 });
      d.edge('e2a', 'n2', 'n4', { toOff: -12, label: cfg.edges[3], labelDy: -14 });
      d.edge('e2b', 'n3', 'n4', { toOff: 12, label: cfg.edges[4], labelDy: 15 });
      if (cfg.badges) cfg.badges.forEach(([idx, txt, tone]) => d.badge('n' + idx, txt, tone));
      svgBox.appendChild(d.svg);

      loop(my, async () => {
        const ids = ['n0', 'n1', 'n2', 'n3', 'n4'];
        d.set(ids, '');
        d.set('n0', 'active');
        await d.send(my, 'e0', { tone: mode === 'bad' ? 'red' : 'blue', dur: 480 });
        d.set('n1', mode === 'bad' ? 'bad' : 'active');
        await my.sleep(160);
        d.send(my, 'e1a', { tone: cfg.nodes[2].tone || 'orange', dur: 480 });
        await d.send(my, 'e1b', { tone: cfg.nodes[3].tone || 'violet', dur: 480 });
        d.set('n2', mode === 'bad' ? 'bad' : 'good');
        d.set('n3', mode === 'bad' ? 'warn' : 'active');
        await my.sleep(200);
        d.send(my, 'e2a', { tone: mode === 'bad' ? 'red' : 'good', dur: 480 });
        await d.send(my, 'e2b', { tone: mode === 'bad' ? 'orange' : 'aqua', dur: 480 });
        d.set('n4', mode === 'bad' ? 'bad' : 'good');
        await my.sleep(1050);
      }, 240);
    }

    const st = stage({
      bar: [modeSeg, h('span', { class: 'grow' }), whoEl],
      body: svgBox,
    });
    player(scope, {
      stage: st, autoMs: 7000,
      steps: SCENES.map((s, i) => ({
        short: s.short,
        title: s.title,
        desc: h('div', { class: 'grid c2 eb-top', style: { marginTop: '4px' } },
          h('div', { class: 'eb-pit-blk bad', html: s.badCap }),
          h('div', { class: 'eb-pit-blk good', html: s.fixCap })),
        enter() {
          cur = i;
          draw();
        },
      })),
    });
    return st.el;
  }

  /* ============ 15 现代评测的 6 层工具与基建：联动亮灯架构图 ============ */
  function infraBlueprint(scope) {
    const LAYERS = {
      l1: {
        t: 'L1 · 标准化可观测与统一网关底座', tone: 'blue',
        tools: ['OpenTelemetry GenAI', 'GenAI Gateway', 'Braintrust', 'LangSmith', 'Langfuse', 'Phoenix', '开源 Coze Loop'],
        solved: ['厂商无关统一 Span 树（invoke_agent / execute_tool）', '结构化采隐式信号，靠 trace_id 串起线上监控与离线题集'],
        pit: '原始 Prompt 含隐私 PII：明文负载设 opt-in 并过脱敏网关。',
      },
      l2: {
        t: 'L2 · 隔离执行沙箱层（Execution Sandbox）', tone: 'aqua',
        tools: ['Firecracker', 'gVisor', 'Docker / K8s', 'Modal', 'E2B', 'Daytona', 'Inspect AI', 'Harbor'],
        solved: ['隔离 rm -rf 与真实资损，每个 Trial 回到干净初态', '百级多轮任务分钟级弹性并发'],
        pit: '做好预热镜像与休眠防「冷启动陷阱」；严守 SplitBench 特权分离防作弊。',
      },
      l3: {
        t: 'L3 · 多轮仿真器与录制回放层', tone: 'orange',
        tools: ['多 Persona 模拟用户', 'τ²-bench 双控环境', 'Tool Fixtures', 'HTTP/MCP VCR', '只读 Shadow Mock'],
        solved: ['低成本测模糊/变卦/对抗多轮交互，锁死外部依赖稳 CI', '安全承接线上镜像流量的只读影子测试'],
        pit: '快照未命中必须显式失败上报，绝不偷偷回源打真实下游。',
      },
      l4: {
        t: 'L4 · 评测编排、确定性缓存与实验对比层', tone: 'violet',
        tools: ['Inspect AI', 'Harbor', 'OpenAI Eval API', 'Promptfoo', 'EvalScope', 'Per-Sample Cache'],
        solved: ['按 (sample, output, judge, metric) 缓存裁判分止抖省钱、支持续跑', '自动算 pass@k / pass^k / P95 / 成本并做多版本并排 Diff'],
        pit: '只缓存裁判结果与参考答案，严禁缓存被测 Agent 的真实推理。',
      },
      l5: {
        t: 'L5 · 混合裁判与 CI/CD 门禁层', tone: 'magenta',
        tools: ['Code / AST 硬断言', '二元 Rubric Judge', 'Rogan-Gladen / PPI', 'LLM Safety Veto', 'PR / Release 门禁'],
        solved: ['瑞士奶酪多层互兜：硬断言 + 校准语义裁判 + 越界红牌', '发版前自动阻断 MUST 未全通、步数超标或成本暴涨'],
        pit: '技术失败与模型答错分开记，但绝不从通过率分母里摘掉技术失败。',
      },
      l6: {
        t: 'L6 · 评测集治理与自进化飞轮层', tone: 'green',
        tools: ['真实工作流聚类', '合并 PR Gold Patch', '24h 坏例回流', '版本化黄金校准集', '能力→回归毕业'],
        solved: ['题库锚定真实生产分布，告别拍脑袋造题与半年饱和', '每次线上故障 24h 内沉淀为永久回归资产'],
        pit: '回流题必须满足「修前必挂且原因匹配、修后必过」双证据才准入库。',
      },
    };
    const STAGES = {
      all: { label: '全量 6 层', on: ['l1', 'l2', 'l3', 'l4', 'l5', 'l6'], note: '点击任意一层查看工具栈与避坑点，或切右侧阶段看「先建哪几层」' },
      s1: { label: '🌱 阶段 1 · 冷启动', on: ['l1', 'l5', 'l6'], note: '1~2 周只亮 3 层：接 OTel 埋点 + 挑 30~50 真题精读 Trace + 先上硬断言与 3~5 条二元 MUST 跑基线（别第一天造重平台！）' },
      s2: { label: '🔒 阶段 2 · 校准门禁', on: ['l1', 'l2', 'l4', 'l5', 'l6'], note: '1 个月再加 L2 沙箱 + L4 样本缓存：盲标 100~200 留出集校准 κ≥0.75，单轮压到 20 分钟内接入 PR 门禁' },
      s3: { label: '🚀 阶段 3 · 仿真自进化', on: ['l1', 'l2', 'l3', 'l4', 'l5', 'l6'], note: '6 层全亮：补齐 L3 多人设仿真与只读 Shadow，线上低分 trace_id 24h 自动回流，校准裁判复用于微调/RFT' },
    };

    const d = diagram({ w: 960, h: 372 });
    let cur = 'l2', stg = 'all', run = null;
    const panel = h('div', { class: 'col' });
    const stageTip = h('div', { class: 'eb-verdict good' });
    const pick = (id) => { cur = id; paint(); };

    d.node('l6', { x: 155, y: 78, w: 224, h: 66, label: 'L6 数据集与自进化飞轮', sub: '任务聚类 · Gold Patch · 回流', icon: '🗂️', tone: 'green', onClick: pick });
    d.node('l4', { x: 480, y: 78, w: 224, h: 66, label: 'L4 编排、缓存与对比', sub: 'Inspect · Harbor · 样本缓存', icon: '⚙️', tone: 'violet', onClick: pick });
    d.node('l5', { x: 805, y: 78, w: 224, h: 66, label: 'L5 混合裁判与 CI 门禁', sub: '硬断言 · 校准裁判 · Safety Veto', icon: '🛡️', tone: 'magenta', onClick: pick });
    d.node('l3', { x: 310, y: 198, w: 226, h: 66, label: 'L3 仿真器与录制回放', sub: '多 Persona 用户 · Tool Fixtures', icon: '🎭', tone: 'orange', onClick: pick });
    d.node('l2', { x: 650, y: 198, w: 226, h: 66, label: 'L2 隔离执行沙箱', sub: 'Firecracker · Modal · 特权分离', icon: '📦', tone: 'aqua', onClick: pick });
    d.node('l1', { x: 480, y: 316, w: 540, h: 58, label: 'L1 标准化可观测与统一网关底座', sub: 'OpenTelemetry GenAI 规范 · GenAI Gateway · Trace Store（线上线下同源）', icon: '📡', tone: 'blue', onClick: pick });

    d.edge('e64', 'l6', 'l4', { label: '题库' });
    d.edge('e43', 'l4', 'l3', { from: 'b', to: 't', fromOff: -60, toOff: 40, label: '派发 Trial' });
    d.edge('e32', 'l3', 'l2', { label: '驱动执行', labelDy: -16 });
    d.edge('e25', 'l2', 'l5', { from: 't', to: 'b', fromOff: 40, toOff: -45, label: '轨迹+终态' });
    d.edge('e54', 'l5', 'l4', { label: '聚合 / 门禁' });
    d.edge('e21', 'l2', 'l1', { from: 'b', to: 't', toOff: 170, dashed: true, label: '上报 Trace' });
    d.edge('e51', 'l5', 'l1', { from: 'b', to: 'r', fromOff: 44, dashed: true, label: '评分入库' });
    d.edge('e16', 'l1', 'l6', { from: 'l', to: 'b', toOff: -40, tone: 'green', dashed: true, label: '线上坏例回流' });

    function paint() {
      const onSet = STAGES[stg].on;
      Object.keys(LAYERS).forEach((id) => {
        const inStage = onSet.indexOf(id) >= 0;
        d.set(id, id === cur ? 'active' : inStage ? '' : 'dim');
        d.badge(id, stg !== 'all' && inStage ? '必建' : '', LAYERS[id].tone);
      });
      stageTip.className = 'eb-verdict ' + (stg === 's1' ? 'warn' : 'good');
      stageTip.textContent = STAGES[stg].note;
      const it = LAYERS[cur];
      panel.textContent = '';
      panel.append(
        stageTip,
        h('div', { class: 'row', style: { marginTop: '2px' } }, h('b', { style: { fontSize: '15px' } }, it.t), h('span', { class: 'grow' }), h('span', { class: 'small muted' }, '点图上其他层切换')),
        h('div', { class: 'row' }, it.tools.map((t) => chip(t, it.tone, true))),
        h('div', { class: 'grid c2 eb-top' },
          h('div', { class: 'eb-mini-note' }, h('b', null, '🎯 解决什么问题：'), it.solved.join('；')),
          h('div', { class: 'eb-mini-note on' }, h('b', null, '⚠️ 避坑红线：'), it.pit)));
    }

    async function playFlow(kind) {
      if (run) run.dispose();
      const sc = run = scope.child();
      d.clearTokens();
      if (kind === 'online') {
        d.set('l1', 'hot');
        await d.send(sc, 'e16', { tone: 'red', label: '线上低分', dur: 760 });
        d.set('l6', 'good'); d.badge('l6', '+1 新题', 'good');
        await d.send(sc, 'e64', { tone: 'green', label: '进回归集', dur: 580 });
        d.set('l4', 'active');
        await sc.sleep(700);
      } else {
        await d.route(sc, ['e64', 'e43', 'e32'], { tone: 'blue', label: 'Task', dur: 480 });
        d.send(sc, 'e21', { tone: 'aqua', label: 'Trace', dur: 520 });
        await d.send(sc, 'e25', { tone: 'aqua', label: '终态', dur: 520 });
        d.send(sc, 'e51', { tone: 'magenta', label: '评分', dur: 520 });
        await d.send(sc, 'e54', { tone: 'magenta', label: '门禁', dur: 520 });
        await d.send(sc, 'e16', { tone: 'green', label: '+1 新题', dur: 700 });
      }
      paint();
    }

    const stgSeg = seg({
      options: Object.keys(STAGES).map((k) => ({ value: k, label: STAGES[k].label })),
      value: 'all',
      onChange: (v) => {
        stg = v;
        if (STAGES[v].on.indexOf(cur) < 0) cur = STAGES[v].on[0];
        paint();
        if (v === 's3') playFlow('full');
      },
    });
    const st = stage({
      bar: [
        stgSeg,
        h('span', { class: 'grow' }),
        btn('▶ 离线门禁流', { kind: 'primary', sm: true, onClick: () => playFlow('full') }),
        btn('🔁 线上回流', { sm: true, onClick: () => playFlow('online') }),
      ],
      body: d.svg,
      foot: panel,
    });
    paint();
    return st.el;
  }

  /* ============ 页面 ============ */
  Viz.register({
    id: 'evalbase', group: 'eval', icon: '📏',
    title: 'Agent 评测底座：怎么知道一个 Agent 变好了还是变差了',
    short: 'Agent 评测底座',
    tags: ['0→1 负责人', 'AST 语义评分', '43 例准出 Case'],
    lead: 'Agent 每次的回答都不一样，没法用「等不等于标准答案」来判对错。评测底座做的事，是把「好不好」变成一条能反复跑的流水线：<b>固定的题、真实的运行、分层的评分、人来校准</b>。',
    resume: '个人从 0 到 1 搭建平台 Agent ToB 评测底座：从域内 Case、Badcase 与用户反馈治理评测数据，召回并沉淀 43 例自动化准出 Case。基于解析工具构建 DQA 解析与 Code AST / SQL AST 语义评分，在评测平台编排「输入 → 模型 → 解析 → 评分 → 人工复核」流水线，单轮评测效率提升 10 倍以上。',
    css: `
.m-evalbase {
  --eb-ink-good: var(--good);
  --eb-ink-bad: var(--bad);
}
:root[data-theme="dark"] .m-evalbase {
  --text-3: color-mix(in srgb, var(--text-2) 78%, var(--bg));
  --eb-ink-good: color-mix(in srgb, var(--good) 58%, var(--text));
  --eb-ink-bad: color-mix(in srgb, var(--c-red) 78%, var(--text));
}
.m-evalbase .dg .is-dim { opacity: 0.44; }
:root[data-theme="dark"] .m-evalbase .dg .is-dim { opacity: 0.6; }
:root[data-theme="dark"] .m-evalbase .dg .nd .sb { fill: var(--text-2); }
:root[data-theme="dark"] .m-evalbase .dg .eg .el { fill: var(--text); }
:root[data-theme="dark"] .m-evalbase .dg .bdg rect { fill: color-mix(in srgb, var(--tone, var(--text)) 78%, var(--bg)); }
:root[data-theme="dark"] .m-evalbase .seg button.on,
:root[data-theme="dark"] .m-evalbase .tabs-h button.on { background: var(--surface-3); color: var(--text); box-shadow: inset 0 0 0 1px var(--border-strong); }
:root[data-theme="dark"] .m-evalbase .quiz .qo button { background: var(--surface-2); border-color: var(--border-strong); }
:root[data-theme="dark"] .m-evalbase .callout .co-b b { color: var(--text); }
.m-evalbase .grid > * { min-width: 0; }
.m-evalbase .eb-top { align-items: start; }
.m-evalbase .eb-x { overflow-x: auto; }
.m-evalbase .eb-pre { white-space: pre-wrap; overflow-wrap: break-word; word-break: normal; }
.m-evalbase .eb-k { font-size: 12px; font-weight: 650; color: var(--text-3); letter-spacing: 0.03em; }
.m-evalbase .eb-info { font-size: 14px; color: var(--text-2); }
.m-evalbase .eb-info-t { font-weight: 680; font-size: 15px; color: var(--text); margin-bottom: 6px; }
.m-evalbase .eb-ev { padding-left: 12px; border-left: 3px solid var(--border-strong); }
.m-evalbase .eb-ev.on { border-left-color: var(--c-orange); color: var(--text); }
.m-evalbase .eb-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-evalbase .eb-verdict.good { border-left-color: var(--good); }
.m-evalbase .eb-verdict.bad { border-left-color: var(--bad); }
.m-evalbase .eb-verdict.warn { border-left-color: var(--warn); }
.m-evalbase .eb-good { color: var(--eb-ink-good); font-weight: 600; }
.m-evalbase .eb-bad { color: var(--eb-ink-bad); font-weight: 600; }
.m-evalbase .eb-tree { font-family: var(--mono); font-size: 12px; line-height: 1.75; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 8px 12px; overflow-x: auto; white-space: pre; }
.m-evalbase .eb-tl { padding: 0 4px; border-radius: 4px; width: max-content; min-width: 100%; }
.m-evalbase .eb-tl.n { background: color-mix(in srgb, var(--good) 16%, transparent); }
.m-evalbase .eb-tl.x { background: color-mix(in srgb, var(--bad) 16%, transparent); }
.m-evalbase .eb-tn { font-family: var(--sans); font-size: 11.5px; margin-left: 10px; color: var(--text-2); }
:root[data-theme="dark"] .m-evalbase .eb-tl.x .eb-tn { color: var(--text); }
.m-evalbase .eb-j { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; align-items: center; padding: 8px 10px; border-radius: var(--radius-sm); border: 1px solid var(--border); border-left: 3px solid var(--good); font-size: 13.5px; }
.m-evalbase .eb-j.wrong { border-left-color: var(--bad); background: color-mix(in srgb, var(--bad) 7%, var(--surface)); }
.m-evalbase .eb-j.skip { border-left-color: var(--border-strong); opacity: 0.6; }
.m-evalbase .eb-j .eb-jr { grid-column: 1 / -1; font-size: 12.5px; color: var(--text-2); }
.m-evalbase .eb-j.wrong .eb-jr { color: var(--eb-ink-bad); font-weight: 600; }
.m-evalbase .eb-j .eb-jd { grid-column: 1 / -1; font-size: 12.5px; color: var(--text-3); overflow-wrap: anywhere; }
.m-evalbase .eb-tag { font-size: 11.5px; font-weight: 650; padding: 1px 9px; border-radius: 999px; border: 1px solid var(--border-strong); white-space: nowrap; color: var(--text-2); }
.m-evalbase .eb-tag.ok { color: var(--eb-ink-good); border-color: color-mix(in srgb, var(--eb-ink-good) 75%, transparent); }
.m-evalbase .eb-tag.no { color: var(--eb-ink-bad); border-color: color-mix(in srgb, var(--eb-ink-bad) 75%, transparent); }
.m-evalbase .eb-mx th, .m-evalbase .eb-mx td { text-align: center; padding: 5px 8px; white-space: nowrap; }
.m-evalbase .eb-mx td:first-child { text-align: left; color: var(--text-2); }
.m-evalbase .eb-mx td.good { color: var(--eb-ink-good); font-weight: 600; }
.m-evalbase .eb-mx td.bad { background: color-mix(in srgb, var(--bad) 15%, transparent); color: var(--eb-ink-bad); font-weight: 700; }
.m-evalbase .eb-cmp td:first-child, .m-evalbase .eb-cmp th { white-space: nowrap; }
.m-evalbase .eb-dev td:first-child { min-width: 158px; }
.m-evalbase .eb-bubble { font-size: 13.5px; padding: 9px 12px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); color: var(--text); }
.m-evalbase .eb-bubble.q { background: color-mix(in srgb, var(--c-blue) 10%, var(--surface)); border-color: color-mix(in srgb, var(--c-blue) 35%, var(--surface)); }
.m-evalbase .eb-bubble.gt { background: color-mix(in srgb, var(--c-yellow) 12%, var(--surface)); border-color: color-mix(in srgb, var(--c-yellow) 45%, var(--surface)); }
.m-evalbase .eb-trace { margin: 0; padding-left: 1.5em; font-family: var(--mono); font-size: 12.5px; color: var(--text-2); overflow-wrap: anywhere; }
.m-evalbase .eb-sl .slider { justify-content: space-between; }
.m-evalbase .eb-sl .slider span { flex: none; white-space: nowrap; }
.m-evalbase .eb-sl .slider input[type="range"] { width: auto; min-width: 80px; flex: 1 1 120px; max-width: 170px; }
.m-evalbase .eb-sl-wide .slider span { min-width: 112px; }
.m-evalbase .eb-sl-wide .slider input[type="range"] { max-width: none; }
.m-evalbase .eb-light { display: flex; gap: 12px; align-items: center; padding: 9px 12px; border-radius: var(--radius-sm); background: color-mix(in srgb, var(--tone) 10%, var(--surface)); border: 1px solid color-mix(in srgb, var(--tone) 45%, var(--surface)); transition: background 0.25s, border-color 0.25s; }
.m-evalbase .eb-light-v { font-family: var(--mono); font-size: 20px; font-weight: 750; color: var(--tone); min-width: 2.2em; }
.m-evalbase .eb-light.tone-good .eb-light-v { color: var(--eb-ink-good); }
.m-evalbase .eb-light.tone-bad .eb-light-v { color: var(--eb-ink-bad); }
:root[data-theme="dark"] .m-evalbase .eb-light .muted { color: var(--text-2); }
.m-evalbase .eb-weak td:first-child { white-space: nowrap; font-weight: 650; }
.m-evalbase .eb-kpi { padding: 10px 12px; border-radius: var(--radius-sm); background: var(--surface); border: 1px solid var(--border); border-left: 3px solid var(--tone, var(--c-blue)); }
.m-evalbase .eb-kpi-v { font-family: var(--mono); font-size: 16px; font-weight: 750; color: var(--text); }
.m-evalbase .eb-kpi-l { font-size: 12.5px; font-weight: 650; color: var(--text-2); margin-top: 2px; }
.m-evalbase .eb-kpi-n { font-size: 12px; color: var(--text-3); margin-top: 1px; }
.m-evalbase .eb-mini-note { font-size: 13px; color: var(--text-2); padding: 8px 10px; border-radius: var(--radius-sm); background: var(--surface); border: 1px solid var(--border); }
.m-evalbase .eb-mini-note.on { border-left: 3px solid var(--c-orange); color: var(--text); }
.m-evalbase .eb-pbar { display: flex; flex-direction: column; gap: 4px; }
.m-evalbase .eb-pbar-h { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 12px; font-size: 13px; color: var(--text-2); }
.m-evalbase .eb-pbar-h b { color: var(--text); flex: none; }
.m-evalbase .eb-pbar-t { height: 10px; border-radius: 999px; background: var(--surface-2); overflow: hidden; border: 1px solid var(--border); }
.m-evalbase .eb-pbar-t i { display: block; height: 100%; border-radius: 999px; background: var(--tone, var(--c-blue)); transition: width 0.25s var(--ease); }
.m-evalbase .eb-dice-wrap { display: flex; flex-direction: column; gap: 8px; }
.m-evalbase .eb-dice-grid { display: flex; flex-direction: column; gap: 5px; }
.m-evalbase .eb-dice-row { display: flex; align-items: center; gap: 8px; padding: 3px 6px; border-radius: 7px; background: var(--surface-2); }
.m-evalbase .eb-dice-id { font-size: 11.5px; color: var(--text-3); min-width: 24px; }
.m-evalbase .eb-dice-dots { display: flex; gap: 4px; flex: 1; flex-wrap: wrap; }
.m-evalbase .eb-dot { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-size: 11px; font-weight: 700; color: #fff; }
.m-evalbase .eb-dot.ok { background: var(--good); }
.m-evalbase .eb-dot.no { background: var(--bad); }
.m-evalbase .eb-g100 { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 4px; max-width: 280px; }
.m-evalbase .eb-c100 { display: block; aspect-ratio: 1; border-radius: 4px; transition: background 0.2s, transform 0.2s; }
.m-evalbase .eb-c100.tp { background: var(--good); }
.m-evalbase .eb-c100.fp { background: var(--bad); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--warn) 70%, transparent); }
.m-evalbase .eb-c100.fn { background: var(--warn); }
.m-evalbase .eb-c100.tn { background: var(--surface-3); border: 1px solid var(--border-strong); }
.m-evalbase .eb-g100-leg { display: flex; flex-wrap: wrap; gap: 8px 12px; font-size: 12px; color: var(--text-2); }
.m-evalbase .eb-g100-leg span { display: inline-flex; align-items: center; gap: 5px; }
.m-evalbase .eb-g100-leg .eb-c100 { width: 11px; height: 11px; flex: none; }
.m-evalbase .eb-ruler { padding: 28px 6px 26px; }
.m-evalbase .eb-ruler-t { position: relative; height: 8px; border-radius: 999px; background: var(--surface-2); border: 1px solid var(--border); }
.m-evalbase .eb-ruler-gap { position: absolute; top: -1px; bottom: -1px; border-radius: 999px; background: color-mix(in srgb, var(--warn) 55%, var(--bad)); transition: left 0.2s, width 0.2s; }
.m-evalbase .eb-pin { position: absolute; top: 50%; width: 12px; height: 12px; border-radius: 50%; transform: translate(-50%, -50%); border: 2px solid var(--surface); transition: left 0.2s; }
.m-evalbase .eb-pin span { position: absolute; left: 50%; transform: translateX(-50%); font-family: var(--mono); font-size: 11px; font-weight: 700; white-space: nowrap; }
.m-evalbase .eb-pin.near-l span { left: 0; transform: none; }
.m-evalbase .eb-pin.near-r span { left: auto; right: 0; transform: none; }
.m-evalbase .eb-pin.pin-p { background: var(--c-blue); }
.m-evalbase .eb-pin.pin-p span { bottom: 15px; color: var(--c-blue); }
.m-evalbase .eb-pin.pin-t { background: var(--good); }
.m-evalbase .eb-pin.pin-t span { top: 15px; color: var(--eb-ink-good); }
.m-evalbase .eb-pit-blk { min-width: 0; overflow-wrap: anywhere; padding: 8px 10px; border-radius: var(--radius-sm); background: var(--surface-2); border-left: 3px solid var(--border-strong); font-size: 13.5px; color: var(--text-2); }
.m-evalbase .eb-pit-blk code, .m-evalbase .eb-mini-note code, .m-evalbase .eb-info code { white-space: normal; overflow-wrap: anywhere; word-break: break-word; }
.m-evalbase .eb-pit-blk.bad { border-left-color: var(--bad); background: color-mix(in srgb, var(--bad) 6%, var(--surface)); }
.m-evalbase .eb-pit-blk.good { border-left-color: var(--good); background: color-mix(in srgb, var(--good) 6%, var(--surface)); }
.m-evalbase .eb-lock-box { padding: 10px 12px; border-radius: var(--radius-sm); background: var(--surface); border: 1px solid var(--border); }
.m-evalbase .eb-lock { appearance: none; font-family: inherit; font-size: 12.5px; font-weight: 650; padding: 5px 11px; border-radius: 999px; cursor: pointer; border: 1px solid var(--border-strong); background: var(--surface-2); color: var(--text-2); transition: all 0.15s; }
.m-evalbase .eb-lock.on { background: color-mix(in srgb, var(--good) 14%, var(--surface)); border-color: color-mix(in srgb, var(--good) 55%, var(--surface)); color: var(--eb-ink-good); }
.m-evalbase .eb-lock.viol { background: color-mix(in srgb, var(--bad) 14%, var(--surface)); border-color: color-mix(in srgb, var(--bad) 55%, var(--surface)); color: var(--eb-ink-bad); }
.m-evalbase .eb-dots30 { display: grid; grid-template-columns: repeat(15, minmax(0, 1fr)); gap: 5px; }
.m-evalbase .eb-d30 { display: block; height: 14px; border-radius: 4px; transition: background 0.2s, opacity 0.2s; }
.m-evalbase .eb-d30.pend { background: var(--surface-3); }
.m-evalbase .eb-d30.ok { background: var(--good); }
.m-evalbase .eb-d30.no { background: var(--bad); }
.m-evalbase .eb-d30.slow { background: var(--c-orange); }
.m-evalbase .eb-d30.env { background: var(--c-gray); opacity: 0.72; }
.m-evalbase .eb-d30.gone { background: transparent; border: 1.5px dashed var(--bad); }
.m-evalbase .eb-race { display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface-2); }
.m-evalbase .eb-race.bad .eb-pbar-t i { background: var(--c-orange); }
.m-evalbase .eb-race.good .eb-pbar-t i { background: var(--good); }
.m-evalbase .eb-gate3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-top: 12px; }
.m-evalbase .eb-gate3 .eb-gstep { padding: 10px 12px; border-radius: var(--radius-sm); background: var(--surface); border: 1px solid var(--border); border-left: 3px solid var(--tone, var(--c-blue)); font-size: 13px; color: var(--text-2); }
.m-evalbase .eb-gate3 .eb-gstep b { display: block; color: var(--text); margin-bottom: 2px; }
.m-evalbase .eb-wgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.m-evalbase .eb-wtile { appearance: none; font-family: inherit; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: var(--radius-sm); background: var(--surface); border: 1px solid var(--border); border-left: 3px solid var(--tone, var(--c-gray)); color: var(--text); transition: all 0.15s; }
.m-evalbase .eb-wtile:hover { background: var(--surface-2); }
.m-evalbase .eb-wtile.on { background: color-mix(in srgb, var(--tone, var(--c-blue)) 12%, var(--surface)); border-color: var(--tone, var(--c-blue)); box-shadow: var(--shadow-sm); }
.m-evalbase .eb-wtile small { font-size: 11.5px; color: var(--text-3); }
.m-evalbase .eb-wico { font-size: 16px; }
.m-evalbase .eb-beat { border-left: 3px solid var(--border-strong); transition: all 0.2s; opacity: 0.72; }
.m-evalbase .eb-beat.on { opacity: 1; border-left-color: var(--tone, var(--c-orange)); background: color-mix(in srgb, var(--tone, var(--c-orange)) 9%, var(--surface)); transform: translateY(-2px); }
.m-evalbase .eb-beat.done { opacity: 0.92; border-left-color: var(--good); }
.m-evalbase .eb-flip { appearance: none; font-family: inherit; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 10px; transition: all 0.2s; }
.m-evalbase .eb-flip.bad { border-top: 3px solid var(--bad); background: color-mix(in srgb, var(--bad) 5%, var(--surface)); }
.m-evalbase .eb-flip.good { border-top: 3px solid var(--good); background: color-mix(in srgb, var(--good) 7%, var(--surface)); }
.m-evalbase .eb-ms-row { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; margin: 10px 0; }
.m-evalbase .eb-ms { appearance: none; font-family: inherit; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 2px; padding: 7px 9px; border-radius: var(--radius-sm); background: var(--surface); border: 1px solid var(--border); border-top: 3px solid var(--tone, var(--c-blue)); color: var(--text); transition: all 0.15s; }
.m-evalbase .eb-ms:hover { background: var(--surface-2); }
.m-evalbase .eb-ms.on { background: color-mix(in srgb, var(--tone, var(--c-blue)) 14%, var(--surface)); border-color: var(--tone, var(--c-blue)); box-shadow: var(--shadow-sm); }
.m-evalbase .eb-ms b { font-size: 12px; }
.m-evalbase .eb-ms small { font-size: 11px; color: var(--text-3); }
.m-evalbase .eb-ci-ruler { padding: 26px 8px 6px; }
.m-evalbase .eb-ci-track { position: relative; height: 10px; border-radius: 999px; background: var(--surface-2); border: 1px solid var(--border); }
.m-evalbase .eb-ci-band { position: absolute; top: -2px; bottom: -2px; border-radius: 999px; background: color-mix(in srgb, var(--tone, var(--c-blue)) 32%, transparent); border: 1.5px solid var(--tone, var(--c-blue)); transition: left 0.25s, width 0.25s; }
.m-evalbase .eb-ci-pt { position: absolute; top: 50%; width: 12px; height: 12px; border-radius: 50%; background: var(--c-blue); border: 2px solid var(--surface); transform: translate(-50%, -50%); transition: left 0.25s; }
.m-evalbase .eb-ci-pt span { position: absolute; bottom: 15px; left: 50%; transform: translateX(-50%); font-family: var(--mono); font-size: 11px; font-weight: 700; color: var(--c-blue); white-space: nowrap; }
.m-evalbase .eb-ci-cmp { position: absolute; top: -7px; bottom: -7px; width: 2px; background: var(--bad); transform: translateX(-50%); transition: left 0.25s; }
.m-evalbase .eb-ci-cmp span { position: absolute; top: 24px; left: 50%; transform: translateX(-50%); font-family: var(--mono); font-size: 11px; font-weight: 700; color: var(--eb-ink-bad); white-space: nowrap; }
.m-evalbase .eb-ci-pt.near-l span, .m-evalbase .eb-ci-cmp.near-l span { left: 0; transform: none; }
.m-evalbase .eb-ci-pt.near-r span, .m-evalbase .eb-ci-cmp.near-r span { left: auto; right: 0; transform: none; }
.m-evalbase .eb-ci-ticks { display: flex; justify-content: space-between; font-size: 11px; color: var(--text-3); margin-top: 22px; }
.m-evalbase .eb-jrows { display: flex; flex-direction: column; gap: 4px; margin-top: 2px; }
.m-evalbase .eb-jrow { display: grid; grid-template-columns: 24px minmax(0, 1fr); align-items: center; gap: 8px; }
.m-evalbase .eb-jidx { font-size: 11px; color: var(--text-3); text-align: right; }
.m-evalbase .eb-jtrack { position: relative; height: 22px; margin: 0 12px; }
.m-evalbase .eb-jline { position: absolute; left: 0; right: 0; top: 50%; height: 2px; background: var(--border); border-radius: 99px; transform: translateY(-50%); }
.m-evalbase .eb-jdot { position: absolute; top: 50%; width: 22px; height: 22px; border-radius: 50%; transform: translate(-50%, -50%); display: grid; place-items: center; font-style: normal; font-family: var(--mono); font-size: 10px; font-weight: 750; color: #fff; background: var(--tone, var(--c-blue)); border: 2px solid var(--surface); box-shadow: var(--shadow-sm); }
.m-evalbase .eb-jticks { display: flex; justify-content: space-between; font-size: 11px; color: var(--text-3); margin: 2px 12px 0 44px; }
.m-evalbase .eb-g10 { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 7px; }
.m-evalbase .eb-run { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 7px 6px; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface); font-size: 12px; }
.m-evalbase .eb-run.ok { border-color: color-mix(in srgb, var(--good) 55%, var(--border)); background: color-mix(in srgb, var(--good) 9%, var(--surface)); }
.m-evalbase .eb-run.no { border-color: color-mix(in srgb, var(--bad) 55%, var(--border)); background: color-mix(in srgb, var(--bad) 9%, var(--surface)); }
.m-evalbase .eb-run small { color: var(--text-3); font-size: 11px; }
.m-evalbase .eb-run b { font-size: 14px; color: var(--text); }
@media (max-width: 720px) {
  .m-evalbase .eb-gate3 { grid-template-columns: minmax(0, 1fr); }
  .m-evalbase .eb-dots30 { grid-template-columns: repeat(10, minmax(0, 1fr)); }
  .m-evalbase .eb-ms-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .m-evalbase .eb-g10 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.m-evalbase .bar-row .bt { flex-wrap: wrap; height: auto; min-height: 22px; row-gap: 2px; }
.m-evalbase .bar-row .bf { flex: none; }
.m-evalbase .bar-row .bn { white-space: normal; }
@media (max-width: 820px) { .m-evalbase .eb-weak td:first-child { white-space: normal; } }
@media (max-width: 720px) {
  .m-evalbase .eb-svg-box:has(> svg.dg)::before { content: "← 左右滑动看全图 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 4px; }
  .m-evalbase .bar-row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .m-evalbase .bar-row .bl { text-align: left; }
  .m-evalbase .bar-row .bn { flex-basis: 100%; }
  .m-evalbase .eb-x .tbl:not(.eb-mx):not(.eb-cmp) { min-width: 540px; }
}
@media (max-width: 520px) {
  .m-evalbase .eb-tree { font-size: 11px; padding: 8px 10px; }
  .m-evalbase .pager { grid-template-columns: minmax(0, 1fr); }
}
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚', { hint: '切换「阅卷类比 ↔ 评测底座」看映射动画' },
          analogyStage(scope),
          h('div', { style: { marginTop: '14px' } }, metrics([
            { v: '43', u: '例', l: '自动化准出 Case', n: '个人 0→1 搭建；来自域内 Case、线上 Badcase、用户反馈', tone: 'orange' },
            { v: '10', u: '倍以上', l: '单轮评测效率提升', n: '口径：同批题、同环境端到端耗时', tone: 'aqua' },
            { v: '≤5', u: 'pp', l: '机评人评允许差距', n: '开发场景校准红线（团队口径）', tone: 'violet' },
            { v: '611+', u: '条', l: '团队扩充评测集', n: '团队口径，本人参与数据治理与评分落地', tone: 'gray' },
          ]))),

        section('先认识被评测的对象：一条消息从页面到模型', { hint: '点节点，或点「发一条消息」' },
          h('p', { html: '被评测的是 <b>平台 Agent</b>（数据平台统一入口 <b>平台 Agent</b>，覆盖找表、建 SQL、运维诊断、巡检）。点下方切到<b>「评测的时候」</b>，一眼看清哪一环被换成了快照。' }),
          chainDemo(scope)),

        section('评测到底要回答什么：三个问题 + 先锁五样', { hint: '点问题看对应评测层，点锁测试漏锁后果' },
          threeQStage(scope)),

        section('核心动画：一道题怎么走完评测流水线', { hint: '点「下一步」，或直接点步骤' },
          h('p', { html: '以 <b>评测编排平台 / 解析工具</b> 为主编排、<b>CI</b> 兜底，串联 5 段流水线（<b>输入 → 模型 → 解析 → 评分 → 人工复核</b>），按「先硬后软」拆成 7 步动画：' }),
          pipeline(scope)),

        section('动手试试：同一个意思的 SQL，怎么判才公平', { hint: '七条候选，先猜再揭晓' },
          h('p', { html: 'Agent 写的 SQL 几乎不可能一字不差。<b>先猜</b>对错，再看字符串 / <b>AST 语法树</b> / 执行结果三个评分器谁被骗了：' }),
          sqlLab(),
          h('div', { class: 'row', style: { marginTop: '10px' } },
            chip('项目落地：解析工具 AST 归一 + 结果集比对', 'blue', true),
            chip('业界对应：sqlglot · Spider/BIRD · test-suite accuracy', 'gray', true))),

        section('动手试试：你来当评分器', { hint: '拖四个滑块打分，再和机评比' },
          h('p', { html: '运维诊断真实规则：根因与建议<b>各自按 80% 准确 + 20% 完整合成</b>，各自 <b>≥ 4 分才过</b>，不做跨维度平均。两个回答都试试：' }),
          graderSim()),

        section('五个场景，五种打分办法', { hint: '切 5 个标签看各场景打分动画、对照实验与指标条' },
          fiveScenarios(scope)),

        section('题从哪来：三个来源、线上回流与 Trace 架构', { hint: '三个标签全带实时动画与里程碑时间轴' },
          tabs(scope, [
            { label: '📥 三个来源 → 治理 → 43 例', render: srcFunnel },
            { label: '🔁 线上 Badcase 自动回流', render: badLoop },
            { label: '📡 AgentOps 演进 & Trace 链路', render: agentOpsTraceTab },
          ]),
          h('div', { class: 'eb-gate3' },
            h('div', { class: 'eb-gstep tone-bad' }, h('b', null, '① 修前必挂 ❌'), '旧版上必须复现失败，且挂因与线上现象一致'),
            h('div', { class: 'eb-gstep tone-good' }, h('b', null, '② 修后必过 ✅'), '新版上验证通过并留下双证据，才准入库'),
            h('div', { class: 'eb-gstep tone-aqua' }, h('b', null, '③ 题库代谢 ♻️'), '连续全过降级为回归题；题意有争议直接删'))),

        section('几个关键设计，为什么是这样', { hint: '四个标签全都可以动手点' },
          tabs(scope, [
            { label: '⚖️ 评分器分三层', render: tierRouterDemo },
            { label: '📼 外部工具为什么走快照', render: snapSim },
            { label: '🧮 三条统计纪律', render: disciplineLab },
            { label: '🎯 模型裁判自己准不准', render: judgeCalib },
          ])),

        section('怎么把一轮评测提速 10 倍以上', { hint: '支持切「全量 30 题 / 每日冒烟 10 题」与 4 项优化开关' },
          speedRaceLab(scope)),

        section('评测自己的缺点：如实讲', { hint: '点 8 块生产短板警示灯看真实数字与补齐计划' },
          weaknessRadar(scope)),

        section('评测抖动、统计误差与上线门禁风险：一次 80% 一次 60% 合理吗？', { hint: '六场景置信区间尺 · 三类误差与 Judge 信号 · 阈值赌博模拟 · 4 步补齐与立改 5 件事' },
          varianceStatsLab(scope)),

        section('CLI 工具的四层评测与门禁保障', { hint: '契约生成 · Agent 友好对比 · 轨迹量化 · 鉴权避坑动画' },
          h('p', { html: 'Agent 干活靠调 CLI。光测模型不够，必须把工具本身按<b>契约单一来源 → Agent 友好设计 → 轨迹量化评测 → 线上真实鉴权</b>四层全部管住：' }),
          cliEvalStage(scope)),

        section('别和前代体系混为一谈：三组高频误解辟谣', { hint: '点三组对照看「误以为 ❌ vs 实际落地 ✅」实时流程差异' },
          h('p', { html: '方法论确实与前代体系同源，但 <b>平台 Agent 绝不是照抄</b>——点下面三组最容易被问混的假设，一眼对齐真实边界：' }),
          mythBusterStage(scope)),

        section('业界全景动画剧场：一线公司怎么测 Agent', { hint: '切阵营、点公司，直接看流程动起来' },
          h('p', { html: '行业共识已转向<b>「私有业务集 + 隔离沙箱/仿真 + 校准裁判 + 线上闭环」</b>。下面按四个阵营点选各家公司，用实时动画看清每家的招牌打法和关键战绩。' }),
          industryAtlas(scope)),

        section('效果怎么科学评估与调优：三个互动实验室', { hint: '掷骰子跑道 · 100 格透视镜 · 归因调优台' },
          h('p', { html: '少读公式，直接动手玩：看 10 组真实试验如何撕开 <code>pass@k</code> 与 <code>pass^k</code> 的落差，用 100 格方阵透视裁判放水，再点症状看该改哪一层。' }),
          evalMathLab(scope)),

        section('翻车 vs 拆弹：各家踩过的 8 个真坑', { hint: '切顶部开关对比「翻车」与「拆弹」，支持自动播放' },
          h('p', { html: '点底部 8 个真实翻车场景，再切换顶部的 <b>💥 翻车现场 / 🛠️ 拆弹解法</b>，直接看问题怎么发生、工程方案怎么当场拦住。' }),
          pitfallsTheater(scope)),

        section('现代评测的 6 层工具与基建：先建哪层一目了然', { hint: '点阶段按钮联动亮灯，点任意一层看工具栈' },
          h('p', { html: '不用第一天造重型平台：点顶部 <b>阶段 1 / 2 / 3</b>，图上会自动只点亮该阶段必建的层；也可以点右侧按钮演示离线门禁流与线上坏例回流。' }),
          infraBlueprint(scope)),

        section('考考你',
          quiz({ q: 'Agent 写的 SQL 和标准答案字面上不一样。评测该怎么判？', opts: [
            { t: '字面不一样就判错，这样最严格', why: '这样会把大量正确答案冤枉成错的。换个方言函数、加个别名、条件换个顺序，意思都没变。' },
            { t: '两边都解析成 AST 比语义；认不出来的，能执行就再比执行结果', ok: true, why: 'AST 归一化能认出「写法不同、意思相同」。换了结构认不出来的，靠执行结果兜底，关键的题多换几组数据。' },
            { t: '交给模型裁判，看着差不多就算对', why: '能用代码确定判的，不交给模型。模型裁判更慢、更贵，还可能把只差一个 OR 的错误 SQL 看成「差不多」。' },
          ] }),
          quiz({ q: '一轮评测 30 道题，其中 2 道因为沙箱超时没跑出结果。通过率的分母是多少？（演示数据）', opts: [
            { t: '28。没跑出结果的不算', why: '把跑挂的题摘掉，通过率就虚高了。而且「哪些题该摘」很容易变成挑着摘。' },
            { t: '30。技术失败带着空结果走完全程，留在分母里', ok: true, why: '这是流水线的纪律。环境问题可以单独归类、自动重跑，但不能从分母里消失。' },
            { t: '30，并且这 2 道直接记成「Agent 答错了」', why: '分母对了，归类不对。环境失败要和能力问题分开记，否则会把环境的锅算到模型头上。' },
          ] }),
          quiz({ q: '运维场景的诊断准确率是 96.6%（团队口径）。这能说明 Agent 的诊断能力很强吗？', opts: [
            { t: '能，96.6% 已经非常高了', why: '分数高不高，要先看题难不难。' },
            { t: '不能直接说明。得先看题的区分度', ok: true, why: '旧题集 291 条里有 241 条，答案能从报错原文里直接找到。这种题全过，只说明「简单题上很稳」。所以全过的题要降级成回归题，另补难题。' },
            { t: '不能，因为模型裁判打的分不可信', why: '问题不在裁判，在题。裁判有人工复核校准，但题太容易的话，裁判再准也分不出好坏。' },
          ] }),
          quiz({ q: '一个面向客户的交易型 Agent 单次任务成功率 75%。评审上线时，应该重点看哪个指标？', opts: [
            { t: 'pass@3（约 98.4%），说明多试几次几乎都能成', why: 'pass@k 看的是能力上限，适合允许开发者多次重试的编程助手，会严重掩盖客服/交易场景的不稳定。' },
            { t: 'pass^3（约 42.2%），看连续多次都稳定不出错的概率', ok: true, why: '面向真实用户的交易型 Agent 不能指望用户连问三次才蒙对一次；0.75³ ≈ 42.2% 能立刻暴露生产可靠性缺口。' },
            { t: '只跑一次看有没有过就行，省 Token', why: 'Agent 具备非确定性，单次通过极易受运气波动影响，根本无法衡量线上稳定性。' },
          ] }),
          quiz({ q: 'Coding Agent 在沙箱里跑单测全绿，但上线前发现它偷偷删了不稳定测试、还顺手改了无关文件。业界怎么根治这类问题？', opts: [
            { t: '在 System Prompt 末尾加一句「请绝对不要删除测试和修改无关文件」', why: '单靠堆 Prompt 无法对抗 Reward Hacking，而且 Prompt 越堆越长会互相打架。' },
            { t: '沙箱做特权分离（隐藏测试与评分器隔离）+ 在单测后叠加 LLM Diff 安全否决裁判', ok: true, why: 'Anthropic / SplitBench 强调把隐藏测试与评分环境放到 Agent 不可访问的特权层；Spotify 用独立 LLM Diff Veto 自动拦截 ~25% 越界和删测会话。' },
            { t: '放弃自动化单测，全部退回人工逐行审查', why: '全人工无法支撑高频迭代；正确做法是瑞士奶酪多层防线，把人工留给高风险抽检与裁判校准。' },
          ] }),
          quiz({ q: '通用问答 198 题上，新版本准确率从 86.77% 升到 87.63%（+0.86pp）；同时某题 5 次 Judge 得分 92/65/88/70/85（σ=11.9）。怎么看？', opts: [
            { t: '+0.86pp 说明新版本明显变好；σ=11.9 的题抖动太大，直接从评测集删掉', why: '完全相反！+0.86pp 不到半个标准误（SE≈1.9pp）属于纯噪声；而高方差题暴露了回答或细则的模糊地带，是人工复核的黄金信号。' },
            { t: '+0.86pp 落在标准误噪声内不能宣称提升；σ=11.9 的高方差题是模糊地带信号，应优先送人工复核', ok: true, why: '点估计必须看标准误与 95% 置信区间（阈值要设在 2×SE 外）；Judge 方差大的题比稳定 83 分的题更值得专家优先审，效率远高于随机抽检。' },
            { t: '把 198 题原样跑 5 遍并当成 990 个独立样本算显著性，就能证明 +0.86pp 显著', why: '把重复运行当独立样本是典型统计陷阱：算出来的置信区间会缩窄到只有应有宽度的一半，制造假显著！' },
          ] })),

        section('面试时 15 秒怎么说', { hint: '支持 15 秒节奏演练与话术避坑翻牌' },
          pitchCoach(scope)));
    },
  });
})();
