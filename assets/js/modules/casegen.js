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
      if (hit.length) msg.innerHTML = '<b>' + FE[i][0] + '（' + FE[i][1] + '）</b>下面挂着 ' + hit.length + ' 条用例。需求改动时先复核这几条，再检查跨模块依赖。';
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
          desc: '试点按能否转成 UI 或 API 自动化重审了 <b>230 条旧版用例</b>。保留 118 条、修订 61 条、移出 51 条，另补 15 条。评审时需要复核前置、步骤与预期是否相符。',
          dur: 10000,
          async enter(ctx) {
            base();
            d.set(['g6', 'human'], 'active');
            d.badge('rv', '交 230 条', 'violet');
            d.note('n1', { x: NC.x, y: NC.y, tone: 'orange', text: '旧版共 230 条\n逐条评审保留、修订和移出原因' });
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
            d.note('n1', { x: NC.x, y: NC.y, tone: 'good', text: '230 = 保留 118 + 修订 61 + 删除 51\n本轮另增 15 条，新版共 194 条\n包括重试、超时、参数和跨模块引用' });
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
      msg.innerHTML = '<b>③ 打回补齐。</b>对空白格逐一核实。补上遗漏的风险，不适用的写明理由，避免机械凑齐每一格。';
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
      { k: 'dup', n: 12, label: '重复', eg: '同一入口、角色和空值条件下，两条用例只在标题措辞上有差异', src: '示意',
        html: '需要核实两条用例的前提、操作与预期是否等价。标题相似只说明值得比较。', fix: '质量门禁里加硬失败规则：只有前提、动作和断言都相同才建议合并。边界条件不同的继续保留。' },
      { k: 'undef', n: 4, label: '需求未定义', eg: '「请求失败后自动重试 3 次」——需求文档里根本没写重试策略，预期是 AI 自己补的', src: '示意',
        html: '需求没说的行为，AI 自己编了一个预期。这种用例最危险：<b>跑过了也不代表对</b>。', fix: '提测前加可测性准入：每个功能点要答得上「入参能不能构造、前置数据能不能造、结果能不能判定」。答不上的抛回需求评审。' },
      { k: 'have', n: 10, label: '已有通用能力', eg: '「节点重命名后列表同步刷新」——所有节点类型共用的平台能力，早有回归用例', src: '示意',
        html: '平台的通用能力已经有用例在测了，不用为每个新需求再写一遍。AI 不知道「别处测过」。', fix: '关联已有回归用例并检查适用版本，发现覆盖缺口再新增。' },
    ];
    const CAT = {
      keep: { n: 118, label: '保留', html: '对齐两版的 12 列内容，97 条逐列相同，21 条只调整了测试层。标题、前置、步骤和预期都保持一致。' },
      rev: { n: 61, label: '修订', html: '42 条改了预期，33 条改了步骤，两组有重叠。有些修改会改变测试目标，需对照原风险逐项检查。' },
      del: { n: 51, label: '移出', html: '22 条重复、合并或已有覆盖，25 条涉及环境能力或专项范围，4 条待澄清。切换到「移出原因」查看示例。' },
      add: { n: 15, label: '新增', html: '包括重试开关、总超时、参数引用和输入边界。15 / 194 = 7.7% 表示新版中新增条数的占比。关键风险可能被多条覆盖，也可能两版都没发现。' },
    };
    const kinds = [];
    for (let i = 0; i < 118; i++) kinds.push(['keep']);
    for (let i = 0; i < 61; i++) kinds.push(['rev']);
    WHY.forEach((w) => { for (let i = 0; i < w.n; i++) kinds.push(['del', w.k]); });
    const r = rng(11);
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = kinds[i]; kinds[i] = kinds[j]; kinds[j] = t; }

    let view = 'rev', sel = null, shown = kinds.length, run = null;
    const cells = kinds.map((k) => { const c = { cat: k[0], why: k[1] }; c.el = h('button', { type: 'button', tabindex: '-1', 'aria-label': CAT[c.cat].label, class: 'cg-cell', onclick: () => pick(view === 'why' && c.why ? c.why : c.cat) }); return c; });
    const adds = []; for (let i = 0; i < 15; i++) adds.push(h('button', { type: 'button', tabindex: '-1', 'aria-label': '新增', class: 'cg-cell', onclick: () => pick('add') }));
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
      Object.values(statEls).forEach(({ el }) => { el.disabled = !done; });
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
      if (view === 'raw') detail.append(h('h4', null, '旧版有 230 条用例'), h('p', { html: '每个方块是一条用例。光看这一片，分不出哪条能用、哪条该删。点上面的<b>「评审之后」</b>，看本轮的处理结果。' }));
      else if (w) detail.append(h('h4', null, w.label + ' · ' + w.n + ' 条'), h('p', { html: w.html }), h('div', { class: 'cg-eg' }, chip(w.src, w.src === '示意' ? 'gray' : 'blue', true), w.eg), h('p', { html: '<b>怎么治：</b>' + w.fix }));
      else if (CAT[sel]) detail.append(h('h4', null, CAT[sel].label + ' ' + CAT[sel].n + ' 条'), h('p', { html: CAT[sel].html }));
      else if (view === 'why') detail.append(h('h4', null, '移出的 51 条，分五类'), h('p', { html: '选择分类或彩色方块，查看哪些应复用旧用例、哪些转专项、哪些还要补条件。' }));
      else detail.append(h('h4', null, '230 = 118 + 61 + 51'), h('p', { html: '点上面的数字，或者点左边任意一个方块，看这一类是怎么回事。下面虚线框里的 15 个是本轮新增。' }));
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
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) sweep = false;
      if (!sweep) { shown = cells.length; paint(); return; }
      for (shown = 0; shown < cells.length; shown += 5) { paint(); await sc.sleep(30); }
      shown = cells.length; paint();
    }
    const pickSeg = seg({
      options: [{ value: 'raw', label: '评审之前' }, { value: 'rev', label: '评审之后' }, { value: 'why', label: '移出原因' }],
      value: 'rev', onChange: (v) => setView(v, false),
    });
    const st = stage({
      bar: [pickSeg, h('span', { class: 'grow' }), btn('▶ 重放评审', { sm: true, kind: 'primary', onClick: () => setView('rev', true) })],
      body: h('div', { class: 'cg-ledger' },
        h('div', null,
          h('div', { class: 'cg-grid' }, cells.map((c) => c.el)),
          h('div', { class: 'cg-tl', style: { marginTop: '12px' } }, '本轮评审新增的 15 条'),
          h('div', { class: 'cg-add-box' }, h('div', { class: 'cg-grid' }, adds))),
        h('div', { class: 'col' }, stats, whys, detail)),
      foot: h('span', null, '条数来自试点 v2.1 评审台账。方块位置仅作示意，点选后按分类查看。'),
    });
    paint();

    return st.el;
  }

  /* 业务知识示例与交互均在本地运行，切换页签时保留选择。 */
  function caseKnowledgeLab(scope) {
    const block = (...kids) => h('div', { class: 'col' }, kids);
    const line = (...kids) => h('div', { class: 'row' }, kids);
    const note = (...kids) => h('div', { class: 'ck-note' }, kids);
    const panel = (...kids) => h('div', { class: 'ck-panel col' }, kids);
    const row = (label, text) => h('div', { class: 'ck-pair' }, h('b', null, label), h('div', null, text));
    const status = (tone, label, ...kids) => h('div', { class: 'ck-status' }, chip(label, tone), h('div', null, kids));
    function choose(label, names, active, change) {
      const buttons = names.map((name, i) => h('button', {
        type: 'button', class: i === active ? 'on' : '', 'aria-pressed': String(i === active),
        onclick() {
          buttons.forEach((b, j) => {
            b.classList.toggle('on', i === j);
            b.setAttribute('aria-pressed', String(i === j));
          });
          change(i);
        },
      }, name));
      return h('div', { class: 'seg', role: 'group', 'aria-label': label }, buttons);
    }

    let format = 0, wrongSummary = false;
    function storage(el) {
      const preview = h('div', { 'aria-live': 'polite' });
      function show(i) {
        format = i;
        if (i === 0) {
          preview.replaceChildren(block(
            line(chip('现有做法', 'aqua'), h('b', null, '手动运行任务规则.md')),
            note('WIKI-TASK-01 · 生效中 · 来源为验收条款 R1–R3 和接口契约 v2'),
            row('R1', '操作者须有项目写权限。'),
            row('R2', '已下线任务默认拒绝运行，返回 TASK_STATUS_INVALID。'),
            row('R3', '例外仅限演练环境。有效白名单内的任务传 dry_run=true，可只读试跑一次，返回 DRY_RUN_OK。'),
            note('关联页　任务生命周期状态机 · 白名单管理 · RunTaskNow 契约')
          ));
          return;
        }
        const check = h('div', { role: 'status' });
        const simulate = h('input', { type: 'checkbox', onchange: validate });
        simulate.checked = wrongSummary;
        function validate() {
          wrongSummary = simulate.checked;
          check.replaceChildren(wrongSummary
            ? status('bad', '拦截', '摘要写了必填，v2 契约允许省略。修正摘要，撤回“缺参必失败”的用例。')
            : status('good', '一致', '摘要和契约都允许省略 dry_run，省略时按 false 处理。'));
        }
        preview.replaceChildren(block(
          line(chip('改进建议', 'violet'), h('b', null, '把规则拆成可校验的字段')),
          code('id: R3\nsource: 验收 R3 + RunTaskNow@v2\nwhen: [有写权限, 已下线, 演练环境, 白名单有效, dry_run=true]\nexpect: DRY_RUN_OK\ndry_run: {required: false, default: false}'),
          note('合入前校验规则编号、来源和适用版本，再逐项对照原始契约。'),
          h('label', { class: 'ck-check' }, simulate, '模拟目录摘要误写成“dry_run 必填”'), check
        ));
        validate();
      }
      el.append(block(
        line(chip('示意需求', 'blue'), h('b', null, '已下线的任务还能点「重跑」吗？')),
        h('div', { class: 'grid c2' },
          block(h('h4', null, 'Git 仓库里的三处记录'),
            row('原文', 'raw/ 只读留档，保留评审通过的需求和接口契约。'),
            row('正文', 'wiki/ 按业务主题写 Markdown。页头记录 ID、模块、别名、来源、负责人和状态，正文把前提、规则、例外写在一起。'),
            row('索引', 'index.md 登记摘要和路径。术语表把「重跑」「手动运行」映射到 RunTaskNow。'),
            note('目录帮助找页，断言要回到对应版本的验收条款或契约。运行时的任务 ID 从环境现查。')),
          panel(line(choose('知识表示方式', ['规则卡', '机器校验示例'], format, show)), preview))
      ));
      show(format);
    }

    const sources = [
      ['手动运行规则', '验收 R1–R3 · 写权限、默认拦截与试跑例外'],
      ['RunTaskNow 契约', 'v2 · dry_run 可选，默认 false，含返回码'],
      ['任务生命周期状态机', '验收 S1 · 只读试跑不恢复定时调度'],
      ['白名单管理', '验收 W1 · 最长有效 24 小时，到期自动回收'],
    ];
    const claims = [
      ['省略 dry_run，按普通重跑拒绝，返回 TASK_STATUS_INVALID。', [0, 1], 'R2 + v2'],
      ['白名单有效，传 dry_run=true，返回 DRY_RUN_OK。', [0, 1], 'R3 + v2'],
      ['试跑成功后回读，任务仍为 OFFLINE，定时调度仍关闭。', [0, 1, 2], 'R3 + v2 + S1'],
      ['白名单已到期，再传 dry_run=true 也应拒绝。', [0, 1, 3], 'R2、R3 + v2 + W1'],
    ];
    let route = 0;
    const picked = new Set([0, 1]);
    function retrieval(el) {
      const path = h('div', { class: 'ck-note', 'aria-live': 'polite' });
      const result = h('div', { class: 'col', 'aria-live': 'polite' });
      const boxes = sources.map(([title, detail], i) => {
        const input = h('input', { type: 'checkbox', onchange() {
          if (input.checked) picked.add(i);
          else picked.delete(i);
          refresh();
        } });
        return h('label', { class: 'ck-check ck-source' }, input, h('div', null, h('b', null, title), note(detail)));
      });
      function refresh() {
        boxes.forEach((box, i) => {
          box.firstChild.checked = picked.has(i);
          box.classList.toggle('ck-picked', picked.has(i));
        });
        const matches = claims.map(([, deps]) => deps.filter(i => !picked.has(i)));
        const ready = matches.filter(missing => !missing.length).length;
        result.replaceChildren(
          h('b', null, '有依据的断言 ' + ready + ' / ' + claims.length + ' 条'),
          ...claims.map(([text, , ref], i) => {
            const missing = matches[i];
            return missing.length
              ? status('warn', '缺失', text, note('暂缓生成，缺少' + missing.map(k => sources[k][0]).join('、')))
              : status('good', '已支持', text, note('依据　' + ref));
          }),
          status('violet', '待确认', '请求在到期前发出，到期后才校验，以哪个时刻为准？', note('现有条款未定义，交给需求负责人确认。'))
        );
      }
      function select(ids) {
        picked.clear();
        ids.forEach(id => picked.add(id));
        refresh();
      }
      function start(i) {
        route = i;
        select(i ? [0, 1, 2] : [0, 1]);
        explain();
      }
      function explain() {
        path.textContent = route
          ? '用需求 ID 直达关联页，首轮读到规则、契约和状态机。再从 R3 追到白名单管理页，查有效期。'
          : '从新需求提取「调度、重跑、已下线」，查别名得到 RunTaskNow。扫 index.md，用 grep 查接口名，筛掉过期或不适用的版本，整篇读规则和契约。沿 R3 追查状态机和白名单有效期。';
      }
      el.append(block(
        line(choose('检索入口', ['新需求 · 还没有需求页', '已有需求页'], route, start)), path,
        note('本例固定为演练环境、已下线任务、操作者有写权限。勾选读到的证据，看哪些预期可以写进用例。'),
        note('这里按预设依赖演示断言与依据的关系。实际评估还要记录检索命中、漏查的规则和错误引用。'),
        h('div', { class: 'grid c2' },
          block(line(h('b', null, '本轮读取的证据'), chip('交互示例', 'blue')), boxes,
            line(btn('沿关联补齐', { kind: 'primary', onClick: () => select(sources.map((_, i) => i)) }),
              btn('回到首轮', { onClick: () => start(route) }))),
          panel(result)),
        note('新需求经确认后，把本次采用的规则、来源版本和关联页挂到需求 ID，便于下次复查。')
      ));
      explain();
      refresh();
    }

    const triggers = [
      ['变更', '接口调整了错误码，同一轮找出受影响的规则页，7 天内复核。'],
      ['操作经验', '发现试跑需要额外权限，先核实验收条款，确认后补到原规则页。'],
      ['需求准出', '关联需求、契约、代码变更、用例和测试报告，整理本次新增的例外。'],
      ['失败归因', '错误码与预期不符，先核对环境和版本，区分实现缺陷与知识过期。'],
    ];
    let trigger = 3, version = 0;
    function updates(el) {
      const reason = h('div', { class: 'ck-note', 'aria-live': 'polite' });
      function showTrigger(i) { trigger = i; reason.textContent = triggers[i][1]; }
      const decision = h('div', { role: 'status' });
      function decide(i) {
        version = i;
        const choices = [
          ['warn', '待核实', '保留两份证据，暂停改写断言。先核对请求命中的服务版本、灰度范围和生效时间。'],
          ['bad', '疑似缺陷', '目标仍执行 v1 契约，保留 TASK_OFFLINE 预期。复现后提缺陷，修复后按原断言重跑。'],
          ['good', '按版本更新', '已确认 v2 契约获批且对本环境生效。v2 用例按新契约断言 TASK_STATUS_INVALID，v1 仍按原契约回归。'],
        ];
        decision.replaceChildren(status(...choices[i]));
      }
      el.append(block(
        line(chip('现有流程', 'aqua'), h('b', null, '哪些信号会触发知识复核？')),
        line(choose('更新来源', triggers.map(item => item[0]), trigger, showTrigger)), reason,
        panel(line(chip('冲突示例', 'orange'), h('b', null, '已下线任务普通重跑，错误码变了')),
          h('div', { class: 'grid c2' },
            block(h('b', null, '原用例预期 · 冻结契约 v1'), code('TASK_OFFLINE')),
            block(h('b', null, '本次观察 · 接口实测示意'), code('TASK_STATUS_INVALID'))),
          note('实测只能描述这次请求的表现。切换核实结果，看看是否需要改动预期。'),
          line(choose('目标环境的生效版本', ['版本未知', '仍适用 v1', '已确认 v2 生效'], version, decide)), decision),
        row('人审 MR', '确认规则有变后，附上验收点或契约、版本及生效范围，更新正文和索引。保留旧版供追溯。'),
        row('回归', '重问“普通重跑返回什么”，检查是否引用了目标版本。再跑普通拒绝和白名单试跑，核对错误码及调度状态。'),
        line(chip('改进建议', 'violet'), note('接入合并和发版事件，自动创建复核任务。涉及预期的变更仍须人审。'))
      ));
      showTrigger(trigger);
      decide(version);
    }

    const lab = tabs(scope, [
      { label: '① 业务知识怎么存', render: storage },
      { label: '② 新需求怎么召回', render: retrieval },
      { label: '③ 变更后怎么更新', render: updates },
    ]);
    return h('div', { class: 'cg-knowledge' }, lab);
  }

  /* 两版用例核对、过滤推演与团队前后对照 */
  function liftWaterfallStage(scope) {
    function reviewTab(el) {
      const routes = {
        conflict: '前置仍写着「第二次成功」，预期却要求「三次都失败」。测试环境只能稳定返回同一种结果，改写后丢失了恢复路径。冻结前要核对前置、步骤和预期能否同时成立。',
        recover: '保留原测试点。让模拟服务按顺序返回失败、成功。断言总共请求 2 次，最终成功，且没有第 3 次请求。环境暂不支持按序返回时，单列为待补条件。',
        exhaust: '另建耗尽用例。把前置改成每次都返回可重试的错误。断言首次请求加 2 次重试共 3 次，最终失败，且没有第 4 次请求。恢复路径仍须单独验收。',
      };
      const advice = h('div', { class: 'cg-verdict warn', 'aria-live': 'polite' }, routes.conflict);
      const route = seg({
        options: [
          { value: 'conflict', label: '找出矛盾' },
          { value: 'recover', label: '验证失败后恢复' },
          { value: 'exhaust', label: '验证重试耗尽' },
        ],
        value: 'conflict',
        onChange: (key) => {
          advice.className = 'cg-verdict ' + (key === 'conflict' ? 'warn' : 'good');
          advice.textContent = routes[key];
        },
      });
      el.append(h('div', { class: 'col' },
        h('div', { class: 'row' }, chip('两版记录核对', 'blue'),
          h('b', null, '按完整编号对齐 230 条旧版和 194 条新版，179 条沿用编号。')),
        metrics([
          { v: '97', u: '条', l: '12 列逐项相同', n: '占旧版 42.2%（97 / 230）', tone: 'good' },
          { v: '21', u: '条', l: '只改了测试层', n: '与前 97 条合计为台账中的 118 条保留', tone: 'blue' },
          { v: '61', u: '条', l: '标为修订', n: '45 条改动标题、前置、步骤或预期，另 16 条只改来源或测试层', tone: 'orange' },
        ]),
        h('div', { class: 'cg-mini-note' },
          '61 条修订中，42 条改了预期，33 条改了步骤，12 条改了标题，3 条改了前置。同一条可改多列，不能相加。仅凭编号沿用，无法区分轻改和重写。'),
        h('div', { class: 'row', style: { marginTop: '6px' } }, chip('匿名示意', 'violet'),
          h('b', null, '6 条按响应状态码设计的重试用例，改完还在测原来的风险吗？')),
        cards([
          { title: '修订前 · 失败后恢复', tone: 'blue',
            html: '<b>前置</b>　最多重试 2 次，首次失败，第二次成功。<br><b>预期</b>　失败 → 成功，任务成功结束。' },
          { title: '修订后 · 重试耗尽', tone: 'orange',
            html: '<b>前置</b>　仍写首次失败，第二次成功。<br><b>预期</b>　失败 → 失败 → 失败，任务失败结束。' },
        ], 2),
        h('div', { class: 'row' }, route), advice));
    }

    function filterTab(el) {
      const total = 230, retained = 179, blocked = 26, sent = total - blocked;
      const pct = (n, d) => (100 * n / d).toFixed(1) + '%';
      const report = h('div', { class: 'col', 'aria-live': 'polite', 'aria-atomic': 'true' });
      function paint(lost) {
        const left = retained - lost;
        const above = left / sent > retained / total;
        const verdict = !lost
          ? '即使 26 条都拦对，沿用的编号仍然是 179 个。比例上升来自送审量减少，实际省时还要计入复核成本。'
          : (above ? '送审后的比例仍高于原先的 77.8%，但' : '送审后的比例已低于原先的 77.8%，且') +
            '少了 ' + lost + ' 条本会沿用的用例。应逐条检查这些用例是否覆盖了独有风险。';
        report.replaceChildren(metrics([
          { v: pct(left, sent), l: '送审后的编号沿用率', n: left + ' / ' + sent + ' 条送审', tone: 'blue' },
          { v: pct(left, retained), l: '原有 179 条还剩多少', n: left + ' / ' + retained + ' 条沿用', tone: lost ? 'orange' : 'good' },
          { v: String(blocked - lost), u: '条', l: '准确拦下的原删除项', n: '另有 ' + lost + ' 条被误拦，共拦下 26 条', tone: 'violet' },
        ]), h('div', { class: 'cg-verdict ' + (lost ? 'warn' : '') }, verdict));
      }
      const control = slider({
        label: '误拦原本会沿用的用例', min: 0, max: blocked, value: 0, step: 1,
        fmt: (v) => v + ' 条', onInput: paint,
      });
      control.input.style.flex = '1 1 120px';
      const presets = [0, 10, 26].map((n) => btn(n === 0 ? '零误拦' : '误拦 ' + n + ' 条', {
        sm: true, onClick: () => { control.set(n); paint(n); },
      }));
      el.append(h('div', { class: 'col' },
        h('div', { class: 'row' }, chip('假设推演', 'orange'), h('b', null, '少送审 26 条，沿用率会怎样变化？')),
        h('div', { class: 'cg-mini-note' },
          '原记录中有 179 / 230 条沿用编号（77.8%）。假设提前拦下 26 条，送审量固定为 204 条，其余评审结论不变。拖动滑块，改变被误拦的条数。'),
        control, h('div', { class: 'row' }, presets), report,
        h('div', { class: 'cg-mini-note on' },
          '用例条数无法换算成风险覆盖率。上线前先让规则标记候选，照常送审，对照实际删改结果查误拦，再核对关键场景和评审、补写总耗时。')));
      paint(0);
    }

    function teamTab(el, sc) {
      const factors = {
        input: '把文档和截图整理成可核对的需求点，再展开用例。可跟踪需求缺项、澄清耗时和整批返工次数。',
        retrieval: '按产品和模块检索历史缺陷，补充触发条件与影响范围。可抽查业务例外是否形成正确断言，以及跨模块场景还需人工补几条。',
        entry: '在已有工单流程中提供生成入口。可分别跟踪多少需求启动了生成、多少完成了评审、多少最终使用了生成结果。',
      };
      const note = h('div', { class: 'cg-verdict', 'aria-live': 'polite' }, factors.input);
      const pick = seg({
        options: [
          { value: 'input', label: '先澄清需求' },
          { value: 'retrieval', label: '按模块检索' },
          { value: 'entry', label: '工单内触发' },
        ],
        value: 'input', onChange: (key) => { note.textContent = factors[key]; },
      });
      el.append(h('div', { class: 'col' },
        h('div', { class: 'row' }, chip('团队前后对照', 'aqua'), h('b', null, '团队同时改了多个环节，数据与单个需求的评审记录分开看。')),
        bars(sc, { max: 100, items: [
          { label: '用例采纳率 · 改造前', value: 66.3, display: '66.3%', tone: 'gray' },
          { label: '用例采纳率 · 改造后', value: 86, display: '86%', note: '提高 19.7 个百分点', tone: 'good' },
          { label: '需求渗透率 · 改造前', value: 30, display: '30%', tone: 'gray' },
          { label: '需求渗透率 · 改造后', value: 85.13, display: '85.13%', note: '提高 55.13 个百分点', tone: 'aqua' },
        ] }),
        h('div', { class: 'row', style: { marginTop: '6px' } }, pick), note,
        h('div', { class: 'cg-mini-note on' },
          '本页未展示两期的分子、分母和需求构成。无法从前后变化单独算出 Wiki 的增益。要验证它，可固定同一批需求、模型、契约和其他工具，只切换 Wiki，隐藏来源后比较关键风险覆盖、预期错误和人工耗时。')));
    }

    return tabs(scope, [
      { label: '① 两版用例核对', render: reviewTab },
      { label: '② 过滤 26 条的代价', render: filterTab },
      { label: '③ 团队改造前后', render: teamTab },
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
              ['该案例的示例数量', '3 个样例最优', '本项目需用自己的评测集选择示例数', 'violet'],
            ],
            why: '裸 Prompt 起步仅 8%；拆 Multi-Agent 控质量、精挑 3 个业务范例对齐风格、靠修改反馈自进化，才跨越组织级实用线。',
            link: '可分别验证分步生成、正反例以及评审反馈的效果。',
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
            note: '按业务实体和跨模块契约补充背景，再检查对边界与例外的覆盖',
            kpis: [
              ['复杂 B 端大盘', '87.77% / 87.48%', '节点级采纳率 87.77%、召回率 87.48%（占比 69.84%）', 'good'],
              ['同模型四阶上下文', '39.1% → 86%', '案例阶段值，不能直接拆成某一项技术的收益', 'violet'],
              ['建模方式对比', '立体 > 平铺 > 切片', '概览+实体+横切契约，中小需求采纳与执行率 90%+', 'aqua'],
            ],
            why: '扁平向量切片容易丢跨模块关系；把产品建成「概览+实体+核心链路横切」立体图谱并导航优先检索，配合输入去噪（删变更日志/会议纪要），可检查跨模块规则是否更完整。',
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
            link: '可以结合本页的等价类、状态机和两两组合，检查生成的样本是否覆盖关键分支。',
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
            why: '单次盲生成几乎打不穿深层条件分支；把真实覆盖率报告和执行报错回提供给模型做多轮闭环，是最硬核的提准杠杆。',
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
        h('div', { class: 'cg-mini-note on' }, h('b', null, '案例中的做法　'), it.why),
        h('div', { class: 'cg-mini-note' }, h('b', null, '本项目可参考　'), it.link));
    }

    const campSeg = seg({
      options: [{ value: 'ind', label: CAMPS.ind.label }, { value: 'oss', label: CAMPS.oss.label }],
      value: 'ind',
      onChange: (v) => { camp = v; cur = 0; rebuildSubPick(); draw(); },
    });
    const st = stage({
      bar: [campSeg, h('span', { class: 'grow' }), chip('案例笔记 · 各项目口径不同', 'gray')],
      body: h('div', { class: 'col' }, subPickBox, svgBox, kpiBox, noteBox),
      foot: h('div', { class: 'col' },
        h('span', null, '阅读时先分清分母。工程师接受的建议、能执行的脚本和被覆盖的分支分别回答不同问题。'),
        h('span', null, '可核对的研究　',
          h('a', { href: 'https://arxiv.org/html/2404.12772v1', target: '_blank', rel: 'noopener noreferrer' }, 'RAGTAG 的场景生成与专家评审'),
          '　·　', h('a', { href: 'https://arxiv.org/html/2504.07244v1', target: '_blank', rel: 'noopener noreferrer' }, 'AutoUAT 的使用反馈与选择偏差'))),
    });
    rebuildSubPick();
    draw();
    return st.el;
  }

  // 每个对照只改动一种输入。C 是诊断召回的旁路，D 回到 B 的自动检索。
  function wikiComparison() {
    const groups = {
      A: ['基础材料', '使用生成当时的需求、技术方案和接口契约。关闭业务 Wiki、历史缺陷和存量用例检索。'],
      B: ['自动查 Wiki', '在 A 组基础上开启现有 Wiki 检索，逐条记录选中的规则、版本与引用它的断言。'],
      C: ['QA 选规则', '用 QA 预先在同一份 Wiki 里选出的规则替换自动召回结果。只给规则，不给用例和答案。'],
      D: ['补历史缺陷', '回到 B 组，再引入同产品、同模块的历史缺陷，提取触发条件、影响范围和复现路径。'],
      E: ['查覆盖和环境', '在 D 组上查询已有用例和测试环境能力。已覆盖的建议复用，暂时造不出的登记受阻或转专项。'],
    };
    const questions = [
      ['A', 'B', 'Wiki 有用吗？', '比较有无 Wiki 时的关键规则命中、正确断言和总工时。', '若 B 少漏关键例外、错误预期没有增加，且节省的工时覆盖维护成本，就有理由保留这类规则。'],
      ['B', 'C', '漏在检索还是生成？', '让自动检索和人工选页使用相同材料与上下文预算。', '若 C 更好，排查别名、索引和依赖漏查。若两组都读到正确规则却写错预期，检查生成与校验。'],
      ['B', 'D', '历史缺陷能补什么？', '看新增的异常、边界、跨模块用例能否复现既知风险。', '若只多了同义用例，先按触发条件和影响范围去重。不要用本次需求完成后发现的缺陷作输入。'],
      ['D', 'E', '能少花多少评审时间？', '记录减少的重复数、转专项去向，以及误拦的独有风险。', '评审用时下降后，再把补写、误拦复核和维护时间加回来。若关键风险消失，追查哪条过滤规则拦掉了它。'],
    ];
    const box = h('div', { class: 'col', 'aria-live': 'polite' });
    const renderGroup = (key) => h('div', { class: 'cg-group' },
      h('div', { class: 'row' }, h('b', { class: 'cg-letter' }, key), h('strong', null, groups[key][0])),
      h('div', { class: 'small' }, groups[key][1]));
    const choices = questions.map(([a, b, label], i) => h('button', {
      type: 'button', class: 'cg-compare-choice', onclick: () => select(i),
    }, h('span', null, a + ' / ' + b), label));
    function select(i) {
      const [a, b, , measure, explanation] = questions[i];
      choices.forEach((choice, n) => choice.setAttribute('aria-pressed', String(n === i)));
      box.replaceChildren(h('div', { class: 'cg-groups' }, renderGroup(a), renderGroup(b)),
        h('div', { class: 'cg-observe' }, h('b', null, '观察指标'), h('span', null, measure)),
        h('div', { class: 'cg-verdict' }, explanation));
    }
    select(0);
    const guard = h('div', { class: 'cg-checks' });
    const advice = h('div', { class: 'cg-verdict', 'aria-live': 'polite' });
    const checks = [
      ['只用首轮生成时的资料', '移除事后补写的需求索引、最终用例、验收报告和复盘。无法还原快照时用新需求做前瞻对照。'],
      ['固定模型、提示词和预算', '保留同一份代码图和实时查询权限。两组使用相同生成、校验与评审流程，仅切换待测输入。'],
      ['独立列风险并盲评', 'QA 先列关键风险，再隐藏组别、打乱顺序评审。按需求配对统计，零产出的需求也保留。'],
    ];
    const inputs = checks.map(([label]) => {
      const input = h('input', { type: 'checkbox', onchange: validate });
      guard.append(h('label', null, input, label));
      return input;
    });
    function validate() {
      const missing = inputs.findIndex(input => !input.checked);
      const done = inputs.filter(input => input.checked).length;
      advice.className = 'cg-verdict ' + (missing < 0 ? 'good' : 'warn');
      advice.textContent = done + ' / 3　' + (missing < 0
        ? '可以开始盲评。按需求比较原样采用、轻改、重写、错断言、独立风险覆盖与总工时，再报告样本量和差异。勾选不会运行线上实验。'
        : checks[missing][1]);
    }
    validate();
    return stage({
      bar: [h('b', null, '选择要验证的问题'), h('span', { class: 'grow' }), chip('实验设计 · 暂无同题实测结果', 'orange')],
      body: h('div', { class: 'cg-exp' }, h('div', { class: 'cg-choices' }, choices), box),
      foot: h('div', { class: 'col' }, h('b', null, '实验前自查'), guard, advice),
    }).el;
  }

  /* 覆盖评估。两组对照、重试清单和发布评审各有独立的示例分母。 */
  function coverageLab(scope) {
    const note = (...kids) => h('div', { class: 'cv-note' }, kids);
    const line = (...kids) => h('div', { class: 'row' }, kids);
    const heading = (label, title) => line(chip(label, 'violet'), h('b', null, title));
    const sources = [
      ['需求文档', '拆开验收条件', '首次成功、关闭重试、重试耗尽'],
      ['技术方案与代码差异', '查新分支和上下游', '超时与次数上限谁先终止任务'],
      ['业务知识库', '找适用规则和例外', '任务仍在重试时，下游能否启动'],
      ['历史缺陷', '还原曾经出错的条件', '对端已写入，但调用方收到失败响应'],
      ['测试设计方法', '补边界、状态转换和组合', '次数为零、超过上限、等待中取消'],
      ['线上行为', '抽取脱敏的高频操作路径', '旧任务沿用默认配置再次执行'],
    ];
    const scenarios = [
      // 名称、风险级别、主要线索、已有用例、触发条件、必要检查、初稿缺口
      ['首次成功', 'P1', 0, 'TC01', '开启重试，首次请求返回 200。', '任务成功，请求总数为 1。', ''],
      ['失败后恢复', 'P0', 0, 'TC02', '最多重试 2 次，首次返回 503，第二次返回 200。', '任务成功，总请求数为 2。跨过下一次重试时点，仍无第三次请求。', '只验了最终成功，成功后多发一次请求也能通过。'],
      ['重试耗尽', 'P0', 0, 'TC03、TC04', '最多重试 2 次，分别模拟持续返回 500 和 503。', '两种错误都走同一条可重试分支。各请求 3 次后失败，均无第四次请求。', ''],
      ['关闭重试', 'P0', 0, 'TC05', '关闭重试，首次请求就失败。', '任务失败，整个执行周期只发出 1 次请求。', ''],
      ['次数边界', 'P1', 4, 'TC06', '假设允许重试 0～5 次，分别填 0、1、5、6。', '前三个配置能保存并回读，6 被拒绝，旧配置不变。', '只验证了 1 和 5，遗漏了零次与越界。'],
      ['重试间隔', 'P1', 1, '', '间隔设为 1 秒，记录首次失败和再次发起请求的时间。', '两者相隔至少 1 秒。提前重试应触发失败。', ''],
      ['总超时', 'P0', 1, '', '重试次数还有剩余，但下一次重试将超过总时限。', '总时限到达后任务超时结束，不再发出请求。', ''],
      ['等待中取消', 'P1', 4, '', '在重试等待时取消任务，推进时钟越过重试时点。', '任务保持已取消，已排队的请求不会发出。', ''],
      ['重复写入', 'P0', 3, '', '首次请求已在对端写入，但收到 503，再次请求成功。', '两次请求的幂等键相同，回读业务数据只有一条。', ''],
      ['下游联动', 'P0', 2, '', '上游首次失败，等待后重试成功，观察下游启动时间。', '等待中不触发下游，成功后只触发一次。', ''],
      ['异常分类', 'P1', 2, '', '请求返回 429，当前契约只约定了 500 和 503。', '请产品和接口负责人确认 429 能否重试、等待多久，再写预期。', '', true],
      ['旧版兼容', 'P1', 5, '', '升级一个未配置重试字段的旧任务，首次请求失败。', '按示例兼容约定保持默认关闭。执行失败后不再发起请求。', ''],
    ];
    function basis(el) {
      const bar = (label, value, total, tone) => {
        const pct = Math.round(value * 100 / total) + '%';
        return h('div', { class: 'cv-bar tone-' + tone },
          h('span', null, label), h('span', { class: 'cv-track', 'aria-hidden': 'true' }, h('i', { style: { width: pct } })), h('b', null, pct));
      };
      function comparison(name, generated, adopted, covered) {
        return h('div', { class: 'cv-plan' },
          line(h('b', null, name), note('生成 ' + generated + ' 条，采纳 ' + adopted + ' 条')),
          bar('用例采纳率', adopted, generated, 'violet'), bar('风险覆盖率', covered, 100, 'aqua'));
      }
      el.append(h('div', { class: 'col' },
        heading('假设数据', '同一份清单有 100 个应测场景。哪组漏得少？'),
        h('div', { class: 'cv-plans' }, comparison('方案 A', 50, 48, 40), comparison('方案 B', 120, 90, 85)),
        h('div', { class: 'cg-verdict' }, 'A 的 48 条采纳用例覆盖 40 个场景，B 的 90 条覆盖 85 个。相同风险只计一次。选择方案前，还要看漏掉的风险有多严重、评审要花多久。'),
        h('h4', { class: 'cv-heading' }, '这 100 个场景从哪来？'),
        note('建议让覆盖分析 Agent 和用例生成 Agent 分开工作。前者先不看生成结果，从六类材料独立列出候选风险。下面以 HTTP 任务重试为例。'),
        h('div', { class: 'cv-sources' }, sources.map(([name, action, example], i) =>
          h('div', null, h('span', { class: 'cv-index' }, '0' + (i + 1)), h('div', null, h('b', null, name), note(action), h('div', { class: 'cv-example' }, example))))),
        h('div', { class: 'cg-mini-note on' }, h('b', null, '由 QA 确认分母。'), ' 合并重复项，核对适用版本和优先级，冻结清单。未明确或暂时造不出来的场景单独标记，保留在范围内。代码和流量帮助发现风险，预期回查获批的需求与契约。'),
        line(btn('检查 12 个重试场景 →', { kind: 'primary', onClick: () => openTab(1) }))));
    }

    const labels = { full: '完整', partial: '部分', missing: '缺失', pending: '待确认' };
    const tones = { full: 'good', partial: 'orange', missing: 'bad', pending: 'gray' };
    let active = 1;
    const amended = new Set();
    const critical = scenarios.map((s, i) => s[1] === 'P0' ? i : -1).filter(i => i >= 0);
    const riskId = i => 'R' + String(i + 1).padStart(2, '0');
    function state(i) {
      const [, , , cases, , , gap, pending] = scenarios[i];
      if (pending) return 'pending';
      if (amended.has(i)) return 'full';
      return !cases ? 'missing' : gap ? 'partial' : 'full';
    }
    function risks(el) {
      const summary = h('div', { class: 'cv-summary', role: 'status' });
      const panel = h('div', { class: 'cv-detail col', 'aria-live': 'polite' });
      const entries = scenarios.map(([title], i) => h('button', {
        type: 'button', class: 'cv-risk', onclick: () => { active = i; paint(); },
      }, h('span', null, riskId(i)), h('b', null, title), h('small')));
      const amend = btn('', { kind: 'primary', onClick: () => {
        if (amended.has(active)) amended.delete(active);
        else amended.add(active);
        paint();
      } });
      const reset = btn('恢复初稿', { sm: true, onClick: () => { amended.clear(); active = 1; paint(); } });
      const row = (name, text) => h('div', { class: 'cv-rule' }, h('b', null, name), h('div', null, text));
      function paint() {
        const totals = { full: 0, partial: 0, missing: 0, pending: 0 };
        entries.forEach((button, i) => {
          const key = state(i);
          totals[key]++;
          button.setAttribute('aria-pressed', String(i === active));
          button.lastChild.className = 'tone-' + tones[key];
          button.lastChild.textContent = labels[key];
        });
        summary.replaceChildren(h('strong', null, '完整覆盖 ' + totals.full + ' / ' + entries.length),
          chip('P0 完整 ' + critical.filter(i => state(i) === 'full').length + ' / ' + critical.length, 'blue'),
          ...['partial', 'missing', 'pending'].map(k => chip(labels[k] + ' ' + totals[k], tones[k])));
        const [title, priority, source, cases, trigger, check, gap, pending] = scenarios[active];
        const added = amended.has(active), canEdit = !pending && (gap || !cases);
        const verdict = pending ? '规则尚未明确。保留问题，暂停生成确定性断言。'
          : added ? '已按上面的条件和检查补齐设计。下一步还要准备数据并执行。'
          : gap || (cases ? '前置、步骤、预期和判错条件齐全。' : '初稿没有对应的用例。可按上面的条件和检查补一条。');
        amend.textContent = added ? '撤销本项补写' : cases ? '模拟补齐断言' : '模拟补写用例';
        panel.replaceChildren(line(chip(riskId(active) + ' · ' + priority, 'blue'), h('b', null, title), chip(labels[state(active)], tones[state(active)])),
          row('线索', sources[source][0]), row('用例', added ? (cases ? cases + ' · 已修订' : '补写 ' + riskId(active)) : cases || '无'),
          row('触发', trigger), row(pending ? '待问' : '预期', check),
          h('div', { class: 'cg-verdict ' + (state(active) === 'full' ? 'good' : 'warn') }, verdict));
        amend.hidden = !canEdit;
      }
      el.append(h('div', { class: 'col' },
        line(chip('独立演示', 'violet'), h('b', null, 'HTTP 任务失败后自动重试'), h('span', { class: 'grow' }), reset),
        note('初稿完整覆盖 3 项。点选风险，核对前置、触发步骤、预期依据与判错条件。模拟补写后，分母仍是 12 项。'),
        summary,
        h('div', { class: 'cv-audit' },
          h('div', { class: 'cv-list', role: 'group', 'aria-label': '重试风险清单' }, entries),
          h('div', { class: 'cv-sheet col' }, panel, line(amend))),
        note('先按编号、关键词和语义找候选，再逐项核对必要断言。一条用例可以覆盖多个风险，多条用例也可能只验证一个风险。部分覆盖不计入完整项。'),
        h('div', { class: 'cg-mini-note on' }, h('b', null, '只补缺口，再独立复核。'), ' 生成 Agent 接收缺失场景和断言，QA 复审剩余风险。若环境只能持续失败，就保留「失败后恢复」为执行受阻，另写一条耗尽用例。'),
        h('details', { class: 'cg-supplement cv-sample' },
          h('summary', null, '机器怎么比对？查看 R02 初稿的风险记录'),
          h('p', null, '覆盖分析 Agent 先写清判定条件，生成 Agent 独立写用例。二者按风险编号和语义匹配，逐项检查证据。只命中标题时，不能算完整覆盖。'),
          code('risk_id: R02\npriority: P0\nsource: 示例验收条款 · 成功即停\ntrigger: 首次 503，第二次 200\nrequired: [任务成功, 总请求数为 2, 下一重试时点后无新请求]\nmatched_cases: [TC02]\nverified_by_design: [任务成功]\ngaps: [请求次数, 停止条件]\ncoverage: partial')),
        line(btn('试试哪条断言能发现错误 →', { onClick: () => openTab(2) }))));
      paint();
    }
    const root = tabs(scope, [
      { label: '① 分母怎么定', render: basis },
      { label: '② 找重试漏项', render: risks },
      { label: '③ 验证检错能力', render: coverageMutation },
      { label: '④ 判断能否准出', render: coverageValidation },
    ]);
    function openTab(i) {
      root.show(i);
      root.querySelector('.tabs-h .on').focus({ preventScroll: true });
      root.scrollIntoView({ block: 'start' });
    }
    return root;
  }

  /* 本地比较预设轨迹。页面不发送请求，也不修改被测代码。 */
  function coverageMutation(el) {
    const note = (...kids) => h('div', { class: 'small', style: { color: 'var(--text-2)' } }, kids);
    const normal = { state: '成功', responses: [503, 200], wait: 1000, keys: ['A', 'A'], writes: 1 };
    const checks = [
      ['最终状态', '任务成功', t => t.state === '成功'],
      ['请求序列', '仅 503 → 200，成功即停', t => t.responses.join(',') === '503,200'],
      ['重试间隔', '首次失败后至少等 1 秒', t => t.wait >= 1000],
      ['幂等键', '所有请求沿用同一个键', t => !!t.keys[0] && t.keys.every(k => k === t.keys[0])],
      ['业务结果', '回读后只有一条业务记录', t => t.writes === 1],
    ];
    const faults = [
      ['收到 200 仍标记失败', { state: '失败' }],
      ['成功后又发一次请求', { responses: [503, 200, 200], keys: ['A', 'A', 'A'] }],
      ['等待 100 毫秒就重试', { wait: 100 }],
      ['第二次把幂等键 A 换成 B', { keys: ['A', 'B'] }],
      ['任务成功，却写入两条记录', { writes: 2 }],
    ].map(([name, diff]) => [name, Object.assign({}, normal, diff)]);
    const score = h('div', { role: 'status', 'aria-live': 'polite' });
    const rows = h('div');
    const boxes = checks.map(() => h('input', {
      type: 'checkbox', onchange: draw, style: { flex: 'none', width: '16px', height: '16px', margin: '3px 0 0', accentColor: 'var(--c-violet)' },
    }));
    function preset(all) {
      boxes.forEach((box, i) => { box.checked = all || i === 0; });
      draw();
    }
    function draw() {
      const enabled = checks.filter((_, i) => boxes[i].checked);
      const baselineOK = enabled.every(([, , test]) => test(normal));
      let caught = 0;
      const list = faults.map(([name, trace]) => {
        const different = checks.filter(([, , test]) => test(normal) && !test(trace));
        const hit = different.filter(check => enabled.includes(check));
        if (hit.length) caught++;
        return h('div', { style: { display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr)', gap: '9px', alignItems: 'start', padding: '7px 0', borderTop: '1px solid var(--border)' } },
          hit.length ? chip('检出', 'good') : chip('漏过', 'warn'),
          h('div', null, name, note((hit.length ? '触发' : '需补') + ' · ' + (hit.length ? hit : different).map(c => c[0]).join('、'))));
      });
      rows.replaceChildren(...list);
      const control = !enabled.length ? '尚未选择断言' : baselineOK ? '正常轨迹通过所选断言' : '先修正断言，正常轨迹未通过';
      const hint = caught === faults.length ? '这 5 种错误均可检出。重试耗尽、关闭开关和总超时还要分别验证。'
        : '仍有 ' + (faults.length - caught) + ' 种错误能绕过检查。按提示补充断言。';
      score.replaceChildren(h('b', null, '检出 ' + caught + ' / ' + faults.length + ' 种预设错误'), note(control + '。' + hint));
    }
    el.append(h('div', { class: 'col', style: { fontSize: '14px', overflowWrap: 'anywhere' } },
      h('div', { class: 'row' }, chip('模拟演示', 'violet'), h('b', null, 'HTTP 任务重试成功，就能证明过程正确吗？')),
      note('假设首次请求返回 503，后续均返回 200，最多重试 2 次。下面按示例验收规则比较预设轨迹，未运行真实服务，数字仅用于演示。'),
      h('div', { class: 'grid c2' },
        h('div', { class: 'col' },
          h('div', { class: 'row' }, btn('只验最终状态', { onClick: () => preset(false) }), btn('补齐断言', { kind: 'primary', onClick: () => preset(true) })),
          h('div', { class: 'cg-verdict good' }, h('b', null, '正常轨迹'), note('503 → 等 1 秒 → 200 → 停止。两次请求的幂等键均为 A，任务成功，只写入一条记录。')),
          h('div', { role: 'group', 'aria-label': '选择用来验证重试行为的断言' }, checks.map(([name, expected], i) =>
            h('label', { style: { display: 'flex', alignItems: 'flex-start', cursor: 'pointer', gap: '10px', padding: '7px 0' } },
              boxes[i], h('div', null, h('b', null, name), note(expected)))))),
        h('div', { class: 'card col', style: { padding: '12px 15px' } }, score, rows)),
      h('div', { class: 'grid c2' },
        note(h('b', null, '人工盲审检查漏了什么。'), ' QA 先独立写下最担心出错的场景，再看打乱顺序、隐藏来源的用例。分别记录人工补出的风险和 AI 独立发现的风险，争议项回到验收依据复核。'),
        note(h('b', null, '变异测试检查能否发现错误。'), ' 用 ', h('a', { href: 'https://pitest.org/', target: '_blank', rel: 'noopener noreferrer' }, 'PIT'), ' 等工具改动被测代码，例如把重试上限从 2 改成 3，再重跑原本通过的测试。若仍通过，检查是否缺少持续失败场景或次数断言，并排查等价变异。上面的演示仅回放轨迹。'))));
    preset(false);
  }

  function coverageValidation(el) {
    const scenarios = [
      {
        label: '① 设计评审', counts: [24, 20, 0, 0], tone: 'warn',
        title: '设计达到试点门槛，尚无执行证据。',
        detail: '8 个验收点都有对应设计，P0 覆盖 5/5，P1 覆盖 19/20。4 项还缺测试数据，另 1 项 P1 未设计，需登记风险。',
      },
      {
        label: '② 执行发现缺陷', counts: [24, 24, 24, 23], tone: 'bad',
        title: '已执行的 24 项中有 23 项通过，仍需阻止上线。',
        detail: '失败的是 P0。重试成功后又发起请求，造成重复处理。验收点通过 7/8，P0 通过 4/5，P1 通过 19/20。重大缺陷待修复和复测。',
      },
      {
        label: '③ 修复后复测', counts: [24, 24, 24, 24], tone: 'good',
        title: '示例门槛已满足，可交给发布评审。',
        detail: '重大缺陷修复后复测通过，历史重大缺陷回归通过 3/3，规则冲突为零。验收点通过 8/8，P0 通过 5/5，P1 通过 19/20。剩余 1 项 P1 已获风险负责人接受，并记录补测期限。',
      },
    ];
    const states = [
      ['已设计', '前置、触发步骤与预期匹配'],
      ['可执行', '数据、权限和环境已就绪'],
      ['已执行', '有本版本的实际结果和证据'],
      ['已通过', '该风险下的必测断言都通过'],
    ];
    const panel = h('div', { class: 'col', 'aria-live': 'polite', 'aria-atomic': 'true' });
    function show(index) {
      const s = scenarios[index];
      panel.replaceChildren(
        h('div', { class: 'cv-gate' }, states.map(([label, note], i) =>
          h('div', { class: 'cg-kpi tone-' + ['violet', 'blue', 'aqua', s.tone][i] },
            h('div', { class: 'cg-kpi-v' }, s.counts[i] + ' / 25'),
            h('div', { class: 'cg-kpi-l' }, label),
            h('div', { class: 'cg-kpi-n' }, note)))),
        h('div', { class: 'cg-verdict ' + s.tone }, h('b', null, s.title), ' ', s.detail));
    }
    const select = seg({
      options: scenarios.map((s, i) => ({ value: i, label: s.label })),
      value: 0, onChange: show,
    });
    el.append(h('div', { class: 'col' },
      h('div', { class: 'row' }, chip('建议方案', 'violet'), h('b', null, '五个指标分别回答什么问题？')),
      h('div', { class: 'cg-mini-note' }, h('b', null, '精准性'), '看抽审用例中有多少符合需求、预期正确。', h('b', null, '完整性'),
        '看预先列明的目标覆盖了多少。', h('b', null, '有效性'), '看系统真的出错时，断言能否发现。初稿与人工补写后的终稿分别计分。'),
      h('div', { class: 'cg-scroll' }, table(['指标', '分子', '分母'], [
        ['需求覆盖', '有有效用例验证的验收点数', '本次明确的全部验收点数'],
        ['独立风险覆盖', '有用例触发并能判错的风险数', '评审确认的独立风险总数，按优先级分开算'],
        ['业务规则覆盖', '有用例覆盖触发条件和预期结果的规则项数', '本次适用的规则项总数，例外单列'],
        ['变更分支覆盖', '本次运行实际走到的变更分支数', '本次变更范围内可执行的分支总数'],
        ['历史缺陷检出', '在缺陷版检出原问题且在修复版通过的缺陷数', '预先留出、适用且可复现的历史缺陷总数'],
      ])),
      h('div', { class: 'small' }, '前三项按设计核对，后两项需要执行证据。指标内每个目标只计一次，历史缺陷在生成时保密。分母为零标「不适用」，缺证据标「未验证」。'),
      h('div', { class: 'row' }, chip('演示数据', 'orange'), h('b', null, '同一批 25 项风险，5 项 P0、20 项 P1。切换评审时点查看进度。')),
      h('div', { class: 'row' }, select), panel,
      h('div', { class: 'cg-mini-note on' }, h('b', null, '试点门槛示例　'),
        '设计评审要求明确的验收点和 P0 全覆盖，P1 至少覆盖 95%。发布评审前按相同门槛检查实际通过的占比，适用的历史重大缺陷须全部回归通过，未处理的 P0 和关键规则冲突为零。重大缺陷修复后复测，剩余风险逐项确认责任人、接受决定和补测期限。最终上线还需结合其他发布条件。'),
      h('div', { class: 'cv-note' }, '分支被执行过，只能说明走到了那里。还要验证关键结果与副作用。可参考 ',
        h('a', { href: 'https://testing.googleblog.com/2020/08/code-coverage-best-practices.html', target: '_blank', rel: 'noopener noreferrer' }, 'Google 的代码覆盖实践'), '。')));
    show(0);
  }

  function caseJumpNav() {
    return h('nav', { class: 'cg-jumps', 'aria-label': '本页重点' }, [
      ['cg-knowledge', '知识存储与召回'], ['cg-ledger', '230 条评审记录'], ['cg-revision', '修订与误拦'], ['cg-coverage', '覆盖够不够'], ['cg-experiment', '知识库效果验证'], ['cg-interview', '面试追问'],
    ].map(([id, label]) => h('button', { type: 'button', onclick: () => {
      const target = document.getElementById(id);
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start' });
    } }, label, h('span', { 'aria-hidden': 'true' }, ' ↓'))));
  }

  function caseGenInterviewCoach(scope) {
    function answerTab(el) {
      el.append(h('div', { class: 'col' },
        callout('say', '面试官问「你们的采纳率到底是多少？」',
          '我会把团队数据和单个试点分开讲。团队同时改了需求理解、业务检索和工单入口，采纳率从 <b>66.3% 到 86%</b>。另一次试点按用例编号对齐了两版记录。230 条里有 118 条保留原测试内容，另有 61 条修订后沿用。<b>77.8% 是这轮的编号沿用率</b>。其中有 42 条改过预期，单凭这个比例无法判断省了多少人力。'),
        h('div', { class: 'cg-verdict good' }, '举一个评审例子。原来要验证首次失败后能恢复，修改后变成连续失败直到重试耗尽。编号没变，风险却变了。我会把两条路径分开，环境暂时构造不了的继续跟踪。')));
    }
    function drill(el) {
      const prompts = [
        ['新需求没有 Wiki 页怎么办？', '从需求提取模块、对象、动作、状态和接口。扩展别名，查目录和正文，再沿依赖找例外。先列出每个测试点的证据和缺口，审核后再保存关联。'],
        ['查到的和实测不一样，信谁？', '我会核对版本和适用环境。已确认的验收条款决定预期，运行记录描述现状。冲突保留两边证据，先暂停对应的验收断言。'],
        ['怎么证明 Wiki 值得维护？', '我会先做同题盲评。分别关掉、自动召回和人工指定 Wiki 规则。对比关键风险、错误预期和评审补写耗时，另计维护成本。这个对照还没有稳定的实测结果。'],
        ['怎么判断 AI 写得够全？', '我会先让 QA 独立列出验收点和关键风险，核对每条用例的前置、触发条件和断言。比如重试耗尽测了六次，也没有验证恢复后会不会继续请求。初稿和补写后的覆盖分开报。'],
        ['如果 AI 和评审都漏了同一项呢？', '我会用留出的历史缺陷做回放，在隔离环境里检查关键行为改错时用例能否失败。QA 先独立列风险再盲审。新发现的缺口另记并更新基准，保留原始分数。'],
        ['AI 生成的接口用例有多少？', '个人开发的 OpenAPI 生成流程累计新增 92 条接口用例。这条线单独计数，不并入试点的 230 条。'],
      ];
      el.append(h('div', { class: 'grid c2' }, prompts.map(([q, a]) => {
        const content = h('span', null, q);
        const tip = h('small', { class: 'muted' }, '查看答法 ↻');
        const card = h('button', { type: 'button', class: 'card cg-flip', 'aria-pressed': 'false', onclick: () => {
          const reveal = card.classList.toggle('good');
          card.setAttribute('aria-pressed', String(reveal));
          content.textContent = reveal ? a : q;
          tip.textContent = reveal ? '返回问题 ↻' : '查看答法 ↻';
        } }, content, tip);
        return card;
      })));
    }
    return tabs(scope, [{ label: '用一轮评审讲清楚', render: answerTab }, { label: '六个常见追问 · 点卡片翻面', render: drill }]);
  }


  /* ============ 11 指标体系与突破「55% 采纳率撞墙」实验室 ============ */
  function caseGenMetricsLab(scope) {
    /* Tab 1: 四层指标体系 + 三个采纳率分母辨析 */
    function metricsHierarchyTab(el) {
      const genN = 100;
      let keepDirect = 42, lightEdit = 24, rewriteN = 14, humanAdd = 12;
      const mBox = h('div', { class: 'grid c4' });
      const warnBox = h('div', { class: 'cg-verdict' });

      function paint() {
        const remain = Math.max(0, genN - keepDirect - lightEdit - rewriteN);
        const planTotal = keepDirect + lightEdit + rewriteN + humanAdd;
        const strictAdopt = genN ? (keepDirect / genN) * 100 : 0;
        const usableAdopt = genN ? ((keepDirect + lightEdit) / genN) * 100 : 0;
        const inflatedAdopt = genN ? ((keepDirect + lightEdit + rewriteN) / genN) * 100 : 0;
        const contribRate = planTotal ? ((keepDirect + lightEdit) / planTotal) * 100 : 0;
        const rewriteRatio = (keepDirect + lightEdit + rewriteN) ? (rewriteN / (keepDirect + lightEdit + rewriteN)) * 100 : 0;

        mBox.textContent = '';
        [
          ['直接采纳率', strictAdopt.toFixed(1) + '%', keepDirect + ' / ' + genN + '（分母：AI 总生成）', strictAdopt >= 55 ? 'good' : 'blue'],
          ['可用采纳率（留+轻改）', usableAdopt.toFixed(1) + '%', (keepDirect + lightEdit) + ' / ' + genN + '（剔除大幅重写）', usableAdopt >= 70 ? 'good' : usableAdopt >= 55 ? 'warn' : 'bad'],
          ['若计入重写', inflatedAdopt.toFixed(1) + '%', (keepDirect + lightEdit + rewriteN) + ' / ' + genN + '（把重写算采纳）', rewriteRatio > 15 ? 'bad' : 'gray'],
          ['测试计划贡献率', contribRate.toFixed(1) + '%', (keepDirect + lightEdit) + ' / ' + planTotal + '（分母：含人补 ' + humanAdd + ' 条）', 'violet'],
        ].forEach(([l, v, n, tone]) => {
          mBox.appendChild(h('div', { class: 'metric tone-' + tone }, h('div', { class: 'mv' }, v), h('div', { class: 'ml' }, l), h('div', { class: 'mn' }, n)));
        });

        warnBox.className = 'cg-verdict ' + (rewriteRatio > 20 ? 'warn' : '');
        warnBox.textContent = '100 条候选中，' + remain + ' 条移出，' + rewriteN + ' 条实质重写。把重写纳入分子会增加 ' + rewriteN + ' 个百分点。原样采用和轻改需保留测试意图，总耗时还包括评审和补写。';
      }

      let keepSl, lightSl, rewSl;
      keepSl = slider({ label: '原样采用', min: 10, max: 75, step: 1, value: keepDirect, fmt: (v) => v + ' 条', onInput: (v) => { keepDirect = Math.min(v, genN - lightEdit - rewriteN); keepSl.set(keepDirect); paint(); } });
      lightSl = slider({ label: '轻改采纳（改参数/措辞）', min: 0, max: 45, step: 1, value: lightEdit, fmt: (v) => v + ' 条', onInput: (v) => { lightEdit = Math.min(v, genN - keepDirect - rewriteN); lightSl.set(lightEdit); paint(); } });
      rewSl = slider({ label: '大幅重写（实际等于人写）', min: 0, max: 35, step: 1, value: rewriteN, fmt: (v) => v + ' 条', onInput: (v) => { rewriteN = Math.min(v, genN - keepDirect - lightEdit); rewSl.set(rewriteN); paint(); } });
      el.append(
        h('p', { class: 'small', style: { color: 'var(--text-2)', marginBottom: '10px' }, html: '拖下面 4 个滑块模拟一批 100 条 AI 生成用例的评审结果（演示数据），亲眼看<b>同一批数据在不同分母和口径下能算出四个差距悬殊的「采纳率」</b>：' }),
        h('div', { class: 'grid c2 cg-sl', style: { marginBottom: '12px' } },
          keepSl, lightSl, rewSl,
          slider({ label: '人工补写', min: 0, max: 40, step: 1, value: humanAdd, fmt: (v) => '+' + v + ' 条', onInput: (v) => { humanAdd = v; paint(); } })),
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

    function riskTab(el) {
      const risks = [
        ['失败后恢复', '首次出错，第二次成功，停止重试。'],
        ['重试耗尽', '连续失败三次，达到上限，任务失败。'],
        ['关闭重试', '首次失败后不再请求，终态失败。'],
        ['整体超时', '总时限已到，即使次数未用完也不再发出请求。'],
      ];
      const tasks = [['首次失败后成功', 0], ['持续返回 500', 1], ['持续返回 503', 1], ['关闭重试后失败', 2], ['总时限内未恢复', 3]];
      const flags = [false, true, true, false, false];
      const report = h('div', { class: 'col', 'aria-live': 'polite' });
      const controls = tasks.map(([name], i) => {
        const input = h('input', { type: 'checkbox', onchange: () => { flags[i] = input.checked; paint(); } });
        input.checked = flags[i];
        return h('label', { class: 'row', style: { cursor: 'pointer' } }, input, name);
      });
      function paint() {
        const selected = tasks.filter((t, i) => flags[i]);
        const hit = new Set(selected.map(t => t[1]));
        report.replaceChildren(h('b', null, selected.length + ' 条用例覆盖 ' + hit.size + ' / ' + risks.length + ' 个测试目标'),
          ...risks.map(([title, fact], i) => h('div', { class: 'cg-verdict ' + (hit.has(i) ? 'good' : 'warn') },
            h('b', null, (hit.has(i) ? '已覆盖 · ' : '待补 · ') + title), h('div', { class: 'small' }, fact))));
      }
      el.append(h('p', { class: 'small' }, '示意数据。假设 500 和 503 触发相同的重试逻辑，勾选左侧场景，看看用例条数与风险覆盖的区别。'),
        h('div', { class: 'grid c2 cg-top' }, h('div', { class: 'card col' }, h('b', null, '选入测试计划'), controls), report));
      paint();
    }

    /* Tab 3: 症状归因调优台 */
    function diagTab(el, sc) {
      const SYMS = [
        { label: '召回了错误规则', bad: '只扩大返回条数。', fix: '先查目标版本的规则是否存在，再检查模块、别名与关联页。', proof: '按规则编号核对，单列旧版本误用。' },
        { label: '有出处但预期错了', bad: '只校验页面和规则编号是否存在。', fix: '把条件、动作和预期逐项对齐契约。冲突时保留双方证据。', proof: '抽检关键断言是否被引用条款支持。' },
        { label: '采纳高但仍漏测', bad: '继续增加相似的正常流程。', fix: '用独立的风险清单复查例外、状态转换和跨模块路径。', proof: '按风险去重，查看人工补写和误拦样本。' },
        { label: '评审耗时太长', bad: '把暂时无法构造的用例直接删掉。', fix: '先评审测试点，标明已有覆盖、专项去向与缺失条件。', proof: '合计评审、补写、纠错与知识维护用时。' },
      ];
      const box = h('div', { class: 'col' });
      function show(i) {
        const s = SYMS[i];
        box.textContent = '';
        box.append(
          beforeAfter({
            beforeTag: '误区', afterTag: '建议',
            before: { title: '容易忽略的点', html: '<p>' + s.bad + '</p>' },
            after: { title: '先查这一项', html: '<p>' + s.fix + '</p>' },
          }),
          callout('good', '如何复核', s.proof));
      }
      const pick = seg({ options: SYMS.map((s, i) => ({ value: i, label: s.label })), value: 0, onChange: show });
      el.append(h('div', { style: { marginBottom: '12px' } }, pick), box);
      show(0);
    }

    return tabs(scope, [
      { label: '📏 四层指标与分母辨析', render: metricsHierarchyTab },
      { label: '重试场景覆盖实验', render: riskTab },
      { label: '🎛️ 症状诊断与调优台', render: diagTab },
    ]);
  }

  /* ============ 12 落到具体业务怎么做：实操清单、7 招拉采纳率与人力 ROI 账本 ============ */
  function businessRolloutLab(scope) {
    /* Tab 1: 分阶段试点 */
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
          id: 1, short: '第 3–4 周 · 补规则和样例', badge: '对照关键规则命中和错误预期', tone: 'violet',
          cost: '约 6–10 人日 / 业务域（一次性）', roles: '资深 QA 4–6 pd + 测开 2–4 pd + PM 0.5 pd',
          target: '补齐最缺上下文 + 上线两步交互',
          todos: [
            '<b>按模块整理业务规则。</b>用 Markdown 记录触发条件、状态变化、跨模块依赖和例外。每条规则附上来源、版本、负责人和复核时间。',
            '<b>整理《历史线上漏测 CheckList》：</b>从近半年线上故障/逃逸 Bug 中提炼 20–50 条必查高危点，生成时强制交叉核对。',
            '<b>攒 10–20 条正反例 Few-Shot：</b>挑本团队公认写得最好的 10 条用例配 10 条典型烂用例（标清错在哪），直接校准 AI 粒度与风格。',
            '<b>交互改「测试点先行」+ PRD 最小准入：</b>AI 先吐轻量测试点让 QA 2 分钟增删定方向再展开；PRD 缺状态流转/边界/异常策略时，先生成澄清问题单反问 PM。',
          ],
          pit: '只统计写用例的时间会高估节省。把整理规则和核实来源的时间一起记下来。',
        },
        {
          id: 2, short: '第 2–3 月 · 接入工单', badge: '核算评审和维护后的净节省', tone: 'aqua',
          cost: '0.5–1 人日 / 周（持续运营）', roles: '业务 QA 轮值 0.5 pd/周 + 测开 0.2–0.5 pd/周',
          target: '盲评可用率、漏项和评审时间',
          todos: [
            '<b>把触发嵌进日常工单流：</b>需求评审通过自动生成草稿推到用例平台，省去 QA 到处复制粘贴文档和切窗口的摩擦成本。',
            '<b>评审顺手打 4 个一键原因码：</b>点修改/删除时单选（改预期 / 改步骤 / 改参数 / 删冗余与不可测），零额外填表负担地积累反馈数据。',
            '<b>上机器前置过滤：</b>拦截格式错误、空断言和不存在的字段。相似用例并排展示，由 QA 核实前置、动作和预期后决定是否合并。',
            '<b>每周固定半天 Badcase 复盘。</b>抽查本周高频删改原因和遗漏的高风险场景。规则变更由负责人对照契约审核后合入。',
          ],
          pit: '如果靠「大家有空记得去补知识库」，两周就会没人维护；必须绑定轮值节奏和评审一键埋点。',
        },
        {
          id: 3, short: '第 4 月起 · 持续维护', badge: '验证长期成本', tone: 'good',
          cost: '0.2–0.5 人日 / 周（低维护态）', roles: 'QA 审知识 Diff 0.2–0.3 pd/周 + 底座维护 0.2 pd/周',
          target: '检查过期规则、风险覆盖和总工时',
          todos: [
            '<b>防知识库腐化（长期成败关键）：</b>绝不靠人肉发版后手动重写文档——PR 合入或 PRD 变更时，由 AI 自动生成业务规则卡片更新 Diff，由负责人按生效版本审核，再对引用规则的用例做回归。',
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
            h('div', { class: 'cg-kpi tone-' + p.tone }, h('div', { class: 'cg-kpi-v' }, p.cost), h('div', { class: 'cg-kpi-l' }, '人力投入估算'), h('div', { class: 'cg-kpi-n' }, '排期示例，按实际记录调整')),
            h('div', { class: 'cg-kpi tone-blue' }, h('div', { class: 'cg-kpi-v', style: { fontSize: '14px' } }, p.roles), h('div', { class: 'cg-kpi-l' }, '角色分工'), h('div', { class: 'cg-kpi-n' }, '业务 QA、测开和产品共同评审')),
            h('div', { class: 'cg-kpi tone-good' }, h('div', { class: 'cg-kpi-v', style: { fontSize: '14px' } }, p.target), h('div', { class: 'cg-kpi-l' }, '阶段验收目标'), h('div', { class: 'cg-kpi-n' }, p.badge))),
          h('div', { class: 'card' },
            h('h4', { style: { marginBottom: '8px' } }, '这一阶段具体要干的实事'),
            h('div', { class: 'cg-steps' }, p.todos.map((t) => h('div', { html: '<span>' + t + '</span>' })))),
          callout('warn', '这一阶段最容易踩的坑', p.pit));
      }
      const pick = seg({ options: PHASES.map((p) => ({ value: p.id, label: p.short })), value: 0, onChange: show });
      el.append(
        h('p', { class: 'small', style: { color: 'var(--text-2)', marginBottom: '10px' }, html: '先选一个业务域，按阶段试用并复核。各阶段的工时仅作排期示例，是否回本取决于需求量和实际维护投入。' }),
        h('div', { style: { marginBottom: '12px' } }, pick),
        box);
      show(0);
    }

    /* Tab 2: 拉采纳率的 7 个实操办法 + 人力账本 */
    function methodsTab(el) {
      el.append(h('div', { class: 'cg-scroll' }, table(['可以尝试的改动', '具体做法', '观察结果'], [
        ['删改归因', '抽取被删改的样本，区分需求缺项、规则错用与表达问题。', '同类错误复发次数'],
        ['先审测试点', '先选风险和范围，再展开详细步骤。', '整批重写用时'],
        ['补齐契约', '将没有依据的预期列成待确认问题。', '错误预期与待确认时长'],
        ['沉淀业务规则', '写明范围、条件、例外和来源版本，保留历史。', '关键规则命中与维护工时'],
        ['复用回归资产', '比较角色、状态、动作、断言，明确哪些还要补测。', '重复项和被误拦的独有风险'],
        ['核对环境能力', '分流专项和受阻项，保留责任人和后续验证方法。', '可执行性与未解决风险'],
        ['用新需求盲评', '固定模型与预算，分别开关知识源，按需求比较。', '真实节省时间与关键漏项'],
      ])), callout('idea', '先选一项验证', '按删改原因和人工投入排序。每次只改一个环节，用新需求验证后再扩大维护范围。'));
    }

    /* Tab 3: 业务落地人力 ROI 模拟器 */
    function roiTab(el) {
      const report = h('div', { class: 'col', 'aria-live': 'polite' });
      const defs = [
        ['每月需求量', 1, 40, 1, 8, ' 个'], ['每个需求原耗时', 1, 32, 1, 8, ' 小时'],
        ['使用 AI 后耗时', 0, 32, 1, 5, ' 小时'], ['每月维护知识库', 0, 48, 1, 8, ' 小时'],
        ['首次建设投入', 0, 160, 4, 48, ' 小时'],
      ];
      const values = defs.map(d => d[4]);
      const controls = defs.map(([label, min, max, step, value, unit], i) => slider({
        label, min, max, step, value, fmt: v => v + unit, onInput: v => { values[i] = v; paint(); },
      }));
      function paint() {
        const [n, before, after, maintenance, setup] = values;
        const gross = n * (before - after), net = gross - maintenance;
        const months = net > 0 ? Math.ceil(setup / net * 10) / 10 : null;
        report.replaceChildren(metrics([
          { v: String(gross), u: '小时', l: '每月节省工时', n: n + ' × (' + before + ' − ' + after + ')' },
          { v: String(net), u: '小时', l: '扣除维护后每月净节省', n: gross + ' − ' + maintenance, tone: net > 0 ? 'good' : 'warn' },
          { v: months === null ? '无净节省' : String(months), u: months === null ? '' : '个月', l: '按工时估算回本周期', n: '建设投入 ÷ 每月净节省，向上取到 0.1 个月', tone: 'blue' },
        ]), h('div', { class: 'cg-verdict' }, '按当前输入，6 个月累计净节省 ' + (net * 6 - setup) + ' 小时。实际决策还需核对关键风险覆盖、模型费用和基础设施成本。'));
      }
      el.append(h('div', { class: 'col' },
        h('div', { class: 'row' }, chip('假设数据', 'orange'), '使用 AI 后的工时包含准备、评审、修订和补写。',
          btn('恢复示例', { sm:true, onClick: () => { controls.forEach((c, i) => c.set(values[i] = defs[i][4])); paint(); } })),
        h('div', { class: 'grid c2 cg-sl' }, controls), report));
      paint();
    }

    return tabs(scope, [
      { label: '📋 90 天业务落地实操清单', render: sopTab },
      { label: '🧰 7 种办法与验证指标', render: methodsTab },
      { label: '💰 业务落地人力 ROI 计算器', render: roiTab },
    ]);
  }

  /* ============ 页面 ============ */
  Viz.register({
    id: 'casegen', group: 'ai', icon: '📝',
    title: '用例生成：从需求文档到一批能评审的测试用例',
    short: '用例生成',
    tags: ['知识召回', '230 条用例复核', '契约先行', '风险覆盖'],
    lead: '从一条「已下线的任务能否试跑」的需求出发，看 Agent 怎样找业务规则、写断言、处理冲突。回看一轮 <b>230 条用例</b>的评审，再用失败重试的例子检查哪些场景漏了、哪条断言能发现错误。',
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
.m-casegen .cg-hero-m .metrics { grid-template-columns: repeat(4, minmax(0, 1fr)); }
@media (max-width: 960px) { .m-casegen .cg-hero-m .metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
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
@media (max-width: 720px) {
  .m-casegen .cg-svg-box:has(> svg.dg)::before { content: "← 左右滑动看全图 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 4px; }
  .m-casegen .bar-row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .m-casegen .bar-row .bl { text-align: left; }
  .m-casegen .bar-row .bn { flex-basis: 100%; }
}
.m-casegen .sec[id] { scroll-margin-top: calc(var(--top-h) + 20px); }
.m-casegen .sec[id]:focus { outline: none; }
.m-casegen .sec[id]:focus-visible .no { box-shadow: 0 0 0 2px var(--accent); }
.m-casegen .cg-jumps { display:flex; align-items:center; flex-wrap:wrap; gap:6px 10px; margin:0 0 16px; }
.m-casegen .cg-jumps button { color:var(--text-2); border:1px solid var(--border); background:var(--surface); font:inherit; font-size:13px; padding:6px 11px; border-radius:9px; cursor:pointer; }
.m-casegen .cg-jumps button span { color:var(--c-violet); margin-left:3px; }
.m-casegen .cg-jumps button:hover, .m-casegen .cg-jumps button:focus-visible { color:var(--text); border-color:var(--c-violet); }
#cg-coverage .tabs { scroll-margin-top:calc(var(--top-h) + 12px); }
#cg-coverage .tabs-h { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); }
#cg-coverage .tabs-h button { min-height:38px; padding:6px; }
#cg-coverage .tabs-b { font-size:14px; overflow-wrap:anywhere; }
#cg-coverage .tabs-b [hidden] { display:none; }
#cg-coverage .cv-note { font-size:13px; color:var(--text-2); line-height:1.6; }
#cg-coverage .cv-plans, #cg-coverage .cv-audit { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; }
#cg-coverage .cv-plan, #cg-coverage .cv-sheet { border:1px solid var(--border); border-radius:var(--radius-sm); padding:13px 16px; }
#cg-coverage .cv-plan .row { justify-content:space-between; margin-bottom:8px; gap:6px; }
#cg-coverage .cv-bar { display:grid; align-items:center; grid-template-columns:5.4em 1fr 3em; gap:9px; font-size:13px; }
#cg-coverage .cv-bar + .cv-bar { margin-top:6px; }
#cg-coverage .cv-bar b { text-align:right; font:700 15px var(--mono); }
#cg-coverage .cv-track { background:var(--surface-2); border-radius:4px; overflow:hidden; }
#cg-coverage .cv-track i { display:block; height:11px; background:var(--tone); border-radius:4px; }
#cg-coverage .cv-heading { font-size:16px; margin:5px 0 -6px; }
#cg-coverage .cv-sources { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:9px 20px; }
#cg-coverage .cv-sources > div { display:flex; align-items:baseline; gap:10px; border-top:1px solid var(--border); padding-top:9px; }
#cg-coverage .cv-index { font:650 12px var(--mono); color:var(--c-violet); }
#cg-coverage .cv-example { margin-top:3px; line-height:1.5; font-size:13px; }
#cg-coverage .cv-summary { display:flex; flex-wrap:wrap; gap:7px; align-items:center; }
#cg-coverage .cv-summary strong { font-size:17px; font-variant-numeric:tabular-nums; margin-right:6px; }
#cg-coverage .cv-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:7px; }
#cg-coverage .cv-risk { text-align:left; background:var(--surface); color:var(--text); border:1px solid var(--border); border-radius:9px; cursor:pointer; display:flex; flex-wrap:wrap; gap:3px 7px; padding:8px 9px; align-items:center; font:inherit; line-height:1.45; }
#cg-coverage .cv-risk:hover, #cg-coverage .cv-risk[aria-pressed="true"] { border-color:var(--c-violet); }
#cg-coverage .cv-risk[aria-pressed="true"] { background:color-mix(in srgb,var(--c-violet) 9%,var(--surface)); }
#cg-coverage .cv-risk span { font:12px var(--mono); color:var(--text-2); }
#cg-coverage .cv-risk b { font-size:13px; font-weight:600; }
#cg-coverage .cv-risk small { margin-left:auto; font-size:12px; color:color-mix(in srgb,var(--tone) 70%,var(--text)); }
#cg-coverage .cv-sheet { background:color-mix(in srgb,var(--c-violet) 3%,var(--surface)); justify-content:space-between; }
#cg-coverage .cv-rule { display:grid; gap:12px; grid-template-columns:2.1em auto; }
#cg-coverage .cv-rule b { color:var(--text-2); font-weight:500; }
#cg-coverage .cv-detail .cg-verdict { margin-top:4px; }
#cg-coverage .cv-gate { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:9px; }
#cg-coverage .cv-gate .cg-kpi-n { color:var(--text-2); }
#cg-coverage .cv-sample { margin-top:0; }
#cg-coverage .cv-sample .codeblock { white-space:pre-wrap; overflow-wrap:anywhere; }
#cg-coverage details p { margin:7px 0; }
#cg-coverage button:focus-visible { outline:2px solid var(--c-violet); outline-offset:1px; }
@media (max-width:1160px) {
  #cg-coverage .cv-risk span { display:none; }
  #cg-coverage .cv-audit { grid-template-columns:minmax(0,1.15fr) minmax(0,1fr); }
}
@media (max-width:820px) {
  #cg-coverage .cv-sources, #cg-coverage .cv-gate { grid-template-columns:repeat(2,minmax(0,1fr)); }
  #cg-coverage .cv-audit { grid-template-columns:minmax(0,1fr); }
  #cg-coverage .cv-list { grid-template-columns:repeat(3,minmax(0,1fr)); }
}
@media (max-width:600px) {
  #cg-coverage .tabs-h, #cg-coverage .cv-list { grid-template-columns:repeat(2,minmax(0,1fr)); }
  #cg-coverage .tabs-h button { font-size:12.5px; }
  #cg-coverage .tabs-b, #cg-coverage .cv-plan, #cg-coverage .cv-sheet { padding:12px; }
  #cg-coverage .cv-plans, #cg-coverage .cv-sources { grid-template-columns:minmax(0,1fr); gap:8px; }
  #cg-coverage .cv-sources b { margin-right:8px; }
  #cg-coverage .cv-sources .cv-note { display:inline; }
  #cg-coverage .cv-list { gap:5px; }
  #cg-coverage .cv-risk { min-height:38px; padding:6px 7px; gap:2px 4px; }
  #cg-coverage .cv-risk b { font-size:12.5px; }
  #cg-coverage .cv-summary strong { font-size:15px; }
  #cg-coverage .cv-summary { gap:6px; }
  #cg-coverage .cv-summary .chip { font-size:11.5px; padding-inline:6px; }
  #cg-coverage .cg-scroll .tbl { min-width:0; font-size:12px; }
  #cg-coverage .cg-scroll .tbl th, #cg-coverage .cg-scroll .tbl td { padding:6px 4px; white-space:normal; }
  #cg-coverage .tabs-b .tbl th:first-child { width:5em; }
  #cg-coverage .tabs-b .tbl th:nth-child(2) { width:39%; }
  #cg-coverage .cg-supplement .tbl th:first-child { width:28%; }
  #cg-coverage .cg-supplement .tbl { table-layout:fixed; }
  #cg-coverage .cg-kpi { padding:9px; }
  #cg-coverage .cv-gate .cg-kpi-v { font-size:15px; }
  #cg-coverage .cv-gate .cg-kpi-n { font-size:11.5px; }
  #cg-coverage .seg { flex-wrap:wrap; }
  #cg-coverage .seg button { font-size:12.5px; min-height:36px; flex:auto; }
}

.m-casegen .cg-full-note { margin-top:12px; font-size:13px; color:var(--text-2); }
.m-casegen .cg-exp { display:grid; grid-template-columns:minmax(205px, 30%) minmax(0,1fr); align-items:start; gap:20px; }
.m-casegen .cg-choices { display:flex; flex-direction:column; gap:7px; }
.m-casegen .cg-compare-choice { display:flex; text-align:left; align-items:center; gap:12px; font:inherit; font-size:14px; line-height:1.4; color:var(--text-2); padding:12px; border:1px solid var(--border); border-radius:10px; background:var(--surface); cursor:pointer; }
.m-casegen .cg-compare-choice span { flex:none; font:600 12px var(--mono); }
.m-casegen .cg-compare-choice[aria-pressed="true"] { color:var(--text); font-weight:650; border-color:var(--c-violet); background:color-mix(in srgb,var(--c-violet) 9%,var(--surface)); }
.m-casegen .cg-compare-choice:hover { border-color:var(--c-violet); }
.m-casegen .cg-groups { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
.m-casegen .cg-group { --group-color:var(--c-blue); padding:14px; background:color-mix(in srgb,var(--group-color) 5%,var(--surface)); border:1px solid color-mix(in srgb,var(--group-color) 25%,var(--border)); border-radius:var(--radius-sm); }
.m-casegen .cg-group + .cg-group { --group-color:var(--c-aqua); }
.m-casegen .cg-group .small { color:var(--text-2); margin-top:9px; font-size:14px; }
.m-casegen .cg-letter { display:grid; place-items:center; width:26px; height:26px; border-radius:7px; font:700 14px var(--mono); color:var(--text); background:color-mix(in srgb,var(--group-color) 20%,var(--surface)); }
.m-casegen .cg-observe { display:flex; gap:10px; font-size:14px; }
.m-casegen .cg-observe b { flex:none; }
.m-casegen .cg-checks { display:flex; flex-wrap:wrap; gap:6px 18px; }
.m-casegen .cg-checks label { display:flex; align-items:center; gap:7px; cursor:pointer; }
.m-casegen .cg-checks input { width:16px; height:16px; margin:0; accent-color:var(--c-violet); }
.m-casegen .cg-flip { color:var(--text); justify-content:space-between; font-size:14px; }
.m-casegen .cg-flip:hover { border-color:var(--c-violet); }
.m-casegen .cg-supplement { margin-top:12px; border:1px solid var(--border); border-radius:var(--radius-sm); background:var(--surface); padding:12px 16px; font-size:14px; }
.m-casegen .cg-supplement summary { cursor:pointer; font-weight:650; }
.m-casegen .cg-supplement[open] summary { margin-bottom:10px; }
.m-casegen .cg-supplement .tbl { margin-top:8px; }
.m-casegen .cg-supplement .small { color:var(--text-2); }
.m-casegen .cg-hero-m .metric { min-width:0; }
.m-casegen .cg-hero-m .mv { font-size:clamp(23px,2.25vw,30px); }
@media (max-width:820px) {
  .m-casegen .cg-exp { grid-template-columns:minmax(0,1fr); gap:14px; }
  .m-casegen .cg-choices { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); }
  .m-casegen .cg-compare-choice { display:block; padding:10px; font-size:13px; }
  .m-casegen .cg-compare-choice span { display:block; margin-bottom:5px; }
}
@media (max-width:600px) {
  .m-casegen .cg-jumps { gap:6px; }
  .m-casegen .cg-jumps button { padding:6px 9px; }
  .m-casegen .cg-groups { grid-template-columns:1fr; gap:8px; }
  .m-casegen .cg-group { padding:12px; }
  .m-casegen .cg-hero-m .metrics { grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
  .m-casegen .cg-hero-m .metric { padding:11px; }
  .m-casegen .cg-hero-m .ml { font-size:13px; }
  .m-casegen .cg-hero-m .mn { line-height:1.5; }
  .m-casegen .slider span { white-space:normal; }
  .m-casegen .seg { max-width:100%; }
  .m-casegen .cg-supplement { padding:11px; }
}

.cg-knowledge { font-size: 14px; overflow-wrap: anywhere; }
      .cg-knowledge .ck-note { font-size: 13px; color: var(--text-2); }
      .cg-knowledge .ck-panel { padding: 14px; border: 1px solid var(--border); border-radius: var(--radius-sm); }
      .cg-knowledge .ck-pair, .cg-knowledge .ck-status { display: grid; gap: 9px; align-items: start; grid-template-columns: max-content minmax(0,1fr); }
      .cg-knowledge .ck-pair > b { min-width: 2em; color: var(--text-2); }
      .cg-knowledge .ck-status + .ck-status { padding-top: 9px; border-top: 1px solid var(--border); }
      .cg-knowledge .ck-check { display: flex; align-items: flex-start; gap: 9px; cursor: pointer; }
      .cg-knowledge .ck-check input { flex: none; margin: 4px 0 0; width: 16px; height: 16px; accent-color: var(--c-violet); }
      .cg-knowledge .ck-source { border-radius: var(--radius-sm); padding: 9px 12px; border: 1px solid var(--border); }
      .cg-knowledge .ck-picked { background: color-mix(in srgb, var(--c-violet) 6%, var(--surface)); border-color: color-mix(in srgb, var(--c-violet) 45%, var(--border)); }
      .cg-knowledge .codeblock { white-space: pre-wrap; overflow-wrap: anywhere; }
      .cg-knowledge .seg button, .cg-knowledge .tabs-h button { min-height: 34px; }
      @media (max-width: 560px) {
        .cg-knowledge .tabs-b, .cg-knowledge .ck-panel { padding: 12px; }
        .cg-knowledge .tabs-h button, .cg-knowledge .seg button { font-size: 12.5px; padding: 6px 8px; min-height: 38px; }
        .cg-knowledge .tabs-h button { flex: 1 1 auto; }
        .cg-knowledge .ck-status { gap: 6px; }
        .cg-knowledge .chip { padding-inline: 7px; }
      }
`,
    render(body, scope) {
      body.append(
        caseJumpNav(),
        section('评审过后，230 条用例去了哪里？', { hint: '试点 v2.1 · 按用例编号对齐两版方案' },
          h('div', { class: 'cg-hero-m' }, metrics([
            { v: '118', u: '条', l: '保留原测试内容', n: '97 条全部字段不变，21 条只改测试层。', tone: 'good' },
            { v: '61', u: '条', l: '修订后沿用', n: '其中 42 条改了预期，需要复核测试意图。', tone: 'orange' },
            { v: '51', u: '条', l: '移出功能用例表', n: '包含转专项、已有覆盖和暂时无法构造的场景。', tone: 'violet' },
            { v: '15', u: '条', l: '评审时新增', n: '补充重试、超时、参数和跨模块引用等场景。', tone: 'blue' },
          ])),
          callout('info', '77.8% 是这轮的用例编号沿用率',
            '旧版 230 条中有 <b>118 + 61 = 179 条</b>沿用编号，新增 15 条后共有 194 条。旧版已经历多轮修改，本轮又按能否转成 UI 或 API 自动化重审。仅凭这两版，算不出 AI 初稿的直接采纳率。')),

        section('从需求到可验证的测试点', { hint: '三份文档 + 三类知识 → 测试点 → 结构化用例' },
          h('div', { class: 'grid c2 cg-io' },
            h('div', { class: 'card' }, h('h4', null, '生成之前，准备哪些资料？'),
              h('div', { class: 'cg-scroll' }, table(['是什么', '回答什么问题'], [
                ['<b>需求文档</b>', '要做什么。每个能独立验证的功能点一个 <code>feature_id</code>'],
                ['<b>技术方案</b>', '怎么实现。每处代码改动挂一个 <code>code_id</code>'],
                ['<b>接口契约</b>', '接口长什么样：路径、方法、入参、响应结构'],
                ['业务知识', '规则、条件和例外。查 Git 中的 Wiki 索引，再读适用版本的原文'],
                ['代码事实', '这次改动牵连哪些代码。查 CodeGraph 里的调用关系'],
                ['真实参数', '环境里真实存在的 ID 和数据。查库、调接口现拿，不让模型猜'],
              ])),
              h('p', { class: 'small muted', style: { marginTop: '8px' } }, '前三项给出本次需求的范围和契约，后三项分别提供业务背景、代码影响和测试数据。')),
            h('div', { class: 'card' }, h('h4', null, '生成之后，怎么检查？'),
              h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '先是<b>测试点</b>（一句话：要验证什么），再展开成<b>结构化用例</b>。结构化的意思是每条用例都是固定字段，机器能校验、能检索、能追溯。用例分三类：功能用例、回归用例、性能 / 故障 / 稳定性类。' }),
              code({ html: '<span class="c"># 一条结构化用例（示意，取值是编的）</span>\n<span class="k">case_id</span>:    TC-PILOT-0031     <span class="c"># 全局唯一</span>\n<span class="k">feature_id</span>: feature002         <span class="c"># 挂在需求的哪个功能点下</span>\n<span class="k">code_id</span>:    code-014           <span class="c"># 对应技术方案里哪处改动</span>\n<span class="k">类型</span>:       功能用例\n<span class="k">前置</span>:       一个可用的项目，一个能访问的目标地址\n<span class="k">步骤</span>:       1. 新建节点  2. 填 URL，认证选 BASIC  3. 保存并执行\n<span class="k">验证点</span>:     ① 保存后回读，认证方式和所填一致\n            ② 任务终态为成功，查得到这次请求的日志' }))),
          h('p', { style: { margin: '16px 0 10px' }, html: '为什么非要 <code>feature_id → code_id → case_id</code> 这串编号？编号可以找出没有用例的功能点。每个场景是否测全，还要核对风险和断言。' }),
          traceDemo()),

        section('业务知识怎么存、怎么找、怎么更新？', { id: 'cg-knowledge', hint: '同一条试跑规则的三个环节' },
          h('p', null, '以「已下线的任务能否在演练环境里试跑」为例。先看默认规则和例外，再切到「新需求怎么召回」，试试漏读一页会少验证什么。'),
          caseKnowledgeLab(scope),
          h('p', { class: 'cg-full-note' }, 'Git 保存规则和版本。生成时，Agent 先查需求页、术语表和目录，再用 grep 精确搜索，通常整篇读约 3 页。遇到跨模块条件就沿链接补读。别名没登记、依赖没挂上，都可能漏掉关键例外。'),
          h('p', { class: 'cg-full-note' }, '站内延伸　', h('a', { href: '#/llmwiki' }, 'LLM-Wiki 的目录与检索流程'), '　·　',
            h('a', { href: '#/knowledge' }, '三种知识来源'), '　·　', h('a', { href: '#/codegraph' }, '代码影响面')),
          h('details', { class: 'cg-supplement' },
            h('summary', null, '知识库会过期吗？看一次维护检查的结果'),
            h('p', null, '产品知识库在 2026-11-02 的静态检查中有 0 个断链、49 项维护逾期、11 个无其他 Markdown 入链的页面和 5 个重复维护项编号。11 页里有 9 页在生成目录。'),
            h('p', { class: 'small' }, '变更后 7 天复核、常规 30 天复核是人工期限。已知冲突需要立即标记。这些数字描述产品资料维护情况，不能用来计算需求 Wiki 的规则召回率。'))),

        section('七步生成流程', { hint: '点「下一步」，或者点上面的步骤直接跳' },
          h('p', null, '流程固定每一步的输入和输出。Agent 先列测试点，再写用例。遇到需求冲突先澄清，评审通过后冻结对应的版本。'),
          mainAnimation(scope)),

        section('动手试试：一个测试点，怎么变成一组用例', { hint: '四个标签，每个都能点' },
          h('p', { html: '「按测试设计方法展开」听着玄，其实就是几种<b>挑值的套路</b>。前三种是测试行业用了几十年的通用方法，第四种是项目里把它们组织起来的方式。' }),
          tabs(scope, [
            { label: '① 等价类 + 边界值', render: mEq },
            { label: '② 状态机', render: mFsm },
            { label: '③ 两两组合', render: mPair },
            { label: '④ 维度矩阵（项目里的做法）', render: mMatrix },
          ])),

        section('复盘 230 条用例的评审记录', { id: 'cg-ledger', hint: '点方块看分类，也可以重放评审' },
          h('p', null, '这轮评审的范围是能转成 UI 或 API 自动化的功能用例。移出功能表的场景仍需明确由谁验证、在哪里验证。'),
          ledger(scope),
          h('h4', { style: { margin: '20px 0 10px' } }, '下一轮先改哪几件事？'),
          cards([
            { title: '22 条 · 先查已有覆盖', html: '12 条重复或合并，10 条通用回归已有。按角色、状态、动作和断言检索，标出复用项与剩余缺口。', tone: 'blue' },
            { title: '25 条 · 核对执行条件', html: '14 条无法用现有 UI 或 API 构造，11 条转性能等专项。保留受阻原因和验证去向，再算覆盖。', tone: 'violet' },
            { title: '4 条 · 先澄清预期', html: '需求未定义时，把缺失的规则写成问题。产品确认前，保留风险，暂停生成确定性断言。', tone: 'orange' },
          ])),

        section('改了用例，还在测同一个风险吗？', { id: 'cg-revision', hint: '版本对比 · 过滤推演 · 团队数据' },
          liftWaterfallStage(scope),
          h('p', { class: 'cg-full-note' }, '新版共 194 条，其中 179 条沿用旧编号（92.3%），15 条新增（7.7%）。两个比例都只描述用例构成。衡量漏测需要独立列出关键风险，再逐项核对。')),

        section('AI 写的用例，覆盖得够全吗？', { id: 'cg-coverage', hint: '评估方案 · 以下数字均为演示' },
          h('p', null, '采纳率看生成的用例有多少被采用。覆盖率要先回答应该测什么，再看每个风险有没有能发现错误的断言。'),
          coverageLab(scope),
          h('details', { class: 'cg-supplement' },
            h('summary', null, '怎么用历史需求验证覆盖效果？看一份对照报告示例'),
            h('p', null, '建议分层抽取 30～50 个历史需求。QA 对照最终用例、测试缺陷和上线后问题，独立标注风险。只向生成模型开放当时可获得的资料，隐藏后续结论和方案来源，再由 QA 盲审。'),
            h('div', { class: 'cg-scroll' }, table(['假设数据', '只读需求', '加业务 Wiki', '再加代码变更'], [
              ['需求覆盖率', '90%', '94%', '96%'],
              ['风险场景覆盖率', '61%', '78%', '88%'],
              ['历史缺陷检出率', '42%', '65%', '81%'],
            ])),
            h('p', { class: 'small' }, '示例仅展示报告读法。实际比较要固定同一批需求、模型、提示词和预算，逐项报告分子、分母和差异。历史缺陷需在缺陷版本与修复版本上分别执行，只有文档时标记为未验证。'),
            h('p', { class: 'small' }, '同时记下 AI 遗漏的人工风险、AI 独立补出的有效风险、双方都遗漏的事后问题。新增风险进入下一版清单，同一轮比较保留相同分母。'))),

        section('知识库到底帮了多少忙？', { id: 'cg-experiment', hint: '待验证方案 · 五组同题对照' },
          h('p', null, '建议先按新功能、规则变更和跨模块回归选取 30～50 个需求。下面每次只比较两组，区分缺少知识、检索失误和生成错误。'),
          wikiComparison()),

        section('动手试试：全新接口没有任何样本，入参怎么造', { hint: '切换字段状态和做法，看 AI 写出什么' },
          h('p', { html: '老接口好办：线上有真实请求可以参考。<b>全新接口</b>一条线上流量都没有，字段含义也可能还没定。这时候让 AI 写请求，它会怎么做？先用 A 做法看一眼，再切到 B。' }),
          fieldLab(scope),
          callout('idea', '核心就一句：把入参的来源，从「线上流量」换成「契约」', '先核对接口定义。若参数或约束缺失，标为待确认。已有合法样例只能帮助构造请求，验收预期仍需有批准的依据。而且并不是整条用例都要等：存量系统做新需求，一条链路里的接口大多是老接口，技术方案评审完就能写；占位符只留给那一两个新接口。'),
          h('h4', { style: { margin: '18px 0 10px' } }, '契约到手之后，入参是这样造出来的'),
          h('div', { class: 'cg-scroll' }, table(['动作', '项目里怎么做', '业界对应的成熟做法'], [
            ['<b>提测前过契约门禁</b>', '技术方案评审时，新接口的 OpenAPI 要写清字段语义、枚举、约束，每个接口至少一组合法 example。做成 lint（自动检查规则）接进流水线，缺了直接红', 'Spectral 这类 OpenAPI lint 接进 CI'],
            ['<b>按字段类型机器生成</b>', '引用型（项目 ID、数据源 ID）用造数 CLI 真实创建；约束型按 schema 自动出边界值、非法类型、缺必填；自由语义型（表达式、JSON 配置）拿 example 当种子做变体', 'Schemathesis：先用 example，再按约束覆盖边界'],
            ['<b>接口依赖自动推</b>', '从 schema 推出谁产出、谁消费：创建返回的 ID 交给后面的提交和查询，串成有先后的调用序列', '微软 RESTler 的依赖推断'],
            ['<b>有页面的先跑 UI</b>', 'AI 在页面上跑一遍主流程，把前端发出的真实请求录下来，当第一批样本反补给 API 用例', 'Playwright 自带的 HAR 录制'],
            ['<b>保留样例并核验</b>', '把脱敏后的请求和响应记为观察记录。400 触发契约核对，确认后才更新规则。', '——'],
            ['<b>纯后端、没页面</b>', '找调用方：让调用方把「准备怎么调、期望什么返回」写成契约，服务端拿它回放验证', 'Pact 的消费者驱动契约'],
          ])),
          h('p', { class: 'small muted', style: { marginTop: '8px' }, html: '怎么知道 AI 造对了？看服务端怎么回：合法入参要成功，并且按 <code>request_id</code> 查得到落库；非法入参要拿到契约里写明的错误码，不能是 5xx。' })),

        section('三个设计决策，为什么这么定',
          h('div', { class: 'grid c3' },
            h('div', { class: 'card' }, h('h4', null, '预期值只认两个来源'),
              h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '断言的预期只来自<b>需求验收点</b>和<b>接口契约</b>。不让 AI 先跑一遍、把实际返回抄成预期，那等于把 bug 抄成标准答案。读代码也只用来决定「怎么调、往哪看」，否则就是代码自己验证自己。' })),
            h('div', { class: 'card' }, h('h4', null, '编号只管追溯，不管测全'),
              h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '<code>feature_id</code> 保证每个功能点至少有用例，但证明不了测全了。用风险清单、维度矩阵和增量覆盖率交叉查漏。粒度的原则：一个编号至少对应一条能独立黑盒验证的业务行为。' })),
            h('div', { class: 'card' }, h('h4', null, '评审后必须冻结'),
              h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '冻结时保存需求、契约、知识页版本和用例差异。冻结只保证后续拿到同一版内容。发现冲突时回到评审，不能把已有问题当成正确答案。' })))),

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

        section('其他团队怎么做，用什么指标判断？', { hint: '案例笔记 · 可展开查看动画' },
          h('p', null, '例如 AutoUAT 有 166 次使用，65 次提交了反馈，其中 62 次认为有帮助。这里约 95% 的分母是提交反馈的次数，无法据此推算有多少条用例进入测试计划。'),
          h('a', { href: 'https://arxiv.org/html/2504.07244v1#S4', target: '_blank', rel: 'noopener noreferrer' }, '阅读原研究的评估与局限'),
          h('details', { class: 'cg-supplement' }, h('summary', null, '展开原有行业案例与开源方法动画'),
            h('p', { class: 'small' }, '以下是既有案例笔记，部分匿名数据未取得原始样本复验。可参考方法，不能跨项目排名或推断本项目的采纳率上限。'),
            industryCaseGenAtlas(scope))),

        section('怎么算采纳率，怎么排查漏项？', { hint: '调整同一批样例的评审结果' },
          caseGenMetricsLab(scope)),

        section('怎么安排试点、估算人力？', { hint: '90 天参考计划 · 7 种办法 · 成本模拟' },
          h('p', null, '这里的工时、增幅与回本周期都是演示假设。实际决策需要按业务域记录每次评审、补写和维护用时。'),
          businessRolloutLab(scope)),

        section('考考你',
          quiz({ q: '全新接口，线上没有任何样本，其中一个字段的枚举值契约还没定。AI 该怎么写这条用例？', opts: [
            { t: '参考隔壁相似接口的枚举，先填一个跑跑看', why: '这正是要禁止的：拿相邻接口猜请求。脚本会顺利生成，然后一跑就 400，或者更糟，碰巧跑通。' },
            { t: '字段打 CONTRACT_PLACEHOLDER，用例停在设计门禁，不生成脚本', ok: true, why: '占位符只占接口契约，验证点和预期断言照常写死。等代码合入后回填真实值，占位符清零才开跑。' },
            { t: '这条用例先不写，等接口上线了再补', why: '没必要等。要验证什么、预期是什么，需求里已经有了，现在就能写。缺的只是一个契约值。' },
          ] }),
          quiz({ q: '评审时移出的 51 条用例，应该怎样处理？', opts: [
            { t: '都当成生成错误，直接删除', why: '其中 11 条转专项，另有 14 条受限于测试条件。移出功能用例表仍要跟踪风险。' },
            { t: '检查已有覆盖，分流专项，登记受阻和待确认项', ok: true, why: '22 条与重复、合并或已有覆盖有关，25 条涉及测试条件和范围，另有 4 条需确认预期。' },
            { t: '保留全部用例，越多覆盖越好', why: '重复执行同一断言不会补上不同的业务风险。' },
          ] }),
          quiz({ q: '一条用例断言里的「预期值」，应该从哪来？', opts: [
            { t: '让 AI 先调一次接口，把实际返回记下来当预期', why: '如果接口现在就有 bug，这等于把 bug 抄成了标准答案，以后永远测不出来。' },
            { t: '读实现代码，看它会返回什么', why: '那是代码自己验证自己。代码只用来决定怎么调、往哪里看。' },
            { t: '需求验收点和接口契约', ok: true, why: '预期只认这两个来源。没有具体预期值时，可以验关系：创建后一定查得到，删除后一定查不到。' },
          ] }),
          quiz({ q: '过滤 26 条之后，送审编号沿用率从 77.8% 升到 87.7%。能说明什么？', opts: [
            { t: '生成质量提高了近 10 个百分点', why: '候选集变小，沿用的用例数可能没有增加。' },
            { t: '这是零误拦时的推演，还要抽查被拦用例和总耗时', ok: true, why: '当 179 条全部保留，分母从 230 降到 204，比例自然上升。还需要比较实际节省的评审时间与漏掉的风险。' },
            { t: '已经证明关键风险全部覆盖', why: '风险覆盖需要独立的风险清单和断言证据。' },
          ] }),
          quiz({ q: '任务首次失败、第二次成功。用例只检查最终成功，能证明恢复后停止重试吗？', opts: [
            { t: '可以，任务已成功', why: '第三次请求即便重复写入，最终状态也可能仍然成功。' },
            { t: '还要验证总共请求两次，越过下一个重试时点仍没有新请求', ok: true, why: '该断言能识别恢复后仍然重试的错误。若有写入副作用，还需回读业务结果。' },
            { t: '增加更多持续失败的错误码即可', why: '重试耗尽和失败后恢复是两条路径，需要分别构造。' },
          ] }),
          quiz({ q: '同一批需求中，由 QA 指定 Wiki 规则的结果好于 Agent 自动检索。下一步先查什么？', opts: [
            { t: '查看漏掉的规则、版本、别名和例外依赖', ok: true, why: '两组都用相同的 Wiki。如果正确规则存在，先查自动检索在哪一步漏掉它，再检查是否正确使用。' },
            { t: '把需求完成后的正式用例加入输入', why: '这会把答案带入评测。复盘时只能使用当时可见的资料。' },
            { t: '用团队历史采纳率替代本次对照', why: '不同需求、流程和时间段的统计无法隔离 Wiki 的贡献。' },
          ] })),

        section('面试追问怎么答？', { id: 'cg-interview', hint: '先讲分母，再举例子，最后说验证方法' },
          caseGenInterviewCoach(scope)));
      // 直达覆盖评估。路由渲染结束后，页面框架会先把滚动位置重置到顶部。
      if (location.hash === '#/casegen/coverage') {
        scope.timeout(() => body.querySelector('#cg-coverage').scrollIntoView({ block: 'start', behavior: 'instant' }), 0);
      }
    },
  });
})();
