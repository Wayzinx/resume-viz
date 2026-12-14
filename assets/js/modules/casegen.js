/* 用例生成：从需求文档到一批能评审的测试用例 */
(function () {
  'use strict';
  const { h, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, code, legend, table, stage, bars, diagram, player, whenVisible } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }
  /** 固定种子的伪随机：每次打开，方块阵的排布都一样 */
  function rng(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

  /* ============ 02 追溯链：功能点和用例互相查得到 ============ */
  function traceDemo() {
    const FE = [['feature001', '新建节点'], ['feature002', '执行节点'], ['feature003', '编辑配置'], ['feature004', '删除节点']];
    const CA = [['TC-0001', 0], ['TC-0002', 0], ['TC-0003', 1], ['TC-0004', 1], ['TC-0005', 1], ['TC-0006', 2], ['TC-0007', 2], ['TC-0008', -1]];
    const msg = h('div', { class: 'cg-verdict' });
    const fEls = FE.map((f, i) => h('button', { type: 'button', class: 'cg-tchip', onclick: () => pickF(i) }, h('b', null, f[0]), f[1]));
    const cEls = CA.map((c, i) => h('button', { type: 'button', class: 'cg-tchip', onclick: () => pickC(i) }, h('b', null, c[0])));
    function clear() { fEls.concat(cEls).forEach((e) => e.classList.remove('on', 'bad')); msg.className = 'cg-verdict'; }
    function pickF(i) {
      clear();
      const hit = CA.filter((c, j) => c[1] === i && cEls[j].classList.add('on') === undefined);
      fEls[i].classList.add(hit.length ? 'on' : 'bad');
      if (hit.length) msg.innerHTML = '<b>' + FE[i][0] + '（' + FE[i][1] + '）</b>下面挂着 ' + hit.length + ' 条用例。以后需求改到这个功能点，只用重新过这几条，其它的不动。';
      else { msg.className = 'cg-verdict bad'; msg.innerHTML = '<b>' + FE[i][0] + '（' + FE[i][1] + '）</b>下面一条用例都没有。没有编号的时候，这种漏只能靠人记。'; }
    }
    function pickC(i) {
      clear();
      const f = CA[i][1];
      if (f >= 0) { cEls[i].classList.add('on'); fEls[f].classList.add('on'); msg.innerHTML = '<b>' + CA[i][0] + '</b> 的出处是 <b>' + FE[f][0] + '（' + FE[f][1] + '）</b>。每条用例都说得清「我是为了验证哪个功能点」。'; }
      else { cEls[i].classList.add('bad'); msg.className = 'cg-verdict bad'; msg.innerHTML = '<b>' + CA[i][0] + '</b> 找不到出处：需求里没有对应的功能点。要么是 AI 自己发挥的，要么需求漏写了，都得抛回评审。'; }
    }
    const fwd = btn('正着查：哪个功能点没用例', { sm: true, onClick: () => pickF(3) });
    const bwd = btn('反着查：哪条用例没出处', { sm: true, onClick: () => pickC(7) });
    msg.textContent = '点一个功能点，看它下面挂了哪些用例；或者点右上角两个按钮直接查漏。';
    return stage({
      bar: [h('b', null, '追溯链'), h('span', { class: 'muted' }, '编号和条数是示意'), h('span', { class: 'grow' }), fwd, bwd],
      body: h('div', { class: 'cg-trace' },
        h('div', null, h('div', { class: 'cg-tl' }, '需求文档里的功能点'), h('div', { class: 'cg-trow' }, fEls)),
        h('div', null, h('div', { class: 'cg-tl' }, '冻结台账里的用例'), h('div', { class: 'cg-trow' }, cEls))),
      foot: msg,
    }).el;
  }

  /* ============ 03 核心动画：一批用例是怎么生成出来的 ============ */
  function mainAnimation(scope) {
    const d = diagram({ w: 996, h: 480 });
    d.group('gKb', { x: 14, y: 262, w: 390, h: 196, tone: 'aqua' });
    d.text('kbT', { x: 28, y: 443, text: '知识库：三类知识，三种拿法' });
    d.node('prd', { x: 92, y: 50, w: 156, h: 46, shape: 'doc', label: '需求文档 PRD', sub: '功能点 · feature_id', tone: 'blue' });
    d.node('td', { x: 92, y: 112, w: 156, h: 46, shape: 'doc', label: '技术方案（系分）', sub: '改动点 · code_id', tone: 'blue' });
    d.node('api', { x: 92, y: 174, w: 156, h: 46, shape: 'doc', label: '接口契约', sub: 'OpenAPI · 字段和枚举', tone: 'blue' });
    d.node('agent', { x: 300, y: 112, w: 150, h: 76, label: '用例生成 Agent', sub: 'Skill + workflow', icon: '🤖', tone: 'violet' });
    d.node('wiki', { x: 80, y: 362, w: 112, h: 70, label: '业务知识', sub: 'LLM-Wiki\ngrep / read', tone: 'aqua' });
    d.node('cg', { x: 209, y: 362, w: 112, h: 70, label: '代码事实', sub: 'CodeGraph\n查调用关系', tone: 'aqua' });
    d.node('live', { x: 338, y: 362, w: 112, h: 70, label: '真实参数', sub: '查库 / 调接口\n现拿，不猜', tone: 'aqua' });
    d.node('pts', { x: 496, y: 70, w: 126, h: 56, label: '测试点', sub: '要验证什么', icon: '🎯', tone: 'violet' });
    d.node('dim', { x: 672, y: 70, w: 156, h: 56, label: '按设计方法展开', sub: '等价类 · 边界 · 状态机…', tone: 'violet' });
    d.node('draft', { x: 876, y: 70, w: 130, h: 56, label: '用例草稿', sub: '结构化字段', tone: 'violet' });
    d.node('lint', { x: 876, y: 200, w: 150, h: 56, label: '校验器脚本', sub: '格式 · 必填 · 绑定', tone: 'gray' });
    d.node('rv', { x: 876, y: 330, w: 150, h: 56, label: 'Review Agent', sub: '断言 · 验证点 · 覆盖面', tone: 'magenta' });
    d.node('human', { x: 676, y: 330, w: 164, h: 60, label: '人工评审', sub: '保留 · 修订 · 删除 · 新增', tone: 'orange' });
    d.node('frozen', { x: 478, y: 330, w: 124, h: 64, shape: 'db', label: '冻结台账', sub: 'case_id 全局唯一', tone: 'good' });
    d.node('next', { x: 478, y: 438, w: 124, h: 34, shape: 'pill', label: '造数 → 转脚本', tone: 'gray' });
    d.edge('d1', 'prd', 'agent', { toOff: -22 });
    d.edge('d2', 'td', 'agent');
    d.edge('d3', 'api', 'agent', { toOff: 22 });
    d.edge('k1', 'agent', 'wiki', { fromOff: -44, both: true });
    d.edge('k2', 'agent', 'cg', { fromOff: -4, both: true });
    d.edge('k3', 'agent', 'live', { fromOff: 38, both: true });
    d.edge('g1', 'agent', 'pts');
    d.edge('g2', 'pts', 'dim');
    d.edge('g3', 'dim', 'draft');
    d.edge('g4', 'draft', 'lint');
    d.edge('g5', 'lint', 'rv');
    d.edge('g6', 'rv', 'human');
    d.edge('g7', 'human', 'frozen');
    d.edge('g8', 'frozen', 'next');

    const NODES = ['prd', 'td', 'api', 'agent', 'wiki', 'cg', 'live', 'pts', 'dim', 'draft', 'lint', 'rv', 'human', 'frozen', 'next'];
    const KB = ['gKb', 'kbT', 'wiki', 'cg', 'live', 'k1', 'k2', 'k3'];
    const GEN = ['pts', 'dim', 'draft', 'g1', 'g2', 'g3'];
    const CHK = ['lint', 'rv', 'g4', 'g5'];
    const REV = ['human', 'frozen', 'next', 'g6', 'g7', 'g8'];
    const NC = { x: 606, y: 208 }, NB = { x: 748, y: 428 };   // 两块留给备注的空白
    function base(dims) {
      d.reset();
      NODES.forEach((id) => d.badge(id, ''));
      d.label('dim', '按设计方法展开', '等价类 · 边界 · 状态机…');
      d.set([].concat.apply([], dims || []), 'dim');
    }

    const st = stage({
      bar: [h('b', null, '用例生成流水线'), h('span', { class: 'grow' }),
        legend([{ tone: 'blue', label: '文档', shape: 'dot' }, { tone: 'aqua', label: '查到的知识', shape: 'dot' }, { tone: 'violet', label: '测试点 / 用例', shape: 'dot' }, { tone: 'bad', label: '打回', shape: 'dot' }])],
      body: d.svg,
    });

    player(scope, {
      stage: st, autoMs: 7000,
      steps: [
        {
          short: '读需求', title: '第 1 步：把三份评审过的文档读进来',
          desc: 'Agent 拿到的不是一句话需求，而是三份<b>已经评审过</b>的文档：需求文档讲要做什么，技术方案讲怎么实现，接口契约讲接口长什么样。需求文档里每个能独立验证的功能点都有一个编号 <code>feature_id</code>，后面每条用例都要挂在某个编号下面。',
          enter(ctx) {
            base([KB, GEN, CHK, REV]);
            d.set(['prd', 'td', 'api', 'agent', 'd1', 'd2', 'd3'], 'active');
            d.note('n1', { x: NC.x, y: NC.y, tone: 'blue', text: '需求文档：每个功能点 → 一个 feature_id\n技术方案：每处改动 → 一个 code_id\n接口契约：路径、方法、入参、响应结构' });
            let n = 0;
            loop(ctx.scope, async () => {
              n = (n % 3) + 1;
              d.send(ctx.scope, 'd2', { tone: 'blue', dur: 800, delay: 180 });
              d.send(ctx.scope, 'd3', { tone: 'blue', dur: 800, delay: 360 });
              await d.send(ctx.scope, 'd1', { tone: 'blue', label: 'f00' + n, dur: 800 });
            }, 500);
          },
        },
        {
          short: '查知识', title: '第 2 步：缺什么知识就去查，不许猜',
          desc: '光看文档不够。业务规则去 <b>LLM-Wiki</b> 里翻；这次改动牵连到哪些代码，查 <b>CodeGraph</b>；环境里真实存在的项目、数据源 ID，直接<b>查库或调接口现拿</b>。模型自己「记得」的业务知识不算数。这三样怎么建的，见「知识库」那几页。',
          enter(ctx) {
            base([GEN, CHK, REV]);
            d.set('agent', 'hot');
            d.set(['gKb', 'wiki', 'cg', 'live'], 'active');
            d.note('n1', { x: NC.x, y: NC.y, tone: 'aqua', text: '业务规则 → 翻 Wiki\n改动影响面 → 查代码关系图\n真实 ID 和数据 → 现查现用\n查不到就明说没有，不硬凑一个' });
            loop(ctx.scope, async () => {
              for (const [e, back] of [['k1', '查规则'], ['k2', '影响面'], ['k3', '查真值']]) {
                d.set(['k1', 'k2', 'k3'], '');
                d.set(e, 'active');
                await d.send(ctx.scope, e, { tone: 'gray', label: '?', dur: 620 });
                await d.send(ctx.scope, e, { tone: 'aqua', label: back, dur: 720, reverse: true });
              }
            }, 300);
          },
        },
        {
          short: '拆测试点', title: '第 3 步：先拆「测试点」，不急着写用例',
          desc: '测试点就是一句话说清<b>要验证什么</b>，比如「超时时间超过上限时，保存会被拒绝」。先拆点、后写用例，是因为点少、好检查：正着查，哪个功能点下面没有测试点；反着查，哪个测试点找不到出处。',
          enter(ctx) {
            base([CHK, REV]);
            d.set(['agent', 'g1'], 'active');
            d.set('pts', 'hot');
            d.set(['dim', 'draft', 'g2', 'g3'], 'dim');
            d.note('n1', { x: NC.x, y: NC.y, tone: 'violet', text: '每个 feature_id 至少拆出一个测试点\n正着查：哪个功能点没人测\n反着查：哪个测试点没出处' });
            d.note('n2', { x: NB.x, y: NB.y, tone: 'gray', text: '图里的编号和个数是示意' });
            loop(ctx.scope, async () => {
              for (const [f, k] of [['f001', 2], ['f002', 3], ['f003', 2]]) {
                for (let i = 1; i <= k; i++) {
                  await d.send(ctx.scope, 'g1', { tone: 'violet', label: f, dur: 560 });
                  d.badge('pts', f + ' · ' + i + ' 个点', 'violet');
                }
                await ctx.sleep(350);
              }
            }, 500);
          },
        },
        {
          short: '方法展开', title: '第 4 步：一个测试点，按测试设计方法展开成一组用例',
          desc: '同一个测试点，换个角度能测出不同的问题。Agent 按一张固定的<b>维度矩阵</b>展开：正向、边界、异常、并发、幂等、权限、串联、历史缺陷。每个维度里再用等价类、边界值、状态机、组合这些经典方法挑具体的值。下一节可以亲手试。',
          enter(ctx) {
            base([CHK, REV]);
            d.set(['pts', 'g2', 'g3'], 'active');
            d.set('dim', 'hot');
            d.note('n1', { x: NC.x, y: NC.y, tone: 'violet', text: '1 个测试点 × 多个维度 = 一组用例\n维度管「从哪些角度测」\n设计方法管「每个角度挑哪些值」' });
            loop(ctx.scope, async () => {
              for (const [m, outs] of [['等价类', ['有效值', '无效值']], ['边界值', ['上边界', '下边界', '越界值']], ['状态机', ['合法态', '非法态']], ['两两组合', ['两两配']]]) {
                await d.send(ctx.scope, 'g2', { tone: 'violet', dur: 560 });
                d.label('dim', '按设计方法展开', '正在用：' + m);
                for (const o of outs) await d.send(ctx.scope, 'g3', { tone: 'violet', label: o, dur: 560 });
                await ctx.sleep(420);
              }
            }, 300);
          },
        },
        {
          short: '自检', title: '第 5 步：交给人之前，先过两道自检',
          desc: '第一道是<b>脚本校验器</b>：格式对不对、必填项齐不齐、有没有绑 <code>feature_id</code>、断言是不是空的。不合格的带着具体报错打回重写。第二道是另一个 <b>Review Agent</b>：断言和预期对不对、验证点对不对、覆盖面有没有漏。脚本判得了的，不交给模型。',
          dur: 9000,
          enter(ctx) {
            base([REV]);
            d.set('draft', 'active');
            d.note('n2', { x: NB.x, y: NB.y, tone: 'gray', text: '脚本管：格式 / 必填 / feature_id 绑定 / 断言不为空\n模型管：断言对不对 / 验证点对不对 / 有没有漏' });
            loop(ctx.scope, async () => {
              for (const kind of ['lint', 'ok', 'rv']) {
                d.set(['lint', 'rv', 'g4', 'g5'], '');
                d.set('g4', 'active');
                await d.send(ctx.scope, 'g4', { tone: 'violet', dur: 600 });
                if (kind === 'lint') {
                  d.set('lint', 'bad');
                  d.note('n1', { x: NC.x, y: NC.y, tone: 'bad', text: '校验器脚本：这条用例的断言是空的\n带着具体报错打回，重写' });
                  await d.send(ctx.scope, 'g4', { tone: 'bad', label: '打回改', dur: 800, reverse: true });
                  await ctx.sleep(700);
                  continue;
                }
                d.set('lint', 'good');
                d.set('g5', 'active');
                await d.send(ctx.scope, 'g5', { tone: 'violet', dur: 600 });
                if (kind === 'rv') {
                  d.set('rv', 'warn');
                  d.note('n1', { x: NC.x, y: NC.y, tone: 'warn', text: 'Review Agent：这个功能点没有并发用例\n标成漏项，回去补一条' });
                  await d.send(ctx.scope, 'g5', { tone: 'bad', label: '补', dur: 800, reverse: true });
                } else {
                  d.set('rv', 'good');
                  d.note('n1', { x: NC.x, y: NC.y, tone: 'good', text: '两道都过了\n可以送去人工评审' });
                }
                await ctx.sleep(900);
              }
            }, 300);
          },
        },
        {
          short: '人工评审', title: '第 6 步：人工评审，230 条逐条过',
          desc: '试点需求里，AI 交了 <b>230 条</b>用例。评审结果：<b>保留 118、修订 61、删除 51</b>，资深测试另外<b>补了 15 条</b>。人在整条链路里只在这里重度介入，平均一个需求来回修正 2–3 轮。删的、补的各是什么，第 05 节的方块阵可以一条条点开看。',
          dur: 10000,
          async enter(ctx) {
            base();
            d.set(['g6', 'human'], 'active');
            d.badge('rv', '交 230 条', 'violet');
            d.note('n1', { x: NC.x, y: NC.y, tone: 'orange', text: 'AI 交了 230 条\n资深测试逐条看：留、改、删，还是得补' });
            for (let i = 0; i < 4; i++) d.send(ctx.scope, 'g6', { tone: 'violet', dur: 620, delay: i * 170 });
            await ctx.sleep(1500);
            d.set('human', 'hot');
            d.set('g7', 'active');
            for (let i = 0; i < 3; i++) d.send(ctx.scope, 'g7', { tone: 'good', dur: 620, delay: i * 150 });
            await ctx.sleep(1000);
            d.badge('frozen', '留 118', 'good');
            for (let i = 0; i < 2; i++) d.send(ctx.scope, 'g7', { tone: 'orange', dur: 620, delay: i * 150 });
            await ctx.sleep(900);
            d.badge('frozen', '118+改61', 'good');
            d.badge('human', '删 51', 'bad');
            d.note('n2', { x: NB.x, y: NB.y, tone: 'bad', text: '删除 51 = 构造不出来 14 + 归专项 11\n+ 重复 12 + 需求未定义 4 + 已有通用能力 10' });
            await ctx.sleep(1400);
            await d.send(ctx.scope, 'g7', { tone: 'blue', label: '补', dur: 700 });
            d.badge('frozen', '118+61+15', 'good');
            d.set('human', 'active');
            d.note('n1', { x: NC.x, y: NC.y, tone: 'good', text: '230 = 保留 118 + 修订 61 + 删除 51\n资深测试另外新增 15 条\n全是跨模块串联和隐含的业务语义' });
          },
        },
        {
          short: '冻结', title: '第 7 步：冻结，下游只认这一份',
          desc: '评审通过后用例<b>冻结</b>：每条有全局唯一的 <code>case_id</code>，并绑定 <code>feature_id</code> 和 <code>code_id</code>。之后造数、转脚本、执行都以这份为准。构造不出来的、该归专项的，分流进人工或专项清单并在台账里留状态，不会凭空消失。后面的事见「造数」和「转自动化」两页。',
          enter(ctx) {
            base();
            d.set(['frozen', 'g8'], 'good');
            d.set('next', 'active');
            d.badge('frozen', '已冻结', 'good');
            d.note('n1', { x: NC.x, y: NC.y, tone: 'good', text: 'feature_id → code_id → case_id\n需求、代码、用例，三方互相查得到\n上游的折损到这里清零，不往下传' });
            d.note('n2', { x: NB.x, y: NB.y, tone: 'gray', text: '构造不出来的 14 条、归专项的 11 条\n在台账里记 manual / not_run，不许消失' });
            loop(ctx.scope, async () => { await d.send(ctx.scope, 'g8', { tone: 'good', label: 'TC-01', dur: 760 }); }, 500);
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 04 一个测试点怎么展开：四种方法 ============ */
  function mEq(el) {
    const MIN = 1, MAX = 600, LO = -40, HI = 640, PICK = [0, 1, 2, 300, 599, 600, 601];
    const pos = (v) => (v < MIN ? (20 * (v - LO)) / (MIN - LO) : v <= MAX ? 20 + (60 * (v - MIN)) / (MAX - MIN) : 80 + (20 * (v - MAX)) / (HI - MAX));
    const pin = h('i', { class: 'cg-pin' });
    const out = h('div', { class: 'cg-verdict' });
    const pbs = PICK.map((v) => btn(String(v), { sm: true, onClick: () => { sl.set(v); upd(v); } }));
    function upd(v) {
      pin.style.left = pos(v) + '%';
      pbs.forEach((b, i) => b.classList.toggle('on', PICK[i] === v));
      const ok = v >= MIN && v <= MAX, picked = PICK.indexOf(v) >= 0;
      out.className = 'cg-verdict ' + (picked ? 'good' : 'warn');
      let t;
      if (v === 300) t = '有效等价类的<b>代表</b>。1 到 600 之间系统的处理方式都一样，挑一个就够。';
      else if (v === MIN || v === MAX) t = '<b>边界值</b>：合法范围的' + (v === MIN ? '第一个' : '最后一个') + '。把「≤」写成「&lt;」这种错，只有踩在边界上才测得出来。预期：保存成功，回读一致。';
      else if (v === 2 || v === 599) t = '边界内侧的邻居。和边界值配对，确认「边界以内行为相同」。';
      else if (v === 0 || v === 601) t = '边界外的第一个<b>非法值</b>。预期：被拒绝，并且返回契约里写明的错误码，不能是 5xx。';
      else if (ok) t = '合法，但和 300 在同一个等价类里。多写这一条测不出新东西，评审时会被划进「重复」。';
      else t = '非法，但和 ' + (v < MIN ? 0 : 601) + ' 在同一个等价类里，系统走的是同一段拒绝逻辑。再写一条就是重复。';
      out.innerHTML = '<b>' + v + '</b> ' + (picked ? '→ 值得写成一条用例。' : '→ 不用写。') + t;
    }
    const sl = slider({ label: 'timeout_sec =', min: LO, max: HI, step: 1, value: 300, onInput: upd });
    el.append(
      h('p', { html: '<b>等价类</b>：把所有可能的输入分成几堆，每堆里系统的处理方式相同，每堆挑一个代表。<b>边界值</b>：出错最多的地方是堆和堆的交界，所以交界两侧各取一个。拿一个字段试试（示意：超时时间，合法范围 1–600 秒）。' }),
      h('div', { class: 'cg-track-labels' }, h('span', { class: 'bad', style: { width: '20%' } }, '太小 · 无效'), h('span', { class: 'ok', style: { width: '60%' } }, '1 ~ 600 · 有效'), h('span', { class: 'bad', style: { width: '20%' } }, '太大 · 无效')),
      h('div', { class: 'cg-track' }, h('span', { class: 'z bad', style: { width: '20%' } }), h('span', { class: 'z ok', style: { width: '60%' } }), h('span', { class: 'z bad', style: { width: '20%' } }), pin),
      h('div', { class: 'row', style: { margin: '12px 0' } }, sl, h('span', { class: 'small muted' }, 'Agent 挑的 7 个值：'), pbs),
      out);
    upd(300);
  }
  function mFsm(el, sc) {
    const d = diagram({ w: 860, h: 236, maxWidth: 860 });
    d.node('s0', { x: 80, y: 122, w: 110, h: 46, shape: 'pill', label: '草稿', tone: 'gray' });
    d.node('s1', { x: 270, y: 122, w: 110, h: 46, shape: 'pill', label: '已保存', tone: 'blue' });
    d.node('s2', { x: 470, y: 122, w: 110, h: 46, shape: 'pill', label: '运行中', tone: 'violet' });
    d.node('s3', { x: 720, y: 62, w: 110, h: 46, shape: 'pill', label: '成功', tone: 'good' });
    d.node('s4', { x: 720, y: 182, w: 110, h: 46, shape: 'pill', label: '失败', tone: 'bad' });
    d.edge('t1', 's0', 's1', { label: '保存' });
    d.edge('t2', 's1', 's2', { label: '执行' });
    d.edge('t3', 's2', 's3', { label: '跑完', fromOff: -8 });
    d.edge('t4', 's2', 's4', { label: '超时 / 报错', fromOff: 8, toOff: -9 });
    d.edge('t5', 's4', 's2', { from: 'l', to: 'b', fromOff: 11, label: '重跑', dashed: true });
    d.edge('x1', 's0', 's2', { from: 't', to: 't', bend: 52, dashed: true, tone: 'red', label: '没保存就执行？' });
    el.append(d.svg, h('p', { class: 'small muted', style: { marginTop: '8px' }, html: '<b>状态机法：</b>把对象的状态和流转画出来，每条合法的流转至少走一遍，再挑不该发生的流转，验证系统拦得住。异步任务特别适合这么测：断言要等状态走到终态再判，不能写死「等 10 秒」。（状态名是示意）' }));
    const SEQ = [
      ['t1', '用例 1：保存后回读，配置和所填一致'],
      ['t2', '用例 2：点执行，状态变成运行中'],
      ['t3', '用例 3：正常跑完，终态是成功'],
      ['t4', '用例 4：目标地址超时，终态是失败'],
      ['t5', '用例 5：失败后重跑，能回到运行中'],
      ['x1', '反向用例：草稿没保存就执行，应该被拦住'],
    ];
    loop(sc, async () => {
      for (const [e, text] of SEQ) {
        d.reset();
        const bad = e === 'x1';
        d.set(e, bad ? 'bad' : 'active');
        d.note('n', { x: 20, y: 206, anchor: 'start', tone: bad ? 'bad' : 'violet', text });
        await d.send(sc, e, { tone: bad ? 'bad' : 'violet', dur: 900 });
        await sc.sleep(900);
      }
    }, 200);
  }
  function mPair(el) {
    const M = ['GET', 'POST', 'PUT'], A = ['无认证', 'Basic', 'Token'], T = ['手动运行', '定时调度', '失败重跑'];
    const cells = [];
    const msg = h('div', { class: 'cg-verdict' });
    let mode = 'all';
    const name = (c) => M[c.mi] + ' + ' + A[c.ai] + ' + ' + T[c.ti];
    function paint(hl) {
      cells.forEach((c) => { c.el.className = 'cg-pc' + (mode === 'all' || c.pick ? ' on' : '') + (hl && hl.indexOf(c) >= 0 ? ' hl' : '') + (hl && hl[0] === c ? ' me' : ''); });
    }
    function click(c) {
      if (mode === 'all') { msg.className = 'cg-verdict'; msg.innerHTML = '全组合里每一格都要跑：<b>' + name(c) + '</b>。切到「两两组合」看哪些可以省。'; return; }
      if (c.pick) { paint([c]); msg.className = 'cg-verdict good'; msg.innerHTML = '<b>' + name(c) + '</b> 被选中了，要跑。'; return; }
      const find = (mi, ai, ti) => cells.filter((x) => x.pick && (mi < 0 || x.mi === mi) && (ai < 0 || x.ai === ai) && (ti < 0 || x.ti === ti))[0];
      const cover = [find(c.mi, c.ai, -1), find(c.mi, -1, c.ti), find(-1, c.ai, c.ti)];
      paint([c].concat(cover));
      msg.className = 'cg-verdict good';
      msg.innerHTML = '<b>' + name(c) + '</b> 没选。但它里面的三对组合——' + M[c.mi] + '+' + A[c.ai] + '、' + M[c.mi] + '+' + T[c.ti] + '、' + A[c.ai] + '+' + T[c.ti] + '——已经分别在高亮的 3 条里测过了。';
    }
    const blocks = T.map((t, ti) => {
      const g = h('div', { class: 'cg-pgrid' }, h('i'), A.map((a) => h('b', null, a)));
      M.forEach((m, mi) => {
        g.appendChild(h('b', null, m));
        A.forEach((a, ai) => { const c = { mi, ai, ti, pick: (mi + ai) % 3 === ti }; c.el = h('button', { type: 'button', title: m + ' + ' + a + ' + ' + t, onclick: () => click(c) }); cells.push(c); g.appendChild(c.el); });
      });
      return h('div', null, h('div', { class: 'cg-tl' }, '触发方式：' + t), g);
    });
    function setMode(v) {
      mode = v; paint();
      msg.className = 'cg-verdict';
      msg.innerHTML = v === 'all' ? '<b>全组合：3 × 3 × 3 = 27 条。</b>再加一个 3 种取值的因子就是 81 条，跑不完。' : '<b>两两组合：9 条。</b>任意两个因子的任意取值搭配，都至少出现过一次。点一个没被选中的格子，看它为什么可以省。';
    }
    el.append(
      h('p', { html: '三个因子、每个三种取值，全部搭配一遍是 27 条。<b>两两组合</b>（pairwise）的想法是：大多数缺陷由一两个因子触发，所以只保证「任意两个因子的任意搭配都测到」。（因子和取值是示意）' }),
      h('div', { class: 'row', style: { marginBottom: '10px' } }, seg({ options: [{ value: 'all', label: '全组合 · 27 条' }, { value: 'pair', label: '两两组合 · 9 条' }], value: 'all', onChange: setMode })),
      h('div', { class: 'grid c3 cg-pwrap' }, blocks),
      h('div', { style: { marginTop: '12px' } }, msg),
      h('p', { class: 'small muted', style: { marginTop: '10px' }, html: '代价也要知道：三个因子凑齐才触发的缺陷，它会漏。所以项目里的口径是<b>两两组合打底，再按线上使用量和历史缺陷加权，高风险组合点名必测</b>，不做全量笛卡尔积。' }));
    setMode('all');
  }
  function mMatrix(el, sc) {
    const DIM = ['正向', '边界', '异常', '并发', '幂等', '权限', '串联', '历史缺陷'];
    const FE = [['feature001', '新建'], ['feature002', '执行'], ['feature003', '编辑'], ['feature004', '删除']];
    const MISS = { '1-3': 1, '1-6': 1, '3-4': 1 };   // Agent 第一遍漏掉的格子（示意）
    const cells = [];
    const g = h('div', { class: 'cg-mx' }, h('i'), DIM.map((x) => h('b', null, x)));
    FE.forEach((f, r) => {
      g.appendChild(h('b', { class: 'rh' }, f[0], h('small', null, f[1])));
      DIM.forEach((x, c) => { const e = h('span'); cells.push({ el: e, r, c, miss: !!MISS[r + '-' + c] }); g.appendChild(e); });
    });
    const msg = h('div', { class: 'cg-verdict' });
    el.append(
      h('p', { html: '前三种是业界通用的方法。项目里把它们收进一张<b>维度矩阵</b>：行是功能点，列是测试角度。资深测试的经验和历史上漏测的教训，被反解成列，写进 Skill 的参考资料里；Agent 逐格展开，Review Agent 再逐列查漏。（功能点和漏项是示意）' }),
      h('div', { class: 'cg-scroll' }, g),
      h('div', { style: { marginTop: '12px' } }, msg));
    loop(sc, async () => {
      cells.forEach((c) => { c.el.className = ''; c.el.textContent = ''; });
      msg.className = 'cg-verdict';
      msg.innerHTML = '① Agent 按「功能点 × 维度」一格一格展开……';
      for (const c of cells) { await sc.sleep(46); if (!c.miss) { c.el.className = 'on pop'; c.el.textContent = '✓'; } }
      msg.innerHTML = '② Review Agent 一列一列交叉检查……';
      for (let col = 0; col < DIM.length; col++) {
        const cs = cells.filter((c) => c.c === col);
        cs.forEach((c) => c.el.classList.add('scan'));
        await sc.sleep(240);
        cs.forEach((c) => { c.el.classList.remove('scan'); if (c.miss) { c.el.className = 'miss pop'; c.el.textContent = '漏'; } });
      }
      msg.className = 'cg-verdict bad';
      msg.innerHTML = '<b>查出 3 个空格：</b>「执行」缺并发和串联，「删除」缺幂等。空着的格子一眼就能看见，这就是矩阵的用处。';
      await sc.sleep(1700);
      for (const c of cells.filter((x) => x.miss)) { await sc.sleep(380); c.el.className = 'fix pop'; c.el.textContent = '补'; }
      msg.className = 'cg-verdict good';
      msg.innerHTML = '<b>③ 打回补齐。</b>试点评审里资深测试补的 15 条，全落在「串联」和「没明写的业务语义」上，所以这两类被加进了矩阵。';
      await sc.sleep(3600);
    }, 500);
  }

  /* ============ 05 动手试试：评审台账 ============ */
  function ledger(scope) {
    const WHY = [
      { k: 'cant', n: 14, label: '构造不出来', eg: '注入依赖超时、杀掉 JobManager 进程、读配置中心、制造不稳定的 DNS', src: '资料里的例子',
        html: '用例本身没写错，但 UI 和 API 都造不出这种场景，<b>自动化跑不了</b>。', fix: '不硬写，也不悄悄丢：台账里记成 <code>manual</code> / <code>not_run</code>，进人工清单。长期推研发留故障注入开关，把它变成能自动化的。' },
      { k: 'spec', n: 11, label: '归专项', eg: '压测类、长时间稳定性类的用例', src: '资料里的分类',
        html: '该测，但<b>不该在功能用例里测</b>。性能和稳定性有自己的环境、工具和判据。', fix: '在测试方案阶段就分流到性能 / 稳定性专项，台账里留记录。' },
      { k: 'dup', n: 12, label: '重复', eg: '「URL 为空时保存被拒绝」在新建和编辑里各写了一条，验的是同一条校验规则', src: '示意',
        html: 'AI 换了个说法又写一遍。多跑一遍不会多发现问题，只多花执行时间。', fix: '质量门禁里加硬失败规则：重复的直接拦掉，不进人工评审。' },
      { k: 'undef', n: 4, label: '需求未定义', eg: '「请求失败后自动重试 3 次」——需求文档里根本没写重试策略，预期是 AI 自己补的', src: '示意',
        html: '需求没说的行为，AI 自己编了一个预期。这种用例最危险：<b>跑过了也不代表对</b>。', fix: '提测前加可测性准入：每个功能点要答得上「入参能不能构造、前置数据能不能造、结果能不能判定」。答不上的抛回需求评审。' },
      { k: 'have', n: 10, label: '已有通用能力', eg: '「节点重命名后列表同步刷新」——所有节点类型共用的平台能力，早有回归用例', src: '示意',
        html: '平台的通用能力已经有用例在测了，不用为每个新需求再写一遍。AI 不知道「别处测过」。', fix: '本质上也是多写，和「重复」一起靠门禁和评审兜住。' },
    ];
    const CAT = {
      keep: { n: 118, label: '保留', html: '不用改，直接进冻结台账。这部分是 AI 真正替人省下来的。' },
      rev: { n: 61, label: '修订', html: '方向对，细节要改。评审时顺手给每处改动打标，一共四类：<b>改预期、改步骤、改参数、删冗余</b>。哪一类改得多，就沉淀成一条规则喂回生成环节：一条好用例配一条坏用例。' },
      del: { n: 51, label: '删除', html: '51 = 14 + 11 + 12 + 4 + 10。没有一条是因为格式写错，格式早被校验器脚本拦住了。切到<b>「删掉的拆开看」</b>，逐类看原因。' },
      add: { n: 15, label: '新增', html: '资深测试补的，AI 一条都没想到。全部集中在两类：<b>跨模块的链路串联</b>（一个操作牵动另一个模块），和<b>需求文档没明写的隐含业务语义</b>（文档没说，但老手知道必须这样）。' },
    };
    const kinds = [];
    for (let i = 0; i < 118; i++) kinds.push(['keep']);
    for (let i = 0; i < 61; i++) kinds.push(['rev']);
    WHY.forEach((w) => { for (let i = 0; i < w.n; i++) kinds.push(['del', w.k]); });
    const r = rng(11);
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = kinds[i]; kinds[i] = kinds[j]; kinds[j] = t; }

    let view = 'raw', sel = null, shown = 0, run = null;
    const cells = kinds.map((k) => { const c = { cat: k[0], why: k[1] }; c.el = h('button', { type: 'button', class: 'cg-cell', onclick: () => pick(view === 'why' && c.why ? c.why : c.cat) }); return c; });
    const adds = []; for (let i = 0; i < 15; i++) adds.push(h('button', { type: 'button', class: 'cg-cell', onclick: () => pick('add') }));
    const statEls = {}, whyEls = {};
    const stats = h('div', { class: 'cg-stats' }, ['keep', 'rev', 'del', 'add'].map((k) => {
      const num = h('b', null, '—');
      statEls[k] = { num, el: h('button', { type: 'button', class: 'cg-stat k-' + k, onclick: () => pick(k) }, num, h('span', null, CAT[k].label)) };
      return statEls[k].el;
    }));
    const whys = h('div', { class: 'cg-whys' }, WHY.map((w) => (whyEls[w.k] = h('button', { type: 'button', class: 'cg-whyb w-' + w.k, onclick: () => pick(w.k) }, h('i'), h('span', null, w.label), h('b', null, String(w.n))))));
    const detail = h('div', { class: 'cg-detail' });
    const match = (c) => !sel || sel === c.cat || sel === c.why;

    function paint() {
      cells.forEach((c, i) => {
        const seen = view !== 'raw' && i < shown;
        c.el.className = 'cg-cell ' + (!seen ? 'raw' : view === 'why' ? (c.why ? 'w-' + c.why : 'faint') : c.cat) + (seen && sel && !match(c) ? ' dimmed' : '');
      });
      const done = view !== 'raw' && shown >= cells.length;
      adds.forEach((a) => { a.className = 'cg-cell ' + (done ? 'add' : 'ghost') + (done && sel && sel !== 'add' ? ' dimmed' : ''); });
      const cnt = { keep: 0, rev: 0, del: 0 };
      if (view !== 'raw') cells.forEach((c, i) => { if (i < shown) cnt[c.cat] += 1; });
      ['keep', 'rev', 'del'].forEach((k) => { statEls[k].num.textContent = view === 'raw' ? '—' : String(cnt[k]); });
      statEls.add.num.textContent = done ? '+15' : '—';
      Object.keys(statEls).forEach((k) => statEls[k].el.classList.toggle('on', sel === k || (k === 'del' && !!whyEls[sel])));
      WHY.forEach((w) => whyEls[w.k].classList.toggle('on', sel === w.k));
      whys.style.display = view === 'why' ? '' : 'none';
      detail.textContent = '';
      const w = WHY.filter((x) => x.k === sel)[0];
      if (view === 'raw') detail.append(h('h4', null, 'AI 交上来 230 条'), h('p', { html: '每个方块是一条用例。光看这一片，分不出哪条能用、哪条该删。点上面的<b>「评审之后」</b>，看资深测试逐条过完是什么样。' }));
      else if (w) detail.append(h('h4', null, w.label + ' · ' + w.n + ' 条'), h('p', { html: w.html }), h('div', { class: 'cg-eg' }, chip(w.src, w.src === '示意' ? 'gray' : 'blue', true), w.eg), h('p', { html: '<b>怎么治：</b>' + w.fix }));
      else if (CAT[sel]) detail.append(h('h4', null, CAT[sel].label + ' ' + CAT[sel].n + ' 条'), h('p', { html: CAT[sel].html }));
      else if (view === 'why') detail.append(h('h4', null, '删掉的 51 条，分五类'), h('p', { html: '点上面任意一类，或者直接点一个彩色方块。你会发现：AI 的问题不是「写错」，而是不知道<b>什么测得了、什么该在这里测、什么别处已经测过</b>。' }));
      else detail.append(h('h4', null, '230 = 118 + 61 + 51'), h('p', { html: '点上面的数字，或者点左边任意一个方块，看这一类是怎么回事。下面虚线框里的 15 个，是人补上去的。' }));
    }
    function pick(k) {
      if (view === 'raw' || shown < cells.length) return;
      sel = sel === k ? null : k;
      if (view === 'rev' && whyEls[sel]) sel = 'del';
      paint();
    }
    async function setView(v, sweep) {
      if (run) run.dispose();
      const sc = run = scope.child();
      view = v; sel = null; pickSeg.set(v);
      if (!sweep) { shown = cells.length; paint(); return; }
      for (shown = 0; shown < cells.length; shown += 5) { paint(); await sc.sleep(30); }
      shown = cells.length; paint();
    }
    const pickSeg = seg({
      options: [{ value: 'raw', label: 'AI 交上来的' }, { value: 'rev', label: '评审之后' }, { value: 'why', label: '删掉的拆开看' }],
      value: 'raw', onChange: (v) => setView(v, v === 'rev'),
    });
    const st = stage({
      bar: [pickSeg, h('span', { class: 'grow' }), btn('▶ 重放评审', { sm: true, kind: 'primary', onClick: () => setView('rev', true) })],
      body: h('div', { class: 'cg-ledger' },
        h('div', null,
          h('div', { class: 'cg-grid' }, cells.map((c) => c.el)),
          h('div', { class: 'cg-tl', style: { marginTop: '12px' } }, '评审时人工新增的 15 条'),
          h('div', { class: 'cg-add-box' }, h('div', { class: 'cg-grid' }, adds))),
        h('div', { class: 'col' }, stats, whys, detail)),
      foot: h('span', { html: '数字是真实的评审台账（AI 闭环试点需求，v2.1 用例评审）。方块的<b>位置</b>是随机排的，只为了好看。' }),
    });
    paint();
    whenVisible(scope, st.el, () => { if (view === 'raw') setView('rev', true); }, 0.35);
    return st.el;
  }

  /* ============ 05B 从 39% 到 86%：做了什么把准确率与采纳率拉上去 ============ */
  function liftWaterfallStage(scope) {
    /* Tab 1: 本项目 230 条试点台账 + 5 项工程动作实算跃迁 */
    function projectLiftTab(el, sc) {
      const STEPS = [
        {
          k: 'raw', lab: '0 · 裸模型盲跑', rate: 36, denom: '示意基线（行业裸跑 30–40%）', tone: 'bad',
          keep: 20, rev: 16, del: 64, miss: 28,
          act: '一句话需求 + 单会话连写 300 条，既无业务知识也无校验门禁',
          gain: '写到后面长上下文幻觉频发、编造接口字段与预期，删除率超 60%，人审改到崩溃。',
        },
        {
          k: 'chunk', lab: '① 拆小会话 + 编号契约', rate: 48, denom: '止住长上下文幻觉', tone: 'orange',
          keep: 28, rev: 20, del: 52, miss: 22,
          act: '单会话只写 ~10 条，所有会话共用同一份 feature_id 契约，汇总去重',
          gain: '消灭后半段编造字段与口径漂移；每个功能点正反可追溯，漏项一眼可查。',
        },
        {
          k: 'kb', lab: '② 挂三类知识底座', rate: 62, denom: 'LLM-Wiki + CodeGraph + 查库真参', tone: 'warn',
          keep: 38, rev: 24, del: 38, miss: 16,
          act: '业务口径翻 Wiki、改动影响查 CodeGraph、环境真实 ID 查库/调接口现拿，不许猜',
          gain: '干掉「脱离业务瞎编参数」的主丢分项，用例从泛泛而谈变成贴合真实环境。',
        },
        {
          k: 'matrix', lab: '③ 测试点先行 + 8 维矩阵', rate: 71, denom: '漏项率压至 7.7%（15/194）', tone: 'blue',
          keep: 45, rev: 26, del: 29, miss: 8,
          act: '先拆轻量测试点核对范围，再按「正向/边界/异常/并发/幂等/权限/串联/历史缺陷」逐格展开',
          gain: '把资深测试经验反解为矩阵列，试点最终仅漏 15 条（7.7%），计划贡献率达 92.3%（179/194）。',
        },
        {
          k: 'pilot', lab: '④ 双道自检 + 契约占位（试点实测）', rate: 77.8, denom: '真实台账：179 / 230（直留 51.3% + 修订 26.5%）', tone: 'aqua',
          keep: 51.3, rev: 26.5, del: 22.2, miss: 7.7, real: true,
          act: '脚本校验器拦格式/空断言 + 独立 Review Agent 查漏 + 新接口未定字段打占位符禁盲猜',
          gain: '送审 230 条里 0 条格式错、保留 118（51.3%）+ 修订 61（26.5%）= 77.8% 可用；同步把新接口 400 返工前置拦截。',
        },
        {
          k: 'gate', lab: '⑤ 门禁前拦 26 条纯废用例（实账推演）', rate: 87.7, denom: '剔除 12 重复 + 10 已有能力 + 4 需求未定义 → 179 / 204', tone: 'good',
          keep: 57.8, rev: 29.9, del: 12.3, miss: 7.7,
          act: '把删掉 51 条里的 26 条纯噪声（重复 12 + 已有通用能力 10 + 需求未定义 4）拦在人审之前',
          gain: '同批 179 条有效用例不变，送审分母由 230 压到 204，可用采纳率直跃 87.7%，人审负荷立降 11.3%（余下 25 条分流人工/专项台账）。',
        },
      ];
      let cur = 4;
      const pills = h('div', { class: 'cg-wf-pills' });
      const stack = h('div', { class: 'cg-stack' });
      const kpis = h('div', { class: 'grid c4' });
      const detail = h('div', { class: 'cg-verdict' });
      const btns = STEPS.map((s, i) => {
        const b = h('button', { type: 'button', class: 'cg-wf-btn tone-' + s.tone, onclick: () => { cur = i; paint(); } },
          h('b', null, s.lab),
          h('span', { class: 'mono' }, s.rate + '%'));
        pills.appendChild(b);
        return b;
      });

      function paint() {
        const s = STEPS[cur];
        btns.forEach((b, i) => b.classList.toggle('on', i === cur));
        stack.textContent = '';
        [
          ['直接保留', s.keep, 'good'],
          ['修订后用', s.rev, 'warn'],
          ['评审删除', s.del, 'bad'],
        ].forEach(([l, v, t]) => {
          stack.appendChild(h('div', { class: 'cg-seg tone-' + t, style: { width: v + '%' }, title: l + ' ' + v + '%' },
            v >= 18 ? h('span', { class: 'cg-seg-l' }, l + ' ') : null,
            h('span', null, v + '%')));
        });
        kpis.textContent = '';
        [
          ['可用采纳率（留+改）', s.rate + '%', s.real ? '179 / 230 真实台账' : s.denom, s.tone],
          ['直接保留率（免改）', s.keep + '%', s.real ? '118 / 230 条' : '逐阶抬升示意', s.keep >= 50 ? 'good' : 'blue'],
          ['送审删除率（噪声）', s.del + '%', s.real ? '51 / 230 条' : '越低越不费人眼', s.del <= 20 ? 'good' : s.del <= 30 ? 'warn' : 'bad'],
          ['关键场景遗漏率', s.miss + '%', s.real ? '15 / 194（测试计划贡献 92.3%）' : '人补 / 终稿用例', s.miss <= 10 ? 'good' : 'orange'],
        ].forEach(([l, v, n, tone]) => {
          kpis.appendChild(h('div', { class: 'cg-kpi tone-' + tone }, h('div', { class: 'cg-kpi-v' }, v), h('div', { class: 'cg-kpi-l' }, l), h('div', { class: 'cg-kpi-n' }, n)));
        });
        detail.className = 'cg-verdict ' + (s.tone === 'bad' ? 'bad' : s.tone === 'good' || s.tone === 'aqua' ? 'good' : 'warn');
        detail.innerHTML = '<b>这一步做了什么：</b>' + s.act + '<br><b>带来的变化：</b>' + s.gain;
      }

      el.append(
        h('div', { class: 'row', style: { marginBottom: '8px' } },
          h('span', { class: 'small', style: { color: 'var(--text-2)' } }, '点击每一步看「做了哪件具体工程动作 → 采纳率 / 噪声率 / 漏项率怎么变」：'),
          h('span', { class: 'grow' }),
          chip('步骤 ④ 为真实台账 · 前三步为归因推演 · ⑤ 为实账测算', 'gray')),
        pills,
        h('div', { class: 'cg-tl', style: { marginTop: '10px' } }, '送审候选构成条（绿=直接保留 · 黄=修订后用 · 红=删除噪声）'),
        stack,
        h('div', { style: { marginTop: '10px' } }, kpis),
        h('div', { style: { marginTop: '10px' } }, detail));
      paint();
    }

    /* Tab 2: 团队生产大盘突破 60% 瓶颈实测（66.3% → 86% 采纳 / 30% → 85.13% 渗透） */
    function prodBreakthroughTab(el, sc) {
      let mode = 'new', run = null;
      const svgBox = h('div', { class: 'cg-svg-box' });
      const msg = h('div', { class: 'cg-verdict' });

      function draw() {
        if (run) run.dispose();
        const my = run = sc.child();
        svgBox.textContent = '';
        const d = diagram({ w: 920, h: 218 });
        if (mode === 'old') {
          d.node('n0', { x: 100, y: 98, w: 158, h: 64, label: '纯文本 PRD 输入', sub: 'PRD 提供率仅 24.9%\n截图需求被丢弃', icon: '📄', tone: 'gray' });
          d.node('n1', { x: 340, y: 98, w: 168, h: 64, label: '统一知识库混召回', sub: '跨业务术语串味\nRAG 幻觉放大', icon: '🌫️', tone: 'orange' });
          d.node('n2', { x: 584, y: 98, w: 168, h: 64, label: '一步直出脑图用例', sub: '理解与生成抢上下文\n漏边界/异常/联动', icon: '⚡', tone: 'red' });
          d.node('n3', { x: 824, y: 98, w: 154, h: 64, label: '卡在 60%–66.3%', sub: '需求渗透率仅 30%', icon: '🧱', tone: 'bad' });
          d.edge('e0', 'n0', 'n1', { label: '信息不全', labelDy: 16 });
          d.edge('e1', 'n1', 'n2', { label: '混入噪声', labelDy: 16 });
          d.edge('e2', 'n2', 'n3', { label: '主流程触顶', labelDy: 16 });
          d.badge('n3', '采纳卡死', 'red');
          svgBox.appendChild(d.svg);
          msg.className = 'cg-verdict bad';
          msg.innerHTML = '<b>旧链路为什么卡在 ~60%–66.3%？</b>四个硬病根：① 跨业务混在统一知识库召回串味；② 需求进来直接生成、理解与生成抢上下文；③ 真实业务 PRD 提供率仅 <b>24.9%</b>，大量红框图/群截图读不了；④ 套件型产品上下游多，边界/异常/联动场景严重缺位。';
          loop(my, async () => {
            d.set(['n0', 'n1', 'n2', 'n3'], '');
            for (let i = 0; i < 3; i++) {
              d.set('n' + i, 'active');
              await d.send(my, 'e' + i, { tone: ['gray', 'orange', 'red'][i], r: 7, dur: 500 });
            }
            d.set('n3', 'bad');
            await my.sleep(1000);
          }, 260);
        } else {
          d.node('n0', { x: 96, y: 98, w: 154, h: 66, label: '多模态需求输入', sub: 'PRD/一句话/红框图\nFigma/群截图全解析', icon: '🖼️', tone: 'blue' });
          d.node('n1', { x: 326, y: 98, w: 164, h: 66, label: '① 需求理解前置', sub: '先拆测试范围分析\n拆开「测什么/怎么测」', icon: '🧭', tone: 'aqua' });
          d.node('n2', { x: 572, y: 54, w: 184, h: 50, label: '② 垂类业务知识隔离', sub: '只在本业务专属空间召回', icon: '🗂️', tone: 'violet' });
          d.node('n3', { x: 572, y: 146, w: 184, h: 50, label: '③ 历史缺陷边界库', sub: '置信度>0.9 · 边界/异常/联动', icon: '🛡️', tone: 'orange' });
          d.node('n4', { x: 826, y: 98, w: 150, h: 66, label: '86% 采纳 · 85% 渗透', sub: '结构化输出初稿\n嵌入工单流触发', icon: '🚀', tone: 'good' });
          d.edge('e0', 'n0', 'n1', { label: '多模态提炼', labelDy: 16 });
          d.edge('e1a', 'n1', 'n2', { fromOff: -12, label: '按模块路由', labelDy: -13 });
          d.edge('e1b', 'n1', 'n3', { fromOff: 12, label: '风险要点', labelDy: 15 });
          d.edge('e2a', 'n2', 'n4', { toOff: -12, label: '精准注入', labelDy: -13 });
          d.edge('e2b', 'n3', 'n4', { toOff: 12, label: '补齐风险', labelDy: 15 });
          d.badge('n4', '采纳 +19.7pp', 'good');
          svgBox.appendChild(d.svg);
          msg.className = 'cg-verdict good';
          msg.innerHTML = '<b>四处定向改造后实测跃迁：</b>① 多模态截图解析 + 理解前置把碎片需求拉进链路，<b>需求渗透率 30% → 85.13%（+55.13pp）</b>；② 垂类隔离 + 从历史缺陷按「触发条件/影响面/复现路径」抽出的边界/异常/联动问答对（按产品+模块过滤后语义匹配），把<b>采纳率从 66.3% 推至 86%（+19.7pp）</b>！';
          loop(my, async () => {
            d.set(['n0', 'n1', 'n2', 'n3', 'n4'], '');
            d.set('n0', 'active');
            await d.send(my, 'e0', { tone: 'blue', r: 7, dur: 480 });
            d.set('n1', 'hot');
            d.send(my, 'e1a', { tone: 'violet', r: 7, dur: 480 });
            await d.send(my, 'e1b', { tone: 'orange', r: 7, dur: 480 });
            d.set(['n2', 'n3'], 'active');
            d.send(my, 'e2a', { tone: 'violet', r: 7, dur: 480 });
            await d.send(my, 'e2b', { tone: 'orange', r: 7, dur: 480 });
            d.set('n4', 'good');
            await my.sleep(1000);
          }, 260);
        }
      }

      el.append(
        h('div', { class: 'row', style: { marginBottom: '10px' } },
          seg({ options: [{ value: 'old', label: '🔴 旧链路（卡 66.3%）' }, { value: 'new', label: '🟢 改造后（实测 86%）' }], value: 'new', onChange: (v) => { mode = v; draw(); } }),
          h('span', { class: 'grow' }),
          chip('数据平台 QA 团队生产实测口径', 'aqua')),
        svgBox,
        h('div', { style: { marginTop: '10px' } }, msg),
        h('div', { style: { marginTop: '12px' } }, bars(sc, { max: 100, items: [
          { label: 'AI 手工用例采纳率 · 改造前 Q1 基线', value: 66.3, display: '66.3%', note: '仅靠统一召回与主流程覆盖触顶', tone: 'gray' },
          { label: 'AI 手工用例采纳率 · 改造后实测', value: 86, display: '86.0%（+19.7pp）', note: '垂类隔离 + 理解前置 + 边界/异常/联动知识库', tone: 'good' },
          { label: 'AI 需求渗透率 · 改造前 Q1 基线', value: 30, display: '30.0%', note: '真实业务 PRD 提供率仅 24.9%', tone: 'gray' },
          { label: 'AI 需求渗透率 · 改造后实测', value: 85.13, display: '85.13%（+55.13pp）', note: '多模态识别红框图/群截图 + 嵌入工单流触发', tone: 'aqua' },
        ] })),
        h('div', { class: 'cg-mini-note', style: { marginTop: '8px' }, html: '<b>⚠️ 同步如实讲局限：</b>① 业务垂类知识需防陈旧腐化；② 复杂密集表格截图仍需人工抽检；③ 理解阶段拆偏会带偏整批用例；④ 初期缺陷少的新业务要先“养”一段时间数据。' }));
      draw();
    }

    return tabs(scope, [
      { label: '📈 试点台账跃迁：5 步工程动作拆解', render: projectLiftTab },
      { label: '🚀 生产实测：66.3% → 86% 破壁改造', render: prodBreakthroughTab },
    ]);
  }

  /* ============ 06 动手试试：全新接口，字段怎么造入参 ============ */
  function fieldLab(scope) {
    const F = [
      { k: 'project_id', kind: '引用型', fixed: true, doc: '项目 ID，必须是环境里真实存在的', val: '<span class="n">&lt;造数 CLI 刚建的项目 ID&gt;</span>' },
      { k: 'method', kind: '约束型', doc: '枚举：GET / POST / PUT / DELETE', val: '<span class="s">"POST"</span>', fab: '<span class="s">"PATCH"</span>', why: '常见的方法里挑了一个，这个接口其实不支持' },
      { k: 'timeout_sec', kind: '约束型', doc: '整数，1–600，单位秒', val: '<span class="n">600</span>', fabKey: 'timeout', fab: '<span class="n">30000</span>', why: '字段名和单位都是猜的：按毫秒填了' },
      { k: 'auth_type', kind: '约束型', doc: '枚举：NONE / BASIC / TOKEN', val: '<span class="s">"BASIC"</span>', fab: '<span class="s">"OAUTH2"</span>', why: '隔壁接口有这个枚举，就抄过来了', conflict: '需求文档写了 3 种，UI 原型画了 4 种', side: '<span class="s">"TOKEN"</span>' },
      { k: 'body_template', kind: '自由语义型', doc: 'JSON 模板，契约里给了一组合法 example', val: '<span class="s">"{\\"job\\": \\"${job_name}\\"}"</span>', fab: '<span class="s">"{\\"data\\": {\\"id\\": 1}}"</span>', why: '没有 example，写了一段「看着合理」的 JSON' },
    ];
    const KT = { 引用型: 'aqua', 约束型: 'blue', 自由语义型: 'violet' };
    const stt = { project_id: 'ok', method: 'ok', timeout_sec: 'ok', auth_type: 'tbd', body_template: 'ok' };
    let mode = 'free', run = null;
    const docEls = {};
    const out = h('pre', { class: 'codeblock cg-req' });
    const gates = h('div', { class: 'cg-gates' });
    const verdict = h('div', { class: 'cg-verdict' });

    function upd() {
      if (run) run.dispose();
      const sc = run = scope.child();
      const tbd = F.filter((f) => stt[f.k] === 'tbd'), conf = F.filter((f) => stt[f.k] === 'conflict');
      F.forEach((f) => {
        const s = stt[f.k];
        docEls[f.k].className = 'cg-fdoc' + (s === 'tbd' ? ' tbd' : s === 'conflict' ? ' conf' : '');
        docEls[f.k].textContent = s === 'tbd' ? '契约里这一栏还空着' : s === 'conflict' ? f.conflict : f.doc;
      });
      const lines = F.map((f) => {
        const s = stt[f.k], key = (k) => '  <span class="k">"' + k + '"</span>: ';
        if (s === 'ok') return key(f.k) + f.val + ',';
        if (mode === 'free') return s === 'tbd'
          ? '<span class="cg-fab">' + key(f.fabKey || f.k) + f.fab + ',</span>  <span class="c">← 编的：' + f.why + '</span>'
          : '<span class="cg-fab">' + key(f.k) + f.side + ',</span>  <span class="c">← 两边说法不一样，悄悄选了一边</span>';
        return s === 'tbd'
          ? '<span class="cg-ph">' + key(f.k) + '"&lt;CONTRACT_PLACEHOLDER:' + f.k + '&gt;",</span>  <span class="c">← 占位，等契约</span>'
          : '<span class="cg-ph">' + key(f.k) + '⛔</span>  <span class="c">← 不写，抛回需求评审</span>';
      });
      out.innerHTML = '<span class="c"># AI 为这个新接口写出的请求（示意接口，不是真实接口）</span>\nPOST /web_activity/create\n{\n' + lines.join('\n') + '\n}';

      let rows, cls, text;
      const names = (a) => a.map((f) => f.k).join('、');
      if (mode === 'free') {
        rows = [
          ['off', '契约门禁', '没有这道检查'],
          ['off', '设计门禁', '没有这道检查'],
          ['ok', '生成脚本', '照常生成' + (tbd.length ? '，里面有 ' + tbd.length + ' 个字段是编的' : '')],
          tbd.length ? ['bad', '试跑', '400 参数错误，这条脚本进返工'] : conf.length ? ['warn', '试跑', '跑通了。但验的可能是错的那一边'] : ['ok', '试跑', '通过'],
        ];
        if (tbd.length) { cls = 'bad'; text = '<b>AI 不会说「我不知道」。</b>字段没定，它就填一个看着合理的值。脚本生成得很顺利，一跑就 400。试点需求返工的 121 条脚本里，取值和传参类占了 <b>34 条</b>，就是这一类。'; }
        else if (conf.length) { cls = 'bad'; text = '<b>比 400 更糟：它跑通了。</b>需求文档和 UI 原型写得不一样，AI 悄悄选了一边。用例是绿的，但没人知道需求自己有矛盾。'; }
        else { cls = ''; text = '契约写清楚的时候，有没有门禁看不出差别。把左边某个字段切成「还没定」，再看一次。'; }
      } else {
        rows = [
          tbd.length || conf.length ? ['bad', '契约门禁（lint）', '红：' + names(tbd.concat(conf)) + ' 没写清 → 挂给研发，提测前补上'] : ['ok', '契约门禁（lint）', '通过：字段语义、枚举、约束、example 都齐'],
          conf.length ? ['warn', '设计门禁', '这条用例进 blocked_generation_tasks'] : tbd.length ? ['warn', '设计门禁', 'design_ready_waiting_for_code'] : ['ok', '设计门禁', 'execution_ready_passed'],
          tbd.length || conf.length ? ['off', '生成脚本', '不生成。禁止拿相邻接口猜请求'] : ['ok', '生成脚本', '生成'],
          conf.length ? ['warn', '之后', '评审澄清 → 重新生成这条用例'] : tbd.length ? ['warn', '之后', '代码合入 → 回填真实契约值（只许填值，不许改断言意图）→ 占位符清零才开跑'] : ['ok', '之后', '进入真实跑测，见「转自动化」页'],
        ];
        if (conf.length) { cls = 'warn'; text = '<b>需求自己矛盾，就不在这里硬写。</b>写进 <code>blocked_generation_tasks</code> 抛回评审澄清。试点里真遇到过：认证方式的枚举，在 UI 原型和需求文档里对不上。'; }
        else if (tbd.length) { cls = 'good'; text = '<b>占位符 = 一个带状态的 TODO。</b>用例照常设计、照常评审，但不会生成脚本去瞎跑。占位符只许占接口契约；验证点、业务动作和预期断言，现在就要写死。'; }
        else { cls = 'good'; text = '契约齐全，一路绿灯：<code>execution_ready_passed</code>，可以生成脚本进真实跑测。'; }
      }
      const ICON = { ok: '✅', bad: '⛔', warn: '⏸', off: '○' };
      gates.textContent = '';
      verdict.className = 'cg-verdict'; verdict.textContent = '……';
      (async () => {
        for (const g of rows) {
          gates.appendChild(h('div', { class: 'cg-gate pop g-' + g[0] }, h('i', null, ICON[g[0]]), h('b', null, g[1]), h('span', null, g[2])));
          await sc.sleep(260);
        }
        verdict.className = 'cg-verdict ' + cls; verdict.innerHTML = text;
      })();
    }
    const fieldRows = F.map((f) => {
      docEls[f.k] = h('div', { class: 'cg-fdoc' });
      const ctl = f.fixed ? chip('已有字段', 'gray', true) : seg({
        options: [{ value: 'ok', label: '写清了' }, { value: 'tbd', label: '还没定' }].concat(f.conflict ? [{ value: 'conflict', label: '需求矛盾' }] : []),
        value: stt[f.k], onChange: (v) => { stt[f.k] = v; upd(); },
      });
      return h('div', { class: 'cg-frow' }, h('div', { class: 'cg-fname' }, h('code', null, f.k), chip(f.kind, KT[f.kind], true)), docEls[f.k], ctl);
    });
    const st = stage({
      bar: [h('b', null, '做法'), seg({ options: [{ value: 'free', label: 'A · 没有门禁，让 AI 自己补全' }, { value: 'gate', label: 'B · 契约门禁 + 占位符（实际做法）' }], value: 'free', onChange: (v) => { mode = v; upd(); } })],
      body: h('div', { class: 'grid c2 cg-lab' },
        h('div', { class: 'col' }, h('div', { class: 'cg-tl' }, '接口契约里，每个字段写清楚了吗？（点开关切换）'), fieldRows),
        h('div', { class: 'col' }, out, gates)),
      foot: verdict,
    });
    upd();
    return st.el;
  }

  /* ============ 10 业界全景：国内外大厂与 GitHub 开源怎么拉高采纳率与准确率 ============ */
  function industryCaseGenAtlas(scope) {
    function renderScene(sc, box, it) {
      box.textContent = '';
      const d = diagram({ w: 920, h: it.layout === 'fork' ? 268 : 252 });
      const ids = [];
      if (it.layout === 'fork') {
        const P = [
          { x: 96, y: 118, w: 150, h: 60 },
          { x: 322, y: 118, w: 152, h: 62 },
          { x: 584, y: 58, w: 174, h: 54 },
          { x: 584, y: 178, w: 174, h: 54 },
          { x: 826, y: 118, w: 146, h: 62 },
        ];
        it.nodes.forEach((n, i) => { const id = 'n' + i; ids.push(id); d.node(id, Object.assign({}, P[i], n)); });
        d.edge('e0', 'n0', 'n1', { label: it.edges[0], labelDy: 16 });
        d.edge('e1a', 'n1', 'n2', { fromOff: -12, label: it.edges[1], labelDy: -14 });
        d.edge('e1b', 'n1', 'n3', { fromOff: 12, label: it.edges[2], labelDy: 15 });
        d.edge('e2a', 'n2', 'n4', { toOff: -12, label: it.edges[3], labelDy: -14 });
        d.edge('e2b', 'n3', 'n4', { toOff: 12, label: it.edges[4], labelDy: 15 });
        if (it.note) d.note('nt', { x: 460, y: 242, text: it.note, tone: it.noteTone || 'violet', temp: false });
        box.appendChild(d.svg);
        loop(sc, async () => {
          d.set(ids, '');
          if (it.badges) it.badges.forEach(([idx, txt, tone]) => d.badge('n' + idx, txt, tone));
          d.set('n0', 'active');
          await d.send(sc, 'e0', { tone: it.nodes[0].tone || 'blue', r: 7, dur: 500 });
          d.set('n1', 'hot');
          await sc.sleep(180);
          d.send(sc, 'e1a', { tone: it.nodes[2].tone || 'aqua', r: 7, dur: 500 });
          await d.send(sc, 'e1b', { tone: it.nodes[3].tone || 'orange', r: 7, dur: 500 });
          d.set('n1', '');
          d.set('n2', 'active'); d.set('n3', 'active');
          await sc.sleep(240);
          d.send(sc, 'e2a', { tone: 'good', r: 7, dur: 500 });
          await d.send(sc, 'e2b', { tone: 'violet', r: 7, dur: 500 });
          d.set('n4', 'good');
          await sc.sleep(1050);
        }, 250);
      } else {
        const P = [
          { x: 100, y: 98, w: 158, h: 64 },
          { x: 340, y: 98, w: 158, h: 64 },
          { x: 580, y: 98, w: 158, h: 64 },
          { x: 820, y: 98, w: 158, h: 64 },
        ];
        it.nodes.forEach((n, i) => { const id = 'n' + i; ids.push(id); d.node(id, Object.assign({}, P[i], n)); });
        d.edge('e0', 'n0', 'n1', { label: it.edges[0], labelDy: 16 });
        d.edge('e1', 'n1', 'n2', { label: it.edges[1], labelDy: 16 });
        d.edge('e2', 'n2', 'n3', { label: it.edges[2], labelDy: 16 });
        if (it.loopBack) {
          d.edge('efb', 'n3', 'n' + (it.loopTo || 0), { from: 'b', to: 'b', bend: 62, dashed: true, tone: it.loopTone || 'green', label: it.loopBack, labelDy: 14 });
        } else if (it.note) {
          d.note('nt', { x: 460, y: 204, text: it.note, tone: it.noteTone || 'violet', temp: false });
        }
        box.appendChild(d.svg);
        loop(sc, async () => {
          d.set(ids, '');
          if (it.badges) it.badges.forEach(([idx, txt, tone]) => d.badge('n' + idx, txt, tone));
          for (let i = 0; i < 3; i++) {
            d.set('n' + i, 'active');
            await d.send(sc, 'e' + i, { tone: it.nodes[i].tone || 'blue', r: 7, dur: 500 });
          }
          d.set('n3', 'good');
          await sc.sleep(480);
          if (it.loopBack) {
            await d.send(sc, 'efb', { tone: it.loopTone || 'green', r: 7, dur: 740 });
            d.set('n' + (it.loopTo || 0), 'good');
          }
          await sc.sleep(880);
        }, 250);
      }
    }

    const CAMPS = {
      ind: {
        label: '🏭 国内外大厂实战（采纳率跃迁）',
        items: [
          {
            name: '短视频大厂 · 四阶进化', sub: '累计生成 120 万+ 条 · 单测 3% → 80%', layout: 'flow4',
            nodes: [
              { label: '① Prompt 探索', sub: '直出用例不稳定 · 8%', icon: '💬', tone: 'gray' },
              { label: '② Multi-Agent 协作', sub: '解析/拆点/写用例/校验', icon: '🤝', tone: 'blue' },
              { label: '③ 知识工程 RAG', sub: '3 组精选业务 Few-Shot', icon: '📚', tone: 'violet' },
              { label: '④ 自检测 & 自进化', sub: '生成/采纳跃升 60%+', icon: '🚀', tone: 'good' },
            ],
            edges: ['角色分工', '对齐业务', '反馈闭环'],
            loopBack: '吸收用户删改与线上反馈，单测链路同步从 3% 拉到 80%', loopTo: 1, loopTone: 'green',
            badges: [[0, '起点 8%', 'warn'], [3, '60%+ 采纳', 'good']],
            kpis: [
              ['功能用例跃迁', '8% → 60%+', '四阶架构演进，累计生产 120 万+ 条', 'good'],
              ['单元测试采纳', '3% → 80%', '同套方法论延伸至单测生成链路', 'aqua'],
              ['Few-Shot 黄金数', '3 个样例最优', '实证超过 3 个高质量业务样例后边际递减', 'violet'],
            ],
            why: '裸 Prompt 起步仅 8%；拆 Multi-Agent 控质量、精挑 3 个业务范例对齐风格、靠修改反馈自进化，才跨越组织级实用线。',
            link: '与本页「多角色分工 + 10 组正反例校准 + 改动打标回流」完全同构。',
          },
          {
            name: '潮流电商 · 分点输入 + 业务 RAG', sub: '公开 AIGC 测试实践 · 省时 ~40%', layout: 'flow4',
            nodes: [
              { label: '整篇巨型 PRD 盲丢', sub: '上下文过载 · 仅 52%', icon: '📄', tone: 'gray' },
              { label: '功能点分点输入', sub: '强制深挖边界与异常', icon: '✂️', tone: 'blue' },
              { label: '业务域存量用例 RAG', sub: '复用历史怎么测的风格', icon: '🗂️', tone: 'aqua' },
              { label: '指令式交互精修', sub: '拓展/合并点 · 飙至 94%', icon: '✅', tone: 'good' },
            ],
            edges: ['拆小粒度', '挂载业务库', '人机追问'],
            loopBack: '需求示例1: 72%→85%；需求示例2: 52%(12/23) → 94%(16/17)', loopTo: 1, loopTone: 'aqua',
            badges: [[0, '52% 基线', 'warn'], [3, '94% 实测', 'good']],
            kpis: [
              ['实测需求跃迁', '52% → 94%', '从 12/23 跳到 16/17（另例 72% → 85%）', 'good'],
              ['核心提质杠杆', '分点 + 历史 RAG', '同时减掉噪声候选（23 条→17 条高纯）', 'aqua'],
              ['平均编写提效', '省时 ~40%', '高频场景响应压在 1 分钟以内', 'blue'],
            ],
            why: '把整篇巨型文档一口气塞给模型必然顾此失彼；改成「按功能点分批输入 + 历史基线 RAG + 指令微调」，有效条数反升、废条大减。',
            link: '印证本页「拆小会话（每次 ~10 条）+ 测试点先行」为何能大幅止幻觉。',
          },
          {
            name: '企业服务 B 端 & 立体产品建模', sub: '采购/财务审批流 · 立体网状知识', layout: 'fork',
            nodes: [
              { label: '多源输入清洗', sub: 'PRD + SDD\nFigma 设计稿', icon: '📥', tone: 'blue' },
              { label: '立体产品建模', sub: '概览+实体+契约横切层', icon: '🕸️', tone: 'violet' },
              { label: '复杂 B 端审批流', sub: '5 大需求 67%–89%', icon: '🏢', tone: 'aqua' },
              { label: '中小 Feature 实测', sub: '分层建模 90%+ 采纳', icon: '⚡', tone: 'good' },
              { label: '高采纳高召回', sub: '采纳 87.8%\n召回 87.5%', icon: '🏆', tone: 'good' },
            ],
            edges: ['导航优先检索', '双周复盘', 'Skills 沉淀', '节点>70%相似', '低缺失率'],
            badges: [[1, '导航>切片', 'violet'], [4, '87.8% / 87.5%', 'good']],
            note: '2.4 万需求大盘实证：仅靠纯 PRD 贡献上限均值仅 ~60%；补齐 SDD/设计稿/立体建模后突破 87%–90%',
            kpis: [
              ['复杂 B 端大盘', '87.77% / 87.48%', '节点级采纳率 87.77%、召回率 87.48%（占比 69.84%）', 'good'],
              ['同模型四阶上下文', '39.1% → 86%', '同业务同模型：39.1%→55%→80%→86%，全靠上下文供给', 'violet'],
              ['建模方式对比', '立体 > 平铺 > 切片', '概览+实体+横切契约，中小需求采纳与执行率 90%+', 'aqua'],
            ],
            why: '扁平向量切片容易丢跨模块关系；把产品建成「概览+实体+核心链路横切」立体图谱并导航优先检索，配合输入去噪（删变更日志/会议纪要），直接突破纯 PRD 60% 天花板。',
            link: '指导本页把 LLM-Wiki / CodeGraph 进一步升级为分层实体与链路契约模型。',
          },
          {
            name: '大型电商 · 规范化 + 动态断言', sub: 'C/B 端分化 · 断言 70% → 87.53%', layout: 'fork',
            nodes: [
              { label: '规范化 PRD + SDD', sub: '模板强约束去歧义', icon: '📐', tone: 'blue' },
              { label: '三层业务 RAG', sub: '业务域→模块→历史坑', icon: '🗂️', tone: 'aqua' },
              { label: 'C 端规则透明', sub: '导购/详情 · 采纳 85%+', icon: '🛍️', tone: 'good' },
              { label: 'B 端隐含规则多', sub: '未建库前采纳 <40%', icon: '🧩', tone: 'warn' },
              { label: '动态断言校验', sub: '断言采纳 70%→87.5%', icon: '🎯', tone: 'violet' },
            ],
            edges: ['结构化召回', '上下文全', '规则缺位', '高采纳', '补齐校验'],
            badges: [[2, '85%+ 采纳', 'good'], [4, '断言 87.53%', 'violet']],
            note: '同一模型 C 端 85%+、B 端 <40% —— 先解决上下文可得性，再用动态校验消灭「有步骤无断言」',
            kpis: [
              ['C 端业务采纳', '85%+', '规则透明 + 历史基线用例入库后跃迁', 'good'],
              ['断言采纳跃升', '70% → 87.53%', '动态校验补齐「有步骤、无有效断言」空白', 'violet'],
              ['增量行覆盖', '85%+ (均 88%)', '核心链路结合 AI 单测与覆盖率卡点', 'aqua'],
            ],
            why: '同一模型换业务采纳率腰斩证明上下文是第一瓶颈；而单靠生成步骤不够，必须专门攻坚断言准确率才具备真抓 Bug 能力。',
            link: '对应本页「预期只认验收点与契约 + 禁止存在性空断言」铁律。',
          },
          {
            name: 'Meta · TestGen-LLM & ACH', sub: 'arXiv:2402.09171 · arXiv:2501.12862', layout: 'flow4',
            nodes: [
              { label: '大量采样候选', sub: '单次良品率仅 4%–5%', icon: '🎲', tone: 'blue' },
              { label: '三级机器闸门', sub: '构75%→稳57%\n增覆 25%', icon: '🛡️', tone: 'violet' },
              { label: '风险变异体闸门', sub: 'ACH 定向杀伤隐私故障', icon: '🧬', tone: 'orange' },
              { label: '精推工程师审', sub: '高纯候选\n73% 接受', icon: '✅', tone: 'good' },
            ],
            edges: ['筛掉 95%', '换目标尺', '精推人审'],
            loopBack: '决定成败的不是生成端，而是裁决闸门链', loopTo: 1, loopTone: 'aqua',
            badges: [[0, '4%–5% 良品', 'warn'], [3, '73% 接受', 'good']],
            kpis: [
              ['机器过滤链', '75%→57%→25%', '构建→连跑5次稳过→增量覆盖，先筛再给人', 'violet'],
              ['目标尺切换', '2.4% → 15%', 'ACH 从覆盖驱动切变异驱动，故障杀伤翻 6 倍', 'orange'],
              ['工程师接受率', '73%', 'Instagram / Facebook / WhatsApp 生产合入实测', 'good'],
            ],
            why: '裸生成绝大多数不合格（arXiv:2305.04207 实证单测 85.5% 死在断言错）。Meta 73% 接受率靠的是把 95% 垃圾拦在人眼之前。',
            link: '直接启发本页的「脚本校验 + Review Agent + 契约门禁」前置漏斗。',
          },
          {
            name: 'EARS 需求工程 + 多角色对抗', sub: '头部大厂实践 · 算子化方法学', layout: 'fork',
            nodes: [
              { label: '模糊自然语言', sub: '口语 PRD 歧义多', icon: '💬', tone: 'gray' },
              { label: 'EARS 规整 + 分工', sub: 'WHEN/IF → SHALL', icon: '📐', tone: 'blue' },
              { label: 'LLM 语义角色', sub: '抽约束/多视角挑刺', icon: '🧠', tone: 'aqua' },
              { label: '确定性算法算子', sub: 't-way 组合 / 覆盖差', icon: '🧮', tone: 'orange' },
              { label: 'T-Rex 进化闭环', sub: '审改与失败反哺库', icon: '🔁', tone: 'good' },
            ],
            edges: ['源头去歧义', '语义推理', '数学计算', '去盲区', '可算可审'],
            badges: [[3, '2-way↔3-way', 'orange'], [4, '数据飞轮', 'good']],
            note: '语义归模型、组合数学归确定性算法；普通模块 2-way 控成本，高危资损模块升 3-way',
            kpis: [
              ['源头左移', 'EARS 结构化', '把口语需求改写成可判定行为，先审测试点再展开', 'blue'],
              ['多角色对抗', '破 Happy Path', '拆开产品/开发/测试视角互相挑刺，拉高异常召回', 'violet'],
              ['方法算子化', '可审计覆盖', '消灭「Prompt 空喊边界值却无法验证」的玄学', 'good'],
            ],
            why: '单模型既写又审容易盲区共振，且不擅长组合数学；把方法做成确定性算子 + 独立角色审校，覆盖度才真正可控。',
            link: '升级本页第 04 节「等价类/状态机/两两组合」向工具算子化演进。',
          },
        ],
      },
      oss: {
        label: '🧪 GitHub 开源框架与学术消融实证',
        items: [
          {
            name: 'CoverUp · 覆盖率闭环反馈', sub: 'TSE 2025 · GitHub: plasma-umass/coverup', layout: 'flow4',
            nodes: [
              { label: '分析未覆盖行/分支', sub: '精确切出缺口代码段', icon: '🔍', tone: 'blue' },
              { label: 'LLM 定向生成单测', sub: '只攻具体未覆分支', icon: '🤖', tone: 'violet' },
              { label: '真实执行 + 覆率检测', sub: '跑 pytest-cov 拿报错', icon: '⚙️', tone: 'orange' },
              { label: '多轮对话修复', sub: '行覆 62%→81%\n分支 35%→53%', icon: '✅', tone: 'good' },
            ],
            edges: ['喂精确缺口', '实跑验真', '反馈报错'],
            loopBack: '消融实验：去掉覆盖率执行反馈循环，有效覆盖增量直接腰斩一半！', loopTo: 1, loopTone: 'green',
            badges: [[3, '行覆 62%→81%', 'good']],
            kpis: [
              ['行覆盖中位数', '62% → 81%', '较基线相对提升 ~30%（行+分支 55% → 78%）', 'good'],
              ['分支覆盖中位数', '35% → 53%', '深层条件分支覆盖相对提升 ~51%', 'aqua'],
              ['消融实验铁证', '反馈占 ~50% 贡献', '去掉迭代执行反馈后，增量覆盖直接掉一半', 'orange'],
            ],
            why: '单次盲生成几乎打不穿深层条件分支；把真实覆盖率报告和执行报错回喂给模型做多轮闭环，是最硬核的提准杠杆。',
            link: '对应本页后续「转自动化 → 执行失败报错回流自修」闭环。',
          },
          {
            name: 'HITS · 方法切片分治', sub: 'ASE 2024 · GitHub: ZJU-ACES-ISE/ChatUniTest', layout: 'flow4',
            nodes: [
              { label: '复杂长方法源码', sub: '整段喂模型易漏深分支', icon: '📜', tone: 'gray' },
              { label: '程序分析方法切片', sub: '拆成独立可测逻辑片', icon: '🔪', tone: 'blue' },
              { label: '逐片生成 + 修复', sub: '上下文聚焦不迷失', icon: '🧪', tone: 'violet' },
              { label: '合并高覆单测集', sub: '通过率 87.7% · 行覆 58%', icon: '🏆', tone: 'good' },
            ],
            edges: ['静态切片', '聚焦生成', '聚合去重'],
            loopBack: '消融实验：去掉方法切片改喂全方法，通过率与分支覆盖双双暴跌', loopTo: 1, loopTone: 'orange',
            badges: [[1, '切片减噪', 'blue'], [3, '通过率 87.7%', 'good']],
            kpis: [
              ['执行通过率', '87.7%', '在复杂高分支 Java 方法上的平均执行通过率', 'good'],
              ['复杂方法行覆盖', '58.1%', '领先整方法 Prompt 与传统 EvoSuite 10–20pp', 'aqua'],
              ['消融核心结论', '切片防注意力摊薄', '高通过率若路径重复无用，切片才能打穿新分支', 'violet'],
            ],
            why: '长方法/长需求一口气塞给 LLM，注意力一定被主干吸走；先做结构化切片分治，再逐片攻克，准确率和覆盖率同步飙升。',
            link: '与本页「先拆 feature_id/测试点 + 拆小会话逐批生成」原理完全一致。',
          },
          {
            name: 'SymPrompt & ChatUniTest', sub: 'ASE 2024 · FSE 2024 · 路径引导 + 焦点修复', layout: 'fork',
            nodes: [
              { label: 'AST / Tree-Sitter', sub: '静态解析代码结构', icon: '🌳', tone: 'blue' },
              { label: '双路增强框架', sub: '路径约束 + 焦点上下文', icon: '⚡', tone: 'violet' },
              { label: 'SymPrompt 路径分步', sub: '按执行路径逐条引导', icon: '🛤️', tone: 'aqua' },
              { label: 'ChatUniTest 三段闭环', sub: '生成 → 验证 → 报错修复', icon: '🔁', tone: 'orange' },
              { label: '免微调覆盖翻倍', sub: '正确用例 ×5 · 覆率 2×', icon: '✅', tone: 'good' },
            ],
            edges: ['结构化抽取', '路径提示', '焦点压缩', '提召回', '修编译错'],
            badges: [[2, '正确数 ×5', 'aqua'], [4, '免微调 2×', 'good']],
            note: '无需昂贵模型微调：静态程序分析（AST/控制流路径）+ 执行报错闭环，即可让同模型单测覆盖翻倍',
            kpis: [
              ['SymPrompt 实证', '正确用例 ×5', '覆盖率相对提升 26%（CodeGen2）至 2×（GPT-4）', 'good'],
              ['ChatUniTest 机制', '生成-验证-修复', '自适应焦点上下文压缩 + JVM 报错自动修复', 'aqua'],
              ['2026 复现警示', '防过度重包装', '新强模型配清晰粒度可反超老重套壳，框架要轻准', 'warn'],
            ],
            why: '把静态分析提取的控制流路径与依赖上下文喂给 LLM，比反复改自然语言 Prompt 稳定得多；同时框架要保持轻量，避免绑死旧模型弱点。',
            link: '对应本页把 CodeGraph 静态调用链与 OpenAPI Schema 当作硬输入。',
          },
          {
            name: 'TestSprite & Qodo Cover-Agent', sub: 'MCP 端到端闭环 · 开源闸门复刻', layout: 'flow4',
            nodes: [
              { label: '需求 + 代码仓 MCP', sub: '自动解析 PRD 与接口', icon: '🔌', tone: 'blue' },
              { label: '端到端用例生成', sub: '覆盖 UI + 后端 API', icon: '📝', tone: 'violet' },
              { label: '沙箱实跑 + 闸门筛', sub: '编译→稳过→覆率增量', icon: '🛡️', tone: 'orange' },
              { label: '自愈回流收敛', sub: '需求通过率 42% → 94%', icon: '🚀', tone: 'good' },
            ],
            edges: ['MCP 读上下文', '进沙箱实跑', '失败自愈'],
            loopBack: 'Qodo Cover-Agent 开源复刻 Meta 闸门：无覆盖增量直接丢弃不扰人', loopTo: 1, loopTone: 'aqua',
            badges: [[0, '首跑 42%', 'warn'], [3, '收敛 94%', 'good']],
            kpis: [
              ['TestSprite 端到端', '42% → 93%–94%', 'AI 生成代码首跑需求通过率 42%，经闭环自愈达 94%', 'good'],
              ['Bug 检出准确率', '94%', '内部端到端基准套件实测（高于纯 Coding Agent ~86%）', 'aqua'],
              ['Qodo 开源范式', '增量闸门卡死', '自动调 pytest/JaCoCo，只保留真正增覆盖的用例', 'violet'],
            ],
            why: '未来趋势不是「生成完文本就结束」，而是通过 MCP 打通需求、沙箱执行、失败自愈和覆盖率门禁，让机器自己跑通最后一公里。',
            link: '对应本站点整条「用例生成 → 造数 CLI → 转自动化 → 执行与失败回流」全链路！',
          },
        ],
      },
    };

    let camp = 'ind', cur = 0, animSc = null;
    const subPickBox = h('div');
    const svgBox = h('div', { class: 'cg-svg-box' });
    const kpiBox = h('div', { class: 'grid c3' });
    const noteBox = h('div', { class: 'grid c2' });

    function rebuildSubPick() {
      subPickBox.textContent = '';
      const items = CAMPS[camp].items;
      subPickBox.appendChild(seg({
        options: items.map((it, i) => ({ value: i, label: it.name.split(' · ')[0] })),
        value: cur,
        onChange: (i) => { cur = i; draw(); },
      }));
    }

    function draw() {
      if (animSc) animSc.dispose();
      const sc = animSc = scope.child();
      const it = CAMPS[camp].items[cur];
      renderScene(sc, svgBox, it);
      kpiBox.textContent = '';
      it.kpis.forEach(([l, v, n, tone]) => {
        kpiBox.appendChild(h('div', { class: 'cg-kpi tone-' + tone },
          h('div', { class: 'cg-kpi-v' }, v),
          h('div', { class: 'cg-kpi-l' }, l),
          h('div', { class: 'cg-kpi-n' }, n)));
      });
      noteBox.textContent = '';
      noteBox.append(
        h('div', { class: 'cg-mini-note on' }, h('b', null, '💡 为什么能提上去：'), it.why),
        h('div', { class: 'cg-mini-note' }, h('b', null, '🔗 与本项目对照：'), it.link));
    }

    const campSeg = seg({
      options: [{ value: 'ind', label: CAMPS.ind.label }, { value: 'oss', label: CAMPS.oss.label }],
      value: 'ind',
      onChange: (v) => { camp = v; cur = 0; rebuildSubPick(); draw(); },
    });
    const st = stage({
      bar: [campSeg, h('span', { class: 'grow' }), chip('2024–2026 公开实战与论文实证', 'gray')],
      body: h('div', { class: 'col' }, subPickBox, svgBox, kpiBox, noteBox),
      foot: h('div', { class: 'col' },
        h('div', { class: 'cg-tl' }, '一张图看懂：国内外大厂与开源项目「改了什么 → 从多少提到多少」实测涨幅榜'),
        bars(scope, { max: 100, items: [
          { label: '潮流电商 · 分点输入 + 历史用例 RAG', value: 94, display: '52% → 94%（+42pp）', note: '另需求 72%→85%，省时 ~40%', tone: 'good' },
          { label: 'TestSprite · MCP 端到端执行自愈闭环', value: 94, display: '42% → 94%（+52pp）', note: '需求端到端通过率', tone: 'good' },
          { label: '立体产品建模（概览+实体+横切契约）', value: 90, display: '90%+ 采纳与执行率', note: '中小 Feature · 优于扁平切片', tone: 'aqua' },
          { label: '复杂 B 端企业服务 · 多文档 + 知识库 + 双周复盘', value: 87.8, display: '87.77% 采纳 / 87.48% 召回', note: 'AI 用例集占比 69.84%', tone: 'aqua' },
          { label: '电商云 · 动态断言校验链路升级', value: 87.53, display: '70% → 87.53%（+17.5pp）', note: '主治「有步骤无有效断言」', tone: 'blue' },
          { label: '数据中台 · 同模型四阶上下文供给 / 破 60% 改造', value: 86, display: '39.1%→86%（团队 66.3%→86%）', note: '渗透率同步 30%→85.13%', tone: 'violet' },
          { label: 'CoverUp (TSE 2025) · 覆盖率闭环反馈', value: 81, display: '行覆 62%→81% · 分支 35%→53%', note: '消融证明反馈占一半涨幅', tone: 'blue' },
          { label: 'Meta TestGen-LLM · 三级机器闸门筛 95%', value: 73, display: '4–5% 良品 → 73% 接受', note: 'ACH 变异杀伤 2.4%→15%', tone: 'orange' },
          { label: '短视频大厂 · 四阶进化（Prompt→Agent→RAG→自进化）', value: 60, display: '8% → 60%+（单测 3%→80%）', note: '累计生成 120 万+ 条', tone: 'violet' },
        ] })),
    });
    rebuildSubPick();
    draw();
    return st.el;
  }

  /* ============ 14 面试教练：被问「采纳率从多少提到多少」怎么答 ============ */
  function caseGenInterviewCoach(scope) {
    function answerTab(el) {
      el.append(
        h('div', { class: 'grid c3' },
          [
            {
              icon: '①', tone: 'aqua', title: '先给真实数字与分子分母',
              html: '试点需求 <code>230 条</code>评审台账：直接保留 <b>118 条（51.3%）</b>、轻改修订 <b>61 条（26.5%）</b>，合计可用采纳 <b>77.8%（179/230）</b>；资深测试仅补 15 条，<b>测试计划贡献率 92.3%（179/194）、漏项率 7.7%</b>。另 OpenAPI 直生线累计新增 <b>92 条</b>。',
            },
            {
              icon: '②', tone: 'violet', title: '再讲做了哪 5 件事拉上去',
              html: '裸模型盲跑普遍卡 30–40%，我们靠 5 件事收敛：① <b>拆小会话+编号契约</b>止幻觉；② <b>Wiki+CodeGraph+查库真参</b>补上下文；③ <b>测试点先行+8 维矩阵</b>压漏项到 7.7%；④ <b>脚本校验+独立 Review+契约占位符</b>清零格式错和盲猜 400；⑤ <b>改因打标+门禁前拦 26 条纯废用例</b>（实账可把有效率从 77.8% 推到 <b>87.7%</b>）。',
            },
            {
              icon: '③', tone: 'good', title: '最后拔高到团队大盘与业界共识',
              html: '结合数据平台生产演进（<b>采纳率 66.3%→86%、渗透率 30%→85.13%</b>）与大厂实践（同模型上下文 <b>39.1%→86%</b>、潮流电商 <b>52%→94%</b>、短视频 <b>8%→60%+</b>、Meta 三级闸门 <b>73%</b>）：点透「<b>纯 PRD 上限 ~60%，拉高采纳率靠的是上下文垂类隔离 + 理解前置 + 机器闸门 + 缺陷回流，而不是盲目换模型</b>」。',
            },
          ].map((c) => h('div', { class: 'card col', style: { borderTop: '3px solid var(--c-' + (c.tone === 'good' ? 'green' : c.tone) + ')' } },
            h('div', { class: 'row' }, chip('第 ' + c.icon + ' 步', c.tone), h('b', null, c.title)),
            h('p', { class: 'small', style: { color: 'var(--text-2)', margin: 0 }, html: c.html })))));
    }

    function leverSummaryTab(el) {
      el.append(cards([
        { icon: '🗂️', title: '杠杆 1 · 上下文供给 > 换模型', tone: 'blue', html: '2.4 万需求实证纯 PRD 信息上限均值仅 <b>60%</b>；同模型靠上下文治理可实现 <b>39.1%→86%</b>。核心是垂类物理隔离（防串味）+ 立体产品建模（概览/实体/横切契约）+ 多模态识图。' },
        { icon: '🧭', title: '杠杆 2 · 拆开「测什么」和「怎么测」', tone: 'aqua', html: '不要一口气把巨型 PRD 丢给模型吐 200 条。先做<b>需求理解前置 / 分点输入 / 测试点先行</b>让 QA 2 分钟定方向再展开，潮流电商实测从 <b>52% → 94%</b>。' },
        { icon: '🛡️', title: '杠杆 3 · 给文本用例造一台「编译器」', tone: 'violet', html: 'Meta TestGen-LLM 机器先筛 95% 才换来 73% 接受率。把格式、实体存在、空断言、重复用例全在机器侧拦完，把人审负荷压减一半。' },
        { icon: '🔁', title: '杠杆 4 · 历史缺陷与执行反馈双闭环', tone: 'good', html: 'CoverUp 消融证明执行反馈占一半覆盖涨幅；线上/历史缺陷按「触发条件+影响面+复现路径」抽成边界库，才是突破 60% 主流程天花板的胜负手。' },
      ]));
    }

    function flipTab(el) {
      const PITS = [
        { bad: '「我们换了最新旗舰模型 + 调优 Prompt，用例采纳率就从 40% 飙到了 85%」', ok: '面试官一问消融就穿帮：<b>纯 PRD 信息上限仅 ~60%</b>，换模型边际收益很低。真正拉动跃迁的是<b>业务垂类知识隔离、多模态识图、测试点先行、历史缺陷边界库和机器前置闸门</b>。' },
        { bad: '「我们的用例采纳率有 95%，基本不用人写了」', ok: '先报<b>分子分母和口径</b>：区分「不改直用（51.3%）、留+轻改（77.8%）、测试计划贡献（92.3%）」；95%–100% 往往是把大幅重写算采纳或评审橡皮图章，真正北极星要看<b>有效缺陷检出率</b>。' },
        { bad: '「全新接口我们让 AI 去参考线上流量或隔壁相似接口来造入参」', ok: '严禁！全新接口零线上流量，参考隔壁接口会直接编造非法字段（400 返工）。正解是<b>把入参来源换成 OpenAPI 契约 + 缺失字段打 <code>CONTRACT_PLACEHOLDER</code> 停在设计门禁</b>，代码合入后再回填清零。' },
        { bad: '「把公司所有历史文档、会议纪要全灌进一个大向量库做 RAG 就行」', ok: '大杂烩 RAG 是跨业务串味和幻觉的头号元凶！必须<b>输入先去噪</b>（删变更日志/会议纪要/未来规划），知识按<b>业务垂类物理隔离</b>，优先用「概览+实体+横切契约」导航式检索。' },
      ];
      const grid = h('div', { class: 'grid c2' });
      PITS.forEach((p, idx) => {
        let flipped = false;
        const body = h('div', { class: 'small', style: { color: 'var(--text-2)' } });
        const tag = h('span');
        const c = h('button', { type: 'button', class: 'card cg-flip bad', onclick: () => { flipped = !flipped; paint(); } },
          h('div', { class: 'row' }, tag, h('span', { class: 'grow' }), h('span', { class: 'small muted' }, '点卡片翻面 ↻')),
          body);
        function paint() {
          c.classList.toggle('bad', !flipped);
          c.classList.toggle('good', flipped);
          tag.textContent = '';
          tag.appendChild(chip(flipped ? '✅ 高分答法 #' + (idx + 1) : '❌ 别这么说 #' + (idx + 1), flipped ? 'good' : 'bad'));
          body.innerHTML = flipped ? p.ok : '<b>' + p.bad + '</b>';
        }
        paint();
        grid.appendChild(c);
      });
      el.append(h('p', { class: 'small muted', style: { marginBottom: '10px' } }, '点下面四张高频追问红牌，翻面看资深面试官最认可的硬核答法：'), grid);
    }

    return tabs(scope, [
      { label: '🎤 「从多少提到多少」三步答法', render: answerTab },
      { label: '🧭 追问「业界核心杠杆」', render: leverSummaryTab },
      { label: '🕳️ 四个必避话术坑（点翻牌）', render: flipTab },
    ]);
  }

  /* ============ 11 指标体系与突破「55% 采纳率撞墙」实验室 ============ */
  function caseGenMetricsLab(scope) {
    /* Tab 1: 四层指标体系 + 三个采纳率分母辨析 */
    function metricsHierarchyTab(el) {
      let genN = 100, keepDirect = 42, lightEdit = 24, rewriteN = 14, delN = 20, humanAdd = 12;
      const mBox = h('div', { class: 'grid c4' });
      const warnBox = h('div', { class: 'cg-verdict' });

      function paint() {
        const remain = Math.max(0, genN - keepDirect - lightEdit - rewriteN);
        delN = remain;
        const planTotal = keepDirect + lightEdit + rewriteN + humanAdd;
        const strictAdopt = genN ? (keepDirect / genN) * 100 : 0;
        const usableAdopt = genN ? ((keepDirect + lightEdit) / genN) * 100 : 0;
        const inflatedAdopt = genN ? ((keepDirect + lightEdit + rewriteN) / genN) * 100 : 0;
        const contribRate = planTotal ? ((keepDirect + lightEdit) / planTotal) * 100 : 0;
        const rewriteRatio = (keepDirect + lightEdit + rewriteN) ? (rewriteN / (keepDirect + lightEdit + rewriteN)) * 100 : 0;

        mBox.textContent = '';
        [
          ['直接采纳候选率', strictAdopt.toFixed(1) + '%', keepDirect + ' / ' + genN + '（分母：AI 总生成）', strictAdopt >= 55 ? 'good' : 'blue'],
          ['可用采纳率（留+轻改）', usableAdopt.toFixed(1) + '%', (keepDirect + lightEdit) + ' / ' + genN + '（剔除大幅重写）', usableAdopt >= 70 ? 'good' : usableAdopt >= 55 ? 'warn' : 'bad'],
          ['注水采纳率（含重写）', inflatedAdopt.toFixed(1) + '%', (keepDirect + lightEdit + rewriteN) + ' / ' + genN + '（把重写算采纳）', rewriteRatio > 15 ? 'bad' : 'gray'],
          ['测试计划贡献率', contribRate.toFixed(1) + '%', (keepDirect + lightEdit) + ' / ' + planTotal + '（分母：含人补 ' + humanAdd + ' 条）', 'violet'],
        ].forEach(([l, v, n, tone]) => {
          mBox.appendChild(h('div', { class: 'metric tone-' + tone }, h('div', { class: 'mv' }, v), h('div', { class: 'ml' }, l), h('div', { class: 'mn' }, n)));
        });

        const fakeHigh = inflatedAdopt >= 92 && rewriteRatio > 15;
        warnBox.className = 'cg-verdict ' + (fakeHigh || rewriteRatio > 20 ? 'bad' : usableAdopt >= 70 ? 'good' : 'warn');
        warnBox.innerHTML = rewriteRatio > 20
          ? '<b>⚠️ 抓到口径注水！</b>如果把 <b>' + rewriteN + ' 条大幅重写</b>也算进采纳，数字立刻虚高到 <b>' + inflatedAdopt.toFixed(1) + '%</b>，其实真正省人力的只有 <b>' + usableAdopt.toFixed(1) + '%</b>。记住铁律：<b>分母不同禁止混算，重写绝不计入直接采纳；采纳率逼近 100% 往往不是模型完美，而是橡皮图章式评审！</b>'
          : '<b>三条度量纪律：</b>① 任何百分比必须带分子分母（不同层的指标禁止相乘）；② 代理指标不升格——「采纳率」不等于「省了多少人日」；③ <b>北极星指标</b>应锚定在「进入资产库并在后续真正拦截过至少 1 次真实缺陷的用例数」（Google 大规模 CI 公开数据：历史用例中真正抓到过 Bug 的仅占 <b>1.23%</b>，盲目多生成只会把噪声放大）。';
      }

      let keepSl, lightSl, rewSl;
      keepSl = slider({ label: '直接保留（不改）', min: 10, max: 75, step: 1, value: keepDirect, fmt: (v) => v + ' 条', onInput: (v) => { keepDirect = Math.min(v, genN - lightEdit - rewriteN); keepSl.set(keepDirect); paint(); } });
      lightSl = slider({ label: '轻改采纳（改参数/措辞）', min: 0, max: 45, step: 1, value: lightEdit, fmt: (v) => v + ' 条', onInput: (v) => { lightEdit = Math.min(v, genN - keepDirect - rewriteN); lightSl.set(lightEdit); paint(); } });
      rewSl = slider({ label: '大幅重写（实际等于人写）', min: 0, max: 35, step: 1, value: rewriteN, fmt: (v) => v + ' 条', onInput: (v) => { rewriteN = Math.min(v, genN - keepDirect - lightEdit); rewSl.set(rewriteN); paint(); } });
      el.append(
        h('p', { class: 'small', style: { color: 'var(--text-2)', marginBottom: '10px' }, html: '拖下面 4 个滑块模拟一批 100 条 AI 生成用例的评审结果（演示数据），亲眼看<b>同一批数据在不同分母和口径下能算出四个差距悬殊的「采纳率」</b>：' }),
        h('div', { class: 'grid c2 cg-sl', style: { marginBottom: '12px' } },
          keepSl, lightSl, rewSl,
          slider({ label: '资深测试人工补漏', min: 0, max: 40, step: 1, value: humanAdd, fmt: (v) => '+' + v + ' 条', onInput: (v) => { humanAdd = v; paint(); } })),
        mBox,
        h('div', { style: { marginTop: '10px' } }, warnBox),
        h('h4', { style: { margin: '18px 0 8px' } }, '完整四层指标架构 + 反刷分清单'),
        h('div', { class: 'cg-scroll' }, table(['指标层', '回答什么问题', '核心指标（附分母）', '常见作弊 / 失真方式'], [
          ['<b>① 产出基础质量</b>', '能不能看、能不能执行', '结构合规率、可执行通过率、重复率、幻觉用例率（分母：全部生成候选）', '放宽格式校验；把「页面正常显示」类空断言算合格'],
          ['<b>② 覆盖与增量价值</b>', '有没有测全、有没有增价值', '需求功能点覆盖率、分支/增量代码覆盖率、t-way 档位达成率、风险变异体杀伤增量（分母：目标风险/存量集）', '用存在性断言刷覆盖；把存量用例换措辞算新增'],
          ['<b>③ 协同与采纳成本</b>', '人到底省了多少事', '直接采纳率、轻改采纳率、测试计划贡献率、编辑距离、单条评审耗时（三者分母严格分开）', '把大幅重写算采纳；评审走过场刷 100% 采纳'],
          ['<b>④ 长期资产健康</b>', '三个月后还能不能抓 Bug', '<b>北极星：有效缺陷检出率</b>、Flaky 率、用例失效率、维护工时（分母：生效资产集）', '删掉不稳定但高价值的用例来美化通过率'],
        ])),
        h('div', { class: 'row', style: { marginTop: '10px' } },
          chip('反刷分监控：存在性断言占比', 'bad', true),
          chip('优先级漂移度（P0/P1 虚高）', 'warn', true),
          chip('重写率（防轻改口径污染）', 'orange', true),
          chip('单条评审过快告警（防橡皮图章）', 'violet', true)));
      paint();
    }

    /* Tab 2: 突破「55% 采纳率撞墙」动作模拟器 */
    function adoptionWallTab(el, sc) {
      const LEVERS = [
        { id: 'ctx', on: false, title: '① 五源上下文补齐 + G0 准入拒收', sub: 'PRD + 契约 + 代码 diff + 历史 Bug + 线上流量；缺材料直接报错不硬生成', dAdopt: 19, dRecall: 18, dFatigue: -12, dCand: 0, tone: 'blue' },
        { id: 'stage', on: false, title: '② 需求分级 + 测试点先行（人机协同）', sub: '先让测试在 2 分钟内审完轻量测试点，再按算子化方法展开用例', dAdopt: 11, dRecall: 8, dFatigue: -18, dCand: -10, tone: 'aqua' },
        { id: 'gate', on: false, title: '③ G1–G5 机器前置闸门（文本用例「编译器」）', sub: '结构合规 + 实体存在性 + 禁止存在性断言 + 语义去重，筛掉垃圾再交人审', dAdopt: 13, dRecall: 4, dFatigue: -42, dCand: -52, tone: 'violet' },
        { id: 'loop', on: false, title: '④ 评审原因码 + 负样本/正反例飞轮回流', sub: '记录改预期/改步骤/删重复原因，沉淀业务正反例与域隔离知识更新', dAdopt: 9, dRecall: 14, dFatigue: -10, dCand: -8, tone: 'good' },
      ];
      const baseAdopt = 34, baseRecall = 46, baseFatigue = 92, baseCand = 100;
      const barWrap = h('div', { class: 'col' });
      const gateRow = h('div', { class: 'cg-g6' });
      const verdict = h('div', { class: 'cg-verdict' });
      const btns = [];

      function paint() {
        let adopt = baseAdopt, recall = baseRecall, fatigue = baseFatigue, cand = baseCand;
        LEVERS.forEach((lv, i) => {
          btns[i].classList.toggle('on', lv.on);
          if (lv.on) { adopt += lv.dAdopt; recall += lv.dRecall; fatigue += lv.dFatigue; cand += lv.dCand; }
        });
        adopt = Math.min(92, adopt);
        recall = Math.min(94, recall);
        fatigue = Math.max(12, fatigue);
        cand = Math.max(25, cand);

        barWrap.textContent = '';
        [
          ['有效采纳率（留 + 轻改）', adopt, '%', adopt >= 80 ? 'good' : adopt >= 55 ? 'warn' : 'bad'],
          ['高危边界 / 异常召回率', recall, '%', recall >= 75 ? 'good' : recall >= 60 ? 'aqua' : 'warn'],
          ['人工评审负担（每 100 候选需人看）', cand, ' 条', cand <= 45 ? 'good' : cand <= 75 ? 'warn' : 'bad'],
          ['评审疲劳 / 橡皮图章风险', fatigue, '%', fatigue <= 30 ? 'good' : fatigue <= 60 ? 'warn' : 'bad'],
        ].forEach(([lab, val, u, tone]) => {
          barWrap.appendChild(h('div', { class: 'cg-pbar tone-' + tone },
            h('div', { class: 'cg-pbar-h' }, h('span', null, lab), h('b', { class: 'mono' }, val + u)),
            h('div', { class: 'cg-pbar-t' }, h('i', { style: { width: val + '%' } }))));
        });

        const GATES = [
          ['G0 上下文准入', LEVERS[0].on, '五源缺项直接拒收'],
          ['G1 结构合规', LEVERS[2].on, '五要素齐、断言不含操作'],
          ['G2 实体可执行', LEVERS[2].on, '入口/接口/字段存在校验'],
          ['G3 断言质量', LEVERS[2].on, '拦空断言 + 契约/流量取真值'],
          ['G4 增量与去重', LEVERS[2].on || LEVERS[1].on, '覆盖差值/变异杀伤/语义去重'],
          ['G5 稳定性过滤', LEVERS[3].on, '剔除强依赖偶发态噪声'],
          ['G6 人审入库', true, '只审高纯候选 + 原因码留痕'],
        ];
        gateRow.textContent = '';
        GATES.forEach(([name, active, sub]) => {
          gateRow.appendChild(h('div', { class: 'cg-gnode' + (active ? ' on' : '') },
            h('b', null, (active ? '✅ ' : '○ ') + name),
            h('span', null, sub)));
        });

        const onCnt = LEVERS.filter((x) => x.on).length;
        verdict.className = 'cg-verdict ' + (adopt >= 80 ? 'good' : adopt >= 55 ? 'warn' : 'bad');
        verdict.innerHTML = onCnt === 0
          ? '<b>裸模型直出（34% 采纳）：</b>100 条候选全部砸给人审，测试人员被迫同时当编译器、执行器、去重器和评审员，审到第 40 条注意力崩盘。'
          : adopt < 60
            ? '<b>撞上行业经典的「55% 采纳率之墙」：</b>只补 RAG 或只改提示词往往卡在 50%–55%。核心卡点是<b>缺少机器前置闸门与负样本回流</b>。继续点亮右侧动作试试。'
            : adopt < 80
              ? '<b>已跨过 55% 门槛（' + adopt + '%）：</b>机器过滤把人要看的条数压下来，评审质量同步跃升。再补齐「' + LEVERS.filter((x) => !x.on).map((x) => x.title.slice(2)).join(' / ') + '」即可冲向 80%+。'
              : '<b>🚀 突破 80% 高可用区（' + adopt + '% · 演示推演）：</b>上下文准入保下限、测试点先行控方向、G1–G5 闸门把 100 条高噪声候选压缩成高纯精编集交给人审、原因码反哺知识库形成飞轮——这才是持续拉高采纳率与可用率的工程闭环。';
      }

      const list = h('div', { class: 'col' }, LEVERS.map((lv) => {
        const b = h('button', { type: 'button', class: 'cg-lever tone-' + lv.tone, onclick: () => { lv.on = !lv.on; paint(); } },
          h('div', { class: 'cg-lever-t' }, lv.title),
          h('div', { class: 'cg-lever-s' }, lv.sub));
        btns.push(b);
        return b;
      }));

      el.append(
        h('div', { class: 'row', style: { marginBottom: '10px' } },
          h('span', { class: 'small', style: { color: 'var(--text-2)' } }, '行业里大量团队的 AI 用例采纳率都会卡在 <b>55% 那道墙</b>。依次开关下面 4 项工程动作，看指标如何跃迁（演示推演）：'),
          h('span', { class: 'grow' }),
          btn('✨ 一键全开', { sm: true, kind: 'primary', onClick: () => { LEVERS.forEach((l) => { l.on = true; }); paint(); } }),
          btn('↺ 重置', { sm: true, onClick: () => { LEVERS.forEach((l) => { l.on = false; }); paint(); } })),
        h('div', { class: 'grid c2 cg-top' }, list, h('div', { class: 'card col' }, barWrap, verdict)),
        h('div', { class: 'cg-tl', style: { marginTop: '14px' } }, '文本用例的「编译器」：G0–G6 七道单一职责闸门（机器先审前 6 关，人只精审第 7 关）'),
        gateRow);
      paint();
    }

    /* Tab 3: 症状归因调优台 */
    function diagTab(el, sc) {
      const SYMS = [
        { label: '🧱 采纳率卡 55% 上不去', bad: '反复重写 System Prompt、频繁换更贵的旗舰模型', fix: '先查「五源上下文」缺哪一源（PRD 状态机/接口契约/代码 diff/历史 Bug/线上流量），上线 G0 准入拒收，把「输入不合格」与「AI 效果差」剥离', proof: '同一模型随上下文供给完善，行业实践可从 ~39% 跃升至 80%+' },
        { label: '🫧 采纳率 98% 但漏测没降', bad: '拿高采纳率汇报邀功，继续鼓励全量生成', fix: '立刻检查反刷分清单：拦截「页面正常显示 / 接口返回 200」存在性断言，监控单条评审速度抓橡皮图章，将北极星改为「生效资产真实缺陷检出率」', proof: 'Google CI 统计仅 1.23% 历史用例抓过真实 Bug；空断言只会放大维护噪声' },
        { label: '🎯 覆盖率好看却漏高危故障', bad: '继续堆用例条数、只按行覆盖率考核', fix: '改用风险/变异体驱动闸门（如 Meta ACH）：把历史线上事故与资损规则沉淀为必测变异体，方法学算子化（高危模块切 3-way 组合）', proof: 'Meta 同模型从覆盖驱动切到变异驱动，风险变异体杀伤率从 2.4% 升至 15%' },
        { label: '🔀 跨业务域串味与编造规则', bad: '把全公司文档一股脑塞进同一个向量库做 Top-K 检索', fix: '严格按业务域物理隔离知识库，检索路径绑定具体节点（Event/Entity 可追溯），跨域命中直接丢弃并记录污染率', proof: '引入可追溯索引后，出现幻觉能立刻区分是「召回错了」还是「模型读错了」' },
        { label: '😫 测试嫌改用例比手写还累', bad: '一次性吐出 200 条完整长用例让人肉逐条改', fix: '改「测试点先行」两步交互 + G1–G5 机器预筛（格式/实体/空断言/去重全在机器端拦完），只把最高纯度的 ~25% 候选推给人审', proof: 'Meta TestGen-LLM 机器先筛 95% 候选，人只审高纯子集，接受率直达 73%' },
      ];
      let idx = 0;
      const box = h('div', { class: 'col' });
      function show(i) {
        idx = i;
        const s = SYMS[i];
        box.textContent = '';
        box.append(
          beforeAfter({
            beforeTag: '❌ 常见误治（越改越废）', afterTag: '✅ 对症工程动作',
            before: { title: '治标不治本的做法', html: '<p>' + s.bad + '</p>' },
            after: { title: '根治抓手', html: '<p>' + s.fix + '</p>' },
          }),
          callout('good', '📊 业界实证依据', s.proof));
      }
      const pick = seg({ options: SYMS.map((s, i) => ({ value: i, label: s.label })), value: 0, onChange: show });
      el.append(h('div', { style: { marginBottom: '12px' } }, pick), box);
      show(0);
    }

    return tabs(scope, [
      { label: '📏 四层指标与分母辨析', render: metricsHierarchyTab },
      { label: '🧱 突破 55% 采纳墙模拟器', render: adoptionWallTab },
      { label: '🎛️ 症状诊断与调优台', render: diagTab },
    ]);
  }

  /* ============ 12 落到具体业务怎么做：实操清单、7 招拉采纳率与人力 ROI 账本 ============ */
  function businessRolloutLab(scope) {
    /* Tab 1: 第 1 天到第 90 天业务落地实操 SOP */
    function sopTab(el) {
      const PHASES = [
        {
          id: 0, short: '第 1–2 周 · 摸底选点', badge: '净投入期（不省人）', tone: 'blue',
          cost: '约 3–5 人日（一次性）', roles: '骨干 QA 2–3 pd + 测开 1–2 pd',
          target: '跑清真实基线 + 揪出 Top 3 错因',
          todos: [
            '<b>选对第一块试验田：</b>挑迭代高频、规则相对明确、历史用例较齐的常规/接口模块；<b>避开</b>一次性活动页和最复杂的底层架构重构。',
            '<b>拉 3–5 个近期历史需求跑盲测：</b>人工逐条标「直接用 / 轻改 / 大改 / 删 / 漏」，算清真实基线采纳率，别靠 1 个 Demo 拍脑袋乐观。',
            '<b>做一次「错题聚类台账」：</b>把被删改的 50–100 条归成 4–5 类（需求没写清 / 缺业务隐含规则 / 粒度不对 / 重复不可测），定好下一步主攻项。',
            '<b>定最小交付契约：</b>统一用例结构字段、颗粒度标准，并明确拉黑「页面正常显示 / 接口返回 200」类空断言。',
          ],
          pit: '还没摸清不采纳的真原因就埋头改 Prompt，或者直接把全业务线一刀切铺开，最容易两周后全员弃用。',
        },
        {
          id: 1, short: '第 3–4 周 · 补齐三资产', badge: '采纳率 35%→65%', tone: 'violet',
          cost: '约 6–10 人日 / 业务域（一次性）', roles: '资深 QA 4–6 pd + 测开 2–4 pd + PM 0.5 pd',
          target: '补齐最缺上下文 + 上线两步交互',
          todos: [
            '<b>沉淀《业务模块规则卡片》：</b>把老员工脑子里的隐含规则、状态机、跨模块联动和资损红线浓缩成 1 模块 1 份精简 Markdown/YAML，按模块路径精确挂载（不是把几百页过时文档扔进向量库）。',
            '<b>整理《历史线上漏测 CheckList》：</b>从近半年线上故障/逃逸 Bug 中提炼 20–50 条必查高危点，生成时强制交叉核对。',
            '<b>攒 10–20 条正反例 Few-Shot：</b>挑本团队公认写得最好的 10 条用例配 10 条典型烂用例（标清错在哪），直接校准 AI 粒度与风格。',
            '<b>交互改「测试点先行」+ PRD 最小准入：</b>AI 先吐轻量测试点让 QA 2 分钟增删定方向再展开；PRD 缺状态流转/边界/异常策略时，先生成澄清问题单反问 PM。',
          ],
          pit: '这一阶段是最脏最累的「还知识债期」，头 1–2 个迭代通常还看不出净省人，必须先和团队对齐预期。',
        },
        {
          id: 2, short: '第 2–3 月 · 嵌流与飞轮', badge: '开始打平并回本', tone: 'aqua',
          cost: '0.5–1 人日 / 周（持续运营）', roles: '业务 QA 轮值 0.5 pd/周 + 测开 0.2–0.5 pd/周',
          target: '采纳率爬至 70%–85%，评审减负 40%+',
          todos: [
            '<b>把触发嵌进日常工单流：</b>需求评审通过自动生成草稿推到用例平台，省去 QA 到处复制粘贴文档和切窗口的摩擦成本。',
            '<b>评审顺手打 4 个一键原因码：</b>点修改/删除时单选（改预期 / 改步骤 / 改参数 / 删冗余与不可测），零额外填表负担地积累反馈数据。',
            '<b>上机器前置过滤：</b>自动拦截格式错、空断言、不存在字段以及与存量回归库高度重复的用例，把送到 QA 眼前的候选条数砍掉 30%–50%。',
            '<b>每周固定半天 Badcase 复盘：</b>只盯本周删改 Top 5，直接把修法写回规则卡片、维度矩阵和反例库，形成周级迭代闭环。',
          ],
          pit: '如果靠「大家有空记得去补知识库」，两周就会没人维护；必须绑定轮值节奏和评审一键埋点。',
        },
        {
          id: 3, short: '第 4 月+ · 稳态防腐化', badge: '持续净正 ROI', tone: 'good',
          cost: '0.2–0.5 人日 / 周（低维护态）', roles: 'QA 审知识 Diff 0.2–0.3 pd/周 + 底座维护 0.2 pd/周',
          target: '知识活水保鲜 + 指标稳在 75%–85%+',
          todos: [
            '<b>防知识库腐化（长期成败关键）：</b>绝不靠人肉发版后手动重写文档——PR 合入或 PRD 变更时，由 AI 自动生成业务规则卡片更新 Diff，QA 只花 5 分钟确认合入。',
            '<b>沉淀 30–50 个历史需求黄金回归集：</b>每次调 Skill、改知识结构或换底层大模型，先跑离线回归集看采纳拟合度与漏项率，防止「修好 A 模块把 B 模块改崩」。',
            '<b>只对真实高 ROI 域继续加码：</b>低频边缘业务保持轻量模板即可；只有日均生成量极大且前 3 阶段已打磨到瓶颈时，再评估是否用累积偏好对做垂类 SFT/DPO 微调。',
          ],
          pit: '业务发了 10 个版本，知识库还停在半年前——知识一过期，AI 立刻开始一本正经按旧逻辑写用例，采纳率断崖暴跌。',
        },
      ];

      let cur = 0;
      const box = h('div', { class: 'col' });
      function show(i) {
        cur = i;
        const p = PHASES[i];
        box.textContent = '';
        box.append(
          h('div', { class: 'grid c3' },
            h('div', { class: 'cg-kpi tone-' + p.tone }, h('div', { class: 'cg-kpi-v' }, p.cost), h('div', { class: 'cg-kpi-l' }, '人力投入估算'), h('div', { class: 'cg-kpi-n' }, '行业典型业务域参考，按规模浮动')),
            h('div', { class: 'cg-kpi tone-blue' }, h('div', { class: 'cg-kpi-v', style: { fontSize: '14px' } }, p.roles), h('div', { class: 'cg-kpi-l' }, '角色分工'), h('div', { class: 'cg-kpi-n' }, '谁来扛哪块活，不把锅全甩给测开')),
            h('div', { class: 'cg-kpi tone-good' }, h('div', { class: 'cg-kpi-v', style: { fontSize: '14px' } }, p.target), h('div', { class: 'cg-kpi-l' }, '阶段验收目标'), h('div', { class: 'cg-kpi-n' }, p.badge))),
          h('div', { class: 'card' },
            h('h4', { style: { marginBottom: '8px' } }, '这一阶段具体要干的实事'),
            h('div', { class: 'cg-steps' }, p.todos.map((t) => h('div', { html: '<span>' + t + '</span>' })))),
          callout('warn', '这一阶段最容易踩的坑', p.pit));
      }
      const pick = seg({ options: PHASES.map((p) => ({ value: p.id, label: p.short })), value: 0, onChange: show });
      el.append(
        h('p', { class: 'small', style: { color: 'var(--text-2)', marginBottom: '10px' }, html: '把理论落成真正在业务线跑起来的 90 天推进节奏。<b>先说实话：前 2–4 周是还知识债的净投入期，通常不省人甚至更慢，第 2–3 个月才开始真正回本。</b>点四个阶段看具体动作和人力分工：' }),
        h('div', { style: { marginBottom: '12px' } }, pick),
        box);
      show(0);
    }

    /* Tab 2: 拉采纳率的 7 个实操办法 + 人力账本 */
    function methodsTab(el) {
      el.append(
        h('p', { class: 'small', style: { color: 'var(--text-2)', marginBottom: '10px' }, html: '采纳率卡在 30%–50% 时，按<b>性价比从高到低</b>有 7 个可落地的实操办法。不要一上来就干最重、最烧人力的那几招（估算人力按单个常规业务域参考）：' }),
        h('div', { class: 'cg-scroll' }, table(['提升办法（按性价比排序）', '具体怎么干', '主治什么丢分项', '预期拉升', '一次性 / 持续人力', '性价比与建议'], [
          ['<b>① 错题聚类 + 正反例 Few-Shot</b>', '抽 50–100 条删改用例归因，配 10 条本队黄金用例 + 10 条反面教材放进 Skill', '粒度太粗/太细、风格不贴团队、爱写废话断言', '+10~15 pp', '<b>1–2 pd</b> / 0.2 pd/周<br>（骨干 QA 为主）', '<b class="cg-good">★★★★★ 必做第 1 招</b><br>成本最低、当天见效'],
          ['<b>② 测试点先行 + 需求分级</b>', '先出轻量测试点让 QA 2 分钟勾改再展开；砍掉一次性活动/超复杂架构直出', '方向跑偏、一口吐 200 条改到崩溃', '+10~20 pp', '<b>2–4 pd</b> / 几乎 0<br>（测开改交互）', '<b class="cg-good">★★★★★ 最高杠杆</b><br>改交互比改模型划算 10 倍'],
          ['<b>③ PRD 最小准入 + 反问澄清</b>', '定状态机/阈值/异常 4 项必填；缺项先吐澄清问题单给 PM 补全再生成', '需求未定义、AI 瞎猜预期导致的返工', '+10~15 pp', '<b>1–2 pd</b> / 0.1 pd/需求<br>（QA + PM 对齐）', '<b class="cg-good">★★★★★ 源头止损</b><br>防垃圾进垃圾出'],
          ['<b>④ 精简业务规则卡片 + 漏测库</b>', '1 模块 1 份活规则卡 + 历史故障 CheckList，按模块/接口精确加载（不堆大杂烩 RAG）', 'B 端隐含语义缺失、跨模块串联漏测', '+15~25 pp', '<b>5–12 pd</b> / 0.3–0.5 pd/周<br>（<b>最吃资深 QA 人力</b>）', '<b class="cg-warn">★★★★ 破 55% 墙核心</b><br>只给高频核心域建，低频域别建'],
          ['<b>⑤ 机器前置去重与断言拦截</b>', '脚本硬拦空断言/缺必填/不存在接口，语义比对存量回归库自动去重', '重复用例多、已有通用能力反复生成、评审疲劳', '+8~15 pp<br>评审省 40%', '<b>5–10 pd</b> / 0.2 pd/周<br>（测开建设）', '<b class="cg-warn">★★★★ 规模化必备</b><br>用例量大了再上最划算'],
          ['<b>⑥ 一键原因码 + 周度 Badcase 复盘</b>', '评审修改顺手点 4 类原因码，每周半天把 Top 5 坏例写回规则和反例库', '采纳率停滞不前、同类错反复犯', '持续 +3~5 pp/月', '<b>3–5 pd</b> / 0.5 pd/周<br>（测开埋点 + QA 轮值）', '<b class="cg-warn">★★★★ 长跑飞轮</b><br>靠机制而非个人自觉'],
          ['<b>⑦ 垂类模型微调（SFT / DPO）</b>', '攒千级「AI 原稿→资深 QA 终稿」偏好对微调 LoRA + 建离线回归评测集', '前 6 招已做满仍卡 70–75% 风格瓶颈', '+5~12 pp', '<b>15–30+ pd</b> / 2–5 pd/月<br>（算法 + 测开 + 算力）', '<b class="cg-bad">★★ 中小团队慎入</b><br>上下文没齐前训模型纯烧人'],
        ])),
        callout('idea', '如何防止「知识维护人力反超省下来的人力」？', '三条实战铁律：<b>① 只建高频核心域</b>（月需求 <3 个的边缘系统别建重知识库）；<b>② 规则卡片写「人脑里的隐含约定和坑」不抄 PRD</b>（1 个模块控制在 1–2 页以内，越厚越烂尾）；<b>③ 维护动作嵌入代码/需求变更流</b>（由 AI 读 PR/PRD Diff 自动起草规则更新，QA 只审 Diff，把维护压到每周 0.2–0.3 人日）。'));
    }

    /* Tab 3: 业务落地人力 ROI 模拟器 */
    function roiTab(el) {
      const PRESETS = {
        high: { label: '🚀 高频常规/接口业务（月 12 需求）', reqs: 12, pdPerReq: 1.2, baseAdopt: 42, desc: '规则较清晰、迭代高频、接口与常规功能为主，最容易跑出正 ROI。' },
        b2b: { label: '🧩 复杂 B 端核心业务（月 8 需求）', reqs: 8, pdPerReq: 2.0, baseAdopt: 28, desc: '隐含规则多、跨模块联动强，必须靠业务规则卡片+周复盘才能破 55% 墙。' },
        low: { label: '🌱 低频边缘/活动业务（月 2 需求）', reqs: 2, pdPerReq: 0.6, baseAdopt: 40, desc: '需求少且多为一次性逻辑，重投入建库或微调极易「为了省 2 天写了 10 天文档」。' },
      };
      const ACTS = [
        { id: 'fewshot', on: true, name: '① 错题归因 + 正反例 Few-Shot', initPd: 2, maintMo: 0.8, dAdopt: 12, saveBoost: 0.08, tone: 'blue' },
        { id: 'twostep', on: true, name: '② 测试点先行 + 需求分级', initPd: 3, maintMo: 0.2, dAdopt: 14, saveBoost: 0.12, tone: 'aqua' },
        { id: 'prdgate', on: false, name: '③ PRD 最小准入 + 反问澄清', initPd: 1.5, maintMo: 0.4, dAdopt: 11, saveBoost: 0.08, tone: 'violet' },
        { id: 'kbcard', on: false, name: '④ 精简业务规则卡 + 漏测库', initPd: 8, maintMo: 1.6, dAdopt: 18, saveBoost: 0.14, tone: 'orange' },
        { id: 'prefilter', on: false, name: '⑤ 机器前置去重与空断言拦截', initPd: 7, maintMo: 0.8, dAdopt: 10, saveBoost: 0.10, tone: 'magenta' },
        { id: 'flywheel', on: false, name: '⑥ 评审原因码 + 周度 Badcase 复盘', initPd: 4, maintMo: 2.0, dAdopt: 9, saveBoost: 0.08, tone: 'good' },
        { id: 'sft', on: false, name: '⑦ 垂类模型微调（SFT / DPO）', initPd: 24, maintMo: 4.0, dAdopt: 8, saveBoost: 0.05, tone: 'bad' },
      ];

      let presetKey = 'high';
      const listBox = h('div', { class: 'col' });
      const mBox = h('div', { class: 'grid c2' });
      const barBox = h('div', { class: 'col' });
      const verdict = h('div', { class: 'cg-verdict' });

      function paint() {
        const p = PRESETS[presetKey];
        let initPd = 0, maintMo = 0, adopt = p.baseAdopt, saveRatio = 0.08;
        const hasKb = ACTS.find((x) => x.id === 'kbcard').on;
        const hasSft = ACTS.find((x) => x.id === 'sft').on;

        listBox.textContent = '';
        ACTS.forEach((a) => {
          if (a.on) {
            initPd += a.initPd;
            maintMo += a.maintMo;
            // B端缺规则卡时其它办法边际收益略降；没知识库就微调收益折半
            let da = a.dAdopt;
            if (a.id === 'sft' && !hasKb) da = Math.round(da * 0.4);
            if (presetKey === 'b2b' && a.id === 'kbcard') da += 6;
            adopt += da;
            saveRatio += a.saveBoost;
          }
          listBox.appendChild(h('button', {
            type: 'button',
            class: 'cg-lever tone-' + a.tone + (a.on ? ' on' : ''),
            onclick: () => { a.on = !a.on; paint(); },
          },
          h('div', { class: 'cg-lever-t' }, (a.on ? '✅ ' : '○ ') + a.name),
          h('div', { class: 'cg-lever-s mono' }, '冷启动 ' + a.initPd + ' pd · 维护 ' + a.maintMo + ' pd/月 · 采纳约 +' + a.dAdopt + 'pp')));
        });

        adopt = Math.min(90, adopt);
        // 采纳率低于 50% 时改用例开销抵消大部分提效
        const effMult = adopt < 45 ? 0.25 : adopt < 60 ? 0.6 : adopt < 75 ? 0.85 : 1.0;
        const manualMo = p.reqs * p.pdPerReq;
        const grossSaveMo = manualMo * Math.min(0.68, saveRatio) * effMult;
        const netSaveMo = grossSaveMo - maintMo;
        const net6Mo = netSaveMo * 6 - initPd;
        const payback = netSaveMo > 0.05 ? (initPd / netSaveMo) : Infinity;

        mBox.textContent = '';
        [
          ['预估可用采纳率', adopt + '%', '起点 ' + p.baseAdopt + '%（演示估算）', adopt >= 75 ? 'good' : adopt >= 55 ? 'warn' : 'bad'],
          ['一次性 / 月维护投入', initPd.toFixed(1) + ' pd / ' + maintMo.toFixed(1) + ' pd', '冷启动人日 / 每月维护人日', initPd > 20 ? 'warn' : 'blue'],
          ['每月真净省人力', (netSaveMo >= 0 ? '+' : '') + netSaveMo.toFixed(1) + ' pd/月', '毛省 ' + grossSaveMo.toFixed(1) + ' − 维护 ' + maintMo.toFixed(1) + '（原手工 ' + manualMo.toFixed(1) + ' pd/月）', netSaveMo > 1 ? 'good' : netSaveMo > 0 ? 'warn' : 'bad'],
          ['回本周期 / 6 月净账', isFinite(payback) ? payback.toFixed(1) + ' 个月' : '回不了本', '6 个月累计净账：' + (net6Mo >= 0 ? '+' : '') + net6Mo.toFixed(1) + ' pd', net6Mo > 5 ? 'good' : net6Mo > 0 ? 'warn' : 'bad'],
        ].forEach(([l, v, n, tone]) => {
          mBox.appendChild(h('div', { class: 'metric tone-' + tone }, h('div', { class: 'mv', style: { fontSize: '20px' } }, v), h('div', { class: 'ml' }, l), h('div', { class: 'mn' }, n)));
        });

        barBox.textContent = '';
        const maxBar = Math.max(manualMo, initPd, Math.abs(net6Mo), 10);
        [
          ['原每月手工写用例耗时', manualMo, ' pd/月', 'gray'],
          ['每月毛省人力（扣除人审改写）', grossSaveMo, ' pd/月', 'aqua'],
          ['每月维护开销（规则+复盘+算力）', maintMo, ' pd/月', maintMo > grossSaveMo ? 'bad' : 'orange'],
        ].forEach(([lab, val, u, tone]) => {
          barBox.appendChild(h('div', { class: 'cg-pbar tone-' + tone },
            h('div', { class: 'cg-pbar-h' }, h('span', null, lab), h('b', { class: 'mono' }, val.toFixed(1) + u)),
            h('div', { class: 'cg-pbar-t' }, h('i', { style: { width: Math.min(100, (val / maxBar) * 100).toFixed(1) + '%' } }))));
        });

        if (hasSft && !hasKb) {
          verdict.className = 'cg-verdict bad';
          verdict.innerHTML = '<b>🚨 经典反模式：业务规则卡片还没建，就投 24 人日去做模型微调！</b>上下文没到位前训模型收益极低，还把过时口径焊进权重。关掉 ⑦，先把 ①–④ 做扎实。';
        } else if (net6Mo <= 0) {
          verdict.className = 'cg-verdict bad';
          verdict.innerHTML = '<b>⚠️ 6 个月净亏 ' + Math.abs(net6Mo).toFixed(1) + ' 人日！</b>典型「为了省 2 天写了 10 天文档」。' + (presetKey === 'low' ? '低频边缘业务需求量太小，<b>只开 ①②③ 轻量组合</b>就够，绝不要建重知识库或微调！' : '当前维护或一次性投入太重，去掉重投入项或先扩大覆盖的需求频次。');
        } else if (payback <= 2.5) {
          verdict.className = 'cg-verdict good';
          verdict.innerHTML = '<b>✅ 高 ROI 健康方案：约 ' + payback.toFixed(1) + ' 个月回本，半年净赚 ' + net6Mo.toFixed(1) + ' 人日！</b>' + p.desc;
        } else {
          verdict.className = 'cg-verdict warn';
          verdict.innerHTML = '<b>⚖️ 慢回本方案（约 ' + payback.toFixed(1) + ' 个月回本，半年净赚 ' + net6Mo.toFixed(1) + ' 人日）：</b>' + p.desc + ' 建议优先保留前 4 项高杠杆动作，压低每月持续维护工时。';
        }
      }

      const sw = seg({
        options: Object.keys(PRESETS).map((k) => ({ value: k, label: PRESETS[k].label })),
        value: 'high',
        onChange: (v) => {
          presetKey = v;
          // 切场景给一组合理默认开关方便对比
          ACTS.forEach((a) => {
            a.on = v === 'low' ? (a.id === 'fewshot' || a.id === 'twostep')
              : v === 'b2b' ? (a.id === 'fewshot' || a.id === 'twostep' || a.id === 'prdgate' || a.id === 'kbcard')
                : (a.id === 'fewshot' || a.id === 'twostep' || a.id === 'prdgate' || a.id === 'kbcard' || a.id === 'prefilter');
          });
          paint();
        },
      });

      el.append(
        h('p', { class: 'small', style: { color: 'var(--text-2)', marginBottom: '10px' }, html: '<b>算清真人力账（演示估算模型）：</b>切换不同业务形态，再勾选想投入的提效办法，看看冷启动一次性人日、每月维护成本、回本周期以及会不会「越优化越亏本」：' }),
        h('div', { style: { marginBottom: '12px' } }, sw),
        h('div', { class: 'grid c2 cg-top' }, listBox, h('div', { class: 'card col' }, mBox, barBox, verdict)));
      paint();
    }

    return tabs(scope, [
      { label: '📋 90 天业务落地实操清单', render: sopTab },
      { label: '🧰 拉采纳率的 7 招与人力账', render: methodsTab },
      { label: '💰 业务落地人力 ROI 计算器', render: roiTab },
    ]);
  }

  /* ============ 页面 ============ */
  Viz.register({
    id: 'casegen', group: 'ai', icon: '📝',
    title: '用例生成：从需求文档到一批能评审的测试用例',
    short: '用例生成',
    tags: ['Skill + workflow', '评审台账 230 条', '契约先行'],
    lead: '把需求文档、技术方案、接口契约和知识库交给 Agent，让它产出一批<b>结构化、能追溯、能评审</b>的测试用例。难的不是「写得出来」，而是写出来的东西测得了、不重复、不瞎编；全新接口没有任何样本时，也不让它猜。',
    resume: '主导测试助手能力落地，建设 5 个核心 Skill，覆盖数据构造，任务构造，用例生成，用例转自动化，线上问题自动回流自动化等。<br>个人开发基于 OpenAPI 规范文档自动生成用例的 Skill / Workflow，累计新增 92 条接口用例。',
    css: `
.m-casegen .dg .is-dim { opacity: 0.45; }
.m-casegen .cg-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-casegen .cg-verdict.good { border-left-color: var(--good); }
.m-casegen .cg-verdict.bad { border-left-color: var(--bad); }
.m-casegen .cg-verdict.warn { border-left-color: var(--warn); }
.m-casegen .cg-scroll { overflow-x: auto; }
.m-casegen .cg-scroll .tbl { min-width: 620px; }
.m-casegen .cg-scroll .tbl td:first-child { white-space: nowrap; }
.m-casegen .cg-io .cg-scroll .tbl { min-width: 0; }
.m-casegen .cg-tl { font-size: 12.5px; font-weight: 650; color: var(--text-3); margin-bottom: 6px; }
.m-casegen .cg-io { align-items: start; }
.m-casegen .cg-io .tbl td:first-child { white-space: nowrap; }
.m-casegen .slider span { white-space: nowrap; }
.m-casegen .cg-trace { display: grid; gap: 14px; }
.m-casegen .cg-trow { display: flex; flex-wrap: wrap; gap: 8px; }
.m-casegen .cg-tchip { appearance: none; font-family: inherit; cursor: pointer; display: inline-flex; gap: 6px; align-items: baseline; font-size: 12.5px; color: var(--text-2); padding: 5px 11px; border-radius: 9px; border: 1px solid var(--border-strong); background: var(--surface); transition: all 0.18s; }
.m-casegen .cg-tchip b { font-family: var(--mono); font-size: 12px; color: var(--text); }
.m-casegen .cg-tchip:hover { background: var(--surface-2); }
.m-casegen .cg-tchip.on { border-color: var(--c-violet); background: color-mix(in srgb, var(--c-violet) 14%, var(--surface)); }
.m-casegen .cg-tchip.bad { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 13%, var(--surface)); }
.m-casegen .cg-track-labels { display: flex; font-size: 12px; font-weight: 600; color: var(--text-2); margin-bottom: 6px; }
.m-casegen .cg-track-labels span { text-align: center; white-space: nowrap; overflow: hidden; }
.m-casegen .cg-track-labels .ok { color: var(--good); }
.m-casegen .cg-track-labels .bad { color: var(--bad); }
.m-casegen .cg-track { position: relative; display: flex; height: 18px; border-radius: 9px; overflow: visible; }
.m-casegen .cg-track .z { display: block; height: 100%; }
.m-casegen .cg-track .z.ok { background: color-mix(in srgb, var(--good) 22%, var(--surface)); border: 1px solid color-mix(in srgb, var(--good) 55%, var(--surface)); }
.m-casegen .cg-track .z.bad { background: color-mix(in srgb, var(--bad) 15%, var(--surface)); border: 1px solid color-mix(in srgb, var(--bad) 45%, var(--surface)); }
.m-casegen .cg-track .z:first-child { border-radius: 9px 0 0 9px; }
.m-casegen .cg-track .z:nth-child(3) { border-radius: 0 9px 9px 0; }
.m-casegen .cg-pin { position: absolute; top: -5px; bottom: -5px; width: 4px; margin-left: -2px; border-radius: 3px; background: var(--text); transition: left 0.18s var(--ease); }
.m-casegen .cg-pwrap { gap: 18px; }
.m-casegen .cg-pgrid { display: grid; grid-template-columns: 44px repeat(3, 1fr); gap: 5px; align-items: center; }
.m-casegen .cg-pgrid b { font-size: 11.5px; font-weight: 600; color: var(--text-3); text-align: center; white-space: nowrap; }
.m-casegen .cg-pgrid button { appearance: none; height: 30px; border-radius: 7px; border: 1px dashed var(--border-strong); background: transparent; cursor: pointer; transition: all 0.2s; padding: 0; }
.m-casegen .cg-pgrid button.on { border: 1px solid color-mix(in srgb, var(--c-violet) 60%, var(--surface)); background: color-mix(in srgb, var(--c-violet) 38%, var(--surface)); }
.m-casegen .cg-pgrid button.hl { border: 2px solid var(--good); background: color-mix(in srgb, var(--good) 45%, var(--surface)); }
.m-casegen .cg-pgrid button.me { border: 2px solid var(--text); background: var(--surface-3); }
.m-casegen .cg-mx { display: grid; grid-template-columns: 104px repeat(8, minmax(46px, 1fr)); gap: 5px; align-items: center; min-width: 520px; }
.m-casegen .cg-mx b { font-size: 12px; font-weight: 600; color: var(--text-2); text-align: center; white-space: nowrap; }
.m-casegen .cg-mx b.rh { text-align: left; font-family: var(--mono); font-size: 11.5px; line-height: 1.25; }
.m-casegen .cg-mx b.rh small { display: block; font-family: var(--sans); color: var(--text-3); font-weight: 500; }
.m-casegen .cg-mx span { height: 34px; border-radius: 7px; display: grid; place-items: center; font-size: 12px; font-weight: 700; border: 1px dashed var(--border-strong); color: var(--text-2); transition: background 0.2s, border-color 0.2s; }
.m-casegen .cg-mx span.on { border: 1px solid color-mix(in srgb, var(--c-violet) 45%, var(--surface)); background: color-mix(in srgb, var(--c-violet) 16%, var(--surface)); color: var(--c-violet); }
.m-casegen .cg-mx span.scan { border-color: var(--c-magenta); box-shadow: inset 0 0 0 1px var(--c-magenta); }
.m-casegen .cg-mx span.miss { border: 1px solid var(--bad); background: color-mix(in srgb, var(--bad) 16%, var(--surface)); color: var(--bad); }
.m-casegen .cg-mx span.fix { border: 1px solid var(--c-blue); background: color-mix(in srgb, var(--c-blue) 18%, var(--surface)); color: var(--c-blue); }
.m-casegen .cg-ledger { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 18px; align-items: start; }
.m-casegen .cg-grid { display: grid; grid-template-columns: repeat(23, minmax(0, 1fr)); gap: 3px; }
.m-casegen .cg-add-box { border: 1px dashed var(--border-strong); border-radius: 9px; padding: 7px; }
.m-casegen .cg-cell { appearance: none; aspect-ratio: 1; border: 0; padding: 0; border-radius: 3px; background: var(--surface-3); cursor: pointer; transition: background 0.25s, opacity 0.25s, transform 0.12s; }
.m-casegen .cg-cell:hover { transform: scale(1.3); }
.m-casegen .cg-cell.raw { background: color-mix(in srgb, var(--c-violet) 42%, var(--surface)); }
.m-casegen .cg-cell.keep { background: var(--good); }
.m-casegen .cg-cell.rev { background: var(--warn); }
.m-casegen .cg-cell.del { background: var(--bad); }
.m-casegen .cg-cell.add { background: var(--c-blue); }
.m-casegen .cg-cell.faint { background: var(--surface-3); }
.m-casegen .cg-cell.ghost { background: transparent; box-shadow: inset 0 0 0 1px var(--border-strong); }
.m-casegen .cg-cell.dimmed { opacity: 0.2; }
.m-casegen .cg-cell.w-cant, .m-casegen .cg-whyb.w-cant i { background: var(--c-red); }
.m-casegen .cg-cell.w-spec, .m-casegen .cg-whyb.w-spec i { background: var(--c-orange); }
.m-casegen .cg-cell.w-dup, .m-casegen .cg-whyb.w-dup i { background: var(--c-magenta); }
.m-casegen .cg-cell.w-undef, .m-casegen .cg-whyb.w-undef i { background: var(--c-violet); }
.m-casegen .cg-cell.w-have, .m-casegen .cg-whyb.w-have i { background: var(--c-aqua); }
.m-casegen .cg-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.m-casegen .cg-stat { appearance: none; font-family: inherit; cursor: pointer; text-align: left; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); border-top: 3px solid var(--tone); color: var(--text); transition: background 0.15s; }
.m-casegen .cg-stat b { display: block; font-size: 22px; font-weight: 750; font-variant-numeric: tabular-nums; line-height: 1.2; }
.m-casegen .cg-stat span { font-size: 12.5px; color: var(--text-2); }
.m-casegen .cg-stat.on { background: color-mix(in srgb, var(--tone) 14%, var(--surface)); border-color: var(--tone); }
.m-casegen .cg-stat.k-keep { --tone: var(--good); }
.m-casegen .cg-stat.k-rev { --tone: var(--warn); }
.m-casegen .cg-stat.k-del { --tone: var(--bad); }
.m-casegen .cg-stat.k-add { --tone: var(--c-blue); }
.m-casegen .cg-whys { display: flex; flex-wrap: wrap; gap: 6px; }
.m-casegen .cg-whyb { appearance: none; font-family: inherit; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--text-2); padding: 4px 10px; border-radius: 999px; border: 1px solid var(--border-strong); background: var(--surface); }
.m-casegen .cg-whyb i { width: 9px; height: 9px; border-radius: 3px; }
.m-casegen .cg-whyb b { font-family: var(--mono); color: var(--text); }
.m-casegen .cg-whyb.on { background: var(--text); color: var(--bg); border-color: var(--text); }
.m-casegen .cg-whyb.on b { color: var(--bg); }
.m-casegen .cg-detail { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 12px 14px; background: var(--surface-2); font-size: 14px; color: var(--text-2); min-height: 150px; }
.m-casegen .cg-detail h4 { font-size: 15px; color: var(--text); margin-bottom: 6px; }
.m-casegen .cg-eg { display: flex; gap: 8px; align-items: baseline; font-size: 13.5px; padding: 8px 10px; border-radius: 8px; background: var(--surface); border: 1px dashed var(--border-strong); margin-bottom: 0.7em; color: var(--text); }
.m-casegen .cg-eg .chip { flex: none; }
.m-casegen .cg-lab { align-items: start; }
.m-casegen .cg-frow { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 10px; align-items: center; padding: 9px 11px; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); }
.m-casegen .cg-fname { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.m-casegen .cg-fdoc { grid-column: 1 / -1; grid-row: 2; font-size: 12.5px; color: var(--text-3); }
.m-casegen .cg-fdoc.tbd { color: var(--bad); }
.m-casegen .cg-fdoc.conf { color: var(--c-orange); font-weight: 600; }
.m-casegen .cg-req { min-height: 176px; }
.m-casegen .cg-fab { background: color-mix(in srgb, var(--bad) 20%, transparent); border-radius: 3px; }
.m-casegen .cg-ph { background: color-mix(in srgb, var(--c-yellow) 30%, transparent); border-radius: 3px; }
[data-theme="dark"] .m-casegen .codeblock .s { color: color-mix(in srgb, var(--c-aqua) 65%, var(--text)); }
[data-theme="dark"] .m-casegen .cg-fab .s { color: var(--text); font-weight: 600; }
.m-casegen .cg-gates { display: grid; gap: 6px; min-height: 172px; align-content: start; }
.m-casegen .cg-gate { display: grid; grid-template-columns: 22px 118px minmax(0, 1fr); gap: 6px; align-items: baseline; font-size: 13px; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); color: var(--text-2); }
.m-casegen .cg-gate i { font-style: normal; }
.m-casegen .cg-gate b { color: var(--text); font-weight: 650; }
.m-casegen .cg-gate span { overflow-wrap: anywhere; }
.m-casegen .cg-gate.g-ok { border-color: color-mix(in srgb, var(--good) 45%, var(--border)); }
.m-casegen .cg-gate.g-bad { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 8%, var(--surface)); }
.m-casegen .cg-gate.g-warn { border-color: var(--warn); background: color-mix(in srgb, var(--warn) 10%, var(--surface)); }
.m-casegen .cg-gate.g-off { border-style: dashed; color: var(--text-3); }
.m-casegen .cg-gate.g-off b { color: var(--text-3); }
.m-casegen .cg-steps { counter-reset: s; display: grid; gap: 8px; }
.m-casegen .cg-steps > div { counter-increment: s; display: grid; grid-template-columns: 26px minmax(0, 1fr); gap: 10px; font-size: 14px; color: var(--text-2); }
.m-casegen .cg-steps > div::before { content: counter(s); width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; font-family: var(--mono); font-size: 12px; font-weight: 700; background: color-mix(in srgb, var(--c-aqua) 18%, var(--surface)); color: var(--text); }
@media (max-width: 820px) {
  .m-casegen .cg-ledger { grid-template-columns: 1fr; }
  .m-casegen .cg-frow { grid-template-columns: 1fr; }
  .m-casegen .cg-fdoc { grid-row: auto; }
  .m-casegen .cg-gate { grid-template-columns: 22px minmax(0, 1fr); }
  .m-casegen .cg-gate span { grid-column: 2; }
  .m-casegen .codeblock { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 11.5px; }
}
.m-casegen .cg-top { align-items: start; }
.m-casegen .cg-svg-box { overflow-x: auto; }
.m-casegen .cg-kpi { padding: 10px 12px; border-radius: var(--radius-sm); background: var(--surface); border: 1px solid var(--border); border-left: 3px solid var(--tone, var(--c-blue)); }
.m-casegen .cg-kpi-v { font-family: var(--mono); font-size: 16px; font-weight: 750; color: var(--text); }
.m-casegen .cg-kpi-l { font-size: 12.5px; font-weight: 650; color: var(--text-2); margin-top: 2px; }
.m-casegen .cg-kpi-n { font-size: 12px; color: var(--text-3); margin-top: 2px; }
.m-casegen .cg-mini-note { font-size: 13px; color: var(--text-2); padding: 9px 11px; border-radius: var(--radius-sm); background: var(--surface); border: 1px solid var(--border); }
.m-casegen .cg-mini-note.on { border-left: 3px solid var(--c-violet); color: var(--text); }
.m-casegen .cg-sl .slider { justify-content: space-between; }
.m-casegen .cg-sl .slider input[type="range"] { flex: 1 1 100px; max-width: 170px; }
.m-casegen .cg-pbar { display: flex; flex-direction: column; gap: 4px; }
.m-casegen .cg-pbar-h { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 12px; font-size: 13px; color: var(--text-2); }
.m-casegen .cg-pbar-h b { color: var(--text); flex: none; }
.m-casegen .cg-pbar-t { height: 10px; border-radius: 999px; background: var(--surface-2); overflow: hidden; border: 1px solid var(--border); }
.m-casegen .cg-pbar-t i { display: block; height: 100%; border-radius: 999px; background: var(--tone, var(--c-blue)); transition: width 0.3s var(--ease); }
.m-casegen .cg-lever { appearance: none; font-family: inherit; text-align: left; cursor: pointer; padding: 10px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border); border-left: 3px solid var(--border-strong); background: var(--surface); color: var(--text); transition: all 0.16s; }
.m-casegen .cg-lever:hover { background: var(--surface-2); }
.m-casegen .cg-lever.on { border-color: var(--tone, var(--c-violet)); border-left-color: var(--tone, var(--c-violet)); background: color-mix(in srgb, var(--tone, var(--c-violet)) 12%, var(--surface)); }
.m-casegen .cg-lever-t { font-size: 13.5px; font-weight: 650; }
.m-casegen .cg-lever-s { font-size: 12px; color: var(--text-2); margin-top: 3px; line-height: 1.45; }
.m-casegen .cg-g6 { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.m-casegen .cg-gnode { padding: 8px 9px; border-radius: var(--radius-sm); border: 1px dashed var(--border-strong); background: var(--surface); font-size: 12px; color: var(--text-3); transition: all 0.2s; }
.m-casegen .cg-gnode b { display: block; font-size: 12px; color: var(--text-2); margin-bottom: 2px; }
.m-casegen .cg-gnode.on { border-style: solid; border-color: color-mix(in srgb, var(--good) 55%, var(--border)); background: color-mix(in srgb, var(--good) 10%, var(--surface)); color: var(--text-2); }
.m-casegen .cg-gnode.on b { color: var(--text); }
.m-casegen .cg-wf-pills { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.m-casegen .cg-wf-btn { appearance: none; font-family: inherit; text-align: left; cursor: pointer; display: flex; justify-content: space-between; align-items: baseline; gap: 8px; padding: 9px 11px; border-radius: var(--radius-sm); border: 1px solid var(--border); border-left: 3px solid var(--tone, var(--c-blue)); background: var(--surface); color: var(--text); transition: all 0.16s; }
.m-casegen .cg-wf-btn:hover { background: var(--surface-2); }
.m-casegen .cg-wf-btn.on { border-color: var(--tone, var(--c-blue)); background: color-mix(in srgb, var(--tone, var(--c-blue)) 14%, var(--surface)); box-shadow: var(--shadow-sm); }
.m-casegen .cg-wf-btn b { font-size: 12.5px; font-weight: 650; }
.m-casegen .cg-wf-btn span { font-size: 13px; font-weight: 750; color: var(--tone, var(--text)); flex: none; }
.m-casegen .cg-stack { display: flex; height: 28px; border-radius: 9px; overflow: hidden; border: 1px solid var(--border); background: var(--surface-2); }
.m-casegen .cg-seg { display: flex; align-items: center; justify-content: center; gap: 2px; font-size: 11.5px; font-weight: 700; color: #fff; white-space: nowrap; overflow: hidden; background: var(--tone, var(--c-blue)); transition: width 0.35s var(--ease); }
.m-casegen .cg-seg.tone-warn { color: var(--text); }
:root[data-theme="dark"] .m-casegen .cg-seg.tone-warn { color: var(--bg); }
.m-casegen .cg-hero-m .metrics { grid-template-columns: repeat(4, minmax(0, 1fr)); }
@media (max-width: 960px) { .m-casegen .cg-hero-m .metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 600px) { .m-casegen .cg-seg-l { display: none; } }
@media (max-width: 520px) { .m-casegen .cg-hero-m .metrics { grid-template-columns: minmax(0, 1fr); } }
.m-casegen .cg-flip { appearance: none; font-family: inherit; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 8px; transition: all 0.2s; }
.m-casegen .cg-flip.bad { border-top: 3px solid var(--bad); background: color-mix(in srgb, var(--bad) 5%, var(--surface)); }
.m-casegen .cg-flip.good { border-top: 3px solid var(--good); background: color-mix(in srgb, var(--good) 7%, var(--surface)); }
.m-casegen .cg-verdict code, .m-casegen .cg-mini-note code, .m-casegen .card code { white-space: normal; overflow-wrap: anywhere; word-break: break-word; }
.m-casegen .bar-row .bt { flex-wrap: wrap; height: auto; min-height: 22px; row-gap: 2px; }
.m-casegen .bar-row .bf { flex: none; }
.m-casegen .bar-row .bn { white-space: normal; }
:root[data-theme="dark"] .m-casegen .dg .nd .sb { fill: var(--text-2); }
:root[data-theme="dark"] .m-casegen .dg .eg .el { fill: var(--text); }
:root[data-theme="dark"] .m-casegen .dg .bdg rect { fill: color-mix(in srgb, var(--tone, var(--text)) 78%, var(--bg)); }
.m-casegen .cg-good { color: var(--good); }
.m-casegen .cg-warn { color: var(--c-orange); }
.m-casegen .cg-bad { color: var(--bad); }
@media (max-width: 820px) {
  .m-casegen .cg-g6 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .m-casegen .cg-wf-pills { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 720px) {
  .m-casegen .cg-svg-box:has(> svg.dg)::before { content: "← 左右滑动看全图 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 4px; }
  .m-casegen .bar-row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .m-casegen .bar-row .bl { text-align: left; }
  .m-casegen .bar-row .bn { flex-basis: 100%; }
}
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：一个读书飞快的出题助教', '期末要出卷子。你给新来的助教三样东西：<b>教材</b>、<b>教学大纲</b>、<b>答题卡格式</b>，再给他一间随时能去翻的<b>资料室</b>。他一晚上就能交上来一大摞题。但教研组长还得过一遍：有的直接用，有的改改再用，有的划掉，再亲手补几道他想不到的综合题。组长签完字，卷子就定稿了，谁也不能再偷偷改。<br>这里：助教 = 用例生成 Agent，教材 = 需求文档，大纲 = 技术方案，答题卡格式 = 接口契约，资料室 = 知识库，组长过一遍 = 人工评审，定稿 = 冻结。'),
          h('div', { class: 'cg-hero-m' }, metrics([
            { v: '77.8%', l: '试点可用采纳率（179 / 230）', n: '试点需求 v2.1 台账：直接保留 118（51.3%）+ 修订 61（26.5%），删 51', tone: 'violet' },
            { v: '92.3%', l: '测试计划覆盖贡献（179 / 194）', n: '资深测试仅另补 15 条跨模块串联与隐含语义，遗漏率仅 7.7%', tone: 'blue' },
            { v: '66.3%→86%', l: '团队链路演进采纳率跃迁', n: '数据平台 QA 团队生产实测；需求渗透率同步 30% → 85.13%', tone: 'good' },
            { v: '92', u: '条', l: 'OpenAPI 文档生成的接口用例', n: '另一条线：个人开发读 OpenAPI 自动生成 Skill，累计新增', tone: 'aqua' },
          ]))),

        section('喂进去什么，吐出来什么', { hint: '三份文档 + 三类知识 → 测试点 → 结构化用例' },
          h('div', { class: 'grid c2 cg-io' },
            h('div', { class: 'card' }, h('h4', null, '喂进去的'),
              h('div', { class: 'cg-scroll' }, table(['是什么', '回答什么问题'], [
                ['<b>需求文档</b>', '要做什么。每个能独立验证的功能点一个 <code>feature_id</code>'],
                ['<b>技术方案</b>', '怎么实现。每处代码改动挂一个 <code>code_id</code>'],
                ['<b>接口契约</b>', '接口长什么样：路径、方法、入参、响应结构'],
                ['业务知识', '业务规则和口径。放在 Git 里的 LLM-Wiki，Agent 用 grep / read 一点点翻'],
                ['代码事实', '这次改动牵连哪些代码。查 CodeGraph 里的调用关系'],
                ['真实参数', '环境里真实存在的 ID 和数据。查库、调接口现拿，不让模型猜'],
              ])),
              h('p', { class: 'small muted', style: { marginTop: '8px' } }, '上面三行是评审后冻结的文档；下面三行是知识库，怎么建的见「知识库」那几页。')),
            h('div', { class: 'card' }, h('h4', null, '吐出来的'),
              h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '先是<b>测试点</b>（一句话：要验证什么），再展开成<b>结构化用例</b>。结构化的意思是每条用例都是固定字段，机器能校验、能检索、能追溯。用例分三类：功能用例、回归用例、性能 / 故障 / 稳定性类。' }),
              code({ html: '<span class="c"># 一条结构化用例（示意，取值是编的）</span>\n<span class="k">case_id</span>:    TC-PILOT-0031     <span class="c"># 全局唯一</span>\n<span class="k">feature_id</span>: feature002         <span class="c"># 挂在需求的哪个功能点下</span>\n<span class="k">code_id</span>:    code-014           <span class="c"># 对应技术方案里哪处改动</span>\n<span class="k">类型</span>:       功能用例\n<span class="k">前置</span>:       一个可用的项目，一个能访问的目标地址\n<span class="k">步骤</span>:       1. 新建节点  2. 填 URL，认证选 BASIC  3. 保存并执行\n<span class="k">验证点</span>:     ① 保存后回读，认证方式和所填一致\n            ② 任务终态为成功，查得到这次请求的日志' }))),
          h('p', { style: { margin: '16px 0 10px' }, html: '为什么非要 <code>feature_id → code_id → case_id</code> 这串编号？因为有了它，「漏没漏」就从靠人记变成了能查。点点看：' }),
          traceDemo()),

        section('核心动画：一批用例是怎么生成出来的', { hint: '点「下一步」，或者点上面的步骤直接跳' },
          h('p', { html: '整条流程是一个固定的 workflow（工作流：步骤和顺序写死，模型只在每一步里面干活）。一共七步，人只在第 6 步重度介入。' }),
          mainAnimation(scope)),

        section('动手试试：一个测试点，怎么变成一组用例', { hint: '四个标签，每个都能点' },
          h('p', { html: '「按测试设计方法展开」听着玄，其实就是几种<b>挑值的套路</b>。前三种是测试行业用了几十年的通用方法，第四种是项目里把它们组织起来的方式。' }),
          tabs(scope, [
            { label: '① 等价类 + 边界值', render: mEq },
            { label: '② 状态机', render: mFsm },
            { label: '③ 两两组合', render: mPair },
            { label: '④ 维度矩阵（项目里的做法）', render: mMatrix },
          ])),

        section('动手试试：评审台账，AI 写的用例和资深测试差在哪', { hint: '230 个方块 = 230 条用例，点方块或数字' },
          h('p', { html: '「AI 写用例靠不靠谱」不用争，看评审记录就行。下面每个方块是 AI 交上来的一条用例，颜色是资深测试评审后的结论。' }),
          ledger(scope),
          h('h4', { style: { margin: '20px 0 10px' } }, '三类差距，三种补法'),
          cards([
            { icon: '✂️', title: '多写了（删 51 条）', html: '构造不出来的、该归专项的、重复的、需求没定义的。<br><b>补法：</b>质量门禁加硬失败规则，重复、没有业务预期、不可构造的直接拦掉，不进人工评审。', tone: 'bad' },
            { icon: '🧩', title: '漏写了（补 15 条）', html: '跨模块串联、隐含业务语义。<br><b>补法：</b>把资深经验和历史漏测反解成维度矩阵，按「功能点 × 维度」展开，再让 Review Agent 交叉查漏。', tone: 'blue' },
            { icon: '✏️', title: '写偏了（改 61 条）', html: '方向对但细节不对。<br><b>补法：</b>评审时给改动打四类标（改预期 / 改步骤 / 改参数 / 删冗余），高频的沉淀成一正一反的示例规则。', tone: 'warn' },
          ])),

        section('从 39% 到 86%：我们具体做了什么把准确率和采纳率拉上去', { hint: '试点 5 步拆解与实账测算 · 团队 66.3% → 86% 改造动画' },
          h('p', { html: '面试官最爱追问：「<b>你们到底做了哪些具体动作，把采纳率/准确率从多少提到多少？</b>」下面左边把我们试点 230 条台账的每步工程收益和门禁测算拆给你看，右边看生产大盘如何突破 60% 瓶颈拉到 <b>86% 采纳 / 85.13% 渗透</b>：' }),
          liftWaterfallStage(scope)),

        section('动手试试：全新接口没有任何样本，入参怎么造', { hint: '切换字段状态和做法，看 AI 写出什么' },
          h('p', { html: '老接口好办：线上有真实请求可以参考。<b>全新接口</b>一条线上流量都没有，字段含义也可能还没定。这时候让 AI 写请求，它会怎么做？先用 A 做法看一眼，再切到 B。' }),
          fieldLab(scope),
          callout('idea', '核心就一句：把入参的来源，从「线上流量」换成「契约」', '没有样本，就不靠样本。接口的 schema（字段表）一定拿得到，AI 只在契约给定的取值范围里组合。而且并不是整条用例都要等：存量系统做新需求，一条链路里的接口大多是老接口，技术方案评审完就能写；占位符只留给那一两个新接口。'),
          h('h4', { style: { margin: '18px 0 10px' } }, '契约到手之后，入参是这样造出来的'),
          h('div', { class: 'cg-scroll' }, table(['动作', '项目里怎么做', '业界对应的成熟做法'], [
            ['<b>提测前过契约门禁</b>', '技术方案评审时，新接口的 OpenAPI 要写清字段语义、枚举、约束，每个接口至少一组合法 example。做成 lint（自动检查规则）接进流水线，缺了直接红', 'Spectral 这类 OpenAPI lint 接进 CI'],
            ['<b>按字段类型机器生成</b>', '引用型（项目 ID、数据源 ID）用造数 CLI 真实创建；约束型按 schema 自动出边界值、非法类型、缺必填；自由语义型（表达式、JSON 配置）拿 example 当种子做变体', 'Schemathesis：先用 example，再按约束覆盖边界'],
            ['<b>接口依赖自动推</b>', '从 schema 推出谁产出、谁消费：创建返回的 ID 交给后面的提交和查询，串成有先后的调用序列', '微软 RESTler 的依赖推断'],
            ['<b>有页面的先跑 UI</b>', 'AI 在页面上跑一遍主流程，把前端发出的真实请求录下来，当第一批样本反补给 API 用例', 'Playwright 自带的 HAR 录制'],
            ['<b>跑通一次就回灌</b>', '第一个成功的请求和响应存进知识库，400 的报错回填到字段约束。第二轮起就不再是零样本', '——'],
            ['<b>纯后端、没页面</b>', '找调用方：让调用方把「准备怎么调、期望什么返回」写成契约，服务端拿它回放验证', 'Pact 的消费者驱动契约'],
          ])),
          h('p', { class: 'small muted', style: { marginTop: '8px' }, html: '怎么知道 AI 造对了？看服务端怎么回：合法入参要成功，并且按 <code>request_id</code> 查得到落库；非法入参要拿到契约里写明的错误码，不能是 5xx。' })),

        section('三个设计决策，为什么这么定',
          h('div', { class: 'grid c3' },
            h('div', { class: 'card' }, h('h4', null, '预期值只认两个来源'),
              h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '断言的预期只来自<b>需求验收点</b>和<b>接口契约</b>。不让 AI 先跑一遍、把实际返回抄成预期，那等于把 bug 抄成标准答案。读代码也只用来决定「怎么调、往哪看」，否则就是代码自己验证自己。' })),
            h('div', { class: 'card' }, h('h4', null, '编号只管追溯，不管测全'),
              h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '<code>feature_id</code> 保证每个功能点至少有用例，但证明不了测全了。测全交给维度矩阵 + Review Agent，再用增量代码覆盖率兜底。各管一件事，不互相冒充。粒度的原则：一个编号至少对应一条能独立黑盒验证的业务行为。' })),
            h('div', { class: 'card' }, h('h4', null, '评审后必须冻结'),
              h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '链路上每一环都有折损，连着乘下去剩不了多少。评审冻结相当于<b>把基线重置回 100%</b>：下游拿到的是人确认过的输入，上游的折损不往下传。所以人工只放在这一处，其它环节人只看例外。' })))),

        section('踩过的坑',
          beforeAfter({
            before: { title: '一个会话写到底', html: '<ul><li>一个会话里连续写三四百条用例</li><li>前面还稳，写到后面开始<b>编造前面根本不存在的字段和证据</b></li><li>这叫长上下文幻觉：对话太长，模型记混了</li></ul>' },
            after: { title: '拆小会话 + 共用契约', html: '<ul><li>一个会话只写十条左右</li><li>所有会话共用同一份 <code>feature_id</code> 契约，口径不会各写各的</li><li>最后汇总去重</li></ul>' },
          }),
          h('div', { style: { height: '12px' } }),
          beforeAfter({
            before: { title: '信息不够也硬生成', html: '<ul><li>只有一句话需求，直接让 AI 出用例</li><li>缺的信息 AI 全靠猜，评审时大面积返工</li><li>深层架构改造让 AI 一步直出，只会贴着需求字面写</li></ul>' },
            after: { title: '先补齐，再生成', html: '<ul><li>先按必答项反问：数据源、调度周期、失败重试策略。缺契约、缺验收条件就列出来找产品补</li><li>需求自相矛盾的写进 <code>blocked_generation_tasks</code> 抛回评审</li><li>架构改造类先让 AI 出「状态流转图 + 影响面」，人确认后再生成用例</li></ul>' },
          }),
          callout('info', '现在的边界', '需求澄清分三层：必答项强制（已做，靠 <code>feature_id</code>）、断言维度强制校验（已做）、让模型给需求文档做「可测性评审」（还没产品化，目前靠人工评审兜底）。用例生成的效果在不同需求类型上差别很大：接口规整的 OpenAPI 类最好，常规前后端需求次之，架构改造类最难。')),

        section('另一条线：直接读 OpenAPI 文档生成接口用例', { hint: '累计新增 92 条' },
          h('p', { html: '上面讲的是「一个需求进来」的流程。还有一条更直接的线：对外开放的接口本来就有 OpenAPI 规范文档（一份机器能读的接口说明书），那就让 Skill 直接读它来生成接口用例。这条线是我个人开发的，累计新增 <b>92 条</b>接口用例。' }),
          h('div', { class: 'card' }, h('div', { class: 'cg-steps' },
            h('div', { html: '<span><b>读规范文档</b>：每个接口的路径、方法、入参字段、类型、枚举、必填、响应结构。</span>' }),
            h('div', { html: '<span><b>先出正向用例</b>：有 example 的直接用；引用型字段去环境里拿真实 ID。</span>' }),
            h('div', { html: '<span><b>再按约束出反向用例</b>：边界值、非法类型、缺必填，预期是契约里写明的错误码。</span>' }),
            h('div', { html: '<span><b>串成序列</b>：创建 → 查询 → 修改 → 删除，前一步的返回值喂给后一步。</span>' }))),
          h('p', { class: 'small muted', style: { marginTop: '8px' } }, '这四步是按契约生成接口用例的通用套路；规范文档越规整，生成出来的用例越不用改。')),

        section('业界全景：国内外大厂与 GitHub 开源怎么把采纳率/准确率拉上去', { hint: '切「大厂实战 / GitHub 开源」两个阵营，看 10 组真实跃迁动画与涨幅榜' },
          h('p', { html: '走出单个项目，把国内外头部大厂与 GitHub 开源框架的<b>真实前后实测涨幅与消融实验</b>摆在一起，三条硬共识一目了然：<b>① 纯 PRD 贡献上限仅 ~60%，采纳率首先是上下文供给问题；② 决定上限的是「理解前置 + 机器裁决闸门」而不是盲目换模型；③ 执行/覆盖率闭环与缺陷回流决定了能否稳定突破 80%+。</b>' }),
          industryCaseGenAtlas(scope)),

        section('指标体系与持续优化：怎么定指标、怎么突破「55% 采纳率撞墙」', { hint: '四层指标与分母实验 · 55% 撞墙模拟器 · 症状诊断台' },
          h('p', { html: '衡量 AI 用例生成绝不能只报一个模糊的「采纳率」。下面三个互动实验室把行业里最容易踩的<b>分母混用、55% 撞墙、空断言刷分</b>全部拆开，动手调一调就能看清每个提升动作到底撬动哪一层指标：' }),
          caseGenMetricsLab(scope)),

        section('落到具体业务怎么做：90 天实操清单、拉采纳率的 7 招与人力 ROI 账', { hint: '90 天落地节奏 · 7 招人力性价比表 · 业务 ROI 计算器' },
          h('p', { html: '抛开概念，真把 AI 用例生成落到一个具体业务线里，最现实的三个问题是：<b>第 1 天先干啥？采纳率卡在 40% 到底有哪些接地气的拉升办法？这些办法要吃掉多少 QA / 测开人力、多久才能回本？</b>下面直接算清真账：' }),
          businessRolloutLab(scope)),

        section('考考你',
          quiz({ q: '全新接口，线上没有任何样本，其中一个字段的枚举值契约还没定。AI 该怎么写这条用例？', opts: [
            { t: '参考隔壁相似接口的枚举，先填一个跑跑看', why: '这正是要禁止的：拿相邻接口猜请求。脚本会顺利生成，然后一跑就 400，或者更糟，碰巧跑通。' },
            { t: '字段打 CONTRACT_PLACEHOLDER，用例停在设计门禁，不生成脚本', ok: true, why: '占位符只占接口契约，验证点和预期断言照常写死。等代码合入后回填真实值，占位符清零才开跑。' },
            { t: '这条用例先不写，等接口上线了再补', why: '没必要等。要验证什么、预期是什么，需求里已经有了，现在就能写。缺的只是一个契约值。' },
          ] }),
          quiz({ q: '评审删掉的 51 条用例，主要说明 AI 的什么问题？', opts: [
            { t: '格式老写错，字段不全', why: '格式和必填是校验器脚本管的，到不了人工评审这一步。' },
            { t: '不知道什么测得了、什么该在这里测、什么别处已经测过', ok: true, why: '51 = 构造不出来 14 + 归专项 11 + 重复 12 + 需求未定义 4 + 已有通用能力 10。全是「判断」上的问题，不是「书写」上的。' },
            { t: '写得太少，覆盖不够', why: '写得少对应的是人工补的那 15 条。删掉的 51 条恰恰是写多了。' },
          ] }),
          quiz({ q: '一条用例断言里的「预期值」，应该从哪来？', opts: [
            { t: '让 AI 先调一次接口，把实际返回记下来当预期', why: '如果接口现在就有 bug，这等于把 bug 抄成了标准答案，以后永远测不出来。' },
            { t: '读实现代码，看它会返回什么', why: '那是代码自己验证自己。代码只用来决定怎么调、往哪里看。' },
            { t: '需求验收点和接口契约', ok: true, why: '预期只认这两个来源。没有具体预期值时，可以验关系：创建后一定查得到，删除后一定查不到。' },
          ] }),
          quiz({ q: 'Meta TestGen-LLM 单次生成的原始良品率只有 4%–5%，为什么最终工程师的接受率却高达 73%？', opts: [
            { t: '因为 Meta 用了参数量最大的神秘私有模型', why: '单次原始良品率只有 4%–5%，恰恰说明模型本身远不完美。' },
            { t: '因为前端有一条三级自动化闸门（构建 → 连续 5 次稳定通过 → 带来覆盖增量），把 95% 垃圾拦在了人眼之前', ok: true, why: '决定成败的不是生成端，而是裁决端。把机器能判的关口前置，人只审高纯度候选，接受率和评审质量才会同时飙升。' },
            { t: '因为强制要求工程师把 AI 生成的用例全部点接受', why: '强制全采纳只会制造橡皮图章和大量垃圾测试资产，Meta 接受率来自真实的生产合入决策。' },
          ] }),
          quiz({ q: '某团队汇报 AI 用例采纳率达到 98%，但上线后漏测率一点没降，最可能发生了什么？', opts: [
            { t: 'AI 生成的用例已经完美无缺，只是线上故障太刁钻', why: '98%–100% 的超高采纳率反而是最典型的异常信号，绝不能直接当成完美。' },
            { t: '存在口径注水或评审失灵：比如把大幅重写算进采纳、存在性空断言过多、或人审变成橡皮图章', ok: true, why: '必须配套分母纪律（直接采纳/轻改/重写严格分开）和反刷分监控（空断言占比、评审耗时异常、北极星看真实缺陷检出率）。' },
            { t: '说明用例还写得不够多，应该把生成条数翻倍', why: 'Google 大规模 CI 数据表明历史用例仅 1.23% 真正抓到过 Bug；低质量扩量只会把评审疲劳和维护噪声翻倍。' },
          ] }),
          quiz({ q: '接手一条新业务线推 AI 用例生成，目前采纳率只有 38%，团队人力紧张，第一步性价比最高的动作是？', opts: [
            { t: '立刻投 20 人日收集数据微调一个业务专属大模型', why: '上下文和交互还没理顺就微调模型，人力最重、边际收益最低，还容易把过时逻辑焊进模型。' },
            { t: '先把全公司几百篇历史文档一股脑导入向量库做 RAG', why: '过时文档和跨域规则混在一起检索只会制造「跨业务串味」，既耗人力清洗又拉低准确率。' },
            { t: '抽 50–100 条被删改用例做错题聚类，配 10 组正反例 Few-Shot + 改成「测试点先行」两步交互 + PRD 缺项反问', ok: true, why: '这三招合计只要 4–7 人日，几乎零持续维护成本，就能先干掉 70% 的格式、粒度和需求缺项丢分，把采纳率快速拉到 60%+，再决定是否为高频核心域沉淀规则卡片。' },
          ] })),

        section('面试时怎么讲清楚：从多少提到多少 + 避坑翻牌', { hint: '三步标准答法 · 行业四大杠杆 · 四张必避话术红牌' },
          caseGenInterviewCoach(scope)));
    },
  });
})();
