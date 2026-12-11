/* JobManager 2.0：任务分发从「推」改成「拉」 */
(function () {
  'use strict';
  const { h, clamp, lerp, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, code, legend, table, stage, diagram, player } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }

  /** 设置角标并收紧右探距离，避免戳出组框或压住右侧连线 */
  function setBadge(d, id, txt, tone) {
    d.badge(id, txt, tone);
    if (!txt) return;
    const r = d.pos(id), bdg = r && r.el.querySelector('.bdg');
    if (!bdg) return;
    const rect = bdg.querySelector('rect'), text = bdg.querySelector('text');
    if (!rect || !text) return;
    const w = Number(rect.getAttribute('width'));
    const maxR = Math.min(d.W - 6, r.x + r.w / 2 + 4);
    const bx = Math.max(w / 2 + 6, maxR - w / 2);
    rect.setAttribute('x', (bx - w / 2).toFixed(1));
    text.setAttribute('x', bx.toFixed(1));
  }

  /** 按字符宽窄估算文本宽度并把单行居中 note 真正居中 */
  function tightNote(d, id, o) {
    d.note(id, o);
    const r = d.pos(id);
    if (!r || !r.el) return;
    const lines = String(o.text).split('\n');
    if (lines.length !== 1 || (o.anchor && o.anchor !== 'middle')) return;
    const rect = r.el.querySelector('rect'), text = r.el.querySelector('text');
    if (!rect || !text) return;
    let tw = 0;
    for (const ch of lines[0]) {
      if (ch.charCodeAt(0) > 255) tw += 12;
      else if (' ·.,:;!|()[]/1ilI'.indexOf(ch) >= 0) tw += 4.4;
      else if (ch >= 'A' && ch <= 'Z') tw += 8;
      else tw += 6.8;
    }
    const w = Math.round(tw + 22);
    rect.setAttribute('x', (o.x - w / 2).toFixed(1));
    rect.setAttribute('width', String(w));
    text.setAttribute('x', String(o.x));
    text.setAttribute('text-anchor', 'middle');
  }

  /* ============ 02 调度主链路：四个组件 + 中间件 ============ */
  const PARTS = {
    be: { name: 'Backend', kind: '组件 1', tone: 'gray', role: '接前端', text: '你在页面上建任务、点重跑、查实例，请求都先到它。这次改造没有动它。' },
    sc: { name: 'Scheduler', kind: '组件 2', tone: 'gray', role: '按调度配置生成实例', text: '任务配的是「每天 8 点跑」。它负责提前生成「今天 8 点这一次」的那条记录，叫<b>任务实例</b>，上面带着调度时间、任务类型、参数和目标引擎集群。' },
    jm: { name: 'JobManager', kind: '组件 3 · 这次改的就是它', tone: 'blue', role: '分发，提交到计算引擎', text: '拿到实例后决定<b>交给哪台机器去跑</b>，再把结果收回来。1.0 是来一个推一个；2.0 变成按规则进队列、切 Slot、等 Worker 来拉。' },
    wk: { name: 'Worker', kind: '组件 4', tone: 'violet', role: '真正执行', text: '干活的机器。把任务提交到 Spark、Flink、StarRocks 这类计算引擎，或者起一个 Pod 来跑。2.0 里它从「被动接活」变成「主动来拿」。' },
    en: { name: '计算引擎', kind: '下游', tone: 'orange', role: '真正算数据', text: '任务最终在这里跑。跑完的结果不是同步返回的，而是通过 MQ 异步回执给平台。' },
    my: { name: 'MySQL', kind: '中间件', tone: 'aqua', role: '任务与实例的持久化状态', text: '存任务定义、依赖关系、每个实例走到了哪个状态。2.0 里「防重复执行」的那条带条件 UPDATE 就落在这里。' },
    rd: { name: 'Redis', kind: '中间件', tone: 'aqua', role: '队列、并发计数、锁', text: '2.0 的队列、超限后的延迟重投队列、每个 Slot 的并发计数，都在 Redis 里。「防超卖」的 INCR / DECR 就落在这里。' },
    mq: { name: 'MQ', kind: '中间件', tone: 'aqua', role: '引擎的异步状态回执', text: '任务是成功还是失败，引擎通过消息队列告诉平台。' },
    ms: { name: '消息中心', kind: '下游', tone: 'orange', role: '发告警', text: '任务失败或超时，从这里把告警发给客户。上一页讲的 Redis 迁移，迁的就是它用的那套 Redis。' },
  };
  function chainMap(scope) {
    const d = diagram({ w: 900, h: 250, maxWidth: 940 });
    const info = h('div', { class: 'jm-info' });
    function pick(id) {
      Object.keys(PARTS).forEach((k) => d.set(k, k === id ? 'active' : ''));
      const p = PARTS[id];
      info.textContent = '';
      info.append(
        h('div', { class: 'jm-info-h' }, chip(p.kind, p.tone), h('b', null, p.name), h('span', { class: 'muted small' }, p.role)),
        h('div', { class: 'jm-info-b', html: p.text }));
    }
    const N = (id, o) => d.node(id, Object.assign({ label: PARTS[id].name, tone: PARTS[id].tone, onClick: pick }, o));
    N('be', { x: 78, y: 66, w: 128, h: 58, sub: '接前端', icon: '🖥️' });
    N('sc', { x: 252, y: 66, w: 140, h: 58, sub: '生成实例', icon: '⏰' });
    N('jm', { x: 440, y: 66, w: 156, h: 58, sub: '分发 · 提交', icon: '🧭' });
    N('wk', { x: 624, y: 66, w: 128, h: 58, sub: '真正执行', icon: '⚙️' });
    N('en', { x: 806, y: 66, w: 140, h: 58, sub: 'Spark · Flink 等' });
    N('my', { x: 252, y: 188, w: 140, h: 58, sub: '实例状态', shape: 'db' });
    N('rd', { x: 440, y: 188, w: 156, h: 54, sub: '队列 · 计数 · 锁' });
    N('ms', { x: 624, y: 188, w: 128, h: 54, sub: '发告警' });
    N('mq', { x: 806, y: 188, w: 140, h: 54, sub: '异步回执' });
    d.edge('e1', 'be', 'sc');
    d.edge('e2', 'sc', 'jm');
    d.edge('e3', 'jm', 'wk');
    d.edge('e4', 'wk', 'en');
    d.edge('e5', 'en', 'mq', { label: '状态回执' });
    d.edge('e6', 'mq', 'ms', { label: '告警', labelDy: -14 });
    d.edge('d1', 'sc', 'my', { dashed: true });
    d.edge('d2', 'jm', 'rd', { dashed: true });
    pick('jm');
    loop(scope, async () => { await d.route(scope, ['e1', 'e2', 'e3', 'e4', 'e5', 'e6'], { tone: 'blue', dur: 560 }); }, 500);
    return h('div', null, stage({ body: d.svg }).el, info);
  }

  /* ============ 03 核心动画：1.0 推 → 2.0 拉 ============ */
  function mainAnimation(scope) {
    /* 画布 A：1.0 推模式 */
    const a = diagram({ w: 960, h: 440 });
    a.node('src', { x: 100, y: 220, w: 156, h: 64, label: '任务实例', sub: 'Scheduler 到点生成', icon: '⏰', tone: 'gray' });
    a.node('eng', { x: 850, y: 220, w: 150, h: 76, label: '计算引擎', sub: 'Spark · Flink\nStarRocks 等', tone: 'orange' });
    [70, 170, 270, 370].forEach((y, i) => {
      const k = i + 1;
      a.node('m' + k, { x: 470, y, w: 220, h: 60, label: '机器 ' + k, sub: '接到任务就自己执行', icon: '🖥️', tone: 'blue' });
      a.edge('a' + k, 'src', 'm' + k, { fromOff: -21 + i * 14 });
      a.edge('b' + k, 'm' + k, 'eng', { toOff: -24 + i * 16 });
    });

    /* 画布 B：2.0 拉模式 */
    const b = diagram({ w: 960, h: 512 });
    b.group('gQ', { x: 316, y: 46, w: 144, h: 410, label: 'Queue · 按类型隔离', tone: 'blue' });
    b.group('gS', { x: 492, y: 46, w: 136, h: 410, label: '调度队列的 Slot', tone: 'aqua' });
    b.group('gW', { x: 658, y: 46, w: 140, h: 410, label: 'Worker · 自己来拉', tone: 'violet' });
    b.node('sch', { x: 58, y: 250, w: 100, h: 56, label: 'Scheduler', sub: '生成实例', tone: 'gray' });
    b.node('rule', { x: 196, y: 250, w: 124, h: 70, label: 'DispatchRule', sub: '看任务类型\n和租户', tone: 'blue' });
    const QS = [['q1', '例行调度', 'blue'], ['q2', '强 / 弱依赖', 'violet'], ['q3', '临时查询', 'orange'], ['q4', '调试', 'gray'], ['q5', 'SVIP 租户', 'yellow']];
    QS.forEach(([id, label, tone], i) => b.node(id, { x: 388, y: 104 + i * 70, w: 124, h: 44, label, tone }));
    ['sA', 'sB', 'sC'].forEach((id, i) => b.node(id, { x: 560, y: 134 + i * 116, w: 116, h: 56, label: 'Slot', sub: '每格 8 个并发', tone: 'aqua' }));
    ['wA', 'wB', 'wC'].forEach((id, i) => b.node(id, { x: 728, y: 134 + i * 116, w: 120, h: 56, label: 'Worker ' + (i + 1), sub: '每秒拉一次', tone: 'violet' }));
    b.node('eng', { x: 890, y: 250, w: 104, h: 76, label: '计算引擎', tone: 'orange' });
    b.edge('e0', 'sch', 'rule');
    QS.forEach(([id], i) => b.edge('r' + (i + 1), 'rule', id, { fromOff: -20 + i * 10, bend: 34 }));
    b.edge('qa', 'q1', 'sA', { from: 'r', to: 'l', fromOff: -8, bend: 26 });
    b.edge('qb', 'q1', 'sB', { from: 'r', to: 'l', bend: 26 });
    b.edge('qc', 'q1', 'sC', { from: 'r', to: 'l', fromOff: 8, bend: 26 });
    b.edge('pa', 'sA', 'wA');
    b.edge('pb', 'sB', 'wB');
    b.edge('pc', 'sC', 'wC');
    b.edge('xa', 'wA', 'eng', { toOff: -20 });
    b.edge('xb', 'wB', 'eng');
    b.edge('xc', 'wC', 'eng', { toOff: 20 });

    let api = null;
    const modeSeg = seg({
      options: [{ value: 1, label: '1.0 推模式' }, { value: 2, label: '2.0 拉模式' }],
      value: 1,
      onChange: (v) => { if (api) { api.pause(); api.go(v === 1 ? 0 : 3); } },
    });
    b.svg.style.display = 'none';
    function baseA(withM4) {
      a.svg.style.display = ''; b.svg.style.display = 'none'; modeSeg.set(1);
      a.reset();
      ['m1', 'm2', 'm3', 'm4', 'eng'].forEach((id) => a.badge(id, ''));
      a.label('m2', '机器 2', '接到任务就自己执行');
      a.label('m4', '机器 4', '新扩容进来的');
      if (!withM4) a.set(['m4', 'a4', 'b4'], 'hidden');
    }
    function baseB() {
      b.svg.style.display = ''; a.svg.style.display = 'none'; modeSeg.set(2);
      b.reset();
      ['q1', 'q2', 'q3', 'q4', 'q5', 'sA', 'sB', 'sC', 'wA', 'wB', 'wC', 'eng'].forEach((id) => b.badge(id, ''));
      b.label('sA', 'Slot 0 – 31', '每格 8 个并发');
      b.label('sB', 'Slot 32 – 63', '每格 8 个并发');
      b.label('sC', 'Slot 43 – 63', '每格 8 个并发');
      b.label('wC', 'Worker 3', '还没扩容');
      b.set(['sC', 'qc', 'pc', 'xc'], 'hidden');
      b.set('wC', 'off');
    }
    /** 2.0 后几步只盯例行调度这一条队列，其它队列调暗 */
    const focusSched = () => b.set(['q2', 'q3', 'q4', 'q5', 'r2', 'r3', 'r4', 'r5'], 'dim');

    const st = stage({
      bar: [h('b', null, '切换看'), modeSeg, h('span', { class: 'grow' }),
        legend([{ tone: 'blue', label: '例行调度', shape: 'dot' }, { tone: 'violet', label: '强 / 弱依赖', shape: 'dot' }, { tone: 'orange', label: '临时查询', shape: 'dot' }, { tone: 'gray', label: '调试', shape: 'dot' }, { tone: 'yellow', label: 'SVIP 租户', shape: 'dot' }])],
      body: h('div', { class: 'jm-dgwrap' }, a.svg, b.svg),
      foot: h('span', { class: 'small muted' }, '机器上的并发数、Slot 的分法是示意；标了「实测」的数字来自测试记录。'),
    });

    api = player(scope, {
      stage: st, autoMs: 7000,
      steps: [
        {
          short: '1.0 平时', title: '1.0 推模式：来一个推一个，谁接到谁执行',
          desc: 'Scheduler 到点生成任务实例，系统直接把它<b>推</b>给某台机器，这台机器接到就自己提交到计算引擎去跑。任务不多的时候，这样又快又简单。',
          enter(ctx) {
            baseA(false);
            a.badge('m1', '并发 40', 'blue'); a.badge('m2', '并发 55', 'blue'); a.badge('m3', '并发 35', 'blue');
            a.note('n1', { x: 14, y: 78, anchor: 'start', tone: 'blue', text: '推 = 我指定你干\n机器不能说「等一下」' });
            a.note('n2', { x: 850, y: 78, tone: 'gray', text: '量不大的时候\n一切正常' });
            a.note('n4', { x: 470, y: 372, tone: 'gray', text: '中间没有排队的地方：任务一来，直接落到某台机器上' });
            let k = 0;
            loop(ctx.scope, async () => { k = (k % 3) + 1; await a.route(ctx.scope, ['a' + k, 'b' + k], { tone: 'blue', dur: 680 }); }, 160);
          },
        },
        {
          short: '1.0 被压垮', title: '任务一涌而上：有一台机器被压垮了',
          desc: '早高峰一大批任务同时到点。推的那一方<b>不知道每台机器手上还压着多少活</b>，照样往里塞。实测<b>单机并发超过 300，就开始严重堆积</b>：任务排不上、越积越多，而旁边的机器还闲着。',
          dur: 8500,
          enter(ctx) {
            baseA(false);
            const sc = ctx.scope;
            a.badge('m1', '并发 60', 'blue'); a.badge('m3', '并发 45', 'blue');
            let n = 120, told = false;
            a.badge('m2', '并发 ' + n, 'warn');
            a.set('a2', 'flow bad');
            a.note('n1', { x: 14, y: 78, anchor: 'start', tone: 'warn', text: '推的一方看不到机器的\n实时负载，只管往里塞' });
            loop(sc, async () => {
              a.send(sc, 'a2', { tone: 'red', dur: 480 }).then(() => {
                if (n < 340) { n += 20; a.badge('m2', '并发 ' + n, n > 300 ? 'bad' : 'warn'); }
                if (n > 300 && !told) {
                  told = true;
                  a.set('m2', 'bad');
                  a.label('m2', '机器 2', '排不上了，越积越多');
                  a.note('n2', { x: 850, y: 78, tone: 'bad', text: '实测：单机并发超过\n300 就严重堆积' });
                  a.note('n4', { x: 470, y: 372, tone: 'gray', text: '机器 1、3 明明还有余量，却帮不上忙：活已经压在机器 2 身上了' });
                }
              });
            }, 150);
            loop(sc, async () => { await a.send(sc, 'b2', { tone: 'red', dur: 2600 }); }, 200);
            loop(sc, async () => {
              await a.route(sc, ['a1', 'b1'], { tone: 'blue', dur: 680 });
              await a.route(sc, ['a3', 'b3'], { tone: 'blue', dur: 680 });
            }, 500);
          },
        },
        {
          short: '加机器 / 重启', title: '加机器、重启，都救不回来',
          desc: '第一反应是<b>扩容</b>。但新机器分不走已经压在机器 2 身上的活，忙的照样忙。第二反应是<b>重启</b>。可重启的机器会把手上的任务再交一遍，同一个任务可能在引擎里<b>跑两次</b>。问题出在「推」这个方式上，不在机器数量上。',
          dur: 9500,
          async enter(ctx) {
            baseA(true);
            const sc = ctx.scope;
            a.badge('m1', '并发 60', 'blue'); a.badge('m3', '并发 45', 'blue');
            a.badge('m2', '并发 340', 'bad'); a.set('m2', 'bad');
            a.label('m2', '机器 2', '排不上了，越积越多');
            a.badge('m4', '并发 8', 'gray'); a.set(['m4', 'a4', 'b4'], 'active');
            a.note('n1', { x: 14, y: 362, anchor: 'start', tone: 'warn', text: '扩容：加了机器 4\n可负载不均还在' });
            loop(sc, async () => { a.send(sc, 'a2', { tone: 'red', dur: 520 }); }, 420);
            loop(sc, async () => { await a.route(sc, ['a4', 'b4'], { tone: 'blue', dur: 800 }); }, 1500);
            await ctx.sleep(1600);
            a.set('m2', 'warn');
            a.label('m2', '机器 2 · 重启', '手上的任务又交了一遍');
            a.badge('m2', '重启中', 'warn');
            a.note('n3', { x: 14, y: 78, anchor: 'start', tone: 'warn', text: '重启：想让它缓一缓' });
            await ctx.sleep(700);
            a.send(sc, 'b2', { tone: 'red', label: '#7', dur: 900 });
            await a.send(sc, 'b2', { tone: 'red', label: '#7', dur: 900, delay: 380 });
            a.set('eng', 'bad');
            a.badge('eng', '#7 跑了 2 次', 'bad');
            a.note('n2', { x: 850, y: 362, tone: 'bad', text: '重复提交：同一个任务\n在引擎里跑了两遍' });
          },
        },
        {
          short: '2.0 先分流', title: '2.0 第一步：DispatchRule 把任务分到不同的队列',
          desc: '任务不再直接推给机器。先过一道路由规则 <b>DispatchRule</b>：看它是什么<b>类型</b>（例行调度、强弱依赖、临时查询、调试），是不是 <b>SVIP 租户</b>，然后放进各自的 <b>Queue（队列）</b>排着。好处是互不挤占：有人疯狂点调试，也堵不住每天要按时出数的例行任务。',
          enter(ctx) {
            baseB();
            const sc = ctx.scope;
            b.set(['gS', 'gW', 'sA', 'sB', 'wA', 'wB', 'wC', 'eng', 'qa', 'qb', 'pa', 'pb', 'xa', 'xb'], 'dim');
            b.set(['gQ', 'rule'], 'active');
            b.note('n1', { x: 12, y: 112, anchor: 'start', tone: 'blue', text: '先分流，再排队\n没人直接往机器上塞' });
            b.note('n2', { x: 12, y: 392, anchor: 'start', tone: 'gray', text: '规则里没有的类型\n落到 Default 队列兜底' });
            const cnt = [0, 0, 0, 0, 0];
            let k = 0;
            loop(sc, async () => {
              const i = [0, 1, 0, 2, 0, 3, 4][k % 7]; k += 1;
              b.route(sc, ['e0', 'r' + (i + 1)], { tone: QS[i][2], dur: 520 }).then(() => { cnt[i] += 1; setBadge(b, QS[i][0], '排队 ' + cnt[i], QS[i][2]); });
            }, 330);
          },
        },
        {
          short: 'Slot + 绑定', title: '队列切成 Slot，Worker 认领 Slot',
          desc: '例行调度这条队列被切成 <b>64 个 Slot</b>（可以理解成 64 个小格子），<b>每个 Slot 固定 8 个并发</b>。任务进队列后散落到各个 Slot 里。每台 Worker 认领其中一段 Slot，只管自己这一段。这样「谁负责哪些任务」一开始就定好了，不靠临时指派。',
          enter(ctx) {
            baseB(); focusSched();
            const sc = ctx.scope;
            b.set(['gS', 'sA', 'sB'], 'active');
            b.set(['pa', 'pb'], 'active');
            b.set(['xa', 'xb', 'eng'], 'dim');
            b.note('t', { x: 480, y: 22, tone: 'aqua', text: '调度队列 = 64 个 Slot × 每个 Slot 8 个并发' });
            b.note('u', { x: 480, y: 484, tone: 'violet', text: 'Worker 1 认领 Slot 0 – 31，Worker 2 认领 Slot 32 – 63（两台时的分法，示意）' });
            let k = 0;
            loop(sc, async () => { k += 1; await b.route(sc, ['e0', 'r1', k % 2 ? 'qa' : 'qb'], { tone: 'blue', dur: 460 }); }, 120);
          },
        },
        {
          short: '按余量拉', title: 'Worker 每秒来拉一次：手上有几个空位，就拿几个',
          desc: '关键的反转在这里。<b>不是别人塞给 Worker，是 Worker 自己来拿</b>：每 1 秒看一眼自己还剩多少并发额度，剩 3 个就只拿 3 个，一个也不多拿。机器永远只吃自己吃得下的量，这个效果叫<b>背压</b>：下游满了，压力自动留在上游的队列里。',
          dur: 9000,
          enter(ctx) {
            baseB(); focusSched();
            const sc = ctx.scope;
            b.set('gW', 'active');
            b.note('n1', { x: 12, y: 112, anchor: 'start', tone: 'violet', text: '虚线小球 = Worker 说\n「我还能接几个」' });
            b.note('u', { x: 480, y: 484, tone: 'good', text: '每台只拿自己吃得下的量：不会再有「一台压垮、两台闲着」' });
            loop(sc, async () => { await b.route(sc, ['e0', 'r1'], { tone: 'blue', dur: 460 }); }, 260);
            const pull = async (s, p, x, w, free) => {
              setBadge(b, w, '空位 ' + free, 'violet');
              await b.send(sc, p, { reverse: true, ghost: true, tone: 'violet', label: '要' + free, dur: 760 });
              for (let i = 0; i < free; i++) b.route(sc, [s, p, x], { tone: 'blue', dur: 460, delay: i * 160 });
              await sc.sleep(720 + free * 160);
              setBadge(b, w, '空位 0', 'good');
            };
            loop(sc, async () => {
              pull('qa', 'pa', 'xa', 'wA', 3);
              await sc.sleep(580);
              await pull('qb', 'pb', 'xb', 'wB', 2);
              await sc.sleep(240);
            }, 120);
          },
        },
        {
          short: '2.0 遇到洪峰', title: '同样的洪峰再来一次：多出来的在队列里排队',
          desc: '还是那波早高峰。Worker 拿满就不再拿，<b>多出来的任务留在队列里排队</b>，机器不会被压垮。拉的时候如果某个 Slot 的 8 个并发已经满了，任务不报错也不丢，进延迟队列稍后重投。测试里把单机配额等比缩到 200、一次提交 300 个：<b>200 个在跑，100 个排队</b>。',
          dur: 9000,
          enter(ctx) {
            baseB(); focusSched();
            const sc = ctx.scope;
            let wait = 0;
            b.set(['wA', 'wB'], 'good');
            setBadge(b, 'wA', '拿满了', 'good'); setBadge(b, 'wB', '拿满了', 'good');
            b.set('e0', 'flow'); b.set('r1', 'flow');
            b.note('t', { x: 480, y: 22, tone: 'warn', text: 'Slot 满了的任务不报错、不丢：进延迟队列重投（5 秒起步，每次 +1 秒，最长 30 秒）' });
            b.note('n1', { x: 12, y: 112, anchor: 'start', tone: 'blue', text: '压力留在队列里\n没有压到机器上' });
            b.note('u', { x: 480, y: 484, tone: 'good', text: '实测（配额等比缩小）：单机配额 200，一次提交 300 → 200 在跑、100 排队，不报错不丢' });
            loop(sc, async () => {
              b.route(sc, ['e0', 'r1'], { tone: 'blue', dur: 380 }).then(() => { if (wait < 100) { wait = Math.min(100, wait + 10); setBadge(b, 'q1', '排队 ' + wait, 'warn'); } });
            }, 150);
            loop(sc, async () => {
              b.route(sc, ['qa', 'pa', 'xa'], { tone: 'blue', dur: 560 });
              await b.route(sc, ['qb', 'pb', 'xb'], { tone: 'blue', dur: 560, delay: 280 });
            }, 300);
          },
        },
        {
          short: '扩容接走', title: '加一台机器：排队的任务被新机器平滑接走',
          desc: '这次扩容真的有用。新 Worker 上线后，Master 把 64 个 Slot <b>重新分配（Rebalance）</b>，新机器拿到自己的一段，立刻开始拉。实测扩容 1 台后，<b>排队的 100 个被新机器平滑接走</b>；3 台、单机配额 100、提交 200 时，每台分到 <b>60–70 个</b>，没有出现一台打满两台空闲。',
          dur: 10000,
          async enter(ctx) {
            baseB(); focusSched();
            const sc = ctx.scope;
            let wait = 100;
            b.set(['wA', 'wB'], 'good');
            setBadge(b, 'wA', '拿满了', 'good'); setBadge(b, 'wB', '拿满了', 'good');
            setBadge(b, 'q1', '排队 ' + wait, 'warn');
            b.note('t', { x: 480, y: 22, tone: 'gray', text: 'Worker 列表稳定 5 分钟后才正式 Rebalance：避免发布时机器进进出出、分配来回抖' });
            loop(sc, async () => {
              b.route(sc, ['qa', 'pa', 'xa'], { tone: 'blue', dur: 560 });
              await b.route(sc, ['qb', 'pb', 'xb'], { tone: 'blue', dur: 560, delay: 280 });
            }, 500);
            await ctx.sleep(1500);
            b.label('wC', 'Worker 3', '新扩容 · 开始拉');
            b.label('sA', 'Slot 0 – 20', '每格 8 个并发');
            b.label('sB', 'Slot 21 – 42', '每格 8 个并发');
            b.set(['sC', 'qc', 'pc', 'xc'], '');
            b.set(['sA', 'sB', 'sC', 'wC'], 'hot');
            b.note('n1', { x: 12, y: 112, anchor: 'start', tone: 'aqua', text: 'Rebalance：64 个 Slot\n重新分给 3 台（示意）' });
            await ctx.sleep(1300);
            b.set(['sA', 'sB', 'sC'], '');
            b.set('wC', 'active');
            b.set(['qc', 'pc', 'xc'], 'flow');
            while (wait > 0) {
              await b.route(sc, ['qc', 'pc', 'xc'], { tone: 'blue', dur: 260 });
              wait -= 10;
              setBadge(b, 'q1', wait ? '排队 ' + wait : '排队 0', wait ? 'warn' : 'good');
            }
            b.set(['qc', 'pc', 'xc'], 'active');
            b.set('q1', 'good');
            b.note('u', { x: 480, y: 484, tone: 'good', text: '实测：扩容 1 台后排队的 100 个被接走；3 台、单机配额 100、提交 200 → 每台 60–70 个' });
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 04 动手试试：推 vs 拉 模拟器 ============ */
  function pushPullSim(scope) {
    const CAP = 20, T = 4, MAXN = 8, SPEED = 1.5;   // 演示参数：单机健康并发 20、每个任务跑 4 秒
    const v = { rate: 12, n: 3 };
    const S = {};
    const clear = () => { S.push = new Array(MAXN).fill(0); S.pull = new Array(MAXN).fill(0); S.queue = 0; S.left = 0; S.clock = 0; S.burst = 0; S.pOut = 0; S.lOut = 0; S.vt = 0; };
    clear();
    function mkPanel(kind) {
      const push = kind === 'push';
      const rows = [];
      const list = h('div');
      for (let i = 0; i < MAXN; i++) {
        const fill = h('i'), num = h('b');
        const row = h('div', { class: 'jm-mrow' }, h('span', null, (push ? '机器 ' : 'Worker ') + (i + 1)), h('div', { class: 'jm-mbar' }, fill, h('em')), num);
        rows.push({ row, fill, num });
        list.appendChild(row);
      }
      const qFill = h('i'), qNum = h('b');
      const s1 = h('b'), s2 = h('b'), s3 = h('b');
      const el = h('div', { class: 'jm-panel tone-' + (push ? 'bad' : 'good') },
        h('div', { class: 'jm-panel-h' }, chip(push ? '1.0 推模式' : '2.0 拉模式', push ? 'bad' : 'good'), h('span', { class: 'small muted' }, push ? '来一个推一个，机器来者不拒' : '先进队列，Worker 每秒按空位来拿')),
        push
          ? h('div', { class: 'jm-mrow jm-qrow' }, h('span', null, '队列'), h('span', { class: 'small muted', style: { gridColumn: '2 / -1' } }, '没有队列，任务直接落到机器上'))
          : h('div', { class: 'jm-mrow jm-qrow' }, h('span', null, '队列'), h('div', { class: 'jm-mbar' }, qFill), qNum),
        list,
        h('div', { class: 'jm-stats' }, h('span', null, push ? '超出上限的并发 ' : '拉完还剩（积压） ', s1), h('span', null, '最忙 / 最闲 ', s2), h('span', null, '每秒完成 ', s3)));
      return { el, rows, qFill, qNum, s1, s2, s3 };
    }
    const P = mkPanel('push'), L = mkPanel('pull');
    const verdict = h('div', { class: 'jm-verdict' });

    function step(dt) {
      const n = v.n, rate = v.rate * (S.burst > 0 ? 3 : 1);
      S.burst = Math.max(0, S.burst - dt);
      const arr = rate * dt;
      let pOut = 0, lOut = 0;
      // 推：演示假设一半任务总落在机器 1（热点），其余平分；机器来者不拒，超过上限后越忙越慢
      for (let i = 0; i < n; i++) {
        const w = i === 0 ? 0.5 : 0.5 / (n - 1);
        const r = S.push[i] + arr * w;
        const thr = r <= CAP ? r / T : (CAP / T) * Math.pow(CAP / r, 0.6);
        const out = Math.min(r, thr * dt);
        S.push[i] = Math.min(999, r - out);
        pOut += out;
      }
      // 拉：先进队列；Worker 每秒按空位拉一次
      S.queue = Math.min(9999, S.queue + arr);
      for (let i = 0; i < n; i++) { const out = (S.pull[i] / T) * dt; S.pull[i] -= out; lOut += out; }
      S.clock += dt;
      if (S.clock >= 1) {
        S.clock -= 1;
        let left = n;
        const order = Array.from({ length: n }, (_, i) => i).sort((x, y) => S.pull[y] - S.pull[x]);
        order.forEach((i) => {
          const take = Math.max(0, Math.min(CAP - S.pull[i], S.queue / left));
          S.pull[i] += take; S.queue -= take; left -= 1;
        });
        S.left = S.queue;   // 这一秒拉完还剩多少：真正的积压
      }
      S.pOut = lerp(S.pOut, pOut / dt, 0.04);
      S.lOut = lerp(S.lOut, lOut / dt, 0.04);
    }
    function paintPanel(pn, arr, n) {
      let mx = 0, mn = Infinity, over = 0;
      pn.rows.forEach((r, i) => {
        r.row.classList.toggle('off', i >= n);
        if (i >= n) return;
        const val = arr[i];
        mx = Math.max(mx, val); mn = Math.min(mn, val); over += Math.max(0, val - CAP);
        r.fill.style.width = clamp(val / CAP / 2, 0, 1) * 100 + '%';
        r.row.classList.toggle('bad', val > CAP + 0.5);
        r.row.classList.toggle('warn', val > CAP * 0.9 && val <= CAP + 0.5);
        r.num.textContent = Math.round(val) + ' / ' + CAP;
      });
      pn.s2.textContent = Math.round(mx) + ' / ' + Math.round(mn);
      return { mx, mn, over };
    }
    function paint() {
      const n = v.n;
      const p = paintPanel(P, S.push, n), l = paintPanel(L, S.pull, n);
      P.s1.textContent = String(Math.round(p.over));
      P.s1.parentNode.classList.toggle('bad', p.over > 1);
      P.s3.textContent = S.pOut.toFixed(1);
      L.s1.textContent = String(Math.round(S.left));
      L.s3.textContent = S.lOut.toFixed(1);
      L.qFill.style.width = (Math.round(S.queue) === 0 ? 0 : clamp(S.queue / 200, 0, 1) * 100) + '%';
      L.qNum.textContent = String(Math.round(S.queue));
      return { p, l };
    }
    function say(r) {
      const over = Math.round(r.p.over), q = Math.round(S.left), cap = (v.n * CAP) / T;
      let cls = '', txt;
      if (over > 1 && q <= 5) {
        cls = 'bad';
        txt = '<b>同样的流量、同样 ' + v.n + ' 台机器。</b>推模式下机器 1 已经超出健康并发 ' + over + ' 个，越忙越慢；其它机器还闲着。拉模式下每台都差不多，队列每秒都被拉空。试试把「机器数」往右拖：左边机器 1 还是红的。';
      } else if (over > 1 && q > 5) {
        cls = 'warn';
        txt = '<b>流量超过了全部机器的处理能力</b>（' + v.n + ' 台每秒最多完成 ' + cap + ' 个）。拉模式把多出来的 ' + q + ' 个留在队列里排队，每台 Worker 都没超载；推模式是机器 1 被压垮。把「机器数」往右拖，看右边的排队被新机器接走。';
      } else if (q > 5) {
        cls = 'warn';
        txt = '拉模式的队列里还排着 ' + q + ' 个，机器本身没有超载。加机器或者等流量回落，队列就会被消化掉。';
      } else {
        txt = '现在流量不大，两种模式看不出差别。把「到达速率」往右拖，或者点「来一波洪峰」。';
      }
      verdict.className = 'jm-verdict ' + cls;
      verdict.innerHTML = txt;
    }
    scope.raf((dt) => {
      const sec = (dt / 1000) * SPEED;
      step(sec);
      const r = paint();
      S.vt += dt;
      if (S.vt > 450) { S.vt = 0; say(r); }
    });
    const sRate = slider({ label: '任务到达速率', min: 4, max: 40, step: 1, value: v.rate, fmt: (x) => x + ' 个/秒', onInput: (x) => { v.rate = x; } });
    const sN = slider({ label: '机器数', min: 2, max: 8, step: 1, value: v.n, fmt: (x) => x + ' 台', onInput: (x) => {
      for (let i = x; i < MAXN; i++) { S.queue += S.pull[i]; S.pull[i] = 0; S.push[0] += S.push[i]; S.push[i] = 0; }
      v.n = x;
    } });
    const st = stage({
      bar: [sRate, sN, h('span', { class: 'grow' }),
        btn('⚡ 来一波洪峰', { sm: true, kind: 'primary', onClick: () => { S.burst = 4; } }),
        btn('↺ 清零', { sm: true, onClick: () => { clear(); } })],
      body: h('div', null,
        h('div', { class: 'grid c2' }, P.el, L.el),
        h('div', { class: 'jm-demo' }, '演示数据。条形里的竖线是单机健康并发上限：演示里缩成 20（真实系统实测在 300 左右开始严重堆积），每个任务跑 4 秒。推模式这边假设一半的任务总落在机器 1 上，用来模拟「谁接到谁执行」带来的热点。')),
      foot: verdict,
    });
    say(paint());
    return st.el;
  }

  /* ============ 06 动手试试：Slot 并发计数（防超卖） ============ */
  function slotSim(scope) {
    const LIMIT = 8;
    let mode = 'A', run = null, seq = 7, st = null;
    const seatsEl = h('div', { class: 'jm-seats' }), overEl = h('div', { class: 'jm-over' });
    const cnt = h('b'), real = h('b');
    const cntBox = h('span', null, 'Redis 计数', cnt), realBox = h('span', null, '实际在跑', real);
    const log = h('div', { class: 'jm-log' });
    const verdict = h('div', { class: 'jm-verdict' });
    const running = () => st.seats.filter((s) => s && !s.leak).length + st.over.length;
    function paint() {
      seatsEl.textContent = '';
      for (let i = 0; i < LIMIT; i++) {
        const s = st.seats[i];
        const cls = !s ? '' : s.leak ? ' leak' : ' on';
        seatsEl.appendChild(h('div', { class: 'jm-seat' + cls + (s && s.fresh ? ' pop' : '') }, !s ? '空位' : s.leak ? '💀 没人却占着' : s.name));
        if (s) s.fresh = false;
      }
      overEl.textContent = '';
      overEl.classList.toggle('show', st.over.length > 0);
      if (st.over.length) { overEl.append('挤进来的第 9、10 个：', ...st.over.map((o) => h('span', { class: 'jm-ov' }, o.name))); } else overEl.append('位置外面没有人（正常）');
      cnt.textContent = String(st.count); real.textContent = String(running());
      cntBox.classList.toggle('bad', st.count !== running());
      realBox.classList.toggle('bad', running() > LIMIT);
    }
    function add(who, text, cls) {
      log.appendChild(h('div', { class: cls || '' }, h('span', null, who), h('span', { html: text })));
      log.scrollTop = log.scrollHeight;
    }
    function place() {
      seq += 1;
      const t = { name: '任务 ' + seq, fresh: true };
      const i = st.seats.findIndex((s) => !s);
      if (i >= 0) st.seats[i] = t; else st.over.push(t);
    }
    function fresh() { if (run) run.dispose(); run = scope.child(); return run; }
    function tell(cls, text) { verdict.className = 'jm-verdict ' + cls; verdict.innerHTML = text; }
    function reset() {
      fresh();
      seq = 7;
      st = { seats: [1, 2, 3, 4, 5, 6, 7].map((k) => ({ name: '任务 ' + k })).concat([null]), over: [], count: 7 };
      log.textContent = '';
      add('初始', 'Slot 上限 8，已有 7 个任务在跑，<b>只剩 1 个位置</b>');
      paint();
      tell('', mode === 'A' ? '当前写法 A：先读计数、判断没满、再写回去。点「3 个 Worker 同时来抢」。' : '当前写法 B：直接 INCR，看返回值。点「3 个 Worker 同时来抢」。');
    }
    async function race() {
      const sc = fresh();
      if (mode === 'A') {
        const seen = st.count;
        for (const w of [1, 2, 3]) { add('Worker ' + w, 'GET 计数 → 读到 <b>' + seen + '</b>'); await sc.sleep(300); }
        if (seen >= LIMIT) { add('3 个 Worker', '读到的已经是 ' + seen + '，都放弃'); tell('', '这次没出事，是因为位置早就满了。点「↺ 重来」回到只剩 1 个位置的状态，再抢一次。'); return; }
        for (const w of [1, 2, 3]) {
          st.count = seen + 1; place(); paint();
          add('Worker ' + w, seen + ' &lt; ' + LIMIT + '，有位置 → SET ' + (seen + 1) + '，开跑', 'no');
          await sc.sleep(420);
        }
        tell('bad', '<b>超卖了 ' + st.over.length + ' 个。</b>三个 Worker 读到的都是「还剩 1 个」，各自以为那个位置是自己的。更糟的是计数器写着 ' + st.count + '，实际在跑 ' + running() + ' 个，账也对不上了。');
      } else {
        let got = 0;
        for (const w of [1, 2, 3]) {
          st.count += 1; paint();
          if (st.count <= LIMIT) { place(); paint(); got += 1; add('Worker ' + w, 'INCR → 返回 <b>' + st.count + '</b>，没超过 ' + LIMIT + '，拿到', 'ok'); await sc.sleep(420); }
          else {
            add('Worker ' + w, 'INCR → 返回 <b>' + st.count + '</b>，超过 ' + LIMIT + ' 了', 'no');
            await sc.sleep(380);
            st.count -= 1; paint();
            add('Worker ' + w, 'DECR 退回 → ' + st.count + '，这一轮不拿', 'no');
            await sc.sleep(380);
          }
        }
        tell('good', '<b>只有 ' + got + ' 个 Worker 拿到，没有超卖。</b>INCR 在 Redis 里是一步完成的原子操作，三个人不可能读到同一个数：谁拿到 9，谁立刻 DECR 退回去。没拿到的任务留在队列里，走延迟重投（5 秒起步）。');
      }
    }
    function finish() {
      fresh();
      if (st.over.length) st.over.shift();
      else {
        let i = -1;
        st.seats.forEach((s, k) => { if (s && !s.leak) i = k; });
        if (i < 0) { tell('', '没有正在跑的任务了。'); return; }
        st.seats[i] = null;
      }
      st.count = Math.max(0, st.count - 1);
      add('任务跑完', 'DECR → 计数 ' + st.count + '，位置还回去', 'ok');
      paint();
      tell('', '任务到达终态就 DECR 归还名额。走查代码时要确认三条释放路径都有：正常结束、异常退出、超时回收。');
    }
    function crash() {
      fresh();
      const i = st.seats.findIndex((s) => !s);
      if (st.count >= LIMIT || i < 0) { tell('', '现在没有空位。先点「一个任务跑完」腾出位置，再让 Worker 挂一次。'); return; }
      st.count += 1;
      st.seats[i] = { leak: true, fresh: true };
      add('Worker 4', 'INCR → 返回 ' + st.count + '，拿到', 'ok');
      add('Worker 4', '💥 刚占到位置进程就挂了，<b>没来得及 DECR</b>', 'no');
      paint();
      tell('warn', '<b>名额泄漏。</b>计数 ' + st.count + '，实际在跑 ' + running() + '：有位置被一个已经不存在的 Worker 占着。连续这样死 8 次，这个 Slot 就彻底不干活了。点「对账校正」。');
    }
    function fix() {
      fresh();
      st.seats = st.seats.map((s) => (s && s.leak ? null : s));
      st.count = running();
      add('对账任务', '查数据库：这个 Slot 实际 RUNNING = ' + st.count + ' → 计数重置为 <b>' + st.count + '</b>', 'ok');
      paint();
      tell('good', '<b>账对上了。</b>兜底办法有两种：定期按数据库里这个 Slot 的实际 RUNNING 数重置计数，或者给占位的 key 设过期时间（相当于租约）。测试时就是连续多轮杀掉「刚拿到配额还没 DECR」的 Worker，验证 Slot 不会被卡死。');
    }
    const pick = seg({
      options: [{ value: 'A', label: 'A · 先读再写（两步）' }, { value: 'B', label: 'B · INCR 原子自增（实际方案）' }],
      value: 'A', onChange: (x) => { mode = x; reset(); },
    });
    const stg = stage({
      bar: [pick, h('span', { class: 'grow' }), btn('▶ 3 个 Worker 同时来抢', { kind: 'primary', sm: true, onClick: race }), btn('↺ 重来', { sm: true, onClick: reset })],
      body: h('div', { class: 'grid c2 jm-top' },
        h('div', null,
          h('div', { class: 'jm-cap' }, '一个 Slot 的 8 个并发位置（示意）'),
          seatsEl, overEl,
          h('div', { class: 'jm-nums' }, cntBox, realBox),
          h('div', { class: 'row', style: { marginTop: '10px' } },
            btn('✅ 一个任务跑完', { sm: true, onClick: finish }),
            btn('💥 Worker 占到位就挂', { sm: true, onClick: crash }),
            btn('🧹 对账校正', { sm: true, onClick: fix }))),
        h('div', null, h('div', { class: 'jm-cap' }, 'Redis 里发生了什么'), log)),
      foot: verdict,
    });
    reset();
    return stg.el;
  }

  /* ============ 07 动手试试：两个 Worker 同时抢（防重复执行） ============ */
  function casSim(scope) {
    const d = diagram({ w: 860, h: 236, maxWidth: 900 });
    d.node('w1', { x: 112, y: 62, w: 160, h: 62, label: 'Worker 1', sub: '拉到了实例 #1024', icon: '⚙️', tone: 'violet' });
    d.node('w2', { x: 112, y: 174, w: 160, h: 62, label: 'Worker 2', sub: '也拉到了 #1024', icon: '⚙️', tone: 'violet' });
    d.node('db', { x: 436, y: 118, w: 214, h: 88, shape: 'db', label: '数据库 · 实例 #1024', sub: 'status = INIT', tone: 'aqua' });
    d.node('eng', { x: 754, y: 118, w: 160, h: 64, label: '计算引擎', sub: '提交 = 真的开跑', tone: 'orange' });
    d.edge('u1', 'w1', 'db', { toOff: -18, label: 'UPDATE' });
    d.edge('u2', 'w2', 'db', { toOff: 18, label: 'UPDATE' });
    d.edge('sub', 'db', 'eng', { label: '改成功才提交' });
    const SQL = {
      none: '<span class="c">-- 写法一：先查，再无条件改（示意）</span>\n<span class="k">SELECT</span> status <span class="k">FROM</span> job_instance\n<span class="k">WHERE</span>  instance_id = <span class="n">1024</span>;   <span class="c">-- 两个人都读到 INIT</span>\n<span class="k">UPDATE</span> job_instance\n<span class="k">SET</span>    status = <span class="s">\'RUNNING\'</span>, worker_id = :wid\n<span class="k">WHERE</span>  instance_id = <span class="n">1024</span>;   <span class="c">-- 谁来都能改成功</span>',
      cas: '<span class="c">-- 写法二：把「它现在还是 INIT」写进 WHERE（实际方案）</span>\n<span class="k">UPDATE</span> job_instance\n<span class="k">SET</span>    status = <span class="s">\'RUNNING\'</span>, worker_id = :wid,\n       update_time = NOW()\n<span class="k">WHERE</span>  instance_id = :iid <span class="hl"><span class="k">AND</span> status = <span class="s">\'INIT\'</span></span>;\n<span class="c">-- 改到 1 行：抢到了，去提交</span>\n<span class="c">-- 改到 0 行：被别人抢先，归还并发，退出</span>',
    };
    const sqlBox = h('div');
    const res = h('div', { class: 'jm-res' });
    const checks = h('ul', { class: 'jm-checks' });
    const verdict = h('div', { class: 'jm-verdict' });
    const CHECKS = ['状态流转表：这条实例的 INIT → RUNNING 只出现 1 次', '引擎提交日志：一个 instance_id 只对应 1 个 app_id', '写入型 SQL 的目标表：记录数没有翻倍'];
    let mode = 'none', run = null, turn = 0;
    function showChecks(state) {
      checks.textContent = '';
      CHECKS.forEach((t) => checks.appendChild(h('li', { class: state }, h('i', null, state === 'ok' ? '✓' : state === 'no' ? '✗' : '·'), t)));
    }
    function showRes(r1, r2) {
      res.textContent = '';
      [['Worker 1', r1], ['Worker 2', r2]].forEach(([n, r]) => res.appendChild(h('div', null, n + '：Affected Rows = ', h('b', { class: r == null ? '' : 'pop' }, r == null ? '?' : String(r)))));
    }
    function reset() {
      if (run) run.dispose();
      run = scope.child();
      d.reset();
      d.badge('eng', ''); d.badge('db', '');
      d.label('db', '数据库 · 实例 #1024', 'status = INIT');
      d.label('w1', 'Worker 1', '拉到了实例 #1024');
      d.label('w2', 'Worker 2', '也拉到了 #1024');
      sqlBox.textContent = '';
      sqlBox.appendChild(code({ html: SQL[mode] }));
      showRes(null, null); showChecks('');
      verdict.className = 'jm-verdict';
      verdict.textContent = (mode === 'none' ? '写法一：先查状态，是 INIT 就改。' : '写法二：一条带条件的 UPDATE。') + '点「同时抢」，看引擎最后收到几次提交。';
    }
    async function go() {
      reset();
      const sc = run;
      turn += 1;
      const win = turn % 2 ? 1 : 2, lose = 3 - win;
      if (mode === 'none') {
        d.send(sc, 'u1', { tone: 'gray', ghost: true, label: 'SELECT', dur: 560 });
        await d.send(sc, 'u2', { tone: 'gray', ghost: true, label: 'SELECT', dur: 560 });
        tightNote(d, 'r', { x: 436, y: 20, tone: 'warn', text: '两个人都读到 INIT，都觉得「归我了」' });
        await sc.sleep(900);
        d.send(sc, 'u1', { tone: 'red', label: 'W1', dur: 600 });
        await d.send(sc, 'u2', { tone: 'red', label: 'W2', dur: 600 });
        d.label('db', '数据库 · 实例 #1024', 'status = RUNNING\n被改了两次');
        d.set('db', 'bad');
        showRes(1, 1);
        await sc.sleep(500);
        d.send(sc, 'sub', { tone: 'red', label: 'W1', dur: 700 });
        await d.send(sc, 'sub', { tone: 'red', label: 'W2', dur: 700, delay: 300 });
        d.set('eng', 'bad'); d.badge('eng', '收到 2 次提交', 'bad');
        showChecks('no');
        verdict.className = 'jm-verdict bad';
        verdict.innerHTML = '<b>同一个任务跑了两遍。</b>查和改是两步，中间留了缝：两个 Worker 都在对方改之前读到了 INIT。如果这是一条往表里写数据的 SQL，客户的数据就被写了两份。';
      } else {
        d.send(sc, 'u' + win, { tone: 'aqua', label: 'W' + win, dur: 560 });
        await d.send(sc, 'u' + lose, { tone: 'gray', label: 'W' + lose, dur: 760 });
        d.label('db', '数据库 · 实例 #1024', 'status = RUNNING\nworker = Worker ' + win);
        d.set('db', 'good');
        showRes(win === 1 ? 1 : 0, win === 2 ? 1 : 0);
        d.set('w' + lose, 'off'); d.set('u' + lose, 'off');
        d.label('w' + lose, 'Worker ' + lose, '改了 0 行\n归还并发，退出');
        tightNote(d, 'r', { x: 436, y: 20, tone: 'good', text: 'Worker ' + lose + ' 来的时候 status 已经不是 INIT，WHERE 不成立，一行都没改到' });
        await sc.sleep(700);
        await d.send(sc, 'sub', { tone: 'aqua', label: 'W' + win, dur: 700 });
        d.set('eng', 'good'); d.badge('eng', '收到 1 次提交', 'good');
        showChecks('ok');
        verdict.className = 'jm-verdict good';
        verdict.innerHTML = '<b>只有 Worker ' + win + ' 提交了。</b>「判断还是 INIT」和「改成 RUNNING」被压进同一条语句，数据库保证只有一个人改得到。这就是 CAS（比较并交换）：先比较，一致才换。再点一次，赢家可能换人，结果不变。';
      }
    }
    const pick = seg({
      options: [{ value: 'none', label: '写法一 · 先查后改（没有 CAS）' }, { value: 'cas', label: '写法二 · 带条件 UPDATE（实际方案）' }],
      value: 'none', onChange: (x) => { mode = x; reset(); },
    });
    const stg = stage({
      bar: [pick, h('span', { class: 'grow' }), btn('⚡ 同时抢', { kind: 'primary', sm: true, onClick: go })],
      body: h('div', null, h('div', { class: 'jm-dgwrap' }, d.svg),
        h('div', { class: 'grid c2 jm-top', style: { marginTop: '10px' } },
          h('div', null, sqlBox, res),
          h('div', { class: 'jm-chk-box' }, h('div', { class: 'jm-cap' }, '测试时怎么确认没重复：三处交叉核对'), checks,
            h('div', { class: 'small muted', style: { marginTop: '6px' } }, '这类问题是概率性的，抢一次未必撞上。所以用常驻的高频任务（提交 QPS 大于 3、多集群多租户）一直跑，中间穿插发布和故障注入，把它逼出来。')))),
      foot: verdict,
    });
    reset();
    return stg.el;
  }

  /* ============ 08 动手试试：制造一次脑裂（generation） ============ */
  function genSim(scope) {
    const d = diagram({ w: 860, h: 262, maxWidth: 900 });
    d.node('ma', { x: 122, y: 78, w: 184, h: 60, label: 'Master A', sub: 'generation 7 · 现任', icon: '👑', tone: 'blue' });
    d.node('mb', { x: 122, y: 198, w: 184, h: 60, label: 'Master B', sub: '备用', icon: '🪑', tone: 'gray' });
    d.node('tb', { x: 446, y: 138, w: 196, h: 92, label: 'Slot 分配', sub: '当前生效：A 发的\n代次 7', tone: 'aqua' });
    d.node('w1', { x: 748, y: 78, w: 170, h: 56, label: 'Worker 1', sub: 'Slot 0 – 31', tone: 'violet' });
    d.node('w2', { x: 748, y: 198, w: 170, h: 56, label: 'Worker 2', sub: 'Slot 32 – 63', tone: 'violet' });
    d.edge('ea', 'ma', 'tb', { toOff: -20 });
    d.edge('eb', 'mb', 'tb', { toOff: 20 });
    d.edge('t1', 'tb', 'w1', { fromOff: -20 });
    d.edge('t2', 'tb', 'w2', { fromOff: 20 });
    const verdict = h('div', { class: 'jm-verdict' });
    let mode = 'off', run = null;
    function reset() {
      if (run) run.dispose();
      run = scope.child();
      d.reset();
      d.label('ma', 'Master A', 'generation 7 · 现任');
      d.label('mb', 'Master B', '备用');
      d.label('tb', 'Slot 分配', mode === 'on' ? '当前生效：A 发的\n只认代次 ≥ 7' : '当前生效：A 发的\n谁发来都照做');
      d.label('w1', 'Worker 1', 'Slot 0 – 31');
      d.label('w2', 'Worker 2', 'Slot 32 – 63');
      d.set('mb', 'off'); d.set('eb', 'off');
      verdict.className = 'jm-verdict';
      verdict.textContent = (mode === 'on' ? '有 generation：每一届 Master 带一个只增不减的代次号。' : '没有 generation：谁说自己是 Master，大家就听谁的。') + '点「断网」开始。';
    }
    async function go() {
      reset();
      const sc = run;
      await d.send(sc, 'ea', { tone: 'blue', label: 'g7', dur: 600 });
      d.send(sc, 't1', { tone: 'blue', label: 'g7', dur: 500 });
      await d.send(sc, 't2', { tone: 'blue', label: 'g7', dur: 500 });
      await sc.sleep(400);
      d.set('ea', 'off'); d.set('ma', 'warn');
      d.label('ma', 'Master A', '断网了，但自己没死\n还以为自己在任');
      d.note('n', { x: 446, y: 22, tone: 'warn', text: '✂️ 网络分区：A 和其它节点互相看不见' });
      await sc.sleep(1500);
      d.set('mb', 'active'); d.set('eb', 'active');
      d.label('mb', 'Master B', 'generation 8 · 新当选');
      d.note('n', { x: 446, y: 22, tone: 'blue', text: '其它节点等不到 A，选出新主 B，代次 +1 变成 8' });
      await d.send(sc, 'eb', { tone: 'aqua', label: 'g8', dur: 600 });
      d.label('tb', 'Slot 分配', mode === 'on' ? '当前生效：B 发的\n只认代次 ≥ 8' : '当前生效：B 发的\n谁发来都照做');
      d.send(sc, 't1', { tone: 'aqua', label: 'g8', dur: 500 });
      await d.send(sc, 't2', { tone: 'aqua', label: 'g8', dur: 500 });
      await sc.sleep(900);
      d.set('ea', 'warn');
      d.note('n', { x: 446, y: 22, tone: 'warn', text: '网络恢复：A 带着旧的代次 7，又发来一份分配' });
      await d.send(sc, 'ea', { tone: 'red', label: 'g7', dur: 800 });
      if (mode === 'on') {
        d.set('tb', 'good'); d.set('ea', 'off'); d.set('ma', 'off');
        d.label('ma', 'Master A', '发现自己的代次过期\n退位');
        d.note('n', { x: 446, y: 22, tone: 'good', text: '7 小于 8：旧代次发来的分配，不生效' });
        verdict.className = 'jm-verdict good';
        verdict.innerHTML = '<b>旧 Master 的分配没有生效。</b>代次号只会变大。接收的一方只认最新的那一届，旧的一律不理。这个思路在业界叫 fencing token（栅栏令牌）。项目里的验收判据就是这一条：断网构造出双主，<b>不出现两个 Master 同时分配 Slot</b>。';
      } else {
        d.set('tb', 'bad');
        d.label('tb', 'Slot 分配', 'A、B 两份都生效\n互相打架');
        d.send(sc, 't1', { tone: 'red', label: 'g7', dur: 500 });
        await d.send(sc, 't2', { tone: 'red', label: 'g7', dur: 500 });
        d.set(['w1', 'w2'], 'bad');
        d.label('w1', 'Worker 1', '听 A 的还是听 B 的？');
        d.label('w2', 'Worker 2', '同一段 Slot 两人都认领');
        d.note('n', { x: 446, y: 22, tone: 'bad', text: '两个 Master 同时在分配 Slot' });
        verdict.className = 'jm-verdict bad';
        verdict.innerHTML = '<b>脑裂。</b>两个 Master 的分配同时生效，同一段 Slot 可能被两个 Worker 认领，同一批任务两边都去拉。CAS 还能挡住重复执行，但并发配额和负载都乱了。';
      }
    }
    const pick = seg({
      options: [{ value: 'off', label: '没有 generation' }, { value: 'on', label: '有 generation（实际方案）' }],
      value: 'off', onChange: (x) => { mode = x; reset(); },
    });
    const stg = stage({
      bar: [pick, h('span', { class: 'grow' }), btn('✂️ 断网，制造双主', { kind: 'primary', sm: true, onClick: go })],
      body: d.svg, foot: verdict,
    });
    reset();
    return stg.el;
  }

  /* ============ 09 QA 保障 ============ */
  function facesTable() {
    const mine = ' <span class="jm-mine">我负责</span>';
    const t = table(['测试面', '怎么测', '断言 / 判据'], [
      ['① 路由与灰度开关', '灰度开关 <code>job.gray.tenants</code> 的每种取值（<code>*</code>、空值、租户列表、单租户）都走一遍；提交全部任务类型后查库，核对类型到 Queue 的映射；删掉某类规则、提交未定义的类型', '每种取值下新老走向都对；未定义类型落到 Default 队列；走 1.0 的账号完全符合老逻辑'],
      ['② 并发不超卖', '单机配额等比调小到 200，瞬时提交 300 个长耗时任务；同时采集 Redis 计数器的最大值和实际 RUNNING 实例数', '任意时刻 RUNNING 不超过配额；多出的 100 个稳稳排队，不报错不丢；扩容一台后被新机器接走'],
      ['③ 配额泄漏边界', '连续多轮杀掉「刚拿到配额、还没 DECR」的 Worker Pod', '有定期对账校正，或占位 key 带过期时间；Slot 不会被卡死'],
      ['④ 不重复执行', '同一批实例在 Rebalance、滚动重启、网络抖动的窗口里并发拉取；常驻高频任务穿插发布与故障注入', '状态流转表、引擎提交日志、目标表记录数，三处交叉核对'],
      ['⑤ Rebalance 与部署模式', '发布期间只走 Slot0（单机上限 50）、10 分钟后自动退出、Worker 稳定 5 分钟后才 Rebalance；Master 重启分别卡在「选主过程中」和「Rebalance 过程中」；三种部署方式各跑一遍', '2 秒内重新选主，绑定关系 2 秒内刷新；存量作业不中断；三种方式都能进入部署模式'],
      ['⑥ 租户与任务类型隔离', '测试账号模拟 SVIP，确认它绑定的 Slot 和 Worker 范围；先把调度队列打满，再提交调试和临时查询', '调试、临时查询不挤占例行调度；并发释放后高优先级先抢到'],
      ['⑦ 存量任务行为回归' + mine, '6 个引擎的线上典型任务；临时查询与调试覆盖三条链路：提交后取详情 / 日志 / 结果 / Tracking URL、从平台侧终止、从引擎侧终止', '同一批输入在新老两套链路各跑一遍，路由、状态流转、结果、耗时逐项一致'],
      ['⑧ 历史 badcase 复测' + mine, '批量 kill 超过 16 个作业、打满 kill 线程池导致提交阻塞；生产集群重启时作业被恢复到了预发环境；恢复后任务已结束，状态却卡在「运行中」；Job 与 Instance 状态不一致', '每一条都不再复现'],
      ['⑨ 上下游接口契约', 'Backend / Scheduler 调 JobManager 的接口、JobManager 调引擎的提交参数、MQ 回执字段，逐个字段对比老版本', '字段语义不变；新增字段有默认值，老调用方不受影响'],
      ['⑩ 错误码与状态展示', '资源不足、引擎提交失败、超时、非法参数；对照老版本的错误码和文案', '状态不出现「永久中间态」；临时查询与调试的排队 / 运行展示口径一致'],
      ['⑪ 性能 · 大表拉取', '拉模式让每台 Worker 每秒查一次任务表，所以 job 表按线上量级备 3000 万行；一边持续提交、一边上下线 JobManager，逐步提高 SQL 并发', '找到数据库开始告警的并发水位；<code>status + queue_id</code> 复合索引和排序字段都走到索引'],
    ]);
    const trs = t.querySelectorAll('tbody tr');
    [6, 7].forEach((i) => trs[i].classList.add('hl'));
    return h('div', { class: 'jm-xscroll nw wide' }, t);
  }
  function dualRun(el, sc) {
    const d = diagram({ w: 860, h: 220, maxWidth: 860 });
    d.node('in', { x: 104, y: 110, w: 176, h: 74, label: '同一批线上典型任务', sub: 'SQL · Python\nShell · Notebook', tone: 'gray' });
    d.node('old', { x: 366, y: 56, w: 190, h: 54, label: '老链路 · 1.0 推', sub: '6 个引擎', tone: 'gray' });
    d.node('new', { x: 366, y: 164, w: 190, h: 54, label: '新链路 · 2.0 拉', sub: '6 个引擎', tone: 'blue' });
    d.node('cmp', { x: 620, y: 110, w: 150, h: 74, label: '逐项比对', sub: '路由 · 状态流转\n结果 · 耗时', tone: 'violet' });
    d.node('ok', { x: 790, y: 110, w: 110, h: 44, shape: 'pill', label: '一致才算过', tone: 'aqua' });
    d.edge('i1', 'in', 'old', { fromOff: -12 });
    d.edge('i2', 'in', 'new', { fromOff: 12 });
    d.edge('c1', 'old', 'cmp', { toOff: -12 });
    d.edge('c2', 'new', 'cmp', { toOff: 12 });
    d.edge('r', 'cmp', 'ok');
    el.appendChild(d.svg);
    let n = 0;
    loop(sc, async () => {
      d.reset();
      n += 1;
      const t = { label: String(n % 9 || 9), dur: 620 };
      d.route(sc, ['i1', 'c1'], Object.assign({ tone: 'gray' }, t));
      await d.route(sc, ['i2', 'c2'], Object.assign({ tone: 'blue' }, t));
      d.set('cmp', 'active');
      await sc.sleep(350);
      await d.send(sc, 'r', { tone: 'aqua', dur: 420 });
      d.set('ok', 'good');
      await sc.sleep(700);
    }, 200);
  }

  /* ============ 页面 ============ */
  Viz.register({
    id: 'jobmanager', group: 'qa', icon: '🧲',
    title: 'JobManager 2.0：任务分发从「推」改成「拉」',
    short: 'JobManager 2.0 推改拉',
    tags: ['团队项目', '我负责：存量回归 + 部分压测', 'P0 架构升级'],
    lead: '调度系统里负责「把任务分给机器」的组件叫 JobManager。1.0 是<b>来一个推一个</b>，机器一忙就被压垮；2.0 改成<b>任务先排队，机器按自己的余量来拿</b>。这一页讲为什么要改、改成了什么样、改完怎么证明它没出错。',
    resume: '负责 JobManager 2.0 存量任务行为回归，组织任务风暴、节点故障、资源抢占压测并搭建基线看板，通过 RTO 验收。',
    css: `
.m-jobmanager .jm-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-jobmanager .jm-verdict.good { border-left-color: var(--good); }
.m-jobmanager .jm-verdict.bad { border-left-color: var(--bad); }
.m-jobmanager .jm-verdict.warn { border-left-color: var(--warn); }
.m-jobmanager .jm-demo { font-size: 12.5px; color: var(--text-3); margin-top: 10px; line-height: 1.6; }
.m-jobmanager .jm-cap { font-size: 12.5px; font-weight: 650; color: var(--text-2); margin-bottom: 6px; }
.m-jobmanager .jm-top { align-items: start; }
.m-jobmanager .jm-info { margin-top: 10px; padding: 12px 16px; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); }
.m-jobmanager .jm-info-h { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 4px; }
.m-jobmanager .jm-info-b { font-size: 14.5px; color: var(--text-2); }
.m-jobmanager .jm-panel { border: 1px solid color-mix(in srgb, var(--tone) 32%, var(--border)); border-radius: var(--radius-sm); padding: 12px 14px; background: color-mix(in srgb, var(--tone) 4%, var(--surface)); min-width: 0; }
.m-jobmanager .jm-panel-h { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 8px; }
.m-jobmanager .jm-mrow { display: grid; grid-template-columns: 62px minmax(0, 1fr) 62px; gap: 8px; align-items: center; font-size: 12.5px; color: var(--text-2); min-height: 22px; }
.m-jobmanager .jm-mrow.off { display: none; }
.m-jobmanager .jm-mrow b { font-family: var(--mono); font-size: 12px; color: var(--text); text-align: right; white-space: nowrap; }
.m-jobmanager .jm-mbar { position: relative; height: 12px; border-radius: 4px; background: var(--surface-3); }
.m-jobmanager .jm-mbar i { display: block; height: 100%; width: 0; border-radius: 4px; background: var(--good); }
.m-jobmanager .jm-mbar em { position: absolute; left: 50%; top: -3px; bottom: -3px; width: 2px; background: var(--text-3); }
.m-jobmanager .jm-mrow.warn .jm-mbar i { background: var(--warn); }
.m-jobmanager .jm-mrow.bad .jm-mbar i { background: var(--bad); }
.m-jobmanager .jm-mrow.bad b { color: var(--bad); }
.m-jobmanager .jm-qrow { margin-bottom: 6px; padding-bottom: 8px; border-bottom: 1px dashed var(--border); }
.m-jobmanager .jm-qrow .jm-mbar i { background: var(--c-blue); }
.m-jobmanager .jm-stats { display: flex; gap: 6px 16px; flex-wrap: wrap; margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--border); font-size: 12.5px; color: var(--text-2); }
.m-jobmanager .jm-stats b { font-family: var(--mono); font-size: 14px; color: var(--text); }
.m-jobmanager .jm-stats .bad b { color: var(--bad); }
.m-jobmanager .jm-seats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.m-jobmanager .jm-seat { border: 1.5px dashed var(--border-strong); border-radius: 9px; min-height: 46px; display: grid; place-items: center; text-align: center; font-size: 12.5px; color: var(--text-3); padding: 2px 4px; line-height: 1.3; }
.m-jobmanager .jm-seat.on { border-style: solid; border-color: color-mix(in srgb, var(--c-blue) 55%, var(--surface)); background: color-mix(in srgb, var(--c-blue) 12%, var(--surface)); color: var(--text); font-weight: 600; }
.m-jobmanager .jm-seat.leak { border-color: var(--bad); color: var(--bad); background: color-mix(in srgb, var(--bad) 8%, var(--surface)); font-size: 11.5px; }
.m-jobmanager .jm-over { margin-top: 8px; min-height: 36px; padding: 6px 10px; border-radius: 9px; border: 1.5px dashed var(--border); display: flex; gap: 6px; flex-wrap: wrap; align-items: center; font-size: 12.5px; color: var(--text-3); }
.m-jobmanager .jm-over.show { border-color: var(--bad); color: var(--bad); background: color-mix(in srgb, var(--bad) 8%, var(--surface)); }
.m-jobmanager .jm-ov { font-weight: 650; padding: 1px 9px; border-radius: 999px; border: 1px solid var(--bad); background: var(--surface); }
.m-jobmanager .jm-nums { display: flex; gap: 22px; flex-wrap: wrap; margin-top: 10px; font-size: 13px; color: var(--text-2); }
.m-jobmanager .jm-nums b { font-family: var(--mono); font-size: 22px; color: var(--text); margin-left: 6px; }
.m-jobmanager .jm-nums .bad b { color: var(--bad); }
.m-jobmanager .jm-log { font-family: var(--mono); font-size: 12px; line-height: 1.6; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 8px 10px; height: 218px; overflow-y: auto; }
.m-jobmanager .jm-log div { display: grid; grid-template-columns: 82px minmax(0, 1fr); gap: 8px; padding: 2px 0 2px 8px; border-left: 3px solid var(--border-strong); margin-bottom: 3px; color: var(--text-2); }
.m-jobmanager .jm-log div.ok { border-left-color: var(--good); }
.m-jobmanager .jm-log div.no { border-left-color: var(--bad); }
.m-jobmanager .jm-log span:first-child { color: var(--text-3); }
.m-jobmanager .jm-log b { color: var(--text); }
.m-jobmanager .jm-res { display: flex; gap: 8px 22px; flex-wrap: wrap; margin-top: 10px; font-size: 13px; color: var(--text-2); font-family: var(--mono); }
.m-jobmanager .jm-res b { font-size: 20px; color: var(--text); display: inline-block; }
.m-jobmanager .jm-chk-box { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 12px 14px; background: var(--surface); }
.m-jobmanager .jm-checks { list-style: none; margin: 0; padding: 0; font-size: 13.5px; }
.m-jobmanager .jm-checks li { display: flex; gap: 8px; align-items: flex-start; margin: 5px 0; color: var(--text-2); }
.m-jobmanager .jm-checks li i { font-style: normal; font-weight: 700; width: 18px; height: 18px; flex: none; border-radius: 50%; display: grid; place-items: center; font-size: 11px; line-height: 1; border: 1.5px solid var(--border-strong); color: var(--text-3); margin-top: 2px; }
.m-jobmanager .jm-checks li.ok i { border-color: var(--good); color: var(--good); }
.m-jobmanager .jm-checks li.no i { border-color: var(--bad); color: var(--bad); }
.m-jobmanager .jm-checks li.no { color: var(--bad); }
.m-jobmanager .jm-xscroll { overflow-x: auto; }
.m-jobmanager .jm-xscroll .tbl { min-width: 560px; }
.m-jobmanager .jm-xscroll.wide .tbl { min-width: 760px; }
.m-jobmanager .jm-xscroll .tbl td:first-child { font-weight: 600; }
.m-jobmanager .jm-xscroll.nw .tbl td:first-child { white-space: nowrap; }
.m-jobmanager .jm-mine { display: inline-block; font-size: 11px; font-weight: 650; padding: 0 7px; border-radius: 999px; margin-left: 4px; color: var(--c-blue); border: 1px solid color-mix(in srgb, var(--c-blue) 50%, var(--surface)); background: color-mix(in srgb, var(--c-blue) 10%, var(--surface)); }
.m-jobmanager .jm-kv { margin-top: 12px; }
.m-jobmanager .stage-bar .slider + .slider { margin-left: 10px; }
.m-jobmanager .stage-bar .slider output { min-width: 4.5em; }

/* 深色模式对比度适配（全走 token） */
:root[data-theme="dark"] .m-jobmanager { --bad: var(--c-red); }
:root[data-theme="dark"] .m-jobmanager a,
:root[data-theme="dark"] .m-jobmanager .jm-mine { color: color-mix(in srgb, var(--c-blue) 62%, var(--text)); }
:root[data-theme="dark"] .m-jobmanager code { background: var(--surface-3); border-color: var(--border-strong); color: var(--text); }
:root[data-theme="dark"] .m-jobmanager .codeblock .n { color: color-mix(in srgb, var(--c-orange) 68%, var(--text)); }
:root[data-theme="dark"] .m-jobmanager .codeblock .c { color: color-mix(in srgb, var(--text-2) 72%, var(--text-3)); }
:root[data-theme="dark"] .m-jobmanager .muted,
:root[data-theme="dark"] .m-jobmanager .sec > .sec-h .no,
:root[data-theme="dark"] .m-jobmanager .sec > .sec-h .hint,
:root[data-theme="dark"] .m-jobmanager .metric .mn,
:root[data-theme="dark"] .m-jobmanager .tbl th,
:root[data-theme="dark"] .m-jobmanager .player-narr .pc,
:root[data-theme="dark"] .m-jobmanager .player-steps button:not(.on),
:root[data-theme="dark"] .m-jobmanager .ba .ba-arrow,
:root[data-theme="dark"] .m-jobmanager .jm-demo,
:root[data-theme="dark"] .m-jobmanager .jm-seat:not(.on):not(.leak),
:root[data-theme="dark"] .m-jobmanager .jm-over:not(.show),
:root[data-theme="dark"] .m-jobmanager .jm-log span:first-child { color: color-mix(in srgb, var(--text-2) 72%, var(--text-3)); }
:root[data-theme="dark"] .m-jobmanager .sec > .sec-h .no { border-color: var(--border-strong); }
:root[data-theme="dark"] .m-jobmanager .btn[disabled] { opacity: 0.56; }
:root[data-theme="dark"] .m-jobmanager .stage-body .btn:not(.primary) { background: var(--surface-2); border-color: var(--border-strong); }
:root[data-theme="dark"] .m-jobmanager .stage-body .btn:not(.primary):hover { background: var(--surface-3); }
:root[data-theme="dark"] .m-jobmanager .tabs-h button.on,
:root[data-theme="dark"] .m-jobmanager .seg button.on { background: color-mix(in srgb, var(--accent) 18%, var(--surface-3)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 52%, var(--border-strong)), var(--shadow-sm); }
:root[data-theme="dark"] .m-jobmanager .jm-mbar { box-shadow: inset 0 0 0 1px var(--border); }
:root[data-theme="dark"] .m-jobmanager .jm-mbar em { background: var(--text); box-shadow: 0 0 0 1px var(--bg); }
:root[data-theme="dark"] .m-jobmanager .jm-over:not(.show) { border-color: var(--border-strong); }
:root[data-theme="dark"] .m-jobmanager .jm-log { background: var(--bg); border-color: var(--border-strong); }
:root[data-theme="dark"] .m-jobmanager .jm-chk-box { background: var(--surface-2); border-color: var(--border-strong); }
:root[data-theme="dark"] .m-jobmanager .jm-checks li i { border-color: var(--border-strong); color: var(--text-2); }
:root[data-theme="dark"] .m-jobmanager .jm-checks li.ok i { border-color: color-mix(in srgb, var(--good) 72%, var(--text)); color: color-mix(in srgb, var(--good) 72%, var(--text)); }
:root[data-theme="dark"] .m-jobmanager .ba .card.tone-bad,
:root[data-theme="dark"] .m-jobmanager .ba .chip.tone-bad,
:root[data-theme="dark"] .m-jobmanager .chip.tone-bad { --tone: var(--c-red); }
:root[data-theme="dark"] .m-jobmanager .ba .chip.tone-good { --tone: color-mix(in srgb, var(--good) 72%, var(--text)); }
:root[data-theme="dark"] .m-jobmanager .callout .co-b b,
:root[data-theme="dark"] .m-jobmanager .callout .co-b strong,
:root[data-theme="dark"] .m-jobmanager .card b { color: var(--text); }
:root[data-theme="dark"] .m-jobmanager .callout.tone-serious { --tone: var(--c-red); }
:root[data-theme="dark"] .m-jobmanager .callout.tone-serious .co-ico { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--text) 14%, var(--surface)); font-size: 16px; }
:root[data-theme="dark"] .m-jobmanager .dg .nd .sb { fill: color-mix(in srgb, var(--text-2) 82%, var(--text-3)); }
:root[data-theme="dark"] .m-jobmanager .dg .nd.is-off .sh { fill: var(--surface); stroke: var(--border-strong); }
:root[data-theme="dark"] .m-jobmanager .dg .nd.is-off .lb { fill: var(--text-2); }
:root[data-theme="dark"] .m-jobmanager .dg .nd.is-off .sb { fill: color-mix(in srgb, var(--text-2) 72%, var(--text-3)); }
:root[data-theme="dark"] .m-jobmanager .dg .eg { color: color-mix(in srgb, var(--text-2) 48%, var(--border-strong)); }
:root[data-theme="dark"] .m-jobmanager .dg .eg.is-off { color: var(--border-strong); opacity: 1; }
:root[data-theme="dark"] .m-jobmanager .dg .bdg rect { fill: color-mix(in srgb, var(--tone, var(--text)) 64%, var(--bg)); }
:root[data-theme="dark"] .m-jobmanager .dg .bdg.tone-warn rect { fill: color-mix(in srgb, var(--c-yellow) 52%, var(--bg)); }
:root[data-theme="dark"] .m-jobmanager .dg .tk rect,
:root[data-theme="dark"] .m-jobmanager .dg .tk circle { fill: color-mix(in srgb, var(--tone, var(--c-blue)) 72%, var(--bg)); }
:root[data-theme="dark"] .m-jobmanager .player-steps button.on i { background: color-mix(in srgb, var(--accent) 68%, var(--bg)); }
:root[data-theme="dark"] .m-jobmanager .quiz .qo button:not(.ok):not(.no) { background: var(--surface-2); border-color: color-mix(in srgb, var(--border-strong) 75%, var(--border)); }
:root[data-theme="dark"] .m-jobmanager .quiz .qo button:not(.ok):not(.no):hover { background: var(--surface-3); border-color: var(--border-strong); }
:root[data-theme="dark"] .m-jobmanager .quiz .qo button.ok,
:root[data-theme="dark"] .m-jobmanager .quiz .qo button.ok:hover { border-color: color-mix(in srgb, var(--good) 72%, var(--text)); background: color-mix(in srgb, var(--good) 16%, var(--surface-2)); }
:root[data-theme="dark"] .m-jobmanager .quiz .qo button.no,
:root[data-theme="dark"] .m-jobmanager .quiz .qo button.no:hover { border-color: var(--c-red); background: color-mix(in srgb, var(--c-red) 15%, var(--surface-2)); }

@media (max-width: 720px) {
  .m-jobmanager .sec > .sec-h { align-items: flex-start; }
  .m-jobmanager .sec > .sec-h .no { margin-top: 3px; transform: none; }
  .m-jobmanager .ba .card h4 { flex-wrap: wrap; row-gap: 4px; }
  .m-jobmanager .stage-bar .slider { width: 100%; margin-left: 0; }
  .m-jobmanager .stage-bar .slider > span, .m-jobmanager .stage-bar .slider output { white-space: nowrap; }
  .m-jobmanager .stage-bar .slider input[type="range"] { flex: 1; min-width: 80px; width: auto; }
  .m-jobmanager .jm-dgwrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
  .m-jobmanager .jm-dgwrap::before { content: "← 左右滑动看全图 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 4px; }
  .m-jobmanager .jm-xscroll::before { content: "← 左右滑动看全表 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 6px; }
}
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：医院怎么分诊', '老办法：导诊台来一个病人，就直接领进某个诊室，不管里面的医生手上还有几个。结果有的诊室门口挤了几百人，有的空着。<br>新办法：病人先按类型<b>取号</b>，急诊、普通、体检各排各的；候诊区分成一排排座位，每排同时最多叫 8 个号；医生<b>看完一个，自己再叫下一个</b>。人再多也只是在候诊区排队，不会把哪个医生压垮。<br>这里：病人 = 任务实例，导诊台 = JobManager，医生 = Worker，取号规则 = DispatchRule，候诊区 = Queue，一排座位 = Slot。'),
          metrics([
            { v: '300', u: '并发', l: '1.0 单机的崩溃线', n: '实测：单机并发超过 300 就严重堆积', tone: 'bad' },
            { v: '64 × 8', l: '2.0 调度队列的切法', n: '64 个 Slot，每个 Slot 固定 8 个并发', tone: 'blue' },
            { v: '11', u: '个', l: '测试面，每个面都有断言', n: '团队口径', tone: 'violet' },
            { v: '2', u: '例', l: '上线后巡检拦截的 P1', n: '我提的；靠 7 条拨测流水线持续巡检', tone: 'orange' },
          ]),
          callout('info', '先说清楚分工', '这是团队一起做的 P0 架构升级。<b>我负责的是存量任务行为回归和部分压测场景</b>，上线后巡检拦截的 2 例 P1 是我提的。下面讲整套设计和保障时，哪些是我做的会标出来。')),

        section('先认识一下：调度主链路上的四个组件', { hint: '点任意一个方块' },
          h('p', { html: '在平台上配一个「每天 8 点跑」的任务，到它真正跑起来，中间要经过四个组件，外加三个中间件帮忙记账。这次改造动的是第三个。' }),
          chainMap(scope)),

        section('核心动画：1.0 怎么被压垮，2.0 怎么自己来拿', { hint: '前 3 步是 1.0，后 5 步是 2.0' },
          h('p', { html: '「推」和「拉」只差一个字，区别在<b>谁说了算</b>：推是上游决定「给你」，拉是干活的机器决定「我要」。先看 1.0 在洪峰下出什么事，再看 2.0 同样的洪峰怎么过。' }),
          mainAnimation(scope)),

        section('动手试试：同样的流量，推和拉差在哪', { hint: '拖滑块，或点「来一波洪峰」' },
          h('p', { html: '左右两边吃的是<b>同一股流量</b>、用的是<b>同样多的机器</b>。先把到达速率拖大，看谁先红；再把机器数拖大，看加机器对谁有用。' }),
          pushPullSim(scope)),

        section('拉模式的新麻烦：自己来拿，就可能撞车',
          h('p', { html: '推模式是「我指定你干」，一个任务只会交到一个人手上。拉模式是「谁有空谁来拿」，天然会出现几个 Worker 同时伸手的情况。所以 2.0 配了三道防线，每道防一种事故。下面三节，每一道都可以亲手试。' }),
          cards([
            { icon: '🔢', title: '① 防超卖', html: '<b>事故：</b>一个 Slot 说好最多 8 个并发，几个 Worker 同时来拿，结果跑了 10 个，下游被打爆。<br><b>防线：</b>Redis 的 INCR / DECR 原子计数。', tone: 'blue' },
            { icon: '🔁', title: '② 防重复执行', html: '<b>事故：</b>重新分配或网络抖动的一瞬间，两个 Worker 拉到同一个任务，各提交一次，数据被写了两遍。<br><b>防线：</b>数据库带条件的 UPDATE（CAS）。', tone: 'violet' },
            { icon: '👑', title: '③ 防脑裂', html: '<b>事故：</b>网络一断，冒出两个 Master，各自给 Worker 分 Slot，分配互相打架。<br><b>防线：</b>Master 的 generation 代次。', tone: 'orange' },
          ])),

        section('动手试试 ①：8 个位置，怎么保证不坐进第 9 个人', { hint: '先用写法 A 抢一次，再换 B' },
          h('p', { html: '每个 Slot 在 Redis 里有一个计数器，记着「现在有几个任务在跑」。Worker 拉任务之前先来占位。难点是：<b>三个 Worker 同时看到「还剩 1 个位置」怎么办？</b>' }),
          slotSim(scope)),

        section('动手试试 ②：两个 Worker 同时抢到同一个任务', { hint: '点「同时抢」，两种写法各试一次' },
          h('p', { html: '并发计数只管「数量不超」，管不了「同一个任务被拿两次」。所以在真正提交给引擎之前还有一道关：去数据库把这条实例的状态从 <code>INIT</code> 改成 <code>RUNNING</code>，<b>改成功的那个才有资格执行</b>。' }),
          casSim(scope)),

        section('动手试试 ③：制造一次脑裂', { hint: '点「断网」，两种设定各试一次' },
          h('p', { html: 'Master 是负责「哪些 Slot 归哪个 Worker」的节点，同一时刻只该有一个。<b>脑裂</b>指的是：网络断开后，旧 Master 以为自己还在任，其它节点已经选出了新 Master，于是出现两个「老大」。图里的代次 7、8 是示意。' }),
          genSim(scope)),

        section('作为 QA，这次是怎么保障的', { hint: '事前 · 事中 · 事后' },
          tabs(scope, [
            {
              label: '事前 ① 对齐', render(el) {
                el.append(
                  h('p', { html: '这种级别的架构升级，测试只看功能面一定会漏。评审阶段先和研发把整条链路和三个中间件的职责对齐，再把 2.0 的每个机制落成<b>「能被验证的点」</b>。' }),
                  cards([
                    { icon: '🔎', title: '源码级走查', html: '读拉取循环的实现，确认三件事：<b>先占 Slot 并发、再改任务状态</b>的顺序；CAS 的条件确实是 <code>status=\'init\'</code>；DECR 的释放路径覆盖<b>正常终态、异常退出、超时回收</b>三条。', tone: 'blue' },
                    { icon: '🤖', title: '用 AI 扫代码出影响面', html: '深层改造不让 AI 一步直出用例。先让它结合技术方案和代码图谱输出<b>状态机流转图 + 中间件变更影响面</b>：谁读 job 表、谁写 Slot 计数、哪些调用方依赖老的状态语义。人工复核后再生成用例。', tone: 'violet' },
                    { icon: '📋', title: '边界场景清单', html: 'Slot 没绑到 Worker、心跳超时、配额泄漏、Rebalance 中途 Master 重启、未定义任务类型的兜底、部署期并发上限、老链路账号兼容。这份清单是后面用例和演练的输入。', tone: 'orange' },
                  ]),
                  h('div', { class: 'jm-xscroll nw jm-kv' }, table(['要对齐的参数', '取值', '它管什么'], [
                    ['Worker 心跳', '每 <b>5 秒</b>一次', '告诉 Master「我还活着」'],
                    ['心跳失效', '<b>600 秒</b>没有心跳', '判定这台 Worker 失效，把它的任务迁走'],
                    ['正式 Rebalance', 'Worker 列表稳定 <b>5 分钟</b>后', '避免发布时机器进进出出，分配来回抖'],
                    ['部署模式', '只走 Slot0，单机上限 <b>50</b>，<b>10 分钟</b>后自动退出', '发布期间先保守运行'],
                    ['恢复目标', '重新选主 <b>2 秒</b>内，绑定关系 <b>2 秒</b>内刷新', '开工前和研发、SRE 谈定，免得上线前才争「多慢算异常」'],
                  ])));
              },
            },
            {
              label: '事前 ② 11 个测试面', render(el) {
                el.append(
                  h('p', { html: '每个面都写清<b>怎么测</b>和<b>怎么算过</b>。标蓝的两行是我负责的存量回归。' }),
                  facesTable());
              },
            },
            {
              label: '存量回归（我负责）', render(el, sc) {
                el.append(h('p', { html: '架构换了，但客户的任务不该感觉到任何变化。存量回归只回答一个问题：<b>同一个任务，在老链路和新链路上各跑一遍，行为是不是一模一样。</b>' }));
                dualRun(el, sc);
                el.append(
                  h('ul', { style: { marginTop: '10px' } },
                    h('li', { html: '<b>跑什么：</b>SQL、Python、Shell、Notebook 的线上典型任务，覆盖 6 个引擎：EMR StarRocks、EMR Doris、EMR Serverless Spark、EMR Olap StarRocks、ByteHouse CE、ByteHouse CDW。' }),
                    h('li', { html: '<b>比什么：</b>进了哪个队列（路由）、状态怎么一步步变（状态流转）、跑出来的结果、花了多久（耗时），逐项对比。' }),
                    h('li', { html: '<b>临时查询和调试</b>另外覆盖三条链路：提交后取详情 / 日志 / 结果 / Tracking URL；从平台侧终止；从引擎侧终止。' }),
                    h('li', { html: '<b>历史 badcase 逐条复测：</b>以前真出过的事故列成清单，比如状态卡死在「运行中」、批量 kill 16 个作业打满线程池，每条都要确认新架构下不再复现。' })),
                  callout('idea', '为什么存量回归的比重这么大', '平台是卖给外部企业的，按月发版，每次升级都要兼容客户已经在跑的任务。新功能出错客户会抱怨，老任务行为变了客户会直接出数据事故。'));
              },
            },
            {
              label: '事中 · 灰度与回滚', render(el) {
                el.append(
                  cards([
                    { icon: '🎚️', title: '按租户灰度', html: '用开关 <code>job.gray.tenants</code> 控制哪些租户走 2.0。灰度期用两个测试账号对照：一个走拉模式，一个走推模式。<b>重点验的是走推模式的那个</b>：它的主链路必须完全符合 1.0 的逻辑，这样首次发布不会影响灰度名单外的客户。', tone: 'blue' },
                    { icon: '↩️', title: '回滚要配数据订正', html: '回滚靠改配置切回 1.0。但只改配置不够：还得修正 Worker 状态，把任务单的状态改回 <code>init</code> 重跑。这一套写成了<b>回滚 SOP</b>。', tone: 'orange' },
                    { icon: '🛰️', title: '上线后持续巡检', html: '靠 <b>7 条拨测流水线</b>不停地跑核心链路，比客户更早发现问题。这次上线后拦截了 2 例 P1。', tone: 'aqua' },
                  ]));
              },
            },
            {
              label: '事后 · 结果与沉淀', render(el) {
                el.append(
                  h('p', { html: '<b>结果：</b>2.0 按期交付上线，任务调度 SLA 稳定，客户侧无感知切换。' }),
                  h('p', { html: '<b>上线后巡检拦截的 2 例 P1（我提的）：</b>' }),
                  h('ul', null,
                    h('li', { html: '华南发版后，特定场景下获取任务上下游关系的接口报错。' }),
                    h('li', { html: 'Flink 底层集群资源不足，导致 Pod 创建失败、调度任务超时。' })),
                  h('p', { html: '<b>沉淀：</b>回滚 SOP；历史 badcase 固化成每次技改的必测清单。当时没补完的缺口和下一步，放在下一页讲。' }));
              },
            },
          ]),
          callout('info', '故障注入、压测和 RTO 验收在下一页', '任务风暴、杀节点、Redis 不可用这些「主动把系统搞坏」的部分，以及恢复时间怎么量，单独放在 <a href="#/drill">故障演练与压测</a> 里。')),

        section('踩过的坑，和两个常被追问的「为什么」',
          h('p', { html: '<b>团队在测试阶段挖出的 5 个典型缺陷</b>（同事提的，都已确认关闭）。它们集中在这次新引入的变量上：路由规则、Slot 并发、状态展示。' }),
          h('div', { class: 'jm-xscroll' }, table(['现象', '用人话说', '属于哪类问题'], [
            ['数据质量强规则任务被路由到错的队列，而且那个队列的 Slot 是空的', '任务进了一个没人来拉的地方', '路由'],
            ['Notebook 任务被路由到了默认任务类型队列', '该走专门队列的任务，掉进了兜底队列', '路由'],
            ['多个数据质量弱规则并发执行时，并发卡在 14，没到预期上限 16', '说好 16 个名额，实际只用得上 14 个', '并发计数'],
            ['资源不足时，临时查询显示「排队中」，调试任务却显示「运行中」', '同一种处境，两种任务的说法不一样', '状态展示'],
            ['新版 IDE 任务类型没有正确传递优先级字段', '上游少传一个字段，下游的优先级就不生效', '上下游契约'],
          ])),
          h('div', { class: 'grid c2', style: { marginTop: '14px' } },
            h('div', { class: 'card' }, h('h4', null, '拉模式这么好，有没有代价？'),
              h('p', { class: 'small', html: '有。推模式由调度方掌握全局、理论延迟极低；拉模式多了三样成本：' }),
              h('ul', { class: 'small' },
                h('li', { html: '<b>秒级延迟：</b>Worker 每 1 秒才来拉一次。' }),
                h('li', { html: '<b>空转：</b>队列是空的也要来问，靠退避间隔控制。' }),
                h('li', { html: '<b>数据库压力：</b>每台 Worker 每秒查一次任务大表。所以性能验证的重点从接口 QPS 变成了 SQL 和索引。' })),
              h('p', { class: 'small', html: '换来的是天然背压、扩缩容平滑、不同任务类型容易隔离。对一个任务量大、要长期稳定的调度系统，这笔账划算。' })),
            h('div', { class: 'card' }, h('h4', null, '如果某个 Slot 恰好没有 Worker 认领，任务会不会永远没人拉？'),
              h('p', { class: 'small', html: '不会，有三层兜底：' }),
              h('ul', { class: 'small' },
                h('li', { html: 'Master 发现 Worker 上下线或心跳超时（600 秒）就触发 Rebalance，设计要求 <b>Slot 绑定关系 2 秒内刷新</b>。' }),
                h('li', { html: 'Master 自己宕机，重新选主的目标也在 <b>2 秒内</b>。' }),
                h('li', { html: '最外层还有排队超时告警和巡检探针。' })),
              h('p', { class: 'small', html: '「Slot 没绑到 Worker」本身就在事前的边界场景清单里。上面第一个缺陷（任务进了 Slot 为空的队列）是它的近亲。' })))),

        section('改完之后，差别有多大',
          beforeAfter({
            beforeTag: '1.0 推', afterTag: '2.0 拉',
            before: { title: '谁接到谁执行', html: '<ul><li>实测<b>单机并发超过 300 就严重堆积</b></li><li>扩容解决不了负载不均</li><li>重启有重复提交的风险</li></ul>' },
            after: { title: '排队，按余量来拿', html: '<ul><li>单机配额 200、一次提交 300：<b>200 在跑、100 排队</b>，不报错不丢</li><li>扩容 1 台，排队的 100 个被新机器平滑接走；3 台、单机配额 100、提交 200，每台 <b>60–70 个</b></li><li>重复执行由数据库 CAS 兜住，用三处交叉核对来验</li></ul>' },
          }),
          h('p', { class: 'small muted', style: { marginTop: '8px' } }, '右边的数字来自测试环境把配额等比缩小后的验证，不是线上容量。')),

        section('考考你',
          quiz({ q: '1.0 推模式下，机器 2 被压垮了。为什么加机器救不了它？', opts: [
            { t: '因为新机器的配置不够高', why: '和配置无关。就算新机器再强，已经推到机器 2 手上的活也不会自己跑过去。' },
            { t: '因为推的一方不看每台机器的实时负载，新机器分不走热点', ok: true, why: '推模式下「给谁」由上游决定。它不知道谁忙谁闲，加再多机器，负载不均还在。拉模式让机器自己按余量来拿，才从根上解决。' },
            { t: '因为计算引擎的容量满了', why: '如果是引擎满了，所有机器都会慢。实际现象是一台堆积、其它机器闲着。' },
          ] }),
          quiz({ q: '一个 Slot 上限 8。Worker 执行 INCR 后拿到的返回值是 9，接下来该怎么做？', opts: [
            { t: '既然已经加上去了，就照常拉任务执行', why: '这就是超卖：第 9 个任务挤进了只有 8 个位置的 Slot。' },
            { t: '立刻 DECR 把数退回去，这一轮不拿，任务留给延迟队列稍后重投', ok: true, why: '返回值超过上限说明位置已满。退回计数、放弃本轮；任务不报错不丢，延迟从 5 秒起步、每次加 1 秒、最长 30 秒后重投。' },
            { t: '报错，把任务标记为失败', why: '位置满了只是暂时的，不是任务本身有问题。直接失败会让客户的任务无故挂掉。' },
          ] }),
          quiz({ q: '两个 Worker 同时对同一个实例执行带条件的 UPDATE（WHERE status = \'INIT\'）。怎么判断谁有资格提交给引擎？', opts: [
            { t: '看谁的请求先发出去', why: '发出去的先后不等于数据库处理的先后，Worker 自己也无法知道对方什么时候发的。' },
            { t: '看 Affected Rows：等于 1 的那个提交，等于 0 的归还并发后退出', ok: true, why: '数据库保证这一行只会被改一次。改到的那个 Worker 拿到执行权；另一个来的时候 status 已经不是 INIT，一行都改不到。' },
            { t: '两个都提交，让引擎自己去重', why: '引擎不认识平台的实例 ID，会当成两个独立任务各跑一遍，写入型 SQL 的数据就翻倍了。' },
          ] })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「JobManager 是调度链路里把任务实例分发给 Worker 的组件。1.0 推模式<b>单机并发过 300 就严重堆积</b>，2.0 改成拉模式：任务按类型进队列，队列分 64 个 Slot、每个 8 并发，Worker 每秒按余量来拉。这是团队项目，我负责<b>存量任务行为回归和部分压测</b>，按期上线、客户无感，上线后巡检拦了 <b>2 例 P1</b>。」'),
          callout('pit', '别踩的坑', '角色边界要说准。说成「我主导了整个改造」，追问两句就接不住；说成「只是参与执行」，又把自己做的回归和压测说没了。按「团队项目 + 我负责哪两块 + 我提的 2 例 P1」讲，再主动讲三道防线各防什么，比讲五分钟链路管用。')));
    },
  });
})();
