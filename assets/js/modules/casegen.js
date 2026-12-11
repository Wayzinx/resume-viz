/* 用例生成：从需求文档到一批能评审的测试用例 */
(function () {
  'use strict';
  const { h, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, code, legend, table, stage, diagram, player, whenVisible } = Viz;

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
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：一个读书飞快的出题助教', '期末要出卷子。你给新来的助教三样东西：<b>教材</b>、<b>教学大纲</b>、<b>答题卡格式</b>，再给他一间随时能去翻的<b>资料室</b>。他一晚上就能交上来一大摞题。但教研组长还得过一遍：有的直接用，有的改改再用，有的划掉，再亲手补几道他想不到的综合题。组长签完字，卷子就定稿了，谁也不能再偷偷改。<br>这里：助教 = 用例生成 Agent，教材 = 需求文档，大纲 = 技术方案，答题卡格式 = 接口契约，资料室 = 知识库，组长过一遍 = 人工评审，定稿 = 冻结。'),
          metrics([
            { v: '230', u: '条', l: 'AI 交给人工评审的用例', n: 'AI 闭环试点需求，v2.1 用例评审', tone: 'violet' },
            { v: '118 / 61 / 51', l: '保留 / 修订 / 删除', n: '三个数加起来正好 230', tone: 'orange' },
            { v: '15', u: '条', l: '资深测试另外补的', n: '全是跨模块链路串联，和需求没明写的隐含业务语义', tone: 'blue' },
            { v: '92', u: '条', l: 'OpenAPI 文档生成的接口用例', n: '另一条线：读 OpenAPI 规范文档自动生成，累计新增', tone: 'aqua' },
          ])),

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
          ] })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「用例生成我做成了 Skill，输入是冻结的需求、技术方案、接口契约，加上知识库。最硬的数是试点需求的评审台账：AI 交了 <b>230 条</b>，保留 118、修订 61、删除 51，资深测试另补 15 条。删的主要是构造不出来、该归专项和重复，补的全是跨模块串联和隐含语义，所以我把这两类反解进了维度矩阵。全新接口没有样本，就把入参来源从线上流量换成契约，没定的字段打占位符，不让 AI 猜。」'),
          callout('pit', '别踩的坑', '被问「全新接口」时先把限定条件说回去，别答成「去线上捞流量」。采纳率不要随口报一个百分比：不同需求类型差别很大，而且「不改直接用」和「保留加修订」是两个口径。报评审台账的四个绝对数更稳。')));
    },
  });
})();
