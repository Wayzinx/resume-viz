/* CodeGraph —— 把代码变成一张能查的图 */
(function () {
  'use strict';
  const { h, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, legend, table, stage, bars, diagram, player, whenVisible } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }

  /* ============ 演示用的调用图（示意数据，不是真实仓库） ============ */
  // layer：0 接口层 / 1 服务层 / 2 组件层 / 3 底座
  const NODES = [
    { id: 'create_task', layer: 0, x: 100, sub: 'POST /task/create', f: 'task_api.py', suite: '创建任务' },
    { id: 'rerun_task', layer: 0, x: 290, sub: 'POST /task/rerun', f: 'task_api.py', suite: '重跑任务' },
    { id: 'kill_task', layer: 0, x: 480, sub: 'POST /task/kill', f: 'task_api.py', suite: '终止任务' },
    { id: 'query_task', layer: 0, x: 670, sub: 'GET /task/status', f: 'task_api.py', suite: '任务状态查询' },
    { id: 'save_alarm_rule', layer: 0, x: 860, sub: 'POST /alarm/rule', f: 'alarm_api.py', suite: '告警规则' },
    { id: 'submit_task', layer: 1, x: 195, sub: '提交任务', f: 'task.py' },
    { id: 'stop_instance', layer: 1, x: 480, sub: '停掉实例', f: 'task.py' },
    { id: 'query_instance', layer: 1, x: 670, sub: '查实例状态', f: 'task.py' },
    { id: 'alarm_service', layer: 1, x: 860, sub: '告警服务', f: 'alarm.py' },
    { id: 'check_quota', layer: 2, x: 100, sub: '查配额', f: 'quota.py' },
    { id: 'dispatch', layer: 2, x: 290, sub: '分发任务', f: 'dispatch.py' },
    { id: 'job_dao', layer: 2, x: 575, sub: '读写 job 表', f: 'job_dao.py' },
    { id: 'msg_client', layer: 2, x: 860, sub: '发通知', f: 'msg.py' },
    { id: 'slot_counter', layer: 3, x: 195, sub: 'slot 并发计数', f: 'slot.py' },
    { id: 'redis_client', layer: 3, x: 670, sub: 'Redis 客户端', f: 'redis.py' },
  ];
  // [调用方, 被调用方, 起点横向偏移, 终点横向偏移]
  const EDGES = [
    ['create_task', 'submit_task', 0, -24], ['rerun_task', 'submit_task', 0, 24], ['kill_task', 'stop_instance'],
    ['query_task', 'query_instance'], ['save_alarm_rule', 'alarm_service'],
    ['submit_task', 'check_quota', -40, 0], ['submit_task', 'dispatch'], ['submit_task', 'job_dao', 40, -34],
    ['stop_instance', 'job_dao', -20, 0], ['stop_instance', 'msg_client', 30, -30], ['query_instance', 'job_dao', 0, 34],
    ['alarm_service', 'msg_client', 0, 20],
    ['check_quota', 'slot_counter', 0, -24], ['dispatch', 'slot_counter', 0, 24], ['msg_client', 'redis_client', 0, 14],
    ['slot_counter', 'redis_client'],
  ];
  const N = {};
  NODES.forEach((n) => { N[n.id] = n; });
  const APIS = NODES.filter((n) => n.layer === 0);

  /** 从 start 出发走 hops 跳。dir='up' 反着箭头走（谁调用了它）；'down' 顺着箭头走（它调用了谁） */
  function walk(start, dir, hops) {
    const depth = {}, used = [];
    depth[start] = 0;
    let frontier = [start];
    for (let k = 1; k <= hops && frontier.length; k++) {
      const next = [];
      EDGES.forEach((e, i) => {
        const from = dir === 'up' ? e[1] : e[0], to = dir === 'up' ? e[0] : e[1];
        if (frontier.indexOf(from) < 0) return;
        if (depth[to] == null) { depth[to] = k; next.push(to); }
        if (depth[to] === k) used.push({ id: 'e' + i, k });
      });
      frontier = next;
    }
    return { depth, used };
  }

  /* ============ 03 核心动画：一段代码怎么变成一张图 ============ */
  function buildAnimation(scope) {
    const S = (n) => '<span class="cg-sym" data-s="' + n + '">' + n + '</span>';
    const K = (w) => '<span class="k">' + w + '</span>';
    const C = (t) => '<span class="c">' + t + '</span>';
    // [行标签, HTML]。标签：def:函数名 = 定义；call:函数名 = 这个函数体里的调用；imp = 导入
    const LINES = [
      ['', C('# task_api.py · 接口层')],
      ['imp', K('from') + ' task ' + K('import') + ' ' + S('submit_task') + ', ' + S('query_instance')],
      ['def:create_task', K('def') + ' ' + S('create_task') + '(req):   ' + C('# POST /task/create')],
      ['call:create_task', '    ' + K('return') + ' ' + S('submit_task') + '(req)'],
      ['def:rerun_task', K('def') + ' ' + S('rerun_task') + '(req):    ' + C('# POST /task/rerun')],
      ['call:rerun_task', '    ' + K('return') + ' ' + S('submit_task') + '(req)'],
      ['def:query_task', K('def') + ' ' + S('query_task') + '(id):     ' + C('# GET /task/status')],
      ['call:query_task', '    ' + K('return') + ' ' + S('query_instance') + '(id)'],
      ['', ''],
      ['', C('# task.py · 服务层')],
      ['imp', K('from') + ' quota ' + K('import') + ' ' + S('check_quota')],
      ['def:submit_task', K('def') + ' ' + S('submit_task') + '(req):'],
      ['call:submit_task', '    ' + S('check_quota') + '(req.tenant)'],
      ['', '    ...   ' + C('# 写 job 表')],
      ['def:query_instance', K('def') + ' ' + S('query_instance') + '(id): ...'],
      ['', ''],
      ['', C('# quota.py · 基础层')],
      ['def:check_quota', K('def') + ' ' + S('check_quota') + '(tenant): ...'],
    ];
    const IDX = {};
    const lineEls = LINES.map((l, i) => {
      if (l[0]) (IDX[l[0]] = IDX[l[0]] || []).push(i);
      return h('div', { class: 'cg-ln' }, h('i', null, String(i + 1)), h('span', { html: l[1] || '&nbsp;' }));
    });
    const codeBox = h('div', { class: 'cg-code' }, h('div', { class: 'cg-code-h' }, '示意代码：三个文件拼在一起看'), lineEls);
    const mark = (tag, cls) => (IDX[tag] || []).forEach((i) => lineEls[i].classList.add(cls));
    const symOn = (name) => codeBox.querySelectorAll('.cg-sym').forEach((el) => el.classList.toggle('on', el.dataset.s === name));
    function codeReset() { lineEls.forEach((el) => { el.className = 'cg-ln'; }); symOn(''); }

    const d = diagram({ w: 640, h: 440 });
    d.group('gApi', { x: 14, y: 14, w: 612, h: 104, label: 'task_api.py · 接口层', tone: 'blue' });
    d.group('gSvc', { x: 14, y: 160, w: 612, h: 104, label: 'task.py · 服务层', tone: 'violet' });
    d.group('gQ', { x: 14, y: 306, w: 300, h: 104, label: 'quota.py · 基础层', tone: 'orange' });
    d.node('create_task', { x: 112, y: 76, w: 168, h: 46, label: 'create_task', sub: 'POST /task/create', tone: 'blue' });
    d.node('rerun_task', { x: 320, y: 76, w: 168, h: 46, label: 'rerun_task', sub: 'POST /task/rerun', tone: 'blue' });
    d.node('query_task', { x: 528, y: 76, w: 168, h: 46, label: 'query_task', sub: 'GET /task/status', tone: 'blue' });
    d.node('submit_task', { x: 216, y: 222, w: 168, h: 46, label: 'submit_task', tone: 'violet' });
    d.node('query_instance', { x: 528, y: 222, w: 168, h: 46, label: 'query_instance', tone: 'violet' });
    d.node('check_quota', { x: 216, y: 368, w: 168, h: 46, label: 'check_quota', tone: 'orange' });
    d.edge('c1', 'create_task', 'submit_task', { from: 'b', to: 't', toOff: -30 });
    d.edge('c2', 'rerun_task', 'submit_task', { from: 'b', to: 't', toOff: 30 });
    d.edge('c3', 'query_task', 'query_instance');
    d.edge('c4', 'submit_task', 'check_quota');
    d.edge('i1', 'gApi', 'gSvc', { from: 'b', to: 't', fromOff: -270, toOff: -270, dashed: true, label: 'import', labelDx: 32 });
    d.edge('i2', 'gSvc', 'gQ', { from: 'b', to: 't', fromOff: -270, toOff: -114, dashed: true, label: 'import', labelDx: 32 });
    // 语法树（只在「解析」那一步露出来）
    d.node('a_fn', { x: 320, y: 60, w: 230, h: 50, label: 'FunctionDef · 函数定义', sub: 'name = create_task', tone: 'violet' });
    d.node('a_args', { x: 150, y: 170, w: 170, h: 46, label: 'arguments · 参数', sub: 'req', tone: 'gray' });
    d.node('a_ret', { x: 470, y: 170, w: 170, h: 46, label: 'Return · 返回', tone: 'gray' });
    d.node('a_call', { x: 470, y: 280, w: 210, h: 50, label: 'Call · 一次调用', sub: 'func = submit_task', tone: 'orange' });
    d.node('a_name', { x: 470, y: 385, w: 170, h: 44, label: 'Name · 变量', sub: 'req', tone: 'gray' });
    d.edge('t1', 'a_fn', 'a_args', { from: 'b', to: 't', fromOff: -50 });
    d.edge('t2', 'a_fn', 'a_ret', { from: 'b', to: 't', fromOff: 50 });
    d.edge('t3', 'a_ret', 'a_call');
    d.edge('t4', 'a_call', 'a_name');

    const G_NODES = ['create_task', 'rerun_task', 'query_task', 'submit_task', 'query_instance', 'check_quota'];
    const G_CALLS = ['c1', 'c2', 'c3', 'c4'], G_IMPS = ['i1', 'i2'], G_FILES = ['gApi', 'gSvc', 'gQ'];
    const AST = ['a_fn', 'a_args', 'a_ret', 'a_call', 'a_name', 't1', 't2', 't3', 't4'];
    const NOTE = { x: 468, y: 358 };

    const cN = h('b', { class: 'cg-cnt' }, '0'), cE = h('b', { class: 'cg-cnt' }, '0'), qEl = h('span', { class: 'cg-q' });
    const setCnt = (n, e) => { cN.textContent = n; cE.textContent = e; };
    function base(n, e, q) {
      d.reset();
      G_NODES.forEach((id) => d.badge(id, ''));
      d.set(AST, 'hidden');
      codeReset();
      setCnt(n, e);
      qEl.textContent = q || '';
    }
    const st = stage({
      bar: [h('span', null, '图里现在有 ', cN, ' 个节点、', cE, ' 条边'), qEl, h('span', { class: 'grow' }),
        legend([{ tone: 'blue', label: '接口' }, { tone: 'violet', label: '服务' }, { tone: 'orange', label: '基础' }])],
      body: h('div', { class: 'cg-build' }, codeBox, h('div', { class: 'cg-dg-wrap' }, d.svg)),
    });

    player(scope, {
      stage: st, autoMs: 6500,
      steps: [
        {
          short: '只是文本', title: '源码在机器眼里，只是一行行字',
          desc: '左边是三个文件拼起来的一小段示意代码。全文搜 <code>submit_task</code> 能找到 4 处（黄色）。但搜索只知道「这几行里有这个词」，分不清哪一处是定义、哪一处是谁在调用它。想回答「改它会影响谁」，得先让机器读懂语法。',
          enter(ctx) {
            base(0, 0);
            d.set(G_NODES.concat(G_CALLS, G_IMPS), 'hidden');
            symOn('submit_task');
            d.note('n', { x: NOTE.x, y: NOTE.y, tone: 'gray', text: '对机器来说，这只是 18 行字\n谁定义了什么、谁调用了谁\n现在还看不出来' });
            let i = 0;
            loop(ctx.scope, async () => {
              lineEls.forEach((el) => el.classList.remove('scan'));
              lineEls[i % lineEls.length].classList.add('scan');
              i += 1;
            }, 170);
          },
        },
        {
          short: '解析成语法树', title: '第一步：把文本解析成语法树（AST）',
          desc: '解析器按语法把代码拆成一棵树。拿 <code>create_task</code> 这两行举例：最上面是「函数定义」，往下是「参数」和「返回语句」，再往下是「一次调用」。<b>这一步完全是确定的</b>，和编辑器里「跳转到定义」用的是同一类技术，不靠模型猜。',
          async enter(ctx) {
            base(0, 0);
            d.set(G_NODES.concat(G_CALLS, G_IMPS, G_FILES), 'hidden');
            mark('def:create_task', 'hl'); mark('call:create_task', 'hl');
            d.set('a_fn', 'active');
            await ctx.sleep(450);
            for (const [e, n] of [['t1', 'a_args'], ['t2', 'a_ret'], ['t3', 'a_call'], ['t4', 'a_name']]) {
              d.set(e, 'active');
              await d.send(ctx.scope, e, { tone: 'violet', dur: 360 });
              d.set(e, ''); d.set(n, '');
            }
            d.set(['a_fn', 'a_call'], 'active');
            d.note('n1', { x: 150, y: 285, tone: 'violet', text: 'FunctionDef → 一个「定义」\nCall → 一个「引用」' });
            d.note('n2', { x: 150, y: 370, tone: 'gray', text: '每个节点都带着类型\n机器不用猜哪个词是函数名' });
          },
        },
        {
          short: '抽出定义', title: '第二步：每个「定义」变成图上的一个节点',
          desc: '扫一遍语法树，把所有「函数定义」挑出来。每个定义就是图上的一个节点，记着名字、所在文件和行号。真实仓库里，文件、类、接口也都是节点。',
          async enter(ctx) {
            base(0, 0);
            d.set(G_NODES.concat(G_CALLS, G_IMPS), 'hidden');
            let n = 0;
            for (const id of G_NODES) {
              mark('def:' + id, 'def');
              d.set(id, 'active');
              n += 1; setCnt(n, 0);
              await ctx.sleep(340);
              d.set(id, '');
            }
            d.note('n', { x: NOTE.x, y: NOTE.y, tone: 'violet', text: '6 个 def → 6 个节点\n节点上记着：名字、文件、行号' });
          },
        },
        {
          short: '连成边', title: '第三步：每个「引用」变成一条边',
          desc: '再把所有「调用」挑出来：<code>create_task</code> 的函数体里调用了 <code>submit_task</code>，就从前者画一条箭头指向后者。导入关系也是边（虚线）。到这里，18 行文本变成了一张 6 个节点、6 条边的图。',
          dur: 8000,
          async enter(ctx) {
            base(6, 0);
            d.set(G_CALLS.concat(G_IMPS), 'hidden');
            let e = 0;
            for (const [fn, eid] of [['create_task', 'c1'], ['rerun_task', 'c2'], ['query_task', 'c3'], ['submit_task', 'c4']]) {
              mark('call:' + fn, 'call');
              d.set(eid, 'active');
              await d.send(ctx.scope, eid, { tone: 'orange', dur: 480 });
              e += 1; setCnt(6, e);
            }
            mark('imp', 'imp');
            d.set(G_IMPS, '');
            setCnt(6, 6);
            d.note('n', { x: NOTE.x, y: NOTE.y, tone: 'orange', text: '实线 = 调用（4 条）\n虚线 = 导入（2 条）\n箭头：调用方 → 被调用方' });
          },
        },
        {
          short: 'rg 找锚点', title: '查询第一步：用 rg 精确定位起点',
          desc: '<code>rg</code>（ripgrep）是一个很快的<b>精确</b>文本搜索工具。它不找「相似的」，只找「一字不差的」。先用它确认 <code>submit_task</code> 真的存在、定义在哪。这个确定的起点叫<b>锚点</b>。如果 0 命中，查询到这里就结束，直接回答「没有这个符号」。',
          async enter(ctx) {
            base(6, 6, '$ rg -w "submit_task"');
            symOn('submit_task');
            await ctx.sleep(650);
            mark('def:submit_task', 'def');
            d.set(G_NODES.filter((x) => x !== 'submit_task').concat(G_CALLS, G_IMPS), 'dim');
            d.set('submit_task', 'hot');
            d.badge('submit_task', '锚点', 'red');
            d.note('n', { x: NOTE.x, y: NOTE.y, tone: 'blue', text: 'rg 精确匹配：4 处命中\n其中 1 处是定义\n→ 起点确定：task.py 的 submit_task' });
          },
        },
        {
          short: '沿边往上走', title: '查询第二步：从锚点出发，反着箭头走',
          desc: '箭头是从「调用方」指向「被调用方」的，所以<b>反着箭头走一跳</b>，就是「谁调用了它」。<code>submit_task</code> 往上一跳是 <code>create_task</code> 和 <code>rerun_task</code> 两个接口；<code>query_task</code> 走的是另一条路，不受影响。这就是<b>影响面分析</b>。',
          async enter(ctx) {
            base(6, 6, '谁调用了 submit_task？');
            d.set(['query_task', 'query_instance', 'check_quota', 'c3', 'c4', 'i1', 'i2'], 'dim');
            d.set('submit_task', 'hot');
            d.badge('submit_task', '改这里', 'red');
            d.set(['c1', 'c2'], 'active');
            mark('call:create_task', 'call'); mark('call:rerun_task', 'call');
            const up = () => Promise.all(['c1', 'c2'].map((e) => d.send(ctx.scope, e, { tone: 'orange', reverse: true, dur: 720 })));
            await up();
            d.set(['create_task', 'rerun_task'], 'warn');
            d.badge('create_task', '1 跳', 'orange');
            d.badge('rerun_task', '1 跳', 'orange');
            d.note('n', { x: NOTE.x, y: NOTE.y, tone: 'warn', text: '反着箭头走 1 跳 = 找「谁调用了它」\n受影响：create_task、rerun_task\n没被波及：query_task' });
            loop(ctx.scope, up, 900);
          },
        },
        {
          short: '圈出回归范围', title: '最后：影响面直接映射成要跑的用例',
          desc: '每条用例的元数据里带着功能点和模块标签，受影响的接口直接对应到用例集，不靠人记。这里要回归「创建任务」「重跑任务」，「任务状态查询」不用跑。后面还有两层兜底：按风险裁剪组合；再看改动行的代码覆盖率，没覆盖到的补用例或写明理由。',
          enter() {
            base(6, 6, '该回归哪些用例？');
            d.set(['query_instance', 'check_quota', 'c3', 'c4', 'i1', 'i2'], 'dim');
            d.set('query_task', 'off');
            d.set('submit_task', 'active');
            d.badge('submit_task', '改这里', 'red');
            d.set(['c1', 'c2'], 'active');
            mark('def:submit_task', 'def');
            mark('def:create_task', 'call');
            mark('def:rerun_task', 'call');
            d.set(['create_task', 'rerun_task'], 'warn');
            d.badge('create_task', '要回归', 'orange');
            d.badge('rerun_task', '要回归', 'orange');
            d.badge('query_task', '不用跑', 'gray');
            d.note('n', { x: NOTE.x, y: NOTE.y, tone: 'good', text: '回归范围（示意）\n✓ 「创建任务」用例集\n✓ 「重跑任务」用例集\n— 「任务状态查询」没被波及' });
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 04 动手试试：点任意函数，看改它会影响谁 ============ */
  function impactSim(scope) {
    const ROW_Y = [62, 180, 298, 416], TONE = ['blue', 'violet', 'orange', 'aqua'];
    const LAYER = ['接口层 · 测试能直接调的入口', '服务层', '组件层', '底座'];
    const d = diagram({ w: 960, h: 470 });
    LAYER.forEach((t, i) => d.text('L' + i, { x: 18, y: ROW_Y[i] - 34, text: t, class: 'muted' }));
    NODES.forEach((n) => d.node(n.id, { x: n.x, y: ROW_Y[n.layer], w: 164, h: 50, label: n.id, sub: n.sub, tone: TONE[n.layer], title: '点一下：把它当成改动点', onClick: (id) => { cur = id; paint(true); } }));
    EDGES.forEach((e, i) => {
      const same = N[e[0]].layer === N[e[1]].layer;
      d.edge('e' + i, e[0], e[1], same ? {} : { from: 'b', to: 't', curve: 'line', fromOff: e[2] || 0, toOff: e[3] || 0 });
    });

    let cur = 'job_dao', dir = 'up', hops = 1, run = null;
    const res = h('div', { class: 'cg-res' });
    const code1 = (t) => h('code', null, t);

    function report(r) {
      res.textContent = '';
      const hit = APIS.filter((a) => r.depth[a.id] != null);
      const verdict = h('div', { class: 'cg-verdict' });
      if (dir === 'down') {
        const got = NODES.filter((n) => r.depth[n.id] > 0);
        res.append(
          h('div', { class: 'cg-res-row' }, h('b', null, '查询'), h('span', null, '从 ', code1(cur), ' 顺着箭头往下走 ' + hops + ' 跳：它用到了谁')),
          h('div', { class: 'cg-res-row' }, h('b', null, '用到的（' + got.length + '）'), got.length ? got.map((n) => chip(n.id + ' · ' + n.sub, TONE[n.layer])) : h('span', { class: 'muted' }, '它下面没有再调别人了')),
          verdict);
        verdict.innerHTML = got.length
          ? '<b>往下走，回答的是「它是怎么实现的」。</b>比如它写了哪张表、动了哪个计数、依赖哪个中间件。这决定了断言该往哪看，以及要不要补「依赖挂了怎么兜底」的用例。'
          : '<b>它已经是最底层了。</b>想看影响面，把方向切回「谁依赖它」。';
        return;
      }
      const all = walk(cur, 'up', 9);
      const allApis = APIS.filter((a) => all.depth[a.id] != null);
      const need = Math.max.apply(null, allApis.map((a) => all.depth[a.id]));
      const lit = NODES.filter((n) => r.depth[n.id] > 0).length;
      res.append(
        h('div', { class: 'cg-res-row' }, h('b', null, '查询'), h('span', null, '改 ', code1(cur), '，反着箭头往上走 ' + hops + ' 跳，点亮 ' + lit + ' 个函数')),
        h('div', { class: 'cg-res-row' }, h('b', null, '受影响的接口（' + hit.length + ' / ' + APIS.length + '）'), APIS.map((a) => { const c = chip(a.sub, 'blue'); if (r.depth[a.id] == null) c.classList.add('cg-miss'); return c; })),
        h('div', { class: 'cg-res-row' }, h('b', null, '要回归的用例集（示意）'), hit.length ? hit.map((a) => chip(a.suite, 'green')) : h('span', { class: 'muted' }, '还圈不出来')),
        verdict);
      if (N[cur].layer === 0) {
        verdict.className = 'cg-verdict good';
        verdict.innerHTML = '<b>它本身就是接口，</b>上面没有调用方了。回归它自己的用例集就行。换一个下面几层的函数试试。';
      } else if (!hit.length) {
        verdict.className = 'cg-verdict bad';
        verdict.innerHTML = '<b>走了 ' + hops + ' 跳，还没走到接口层。</b>现在只知道 ' + lit + ' 个内部函数被波及，测试不知道该从哪个入口去验。把上面的跳数调大。';
      } else if (hit.length < allApis.length) {
        verdict.className = 'cg-verdict warn';
        verdict.innerHTML = '<b>找到 ' + hit.length + ' 个接口，但再往上还藏着 ' + (allApis.length - hit.length) + ' 个。</b>跳数不够就会漏测。继续调大。';
      } else {
        verdict.className = 'cg-verdict good';
        verdict.innerHTML = '<b>受影响的 ' + hit.length + ' 个接口全找到了。</b>全量回归要跑 ' + APIS.length + ' 个接口的用例集，按影响面只需要跑 ' + hit.length + ' 个。'
          + (hops > need ? '其实 ' + need + ' 跳就够了，再多走也不会多出结果。' : '')
          + (hit.length >= 4 ? '<br>注意：这是一个被很多人依赖的枢纽函数，几乎牵动所有入口。这种改动本身就该按高风险对待。' : '');
      }
    }
    function paint(animate) {
      if (run) run.dispose();
      const sc = run = scope.child();
      const r = walk(cur, dir, hops);
      d.reset();
      NODES.forEach((n) => { d.badge(n.id, ''); d.set(n.id, n.id === cur ? 'hot' : 'dim'); });
      EDGES.forEach((e, i) => d.set('e' + i, 'dim'));
      d.badge(cur, dir === 'up' ? '改这里' : '从这看', 'red');
      const reveal = (k) => {
        r.used.forEach((u) => { if (u.k === k) d.set(u.id, 'active'); });
        NODES.forEach((n) => {
          if (r.depth[n.id] !== k) return;
          d.set(n.id, dir === 'up' ? 'warn' : 'active');
          d.badge(n.id, k + ' 跳', dir === 'up' ? 'orange' : 'blue');
        });
      };
      report(r);
      if (!animate) { for (let k = 1; k <= hops; k++) reveal(k); return; }
      (async () => {
        for (let k = 1; k <= hops; k++) {
          const es = r.used.filter((u) => u.k === k);
          if (!es.length) break;
          await Promise.all(es.map((u) => d.send(sc, u.id, { tone: 'orange', dur: 440, reverse: dir === 'up' })));
          reveal(k);
        }
      })();
    }
    const legWrap = h('span');
    function updateLegend() {
      legWrap.textContent = '';
      legWrap.appendChild(legend(dir === 'up'
        ? [{ tone: 'red', label: '改动点' }, { tone: 'warn', label: '被波及' }, { tone: 'gray', label: '没被波及' }]
        : [{ tone: 'red', label: '起点' }, { tone: 'blue', label: '被依赖' }, { tone: 'gray', label: '没用到' }]));
    }
    const dirSeg = seg({ options: [{ value: 'up', label: '⬆ 谁依赖它（影响面）' }, { value: 'down', label: '⬇ 它依赖谁（读实现）' }], value: 'up', onChange: (v) => { dir = v; updateLegend(); paint(true); } });
    const hopSl = slider({ label: '走几跳', min: 1, max: 4, value: hops, fmt: (v) => v + ' 跳', onInput: (v) => { hops = v; paint(false); } });
    updateLegend();
    const st = stage({
      bar: [dirSeg, hopSl, h('span', { class: 'grow' }), legWrap],
      body: d.svg, foot: res,
    });
    paint(false);
    return st.el;
  }

  /* ============ 05 动手试试：查一个不存在的符号 ============ */
  function existSim(scope) {
    const K = 6, SYMS = NODES.map((n) => n.id);
    const grams = (s) => { const o = []; s = s.toLowerCase(); for (let i = 0; i < s.length - 1; i++) o.push(s.slice(i, i + 2)); return o; };
    // 演示用：拿「两两相邻字符」的重合度，模拟「找最像的」
    function sim(a, b) {
      const A = grams(a), B = grams(b);
      if (!A.length || !B.length) return 0;
      let hit = 0;
      A.forEach((g) => { const i = B.indexOf(g); if (i >= 0) { hit += 1; B.splice(i, 1); } });
      return (2 * hit) / (A.length + grams(b).length);
    }
    const inp = h('input', { class: 'cg-inp', type: 'text', value: 'submit_task_v2', spellcheck: 'false', autocomplete: 'off', 'aria-label': '要查的符号名' });
    const fuzzy = h('div', { class: 'cg-list' }), fuzzyAfter = h('div', { class: 'cg-after' });
    const term = h('div', { class: 'cg-term' }), exactAfter = h('div', { class: 'cg-after' });
    const verdict = h('div', { class: 'cg-verdict' });
    let thr = 0, run = null;

    async function go() {
      if (run) run.dispose();
      const sc = run = scope.child();
      const q = inp.value.trim();
      fuzzy.textContent = ''; term.textContent = ''; fuzzyAfter.textContent = ''; exactAfter.textContent = '';
      if (!q) { verdict.className = 'cg-verdict'; verdict.textContent = '先输入一个符号名，或者点上面的示例。'; return; }
      const exists = SYMS.indexOf(q) >= 0;
      const top = SYMS.map((s) => ({ s, v: sim(q, s) })).sort((a, b) => b.v - a.v).slice(0, K).filter((r) => r.v >= thr);

      // 右：精确锚点
      const line = (cls, text) => term.appendChild(h('div', { class: cls + ' fade-in' }, text));
      line('p', '$ rg -n -w "' + q + '"');
      let apis = [];
      if (exists) {
        const callers = EDGES.filter((e) => e[1] === q).map((e) => e[0]);
        line('', N[q].f + ':  def ' + q + '(...)    ← 定义');
        callers.forEach((c) => line('', N[c].f + ':  ' + q + '(...)    ← 在 ' + c + ' 里被调用'));
        line('ok', (callers.length + 1) + ' 处命中，其中 1 处是定义 → 锚点确认');
        apis = APIS.filter((a) => walk(q, 'up', 9).depth[a.id] != null);
        exactAfter.innerHTML = '<b>Agent 接下来：</b>带着这个确定的起点进图，反着箭头往上走。' + (N[q].layer === 0 ? '它自己就是接口。' : '受影响的接口 ' + apis.length + ' 个：' + apis.map((a) => '<code>' + a.id + '</code>').join('、') + '。');
      } else {
        line('p', '（没有输出）');
        line('no', '0 命中');
        exactAfter.innerHTML = '<b>Agent 接下来：</b>回答「仓库里没有 <code>' + q.replace(/[<>&]/g, '') + '</code>」。不进图，不往下猜。回到需求或 MR 确认：是名字写错了，还是代码还没合入。';
      }
      // 结论
      verdict.className = 'cg-verdict ' + (exists ? 'good' : 'bad');
      verdict.innerHTML = exists
        ? '<b>这个符号存在，两边都能找到。</b>区别在后面：左边还附送了几个「看着像」的噪声，要 Agent 自己分辨；右边只给确定的那一个，然后交给图去找调用方。'
        : (!top.length
          ? '<b>这个符号不存在。</b>你把阈值拉高，刚好把这次不怎么像的候选挡掉了，但换成名字更像的假符号（试试 <code>submit_task_v2</code>）照样漏过去；右边 rg 不靠调阈值，0 命中直接说没有。团队早期 MVP 用模糊匹配时，查一个不存在的符号每次硬返回 <b>63 个</b>；改成 rg 锚点后，约 <b>0.2 秒</b>返回 0 命中并拒答（团队口径）。'
          : '<b>这个符号不存在。</b>左边照样给出一排「最像的」，每个都带着一个看起来很认真的分数；右边 0 命中，老实说没有。团队早期 MVP 用模糊匹配时，查一个不存在的符号每次硬返回 <b>63 个</b>；改成 rg 锚点后，约 <b>0.2 秒</b>返回 0 命中并拒答（团队口径）。');
      // 左：模糊匹配，一条条「凑」出来
      if (!top.length) {
        fuzzy.appendChild(h('div', { class: 'muted small' }, '阈值把结果全挡掉了。'));
        fuzzyAfter.innerHTML = '<b>看起来像「拒答」了。</b>但阈值救不了：换成名字更像的假符号（试试 <code>submit_task_v2</code>），分数反而更高，照样漏过去。';
        return;
      }
      for (let i = 0; i < top.length; i++) {
        const r = top[i];
        fuzzy.appendChild(h('div', { class: 'cg-hit pop' }, h('span', { class: 'muted' }, String(i + 1)), h('span', { class: 'nm' }, r.s),
          h('span', { class: 'br' }, h('i', { style: { width: Math.round(r.v * 100) + '%' } })), h('span', { class: 'sc' }, r.v.toFixed(2))));
        await sc.sleep(110);
      }
      fuzzyAfter.innerHTML = exists
        ? (top.length > 1
          ? '<b>Agent 接下来：</b>第 1 名蒙对了。但后面 ' + (top.length - 1) + ' 个也一起进了上下文，都是噪声。'
          : '<b>Agent 接下来：</b>高阈值刚好只留了第 1 名。但真遇到不存在的相似符号（试试 <code>submit_task_v2</code>），这个阈值照样挡不住。')
        : '<b>Agent 接下来：</b>拿着第 1 名 <code>' + top[0].s + '</code> 继续分析。影响面、用例全是<b>另一个函数</b>的，而它自己不知道查的东西根本不存在。';
    }
    const preset = (q, note) => btn(q, { sm: true, title: note, onClick: () => { inp.value = q; go(); } });
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') go(); });
    const thrSl = slider({ label: '左边只留相似度 ≥', min: 0, max: 0.9, step: 0.1, value: 0, fmt: (v) => v.toFixed(1), onInput: (v) => { thr = v; go(); } });
    const st = stage({
      bar: [h('b', null, '查符号'), inp, btn('查', { kind: 'primary', sm: true, onClick: go }), h('span', { class: 'grow' }), thrSl],
      body: h('div', null,
        h('div', { class: 'row cg-presets' }, h('span', { class: 'small muted' }, '示例：'),
          preset('submit_task', '存在'), preset('submit_task_v2', '不存在，名字很像'), preset('rollback_task', '不存在：需求里提了，代码还没写'), preset('job_dao', '存在')),
        h('div', { class: 'grid c2 cg-two' },
          h('div', { class: 'card cg-panel' }, h('h4', null, '🧲 模糊 / 向量匹配', chip('早期入口', 'gray')),
            h('div', { class: 'small muted' }, '永远返回「最像的 ' + K + ' 个」。演示：用字符重合度模拟相似度，符号表就是上面那 15 个函数。'), fuzzy, fuzzyAfter),
          h('div', { class: 'card cg-panel' }, h('h4', null, '🎯 rg 精确锚点', chip('现在的入口', 'good')),
            h('div', { class: 'small muted' }, '一字不差才算命中。命中了才进图。'), term, exactAfter))),
      foot: verdict,
    });
    whenVisible(scope, st.el, go);
    return st.el;
  }

  /* ============ 06 原理：先 rg、再进图 ============ */
  function flowTab(el, sc) {
    const d = diagram({ w: 860, h: 210, maxWidth: 860 });
    d.node('q', { x: 95, y: 105, w: 160, h: 60, label: '问题', sub: '改了 X，影响谁？', icon: '❓', tone: 'blue' });
    d.node('rg', { x: 320, y: 105, w: 170, h: 60, label: 'rg 精确锚点', sub: 'X 在不在、在哪', icon: '🎯', tone: 'orange' });
    d.node('no', { x: 560, y: 45, w: 190, h: 50, label: '拒答', sub: '「仓库里没有 X」', tone: 'gray' });
    d.node('g', { x: 560, y: 160, w: 190, h: 56, label: 'AST 图遍历', sub: '从 X 沿边走一两跳', icon: '🕸️', tone: 'violet' });
    d.node('out', { x: 780, y: 160, w: 130, h: 56, label: '影响面清单', sub: '接口 + 用例集', tone: 'green' });
    d.edge('e1', 'q', 'rg');
    d.edge('e2', 'rg', 'no', { label: '0 命中' });
    d.edge('e3', 'rg', 'g', { label: '命中' });
    d.edge('e4', 'g', 'out');
    el.append(d.svg,
      h('p', { style: { marginTop: '10px' }, html: '两步各管一件事。<b>rg 回答「在不在、在哪」</b>：它是精确匹配，所以能说出「没有」。<b>图回答「连着谁」</b>：它存的是解析出来的调用关系，所以能说出「改这里会波及那里」。' }),
      h('p', { html: '顺序不能反。如果入口就用模糊匹配去图里找「最像的节点」，起点可能是错的，后面走得再准也是在错的地方走。' }));
    let k = 0;
    loop(sc, async () => {
      d.reset();
      k += 1;
      await d.send(sc, 'e1', { tone: 'blue', dur: 600 });
      d.set('rg', 'active');
      if (k % 3) {
        await d.send(sc, 'e3', { tone: 'violet', dur: 600 });
        d.set('g', 'active');
        await d.send(sc, 'e4', { tone: 'green', dur: 500 });
        d.set('out', 'good');
      } else {
        await d.send(sc, 'e2', { tone: 'gray', dur: 600 });
        d.set('no', 'warn');
        d.set(['g', 'out', 'e3', 'e4'], 'dim');
        d.note('n', { x: 780, y: 45, tone: 'gray', text: '不进图，不往下猜' });
      }
      await sc.sleep(1300);
    }, 300);
  }

  /* ============ 页面 ============ */
  Viz.register({
    id: 'codegraph', group: 'ai', icon: '🕸️',
    title: 'CodeGraph：把代码变成一张能查的图',
    short: 'CodeGraph 代码图',
    tags: ['AST 静态解析', '调用图遍历', '影响面分析'],
    lead: '「我就改了一行」是测试最怕听到的话。那一行如果在一个公共方法里，上面可能站着十几个接口。CodeGraph 把代码解析成一张<b>符号和调用关系的图</b>，「改它会影响谁」就变成了在图上沿着线走几步。',
    resume: '主导测试助手能力落地，建设 5 个核心 Skill，覆盖数据构造、任务构造、用例生成、用例转自动化、线上问题自动回流等。<span class="muted">（简历没有单独写 CodeGraph。它是「用例生成」背后负责提供代码事实的那一层。）</span>',
    css: `
.m-codegraph .cg-build { display: grid; grid-template-columns: minmax(0, 0.6fr) minmax(0, 1fr); gap: 12px; align-items: start; }
.m-codegraph .cg-dg-wrap { min-width: 0; }
@media (max-width: 1180px) { .m-codegraph .cg-build { grid-template-columns: minmax(0, 1fr); } }
.m-codegraph .cg-code { font-family: var(--mono); font-size: 12px; line-height: 1.62; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 8px 0; overflow-x: auto; }
.m-codegraph .cg-code-h { font-family: var(--sans); font-size: 12px; color: var(--text-3); padding: 0 12px 6px; }
.m-codegraph .cg-ln { display: flex; white-space: pre; padding-right: 12px; border-left: 3px solid transparent; transition: background 0.2s; }
.m-codegraph .cg-ln i { font-style: normal; width: 30px; flex: none; text-align: right; padding-right: 10px; color: var(--text-3); user-select: none; }
.m-codegraph .cg-ln .k { color: var(--c-violet); font-weight: 600; }
.m-codegraph .cg-ln .c { color: var(--text-3); font-style: italic; }
.m-codegraph .cg-ln.scan { background: color-mix(in srgb, var(--c-blue) 10%, transparent); }
.m-codegraph .cg-ln.hl { background: color-mix(in srgb, var(--c-yellow) 20%, transparent); border-left-color: var(--c-yellow); }
.m-codegraph .cg-ln.def { background: color-mix(in srgb, var(--c-violet) 14%, transparent); border-left-color: var(--c-violet); }
.m-codegraph .cg-ln.call { background: color-mix(in srgb, var(--c-orange) 14%, transparent); border-left-color: var(--c-orange); }
.m-codegraph .cg-ln.imp { background: color-mix(in srgb, var(--c-gray) 16%, transparent); border-left-color: var(--c-gray); }
.m-codegraph .cg-sym { border-radius: 3px; transition: background 0.2s; }
.m-codegraph .cg-sym.on { background: color-mix(in srgb, var(--c-yellow) 45%, transparent); }
.m-codegraph .cg-cnt { font-family: var(--mono); font-size: 14px; color: var(--text); }
.m-codegraph .cg-q { font-family: var(--mono); font-size: 12px; padding: 2px 9px; border-radius: 6px; background: var(--surface); border: 1px solid var(--border-strong); color: var(--text); }
.m-codegraph .cg-q:empty { display: none; }
.m-codegraph .cg-res { display: grid; gap: 8px; font-size: 13.5px; }
.m-codegraph .cg-res-row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.m-codegraph .cg-res-row > b { min-width: 11em; font-size: 13px; color: var(--text); }
.m-codegraph .cg-miss { opacity: 0.56; text-decoration: line-through; }
.m-codegraph .cg-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-codegraph .cg-verdict.good { border-left-color: var(--good); }
.m-codegraph .cg-verdict.bad { border-left-color: var(--bad); }
.m-codegraph .cg-verdict.warn { border-left-color: var(--warn); }
.m-codegraph .cg-inp { font-family: var(--mono); font-size: 13px; padding: 5px 10px; width: 190px; max-width: 100%; border-radius: 8px; border: 1px solid var(--border-strong); background: var(--surface); color: var(--text); }
.m-codegraph .cg-inp:focus { outline: 2px solid color-mix(in srgb, var(--accent) 50%, transparent); outline-offset: 1px; }
.m-codegraph .cg-presets { margin-bottom: 12px; }
.m-codegraph .cg-presets .btn { font-family: var(--mono); font-weight: 500; }
.m-codegraph .cg-two { align-items: stretch; }
.m-codegraph .cg-panel { display: flex; flex-direction: column; }
.m-codegraph .cg-panel h4 { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.m-codegraph .cg-list { margin-top: 10px; min-height: 150px; flex: 1; }
.m-codegraph .cg-hit { display: grid; grid-template-columns: 1.2em minmax(0, 9.5em) minmax(40px, 1fr) 2.6em; gap: 8px; align-items: center; font-size: 13px; padding: 3px 0; }
.m-codegraph .cg-hit .nm { font-family: var(--mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.m-codegraph .cg-hit .br { height: 8px; border-radius: 4px; background: var(--surface-3); overflow: hidden; }
.m-codegraph .cg-hit .br i { display: block; height: 100%; background: var(--c-magenta); border-radius: 4px; }
.m-codegraph .cg-hit .sc { font-family: var(--mono); font-size: 12px; color: var(--text-2); text-align: right; }
.m-codegraph .cg-term { margin-top: 10px; flex: 1; font-family: var(--mono); font-size: 12.5px; line-height: 1.7; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px 12px; min-height: 150px; white-space: pre-wrap; word-break: break-all; }
.m-codegraph .cg-term .p { color: var(--text-3); }
.m-codegraph .cg-term .ok { color: var(--good); font-weight: 650; }
.m-codegraph .cg-term .no { color: var(--bad); font-weight: 650; }
.m-codegraph .cg-after { margin-top: 10px; font-size: 13.5px; color: var(--text-2); padding: 8px 10px; border-radius: 8px; background: var(--surface-2); }
.m-codegraph .cg-after:empty { display: none; }
.m-codegraph .cg-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
.m-codegraph .cg-scroll .tbl { min-width: 560px; }
.m-codegraph .cg-scroll .tbl td:first-child { white-space: nowrap; }
.m-codegraph .cg-sub { margin: 22px 0 8px; font-size: 16px; }
.m-codegraph .bar-row { grid-template-columns: 84px 1fr; }
.m-codegraph .bar-row .bt { min-width: 0; }
.m-codegraph .dg .nd:not(.is-off) .sb { fill: var(--text-2); }
.m-codegraph .dg .nd.is-dim { opacity: 0.46; }
:root[data-theme="dark"] .m-codegraph .dg .nd.is-dim { opacity: 0.62; }
:root[data-theme="dark"] .m-codegraph .dg .eg.is-dim { opacity: 0.7; color: var(--text-3); }
:root[data-theme="dark"] .m-codegraph .cg-miss { opacity: 0.68; }
:root[data-theme="dark"] .m-codegraph .cg-term .no { color: var(--c-red); }
:root[data-theme="dark"] .m-codegraph .cg-term .ok { color: color-mix(in srgb, var(--good) 72%, var(--text)); }
:root[data-theme="dark"] .m-codegraph .cg-verdict.bad { border-left-color: var(--c-red); }
:root[data-theme="dark"] .m-codegraph .dg .bdg rect { fill: color-mix(in srgb, var(--tone, var(--text)) 70%, var(--bg)); }
:root[data-theme="dark"] .m-codegraph .cg-ln.scan { background: color-mix(in srgb, var(--c-blue) 22%, transparent); }
:root[data-theme="dark"] .m-codegraph .cg-ln.hl .c,
:root[data-theme="dark"] .m-codegraph .cg-ln.def .c,
:root[data-theme="dark"] .m-codegraph .cg-ln.call .c { color: var(--text-2); }
:root[data-theme="dark"] .m-codegraph .cg-res code,
:root[data-theme="dark"] .m-codegraph .cg-after code { background: var(--surface); border-color: var(--border-strong); color: var(--text); }
:root[data-theme="dark"] .m-codegraph .tabs-h button.on,
:root[data-theme="dark"] .m-codegraph .seg button.on { background: color-mix(in srgb, var(--accent) 18%, var(--surface-3)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 52%, var(--border-strong)), var(--shadow-sm); }
@media (max-width: 720px) {
  .m-codegraph .cg-code { font-size: 10.5px; line-height: 1.55; }
  .m-codegraph .cg-ln { padding-right: 8px; }
  .m-codegraph .cg-ln i { width: 22px; padding-right: 6px; }
  .m-codegraph .cg-dg-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
  .m-codegraph .cg-dg-wrap::before { content: "← 左右滑动看全图 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 4px; }
  .m-codegraph .cg-dg-wrap > svg.dg { min-width: 600px; }
  .m-codegraph .player-steps { flex-wrap: wrap; overflow-x: visible; }
  .m-codegraph .stage-bar > .grow { display: none; }
  .m-codegraph .seg { width: 100%; }
  .m-codegraph .seg button { flex: 1 1 auto; text-align: center; padding: 5px 8px; font-size: 12.5px; }
  .m-codegraph .cg-inp { width: auto; flex: 1 1 140px; min-width: 0; }
  .m-codegraph .slider { width: 100%; gap: 8px; }
  .m-codegraph .slider > span { white-space: nowrap; flex: none; }
  .m-codegraph .slider input[type="range"] { flex: 1 1 80px; width: auto; min-width: 80px; }
  .m-codegraph .slider output { min-width: 2.5em; text-align: right; flex: none; }
  .m-codegraph .cg-res { gap: 10px; }
  .m-codegraph .cg-res-row { gap: 4px 6px; }
  .m-codegraph .cg-res-row > b { min-width: 0; flex-basis: 100%; }
  .m-codegraph .cg-panel { padding: 14px; }
  .m-codegraph .cg-hit { grid-template-columns: 1.1em minmax(0, 10.5em) minmax(48px, 1fr) 2.5em; gap: 6px; font-size: 12px; }
  .m-codegraph .cg-scroll { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); padding: 8px 10px; }
  .m-codegraph .cg-scroll::before { content: "← 左右滑动看全表 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 4px; }
  .m-codegraph .bar-row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .m-codegraph .bar-row .bl { text-align: left; font-weight: 600; }
  .m-codegraph .bar-row .bt { height: auto; flex-wrap: wrap; gap: 3px 8px; min-width: 0; }
  .m-codegraph .bar-row .bf { flex: none; max-width: calc(100% - 64px); }
  .m-codegraph .bar-row .bn { flex-basis: 100%; white-space: normal; line-height: 1.4; }
  .m-codegraph .pager { grid-template-columns: minmax(0, 1fr); gap: 10px; margin-top: 32px; }
  .m-codegraph .pager a { padding: 12px 14px; }
  .m-codegraph .pager a.next { text-align: left; }
}
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：地铁线路图', '一座城市有几千个地铁站。你想知道「中心站封站，哪些线路受影响」。<br>把每个站的介绍从头读一遍，太慢。问路人「哪个站跟中心站差不多」，他会热心地指给你一堆<b>名字像</b>的站，哪怕你问的站根本不存在。<br>最靠谱的是摊开<b>线路图</b>：先在图上找到这个站，再顺着轨道数几站。<br>这里：站 = 函数 / 类 / 接口 / 文件，轨道 = 调用、引用、导入，线路图 = CodeGraph，「先在图上找到这个站」= <code>rg</code> 精确锚点，「顺着轨道数几站」= 图遍历，热心路人 = 向量检索。'),
          metrics([
            { v: '90/90', l: '锚点召回', n: '团队口径 · MVP：标准答案里 90 个该找到的锚点，全部找到', tone: 'good' },
            { v: '3/3', l: '负例拒答', n: '团队口径：故意查 3 个不存在的东西，3 次都回答「没有」', tone: 'violet' },
            { v: '9.9', u: '秒', l: '单仓查询 P95', n: '团队口径：单个仓库里，95% 的查询在 9.9 秒内返回', tone: 'blue' },
            { v: '0.2', u: '秒', l: 'rg 返回 0 命中', n: '团队口径：查不存在的符号。早期用模糊匹配，同样的问题会硬返回 63 个', tone: 'orange' },
          ])),

        section('它解决什么问题', { hint: '给 AI 一份不用猜的代码事实' },
          h('p', { html: '改了一个公共方法，哪些接口要回归？靠人记，记不全；全量回归，跑不动。让 AI 自己去翻整个仓库，又慢又容易看花眼。所以在让 AI 生成用例、分析影响面之前，先给它一份<b>代码事实</b>：谁定义在哪、谁调用了谁。' }),
          h('p', { html: 'AI 要用的知识，按「对准确度的要求」分了三路存。CodeGraph 是中间那一路。' }),
          cards([
            { icon: '📚', title: '业务知识 → LLM Wiki', html: '业务规则、口径写成 Markdown 放在 Git 里，模型用 <code>grep</code> / <code>read</code> 一层层往下找。' },
            { icon: '🕸️', title: '代码关系 → CodeGraph', html: '谁调用谁、改这里影响谁。问的是<b>「关系」</b>，按文本搜是搜不出来的。', tone: 'violet' },
            { icon: '🔌', title: '真实参数 → 现查', html: '表结构、枚举、线上配置，直接查库或调接口拿，不让模型猜。' },
          ]),
          callout('info', '先认识四个词', '<b>符号</b>：代码里起了名字的东西，比如函数名、类名、接口名。<br><b>AST（抽象语法树）</b>：把代码按语法拆成一棵树，树上每个节点都标着「这是一个函数定义」「这是一次调用」。<br><b>LSP</b>：编辑器里「跳转到定义」「查找所有引用」背后的那套协议，它本来就知道每个符号在哪定义、在哪被用到。<br><b>静态解析</b>：不运行代码，只读代码文本，就得出这些关系。')),

        section('核心动画：一小段代码，怎么变成一张图', { hint: '点「下一步」，左边代码和右边的图是联动的' },
          h('p', { html: '建图是三步：<b>解析成语法树 → 抽出定义当节点 → 抽出引用连成边</b>。查图是两步：<b>先用 rg 找到锚点 → 再沿着边走</b>。下面用 18 行示意代码走一遍。' }),
          buildAnimation(scope)),

        section('动手试试：点任意函数，看「改它会影响谁」', { hint: '点节点换改动点 · 拖滑块调跳数 · 切方向' },
          h('p', { html: '这是一张稍大一点的示意调用图：5 个接口在最上面，越往下越底层。现在假设你改了 <code>job_dao</code>（读写 job 表的那个函数），而遍历只走 <b>1 跳</b>。先看下面的结论，再把跳数调大。然后点 <code>redis_client</code> 试试。' }),
          impactSim(scope),
          callout('idea', '你应该试出来的三件事', '① <b>跳数太少会漏</b>：越底层的函数，离接口越远，1 跳根本走不到入口。② <b>枢纽函数一动，几乎全亮</b>：范围太大等于没圈，这种改动要按高风险走，不能指望精简回归。③ <b>方向不同，问题不同</b>：往上走是「改它影响谁」，往下走是「它是怎么实现的」。<br>项目里读代码时，范围靠 MR 的 diff 收敛：只取这次改到的函数和它<b>一两跳的调用方</b>，不把整个仓库喂给模型。')),

        section('动手试试：查一个不存在的符号', { hint: '同一个问题，两种入口，亲眼看差别' },
          h('p', { html: '需求文档里提到一个函数，但代码里其实没有（名字写错了，或者还没合入）。这时候去查它，两种做法的反应完全不同。点示例，或者自己随便输一个。再拖右上角的阈值，看看「把门槛调高」能不能救左边。' }),
          existSim(scope),
          callout('warn', '为什么阈值救不了', '相似度只回答「像不像」，不回答「有没有」。一个不存在的名字，只要和某个真名字长得够像，分数就会很高。<code>submit_task_v2</code> 对 <code>submit_task</code> 的分数，比很多真正相关的查询还高。门槛调低，噪声进来；调高，它照样过。<b>「不存在」只能靠精确匹配说出来。</b>')),

        section('原理：为什么这么设计',
          tabs(scope, [
            {
              label: '它不是向量检索', render(el) {
                el.append(
                  h('p', { html: '这是最容易混的一点。两者都能「查代码」，但存的东西、查的方式、能回答的问题都不一样。' }),
                  h('div', { class: 'cg-scroll' }, table(['', '向量 / 模糊检索', 'CodeGraph（AST 图）'], [
                    ['<b>存的是什么</b>', '每段文本变成一串数字，代表「大概在讲什么」', '节点（文件、类、函数、接口）和边（调用、引用、导入）'],
                    ['<b>怎么得到的</b>', '模型算出来的，是近似', '语法解析出来的，是确定的'],
                    ['<b>怎么查</b>', '找「最像」的 K 个', '从一个确定的锚点出发，沿边走几跳'],
                    ['<b>擅长回答</b>', '「有没有讲类似事情的内容」', '「谁调用了它」「改它会影响谁」'],
                    ['<b>查不存在的东西</b>', '照样凑满 K 个', '锚点 0 命中，直接说没有'],
                    ['<b>结果能不能复核</b>', '只有一个相似度分数', '每条边都能指回某个文件的某一行'],
                  ])),
                  callout('warn', '一句话别说错', '「用向量检索代码血缘」是错的。CodeGraph 的核心是 <b>AST / LSP 静态解析出来的符号引用图和调用图，查的方式是图遍历</b>。向量检索只适合做模糊的语义召回，保证不了血缘的准确。'));
              },
            },
            { label: '为什么先 rg、再进图', render: flowTab },
            {
              label: '图怎么跟上代码', render(el) {
                el.append(
                  h('p', { html: '代码每天在变。图过期了比没有图更危险：它会很自信地告诉你一条已经不存在的调用关系。' }),
                  h('div', { class: 'grid c2' },
                    h('div', { class: 'card tinted tone-violet' }, h('h4', null, '项目里怎么做'),
                      h('p', { class: 'small', html: 'MR 合入后更新代码图谱。用的时候从这次 MR 的 diff 出发：只取改到的函数和它<b>一两跳的调用方</b>，范围是 diff 圈出来的。' })),
                    h('div', { class: 'card' }, h('h4', null, '业界成熟做法', chip('通用方法', 'gray')),
                      h('p', { class: 'small', html: '用 Tree-sitter 或 LSP 做解析，挂在 Git 提交 / MR 的钩子上，<b>按文件增量重解析</b>：哪个文件变了，只重算它里面的节点和它连出去的边，不用整仓重建。' }))));
              },
            },
            {
              label: '它的边界', render(el) {
                el.append(
                  h('p', { html: '静态解析是「不运行代码，只读代码」。所以凡是<b>运行时才决定</b>的调用，图上都可能断线。它不是 100% 准，但比让 Agent 盲扫整个仓库，噪声少得多。' }),
                  h('div', { class: 'cg-scroll' }, table(['会断在哪', '为什么', '怎么补（业界做法）'], [
                    ['反射 / 动态派发', '到底调用谁，运行起来才知道', '结合运行时的调用链追踪（Trace）补边'],
                    ['配置路由', '「谁调谁」写在配置里，不在代码里', '把配置也解析成边'],
                    ['RPC / 消息队列', '发的和收的在两个服务里，代码上互不引用', '用接口定义、Topic 的生产 / 消费清单把两头连起来'],
                  ])),
                  callout('idea', '项目里的两个立场', '① 影响面不只靠这一张图。大数据场景下，除了代码调用链，还要沿<b>任务依赖和数据血缘</b>找下游。代码、血缘、调度、运行时四类依赖合起来看。<br>② 代码只回答「怎么调、往哪看」，<b>预期结果只认需求里的验收点</b>。否则就成了代码自己验证自己。'));
              },
            },
          ])),

        section('它在项目里用来干什么', { hint: '四个真实场景' },
          cards([
            { icon: '🎯', title: '圈回归范围', html: 'MR 的 diff 沿调用链找到受影响的接口和模块，再映射成用例集。一共四层：<b>影响面分析 → 映射到用例 → 按风险裁剪组合 → 覆盖率兜底</b>。人工评审放最后，不放最前。', tone: 'blue' },
            { icon: '🏗️', title: '架构改造类需求', html: 'JobManager「推改拉」这种深层改造，不让 AI 一步直出用例。先让它结合技术方案和 CodeGraph 输出<b>状态机流转图 + 中间件变更影响面</b>：谁读 job 表、谁写 slot 计数、哪些调用方依赖老的状态语义。人工复核后，再生成以 Redis / DB 落盘和故障兜底为核心的灰盒用例。', tone: 'violet' },
            { icon: '🚨', title: '上线前扫出容量错配', html: 'MR 合入、图谱更新后，拿历史故障沉淀下来的性能规则去扫新增代码。上线前发现：中台把任务并发上限硬编码成 <b>500</b>，而引擎侧实际只能承载 <b>200</b>。提前推两边对齐，没等到压测或线上被打爆。', tone: 'orange' },
            { icon: '🧾', title: '代码和需求对账', html: '从 diff 和代码图反推改动范围，对照 PRD 的功能点，把<b>「代码改了、需求没写」</b>和<b>「需求写了、代码没改」</b>列成清单，提测前拉产品确认。', tone: 'aqua' },
          ], 2)),

        section('踩过的坑，怎么改的',
          beforeAfter({
            beforeTag: '早期', afterTag: '现在',
            before: { title: '入口用模糊匹配', html: '<ul><li>团队早期的 MVP 接过模糊 / 向量匹配</li><li>查一个根本不存在的符号，每次硬返回 <b>63 个</b>「相似符号」</li><li>Agent 拿着错的起点往下走，结果全错，还看不出来</li></ul>' },
            after: { title: 'rg 精确锚点 + AST 图遍历', html: '<ul><li>不存在的符号：约 <b>0.2 秒</b>返回 0 命中，直接拒答</li><li>锚点召回 <b>90/90</b>，负例拒答 <b>3/3</b></li><li>单仓 P95 <b>9.9 秒</b></li></ul><div class="small muted">以上都是团队口径（CodeGraph MVP）</div>' },
          }),
          h('h3', { class: 'cg-sub' }, '第二个坑：图再准，找不到起点也白搭'),
          h('p', { html: '我评过 58 项需求的影响面，其中 33 项<b>没法验证</b>。原因不在算法：需求单没绑 MR，或者缺 PRD，根本不知道这次改了哪些代码。' }),
          bars(scope, { max: 58, items: [
            { label: '评过的需求', value: 58, display: '58 项', tone: 'blue' },
            { label: '其中无法验证', value: 33, display: '33 项', note: '没绑 MR 或缺 PRD', tone: 'bad' },
          ] }),
          h('p', { style: { marginTop: '10px' }, html: '所以从 1.52.0 版本起，<b>「MR 必须关联需求」成了硬卡点</b>。先保证每个需求都能找到它改了哪些代码，图才有地方下脚。' }),
          h('h3', { class: 'cg-sub' }, '怎么知道它查得准不准'),
          cards([
            { icon: '🥇', title: '该找到的，找到了吗', html: '事先标好一批「标准答案」，看能召回多少。MVP 上锚点召回 90/90（团队口径）。' },
            { icon: '🔇', title: '找回来的，有多少是噪声', html: '召回再高，如果混进一堆无关结果，模型一样会被带偏。' },
            { icon: '🙅', title: '不存在的，说「没有」了吗', html: '专门准备查不到的题。MVP 上 3 道全部拒答（团队口径）。' },
          ]),
          h('p', { class: 'small muted', style: { marginTop: '10px' }, html: '召回错了，固定问三句：标准答案在不在库里？召回结果里有没有它？召回到了，模型用没用？' })),

        section('考考你',
          quiz({ q: 'CodeGraph 回答「谁调用了 submit_task」，靠的是什么？', opts: [
            { t: '把每个函数变成向量，找和 submit_task 最相似的几个', why: '相似不等于调用。名字像、功能像的函数，可能从来没调用过它。' },
            { t: '沿着语法解析出来的调用边，从 submit_task 反着箭头走', ok: true, why: '边是从代码里解析出来的确定关系。反着箭头走一跳，就是它的直接调用方。' },
            { t: '让大模型把整个仓库读一遍再回答', why: '又慢又贵，还容易漏。项目里只把 diff 改到的函数和一两跳调用方给模型。' },
          ] }),
          quiz({ q: '需求里提到一个函数名，仓库里其实没有。哪种处理是对的？', opts: [
            { t: '返回最像的几个，让 Agent 自己挑', why: '这正是早期 MVP 的问题：硬返回 63 个相似符号，Agent 会拿着错的起点一路分析下去。' },
            { t: '把相似度阈值调高一点，低于阈值就不返回', why: '名字越像的假符号，分数越高。阈值挡不住它。' },
            { t: '用 rg 精确查，0 命中就直接回答「没有」', ok: true, why: '精确匹配才能说出「不存在」。0 命中就不进图，回到需求或 MR 确认名字。' },
          ] }),
          quiz({ q: '图遍历的跳数，是不是越大越保险？', opts: [
            { t: '是，走得越远越不会漏', why: '底层的枢纽函数一路往上，会把大半张图点亮。范围太大等于没圈，上下文也被撑爆。' },
            { t: '固定走 1 跳，最精确', why: '底层函数走 1 跳只到内部函数，走不到接口，测试不知道从哪个入口去验。' },
            { t: '够用就停：走到能验证的入口为止，读代码一般取一两跳', ok: true, why: '范围由这次 MR 的 diff 圈定，取改动函数和一两跳调用方。再配合血缘、调度依赖一起看。' },
          ] })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「CodeGraph 是用 AST 静态解析出来的<b>符号引用图和调用图</b>，不是向量检索。团队 MVP 上锚点召回 <b>90/90</b>、负例拒答 <b>3/3</b>、单仓 P95 <b>9.9 秒</b>。查的时候先用 rg 精确定位锚点，0 命中直接拒答；命中了再沿调用边走一两跳，圈出受影响的接口和要回归的用例。」'),
          callout('pit', '别踩的坑', '① 别说成「用向量检索代码血缘」或「图节点的向量检索」。它是静态解析 + 图遍历。<br>② 「早期硬返回 63 个」和「现在 90/90、3/3」要按<b>演进</b>讲：先是模糊匹配的入口出了问题，后来换成 rg 锚点。两句话分开甩出来，听起来就是自相矛盾。<br>③ 被问「准不准」别硬撑：静态图在反射、配置路由、RPC / 消息队列处会断，要靠运行时信息补。')));
    },
  });
})();
