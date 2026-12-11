/* Redis 跨区迁移 —— 样板模块：其它模块照这个结构写 */
(function () {
  'use strict';
  const { h, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, code, legend, table, stage, bars, diagram, player } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }

  /* ============ 02 Redis 在消息中心干的三件事 ============ */
  function dutyQueue(el, sc) {
    const d = diagram({ w: 860, h: 190, maxWidth: 860 });
    d.node('p', { x: 95, y: 95, w: 150, h: 60, label: '消息中心', sub: '有告警要发', icon: '📨', tone: 'blue' });
    d.node('q', { x: 345, y: 95, w: 190, h: 60, label: 'Redis List', sub: '消息队列', icon: '📥', tone: 'aqua' });
    d.node('c', { x: 585, y: 95, w: 140, h: 60, label: '消费线程', sub: '一条一条取', icon: '⚙️', tone: 'violet' });
    d.node('ch', { x: 780, y: 95, w: 120, h: 60, label: 'IM / Webhook', sub: '真正发出去', tone: 'orange' });
    d.edge('e1', 'p', 'q', { label: '入队' });
    d.edge('e2', 'q', 'c', { label: '取出' });
    d.edge('e3', 'c', 'ch', { label: '调渠道' });
    d.note('n', { x: 95, y: 165, text: '放进队列就返回，不用等渠道', tone: 'blue', temp: false });
    el.append(d.svg, h('p', { class: 'small muted', style: { marginTop: '8px' }, html: '<b>为什么要队列：</b>渠道接口可能慢、可能失败。先把消息放进队列，消费线程在后面慢慢发，发消息的业务不会被拖住。这类消息叫「非聚合消息」，来一条发一条。' }));
    let n = 0;
    loop(sc, async () => {
      n += 1;
      const t = { tone: 'blue', label: String(n % 9 || 9), dur: 700 };
      await d.route(sc, ['e1', 'e2', 'e3'], t);
    }, 250);
  }
  function dutyDelay(el, sc) {
    const d = diagram({ w: 860, h: 240, maxWidth: 860 });
    d.node('a', { x: 85, y: 50, w: 130, h: 40, shape: 'pill', label: '告警 A → 小王', tone: 'blue' });
    d.node('b', { x: 85, y: 120, w: 130, h: 40, shape: 'pill', label: '告警 B → 小王', tone: 'blue' });
    d.node('c', { x: 85, y: 190, w: 130, h: 40, shape: 'pill', label: '告警 C → 小王', tone: 'blue' });
    d.node('z', { x: 370, y: 120, w: 200, h: 84, label: 'Redis ZSet', sub: '延迟队列\n按「几点该发」排序', icon: '⏳', tone: 'aqua' });
    d.node('t', { x: 610, y: 120, w: 130, h: 60, label: '聚合任务', sub: '到点才取', icon: '🧮', tone: 'violet' });
    d.node('m', { x: 785, y: 120, w: 120, h: 60, label: '1 封邮件', sub: '里面 3 条', icon: '✉️', tone: 'orange' });
    d.edge('ea', 'a', 'z', { toOff: -24 });
    d.edge('eb', 'b', 'z');
    d.edge('ec', 'c', 'z', { toOff: 24 });
    d.edge('ez', 'z', 't', { label: '5 秒后' });
    d.edge('et', 't', 'm');
    el.append(d.svg, h('p', { class: 'small muted', style: { marginTop: '8px' }, html: '<b>为什么要延迟队列：</b>同一个人 5 秒内收到 3 条告警，如果发 3 封邮件 / 打 3 个电话就是骚扰。所以先放进延迟队列等一等，到点把同一收件人的消息<b>聚合成 1 封</b>再发。这类还没到点的消息，就是迁移时最容易丢的「在途消息」。' }));
    loop(sc, async () => {
      d.set(['m', 'z', 't'], '');
      d.badge('z', '');
      d.rm('cd');
      for (const [e, k] of [['ea', 1], ['eb', 2], ['ec', 3]]) {
        await d.send(sc, e, { tone: 'blue', dur: 520 });
        d.badge('z', '已收 ' + k, 'aqua');
      }
      d.set('z', 'hot');
      for (let s = 5; s >= 1; s--) {
        d.text('cd', { x: 370, y: 190, text: '聚合窗口还剩 ' + s + ' 秒…', anchor: 'middle', temp: true });
        await sc.sleep(330);
      }
      d.rm('cd');
      d.set('z', 'active');
      await d.send(sc, 'ez', { tone: 'orange', label: '3合1', dur: 700 });
      d.badge('z', '');
      d.set('t', 'active');
      await d.send(sc, 'et', { tone: 'orange', label: '3合1', dur: 600 });
      d.set('m', 'good');
      await sc.sleep(1300);
    }, 300);
  }
  function dutyLock(el, sc) {
    const d = diagram({ w: 860, h: 230, maxWidth: 860 });
    d.node('i1', { x: 110, y: 60, w: 160, h: 56, label: '服务实例 1', sub: '定时任务到点了', icon: '🖥️', tone: 'blue' });
    d.node('i2', { x: 110, y: 165, w: 160, h: 56, label: '服务实例 2', sub: '定时任务到点了', icon: '🖥️', tone: 'blue' });
    d.node('lk', { x: 430, y: 112, w: 230, h: 72, label: 'Redis String', sub: '分布式锁\n谁先写进去谁拿到，带过期时间', icon: '🔒', tone: 'aqua' });
    d.node('job', { x: 745, y: 112, w: 150, h: 60, label: '聚合扫表', sub: '只该跑一次', icon: '🧹', tone: 'violet' });
    d.edge('l1', 'i1', 'lk', { toOff: -16, label: '抢锁' });
    d.edge('l2', 'i2', 'lk', { toOff: 16, label: '抢锁' });
    d.edge('lj', 'lk', 'job');
    el.append(d.svg, h('p', { class: 'small muted', style: { marginTop: '8px' }, html: '<b>为什么要锁：</b>服务部署了多台机器，定时任务到点时每台都想跑。用 Redis 做一把「全局只有一把」的锁，只有抢到的那台执行。锁带过期时间（TTL），就算抢到锁的机器被 <code>kill -9</code>，锁到期也会自己释放，不会永远卡死。' }));
    let turn = 0;
    loop(sc, async () => {
      d.reset();
      turn += 1;
      const win = turn % 2 ? 'i1' : 'i2', lose = turn % 2 ? 'i2' : 'i1';
      const we = win === 'i1' ? 'l1' : 'l2', le = win === 'i1' ? 'l2' : 'l1';
      d.send(sc, le, { tone: 'gray', dur: 900 });
      await d.send(sc, we, { tone: 'aqua', dur: 620 });
      d.set(win, 'good'); d.set('lk', 'active'); d.set(we, 'good');
      d.note('w', { x: 110, y: win === 'i1' ? 112 : 112, text: (win === 'i1' ? '实例 1' : '实例 2') + ' 抢到锁 ✓　另一台本轮跳过', tone: 'good' });
      await sc.sleep(350);
      d.set(lose, 'off'); d.set(le, 'off');
      await d.send(sc, 'lj', { tone: 'aqua', dur: 650 });
      d.set('job', 'good');
      await sc.sleep(1500);
    }, 300);
  }

  /* ============ 03 核心动画：三档开关 ============ */
  function mainAnimation(scope) {
    const d = diagram({ w: 960, h: 470 });
    d.group('gOld', { x: 305, y: 30, w: 240, h: 180, label: '旧 Redis · 公共服务区', tone: 'gray' });
    d.group('gNew', { x: 305, y: 245, w: 240, h: 180, label: '新 Redis · 售卖区', tone: 'aqua' });
    d.node('svc', { x: 115, y: 215, w: 160, h: 70, label: '消息中心服务', sub: '写消息 · 带三档开关', icon: '📨', tone: 'blue' });
    d.node('okv', { x: 425, y: 95, w: 190, h: 46, label: 'KV / 分布式锁', sub: 'String', tone: 'violet' });
    d.node('oq', { x: 425, y: 162, w: 190, h: 46, label: '队列 / 延迟队列', sub: 'List · ZSet', tone: 'orange' });
    d.node('nkv', { x: 425, y: 310, w: 190, h: 46, label: 'KV / 分布式锁', sub: 'String', tone: 'violet' });
    d.node('nq', { x: 425, y: 377, w: 190, h: 46, label: '队列 / 延迟队列', sub: 'List · ZSet', tone: 'orange' });
    d.node('con', { x: 690, y: 215, w: 130, h: 64, label: '消费端', sub: '取消息去发', icon: '⚙️', tone: 'blue' });
    d.node('ch', { x: 870, y: 215, w: 140, h: 84, label: '五类渠道', sub: 'IM · 邮件 · 短信\n电话 · Webhook', tone: 'blue' });
    d.node('db', { x: 115, y: 395, w: 160, h: 60, shape: 'db', label: '业务消息表', sub: '先落库，再入队', tone: 'gray' });
    d.edge('w_okv', 'svc', 'okv', { fromOff: -24 });
    d.edge('w_oq', 'svc', 'oq', { fromOff: -8 });
    d.edge('w_nkv', 'svc', 'nkv', { fromOff: 8 });
    d.edge('w_nq', 'svc', 'nq', { fromOff: 24 });
    d.edge('r_oq', 'oq', 'con', { toOff: -14 });
    d.edge('r_nq', 'nq', 'con', { toOff: 14 });
    d.edge('out', 'con', 'ch');
    d.edge('sdb', 'svc', 'db', { dashed: true });

    const OLD = ['gOld', 'okv', 'oq', 'w_okv', 'w_oq', 'r_oq'];
    const NEW = ['gNew', 'nkv', 'nq', 'w_nkv', 'w_nq', 'r_nq'];
    const STEP_OF_MODE = { 1: 0, 2: 2, 3: 4 };
    let api = null;
    const modeSeg = seg({
      options: [{ value: 1, label: '档位 1 · 只用旧区' }, { value: 2, label: '档位 2 · 双写双读' }, { value: 3, label: '档位 3 · 只用新区' }],
      value: 1,
      onChange: (v) => { if (api) { api.pause(); api.go(STEP_OF_MODE[v]); } },
    });
    function base(mode) {
      d.reset();
      ['oq', 'nq', 'db', 'okv', 'nkv'].forEach((id) => d.badge(id, ''));
      modeSeg.set(mode);
    }
    const st = stage({
      bar: [h('b', null, '配置开关'), modeSeg, h('span', { class: 'grow' }),
        legend([{ tone: 'blue', label: '新消息', shape: 'dot' }, { tone: 'orange', label: '旧队列里的在途消息', shape: 'dot' }, { tone: 'violet', label: 'KV / 锁', shape: 'dot' }])],
      body: d.svg,
    });

    api = player(scope, {
      stage: st, autoMs: 6500,
      steps: [
        {
          short: '迁移前', title: '档位 1：所有读写都走旧 Redis',
          desc: '消息中心每发一条告警，先在<b>数据库</b>记一笔，再写进 <b>Redis 队列</b>，消费端取出来调渠道发出去。迁移前，新集群已经建好，但开关没开，一条流量都不走。',
          enter(ctx) {
            base(1);
            d.set(NEW, 'off');
            d.set(['w_okv', 'w_oq', 'r_oq', 'out'], 'active');
            d.note('n', { x: 425, y: 448, text: '新集群已就绪，但开关没开：没有流量', tone: 'gray' });
            loop(ctx.scope, async () => {
              d.send(ctx.scope, 'sdb', { tone: 'gray', dur: 600 });
              d.send(ctx.scope, 'w_okv', { tone: 'violet', dur: 700 });
              await d.route(ctx.scope, ['w_oq', 'r_oq', 'out'], { tone: 'blue', dur: 700 });
            }, 350);
          },
        },
        {
          short: '为什么要搬', title: '旧 Redis 在另一个区：合规红线 + 跨区抖动',
          desc: '旧 Redis 在「公共服务区」，而服务跑在「售卖区」，每次读写都要<b>跨区</b>。这既踩合规红线，网络一抖告警就延迟。所以要搬到售卖区。<b>最怕的是切换那一瞬间</b>：旧队列里还没发出去的消息，会不会丢？会不会发两遍？',
          enter(ctx) {
            base(1);
            d.set(NEW, 'off');
            d.set(['w_okv', 'w_oq', 'r_oq'], 'warn');
            d.set('gOld', 'active');
            d.badge('oq', '在途', 'orange');
            d.note('a', { x: 20, y: 85, anchor: 'start', tone: 'warn', text: '每次读写都跨区\n① 合规：售卖区不能跨区访问\n② 稳定性：跨区网络会抖' });
            d.note('b', { x: 770, y: 95, tone: 'bad', text: '告警一丢，客户就不知道\n线上任务挂了' });
            d.note('c', { x: 770, y: 360, tone: 'bad', text: '切换瞬间最危险的两种消息\n· 旧队列里没消费完的\n· 延迟队列里还没到点的聚合消息' });
            loop(ctx.scope, async () => { await d.route(ctx.scope, ['w_oq', 'r_oq', 'out'], { tone: 'orange', dur: 1100 }); }, 500);
          },
        },
        {
          short: '双写双读', title: '档位 2：KV 两边都写；队列只写新区、两边都读',
          desc: '关键设计是<b>按数据类型分策略</b>。普通 KV（限流、锁）：两边都写、两边都读，哪边都能查到。<b>队列不一样</b>：新消息只写新区，但消费端两边都读——这样新消息全部落在新区，旧队列里剩下的继续被取走，不会再变多。',
          enter(ctx) {
            base(2);
            d.set(['gOld', 'gNew'], 'active');
            d.set(['w_okv', 'w_nkv', 'w_nq', 'out'], 'active');
            d.set('w_oq', 'off');
            d.set(['r_oq', 'r_nq'], 'flow');
            d.badge('oq', '在途 6', 'orange');
            d.note('k', { x: 20, y: 80, anchor: 'start', tone: 'violet', text: 'KV / 锁\n两边都写、两边都读' });
            d.note('q', { x: 770, y: 365, tone: 'orange', text: '队列 / 延迟队列\n只写新区，两边都读\n旧队列不再进新消息' });
            d.note('x', { x: 242, y: 150, tone: 'gray', text: '不再写旧队列' });
            loop(ctx.scope, async () => {
              d.send(ctx.scope, 'w_okv', { tone: 'violet', dur: 700 });
              d.send(ctx.scope, 'w_nkv', { tone: 'violet', dur: 700 });
              d.route(ctx.scope, ['r_oq', 'out'], { tone: 'orange', dur: 800, delay: 300 });
              await d.route(ctx.scope, ['w_nq', 'r_nq', 'out'], { tone: 'blue', dur: 700 });
            }, 350);
          },
        },
        {
          short: '排空旧队列', title: '等旧队列排空：流量归零才能往下切',
          desc: '旧队列只出不进，里面的在途消息和延迟聚合消息被一条条取走。生产上从新区起量到<b>旧区流量归零，持续了二十多分钟</b>。这一步是硬闸门：没确认排空，不切下一档。',
          dur: 9000,
          enter(ctx) {
            base(2);
            d.set(['gOld', 'gNew'], 'active');
            d.set(['w_okv', 'w_nkv', 'w_nq', 'out'], 'active');
            d.set('w_oq', 'off');
            d.set(['r_oq', 'r_nq'], 'flow');
            let n = 6;
            d.badge('oq', '在途 ' + n, 'orange');
            loop(ctx.scope, async () => { await d.route(ctx.scope, ['w_nq', 'r_nq', 'out'], { tone: 'blue', dur: 800 }); }, 500);
            (async () => {
              while (n > 0) {
                await d.route(ctx.scope, ['r_oq', 'out'], { tone: 'orange', dur: 480 });
                n -= 1;
                d.badge('oq', n ? '在途 ' + n : '已排空', n ? 'orange' : 'good');
              }
              d.set('oq', 'good');
              d.set('r_oq', 'off');
              d.note('g', { x: 770, y: 95, tone: 'good', text: '旧区流量归零 ✓\n确认排空，才允许切档位 3' });
            })();
          },
        },
        {
          short: '只用新区', title: '档位 3：全部切到售卖区',
          desc: '开关切到第三档，所有读写只走新 Redis。旧集群这时已经没有流量，但<b>先不删</b>，留着以备回滚（回滚路径：开关切回 + 重新打镜像部署）。',
          enter(ctx) {
            base(3);
            d.set(OLD, 'off');
            d.set('gNew', 'active');
            d.set(['w_nkv', 'w_nq', 'r_nq', 'out'], 'active');
            d.note('o', { x: 425, y: 20, tone: 'gray', text: '没有流量了，先留着以备回滚' });
            loop(ctx.scope, async () => {
              d.send(ctx.scope, 'sdb', { tone: 'gray', dur: 600 });
              d.send(ctx.scope, 'w_nkv', { tone: 'violet', dur: 700 });
              await d.route(ctx.scope, ['w_nq', 'r_nq', 'out'], { tone: 'blue', dur: 700 });
            }, 350);
          },
        },
        {
          short: '事后对账', title: '最后一层网：查数据库里「卡住没发」的消息',
          desc: '每条消息入队前都在数据库记了状态。切完后跑一条 SQL：找出<b>切换窗口附近创建、早该发完、状态却还停在「初始化 / 聚合中」</b>的记录。演练时查出 0 条，<b>生产切换后查出 5 条</b>，核对确实没发出，走运维重发接口补发，最终零丢失。',
          dur: 9500,
          async enter(ctx) {
            base(3);
            d.set(OLD, 'off');
            d.set(['w_nq', 'r_nq', 'out'], 'active');
            d.set(['db', 'sdb'], 'active');
            d.note('s', { x: 770, y: 370, tone: 'blue', text: '对账 SQL 找的是：\n创建时间在切换窗口附近\n+ 超过最大发送 / 聚合时长\n+ 状态仍是 INIT / AGGREGATING' });
            await ctx.sleep(1400);
            d.set('db', 'bad');
            d.badge('db', '卡住 5 条', 'bad');
            d.note('r', { x: 770, y: 95, tone: 'bad', text: '1/27 演练：0 条\n1/29 生产：筛出 5 条漏发' });
            await ctx.sleep(1600);
            let left = 5;
            for (let i = 0; i < 5; i++) {
              d.route(ctx.scope, ['w_nq', 'r_nq', 'out'], { tone: 'red', label: '补', dur: 620, delay: i * 330 }).then(() => {
                left -= 1;
                d.badge('db', left ? '卡住 ' + left + ' 条' : '全部 SUCCESS', left ? 'bad' : 'good');
                if (!left) { d.set('db', 'good'); d.note('r', { x: 770, y: 95, tone: 'good', text: '5 条全部重发成功\n最终：零丢失、零 P0 / P1' }); }
              });
            }
          },
        },
        {
          short: '下线旧集群', title: '观察一个周末，稳定后下线旧 Redis',
          desc: '不是切完就完事：观察过一个周末、各项指标稳定，才提单下线旧集群。同时把这次的验证清单沉淀成「中间件迁移验证模板」，下次迁移直接复用。',
          async enter(ctx) {
            base(3);
            d.set(OLD, 'off');
            d.set('gNew', 'active');
            d.set(['w_nkv', 'w_nq', 'r_nq', 'out'], 'active');
            loop(ctx.scope, async () => { await d.route(ctx.scope, ['w_nq', 'r_nq', 'out'], { tone: 'blue', dur: 700 }); }, 400);
            await ctx.sleep(1500);
            d.set(OLD, 'hidden');
            d.note('o', { x: 425, y: 120, tone: 'good', text: '旧 Redis 已下线\n四阶段：双写 → 灰度 → 全量 → 下线' });
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 04 动手试试：队列为什么不能双写 ============ */
  function queueSim(scope) {
    const N = 5;
    const d = diagram({ w: 860, h: 250, maxWidth: 900 });
    d.node('p', { x: 95, y: 125, w: 150, h: 60, label: '消息中心', sub: '发 ' + N + ' 条新告警', icon: '📨', tone: 'blue' });
    d.node('oq', { x: 345, y: 62, w: 180, h: 52, label: '旧队列', sub: '公共服务区', tone: 'gray' });
    d.node('nq', { x: 345, y: 188, w: 180, h: 52, label: '新队列', sub: '售卖区', tone: 'aqua' });
    d.node('c', { x: 590, y: 125, w: 130, h: 60, label: '消费端', icon: '⚙️', tone: 'violet' });
    d.node('ph', { x: 780, y: 125, w: 120, h: 60, label: '客户手机', icon: '📱', tone: 'orange' });
    d.edge('po', 'p', 'oq', { fromOff: -12 });
    d.edge('pn', 'p', 'nq', { fromOff: 12 });
    d.edge('oc', 'oq', 'c', { toOff: -12 });
    d.edge('nc', 'nq', 'c', { toOff: 12 });
    d.edge('cp', 'c', 'ph');

    const inbox = h('div', { class: 'rd-inbox' });
    const sum = h('div', { class: 'rd-sum' });
    const verdict = h('div', { class: 'rd-verdict' }, '选一种策略，点「发送」看客户手机上会收到什么。');
    const PLANS = {
      A: { label: 'A · 队列也双写、双读', tip: '两边都写，消费端两边都读' },
      B: { label: 'B · 双写，先只读旧，再切到读新', tip: '两边都写，先读旧队列，之后切到读新队列' },
      C: { label: 'C · 只写新、两边都读（实际方案）', tip: '新消息只进新队列；旧队列里原有 3 条在途消息' },
    };
    let kind = 'A', run = null;
    function show(expect, got, dup, done) {
      const uniq = got - dup, lost = Math.max(0, expect - uniq);
      sum.textContent = '';
      sum.append(
        h('span', null, '应收 ', h('b', null, String(expect))),
        h('span', null, '实收 ', h('b', null, String(got))),
        h('span', { class: dup ? 'bad' : '' }, '重复 ', h('b', null, String(dup))),
        h('span', { class: done && lost ? 'bad' : '' }, '丢失 ', h('b', null, done ? String(lost) : '—')));
    }
    function reset() {
      if (run) run.dispose();
      run = scope.child();
      d.reset();
      ['oq', 'nq'].forEach((id) => d.badge(id, ''));
      inbox.textContent = '';
      verdict.className = 'rd-verdict';
      show(kind === 'C' ? N + 3 : N, 0, 0);
      if (kind === 'C') { d.set('po', 'off'); d.badge('oq', '在途 3', 'orange'); }
      verdict.textContent = PLANS[kind].tip + '。点「发送」开始。';
    }
    async function go() {
      reset();
      const sc = run, seen = {};
      let got = 0, dup = 0;
      const expect = kind === 'C' ? N + 3 : N;
      const recv = (name, old) => {
        const isDup = !!seen[name];
        seen[name] = 1; got += 1; if (isDup) dup += 1;
        inbox.appendChild(h('span', { class: 'rd-msg pop' + (isDup ? ' dup' : '') + (old ? ' old' : '') }, (isDup ? '重复 ' : '') + '告警 ' + name));
        show(expect, got, dup);
      };
      const jobs = [];
      if (kind === 'A') {
        for (let i = 1; i <= N; i++) jobs.push((async () => {
          await sc.sleep((i - 1) * 520);
          const t = { tone: 'blue', label: String(i), dur: 560 };
          d.send(sc, 'po', t); await d.send(sc, 'pn', t);
          d.send(sc, 'oc', t); await d.send(sc, 'nc', t);
          await d.send(sc, 'cp', t); recv(String(i));
          await d.send(sc, 'cp', { tone: 'red', label: String(i), dur: 420 }); recv(String(i));
        })());
        await Promise.all(jobs);
        show(expect, got, dup, true);
        verdict.className = 'rd-verdict bad';
        verdict.innerHTML = '<b>每条告警都被发了两遍。</b>同一条消息在新旧队列里各有一份，消费端两边都读，客户就收到双倍的电话和短信。';
      } else if (kind === 'B') {
        let backlog = 0;
        for (let i = 1; i <= N; i++) jobs.push((async () => {
          await sc.sleep((i - 1) * 480);
          const t = { tone: 'blue', label: String(i), dur: 560 };
          d.send(sc, 'pn', t).then(() => { backlog += 1; d.badge('nq', '攒了 ' + backlog, 'bad'); });
          await d.send(sc, 'po', t);
          await d.send(sc, 'oc', t);
          await d.send(sc, 'cp', t); recv(String(i));
        })());
        d.set('nc', 'off');
        await Promise.all(jobs);
        await sc.sleep(700);
        d.note('sw', { x: 590, y: 215, tone: 'warn', text: '切换：改成读新队列' });
        d.set('nc', 'active'); d.set('oc', 'off');
        await sc.sleep(900);
        const again = [];
        for (let i = 1; i <= N; i++) again.push((async () => {
          await sc.sleep((i - 1) * 260);
          const t = { tone: 'red', label: String(i), dur: 480 };
          await d.send(sc, 'nc', t);
          backlog -= 1; d.badge('nq', backlog ? '攒了 ' + backlog : '', 'bad');
          await d.send(sc, 'cp', t); recv(String(i));
        })());
        await Promise.all(again);
        show(expect, got, dup, true);
        verdict.className = 'rd-verdict bad';
        verdict.innerHTML = '<b>切换瞬间爆发一波重复告警。</b>读旧的时候没事，但新队列里悄悄攒了一份一模一样的历史消息，一切到读新，全部再发一遍。';
      } else {
        ['a', 'b', 'c'].forEach((name, k) => jobs.push((async () => {
          await sc.sleep(300 + k * 900);
          const t = { tone: 'orange', label: '旧' + name, dur: 600 };
          await d.send(sc, 'oc', t);
          d.badge('oq', k < 2 ? '在途 ' + (2 - k) : '已排空', k < 2 ? 'orange' : 'good');
          await d.send(sc, 'cp', t); recv('旧' + name, true);
        })()));
        for (let i = 1; i <= N; i++) jobs.push((async () => {
          await sc.sleep((i - 1) * 520);
          const t = { tone: 'blue', label: String(i), dur: 560 };
          await d.send(sc, 'pn', t);
          await d.send(sc, 'nc', t);
          await d.send(sc, 'cp', t); recv(String(i));
        })());
        await Promise.all(jobs);
        d.set('oq', 'good');
        show(expect, got, dup, true);
        verdict.className = 'rd-verdict good';
        verdict.innerHTML = '<b>不重、不漏。</b>切换前已经在旧队列里的 3 条由旧读端排空；切换后的 5 条新消息只进新队列。每条消息只存在于一个地方，所以只会被发一次。';
      }
    }
    const pick = seg({ options: Object.keys(PLANS).map((k) => ({ value: k, label: PLANS[k].label })), value: 'A', onChange: (v) => { kind = v; reset(); } });
    const st = stage({
      bar: [pick, h('span', { class: 'grow' }), btn('▶ 发送', { kind: 'primary', sm: true, onClick: go })],
      body: h('div', null, d.svg, h('div', { class: 'rd-phone' }, h('div', { class: 'rd-phone-h' }, '📱 客户手机收到的告警'), inbox, sum)),
      foot: verdict,
    });
    reset();
    return st.el;
  }

  /* ============ 06 动手试试：回滚闸门 ============ */
  function gateSim() {
    const v = { succ: 0.5, p99: 5, cpu: 45, backlog: 0, p1: 0 };
    const light = h('div', { class: 'rd-light' });
    const why = h('ul', { class: 'rd-why' });
    function upd() {
      const act = [], back = [];
      if (v.succ > 3) act.push('业务层：发送成功率下降 ' + v.succ + '%，超过 3%');
      if (v.p99 > 20) act.push('业务层：P99 时延上涨 ' + v.p99 + '%，超过 20%');
      if (v.cpu > 80) act.push('Redis 层：CPU / 内存 ' + v.cpu + '%，超过 80%');
      if (v.backlog > 5) act.push('队列层：积压持续增长 ' + v.backlog + ' 分钟，超过 5 分钟');
      if (v.p1 >= 15) back.push('P1 告警 ' + v.p1 + ' 分钟未解，达到 15 分钟');
      if (v.succ > 5) back.push('核心指标负向波动 ' + v.succ + '%，超过 5%');
      const lv = back.length ? 'bad' : act.length ? 'warn' : 'good';
      light.className = 'rd-light tone-' + lv;
      light.textContent = '';
      light.append(
        h('div', { class: 'rd-light-dot' }),
        h('div', null,
          h('b', null, lv === 'bad' ? '回滚：5 分钟内做决策' : lv === 'warn' ? '立即介入：暂停切档，先查原因' : '一切正常：可以继续切下一档'),
          h('div', { class: 'small muted' }, lv === 'bad' ? '回滚路径：开关切回公共服务区 + 重新打镜像部署' : lv === 'warn' ? '介入不等于回滚：先定位，15 分钟内解不了再回滚' : '每切一档还要主动发消息验证：发得出、不重复、能聚合')));
      why.textContent = '';
      back.concat(act).forEach((t, i) => why.appendChild(h('li', { class: i < back.length ? 'bad' : 'warn' }, t)));
      if (!back.length && !act.length) why.appendChild(h('li', { class: 'muted' }, '没有任何阈值被触发。拖动左边的滑块，模拟线上指标变差。'));
    }
    const mk = (key, label, min, max, step, unit) => slider({ label, min, max, step, value: v[key], fmt: (x) => x + unit, onInput: (x) => { v[key] = x; upd(); } });
    const el = h('div', { class: 'grid c2 rd-gate' },
      h('div', { class: 'card col' },
        h('h4', null, '线上指标（拖动试试）'),
        mk('succ', '发送成功率下降', 0, 10, 0.5, '%'),
        mk('p99', 'P99 时延上涨', 0, 60, 5, '%'),
        mk('cpu', 'Redis CPU / 内存', 30, 100, 5, '%'),
        mk('backlog', '积压持续增长', 0, 15, 1, ' 分钟'),
        mk('p1', 'P1 告警未解', 0, 30, 1, ' 分钟')),
      h('div', { class: 'card col' }, h('h4', null, '闸门判定'), light, why));
    upd();
    return el;
  }

  /* ============ 07 动手试试：状态机对账 ============ */
  function reconSim(scope) {
    const CH = ['IM', '邮件', '短信', '电话', 'Webhook'];
    const rows = [];
    const stuckAt = { 2: 'AGGREGATING', 5: 'INIT', 7: 'AGGREGATING', 9: 'AGGREGATING', 11: 'INIT' };
    for (let i = 0; i < 12; i++) rows.push({ id: 'M-' + (4101 + i), ch: CH[i % 5], t: '10:' + String(12 + i * 2).padStart(2, '0'), st: stuckAt[i] || 'SUCCESS', stuck: !!stuckAt[i] });
    const body = h('tbody');
    const tbl = h('table', { class: 'tbl rd-tbl' }, h('thead', null, h('tr', null, ['消息 ID', '渠道', '创建时间', '状态', '核对结果'].map((c) => h('th', null, c)))), body);
    const msg = h('div', { class: 'rd-verdict' });
    let run = null, phase = 0;
    const paint = () => {
      body.textContent = '';
      rows.forEach((r) => {
        r.stEl = h('span', { class: 'rd-st st-' + r.cur }, r.cur);
        r.noteEl = h('td', { class: 'small muted' }, r.note || '');
        r.tr = h('tr', { class: r.cls || '' }, h('td', { class: 'mono' }, r.id), h('td', null, r.ch), h('td', { class: 'mono' }, r.t), h('td', null, r.stEl), r.noteEl);
        body.appendChild(r.tr);
      });
    };
    const b1 = btn('① 跑漏发对账 SQL', { kind: 'primary', sm: true, onClick: () => step(1) });
    const b2 = btn('② 核对渠道发送记录', { sm: true, onClick: () => step(2) });
    const b3 = btn('③ 调运维重发接口', { sm: true, onClick: () => step(3) });
    const b0 = btn('↺ 重来', { sm: true, onClick: () => step(0) });
    function sync() { b1.disabled = phase !== 0; b2.disabled = phase !== 1; b3.disabled = phase !== 2; }
    async function step(n) {
      if (run) run.dispose();
      const sc = run = scope.child();
      if (n === 0) {
        rows.forEach((r) => { r.cur = r.st; r.cls = ''; r.note = ''; });
        phase = 0; paint(); sync();
        msg.className = 'rd-verdict';
        msg.textContent = '切换刚完成。表里有 12 条切换窗口附近的消息（演示数据），肉眼看不出谁有问题。点 ① 开始对账。';
      } else if (n === 1) {
        phase = 1; sync();
        for (const r of rows) {
          r.tr.classList.add('scan');
          await sc.sleep(110);
          r.tr.classList.remove('scan');
          r.cls = r.stuck ? 'hit' : 'pass';
          r.tr.className = r.cls;
        }
        msg.className = 'rd-verdict bad';
        msg.innerHTML = '<b>筛出 5 条。</b>它们早该发完了，状态却还停在 INIT / AGGREGATING。但先别急着重发——状态没更新不等于没发出去，要先核对。';
      } else if (n === 2) {
        phase = 2; sync();
        for (const r of rows.filter((x) => x.stuck)) {
          await sc.sleep(260);
          r.note = '渠道侧无发送记录 → 确认未发出';
          r.noteEl.textContent = r.note;
          r.noteEl.classList.add('pop');
        }
        msg.className = 'rd-verdict warn';
        msg.innerHTML = '<b>5 条都确认没发出。</b>如果渠道其实已经发了，只是状态没回写，这时候重发就成了重复告警。所以「先核对、再重发」的顺序不能反。';
      } else {
        phase = 3; sync();
        for (const r of rows.filter((x) => x.stuck)) {
          for (const s of ['SENDING', 'SUCCESS']) {
            await sc.sleep(300);
            r.cur = s;
            r.stEl.className = 'rd-st pop st-' + s;
            r.stEl.textContent = s;
          }
          r.cls = 'fixed'; r.tr.className = 'fixed';
          r.note = '已重发，下游回执正常'; r.noteEl.textContent = r.note;
        }
        msg.className = 'rd-verdict good';
        msg.innerHTML = '<b>5 条全部流转到 SUCCESS。</b>发布记录写明「有 5 条消息漏发，已重发，正常」。主动讲这 5 条，比只说一句「零丢失」可信得多。';
      }
    }
    const st = stage({ bar: [b1, b2, b3, h('span', { class: 'grow' }), b0], body: h('div', { class: 'rd-tbl-wrap' }, tbl), foot: msg });
    step(0);
    return h('div', { class: 'grid c2 rd-recon' }, st.el,
      h('div', { class: 'col' },
        h('div', { class: 'card' }, h('h4', null, '消息的状态机'),
          h('div', { class: 'rd-fsm' }, ['INIT', 'AGGREGATING', 'SENDING', 'SUCCESS'].map((s, i) => [i ? h('i', null, '→') : null, h('span', { class: 'rd-st st-' + s }, s)])),
          h('p', { class: 'small muted', style: { marginTop: '8px' } }, '消息写进 Redis 之前，先在数据库的业务消息表里记一笔。所以 Redis 里丢没丢，数据库里一定留有痕迹。')),
        code({ html: '<span class="c">-- 漏发对账（示意 SQL，两张业务消息表各跑一次）</span>\n<span class="k">SELECT</span> id, channel, status, create_time\n<span class="k">FROM</span>   message_record\n<span class="k">WHERE</span>  create_time <span class="k">&gt;=</span> <span class="s">\'切换窗口开始\'</span>\n  <span class="k">AND</span>  status <span class="k">IN</span> (<span class="s">\'INIT\'</span>, <span class="s">\'AGGREGATING\'</span>)\n  <span class="k">AND</span>  now() - create_time <span class="k">&gt;</span> <span class="n">最大发送 / 聚合时长</span>;' }),
        callout('idea', '为什么做成可重复执行的 SQL', '评审时定的口径：配置配错这类问题没法提前穷举，靠漏发检测兜底。所以它必须能<b>随时重跑</b>，而不是一次性的人工排查。')));
  }

  /* ============ 页面 ============ */
  Viz.register({
    id: 'redis', group: 'qa', icon: '🚚',
    title: 'Redis 跨区迁移：告警一条都不能丢',
    short: 'Redis 跨区迁移',
    tags: ['QA Owner', '中间件迁移', '零 P0 / P1'],
    lead: '把消息中心用的 Redis 从一个区搬到另一个区。难点不在「搬」，而在<b>切换的那一瞬间</b>：队列里还没发出去的告警，不能丢，也不能发两遍。',
    resume: '负责 Redis 合规迁移四阶段（双写 / 灰度 / 全量 / 下线）质量跟进，全程零数据丢失、零 P0/P1。',
    css: `
.m-redis .rd-phone { margin-top: 10px; border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px 12px; background: var(--surface-2); }
.m-redis .rd-phone-h { font-size: 12.5px; font-weight: 650; color: var(--text-2); margin-bottom: 6px; }
.m-redis .rd-inbox { display: flex; flex-wrap: wrap; gap: 6px; min-height: 30px; }
.m-redis .rd-msg { font-size: 12px; font-weight: 600; padding: 2px 9px; border-radius: 999px; background: color-mix(in srgb, var(--c-blue) 14%, var(--surface)); border: 1px solid color-mix(in srgb, var(--c-blue) 40%, var(--surface)); }
.m-redis .rd-msg.old { background: color-mix(in srgb, var(--c-orange) 14%, var(--surface)); border-color: color-mix(in srgb, var(--c-orange) 40%, var(--surface)); }
.m-redis .rd-msg.dup { background: color-mix(in srgb, var(--bad) 16%, var(--surface)); border-color: var(--bad); color: var(--bad); }
.m-redis .rd-sum { display: flex; gap: 18px; flex-wrap: wrap; margin-top: 8px; font-size: 13px; color: var(--text-2); }
.m-redis .rd-sum b { font-family: var(--mono); font-size: 15px; color: var(--text); }
.m-redis .rd-sum .bad, .m-redis .rd-sum .bad b { color: var(--bad); }
.m-redis .rd-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-redis .rd-verdict.good { border-left-color: var(--good); }
.m-redis .rd-verdict.bad { border-left-color: var(--bad); }
.m-redis .rd-verdict.warn { border-left-color: var(--warn); }
.m-redis .rd-gate .slider { justify-content: space-between; }
.m-redis .rd-gate .slider span { flex: 1; }
.m-redis .rd-light { display: flex; gap: 12px; align-items: center; padding: 12px 14px; border-radius: var(--radius-sm); background: color-mix(in srgb, var(--tone) 12%, var(--surface)); border: 1px solid color-mix(in srgb, var(--tone) 45%, var(--surface)); transition: background 0.25s, border-color 0.25s; }
.m-redis .rd-light-dot { width: 18px; height: 18px; border-radius: 50%; background: var(--tone); flex: none; box-shadow: 0 0 0 5px color-mix(in srgb, var(--tone) 22%, transparent); }
.m-redis .rd-why { margin: 4px 0 0; padding-left: 1.2em; font-size: 13.5px; }
.m-redis .rd-why li.bad { color: var(--bad); font-weight: 600; }
.m-redis .rd-why li.warn { color: var(--text); }
.m-redis .rd-tbl-wrap { overflow-x: auto; }
.m-redis .rd-tbl td { padding: 5px 10px; transition: background 0.25s, opacity 0.25s; }
.m-redis .rd-tbl tr.scan td { background: color-mix(in srgb, var(--c-blue) 14%, transparent); }
.m-redis .rd-tbl tr.pass td { opacity: 0.42; }
.m-redis .rd-tbl tr.hit td { background: color-mix(in srgb, var(--bad) 10%, transparent); }
.m-redis .rd-tbl tr.fixed td { background: color-mix(in srgb, var(--good) 10%, transparent); }
.m-redis .rd-st { display: inline-block; font-family: var(--mono); font-size: 11.5px; font-weight: 650; padding: 1px 8px; border-radius: 6px; border: 1px solid var(--border-strong); color: var(--text-2); }
.m-redis .rd-st.st-INIT, .m-redis .rd-st.st-AGGREGATING { border-color: var(--bad); color: var(--bad); }
.m-redis .rd-st.st-SENDING { border-color: var(--c-blue); color: var(--c-blue); }
.m-redis .rd-st.st-SUCCESS { border-color: var(--good); color: var(--good); }
.m-redis .rd-fsm { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.m-redis .rd-fsm i { font-style: normal; color: var(--text-3); }
.m-redis .rd-fsm .rd-st { border-color: var(--border-strong); color: var(--text-2); }
.m-redis .rd-recon { align-items: start; }
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：邮局搬家', '一家邮局要从老楼搬到新楼。<b>信件每分每秒都在进来</b>，老楼的分拣台上还堆着没送出去的信，有些信还被特意压着、要等几分钟凑齐同一个收件人再一起送。搬家不能停业，也不能让任何一封信丢掉或被送两次。<br>这里：邮局 = 消息中心，分拣台 = Redis 队列，信 = 告警消息，压着等凑齐的信 = 延迟聚合消息。'),
          metrics([
            { v: '0', u: '个', l: 'P0 / P1 故障', n: '四阶段：双写 → 灰度 → 全量 → 下线', tone: 'good' },
            { v: '5', u: '条', l: '漏发被对账找回并重发', n: '1/27 演练 0 条；1/29 生产 5 条', tone: 'orange' },
            { v: '20+', u: '分钟', l: '双写双读过渡期', n: '从新区起量到旧区流量归零', tone: 'blue' },
            { v: '6', u: '组', l: '事前验证维度', n: '每组都有能判定对错的判据', tone: 'violet' },
          ])),

        section('先认识一下：Redis 在消息中心干三件事', { hint: '点标签切换，每个都是会动的' },
          h('p', { html: '消息中心负责整个平台的告警与通知，通过<b>IM、邮件、短信、电话、Webhook</b> 五类渠道发出去。Redis 在里面有三个用途，对应三种数据结构。搬家时这三种东西的搬法不一样，所以先分清它们。' }),
          tabs(scope, [
            { label: '📥 消息队列（List）', render: dutyQueue },
            { label: '⏳ 延迟队列（ZSet）', render: dutyDelay },
            { label: '🔒 分布式锁（String）', render: dutyLock },
          ])),

        section('核心动画：三档开关是怎么切的', { hint: '点「下一步」或直接点上方的档位' },
          h('p', { html: '这次没有用数据迁移工具，而是在<b>业务代码里加一个三档配置开关</b>：只用旧区 → 双写双读 → 只用新区。下面把整个过程走一遍。' }),
          mainAnimation(scope)),

        section('动手试试：队列为什么绝对不能「双写」', { hint: '三种策略各发一次，看客户手机' },
          h('p', { html: '「迁移就是双写」是很多人的第一反应。对普通 KV 没问题，但对<b>队列</b>是灾难。选一种策略，点发送，看客户会收到几条告警。' }),
          queueSim(scope)),

        section('作为 QA，我具体做了什么', { hint: '事前 4 件事 · 事中 · 事后' },
          tabs(scope, [
            {
              label: '事前 ① 对齐', render(el) {
                el.append(
                  h('p', { html: '需求评审会上，先和研发把三件事对齐，再往下设计用例：<b>切换机制</b>（三档开关）、<b>按数据结构的差异化策略</b>、<b>回滚路径</b>。评审里重点追问了三类边界：' }),
                  cards([
                    { icon: '✍️', title: '写入失败怎么办？', html: '结论：双写阶段<b>写失败即回滚</b>，不带病往下切。', tone: 'blue' },
                    { icon: '⚙️', title: '配置配错怎么办？', html: '结论：没法穷举，靠<b>漏发检测兜底</b>，所以它必须是能重复执行的 SQL。', tone: 'orange' },
                    { icon: '🧩', title: '10 台机器 5 新 5 旧会怎样？', html: '滚动发布会有<b>新旧代码并存</b>的中间态，要确认这个中间态下不丢不重。', tone: 'violet' },
                  ]),
                  h('ul', { style: { marginTop: '12px' } },
                    h('li', { html: '<b>代码走查</b>：逐个看 Queue / DelayQueue / Lock 三个实现类的读写分支，确认开关在写路径和读路径都生效，不会「只切了一半」。' }),
                    h('li', { html: '<b>用例按功能点映射</b>，不按接口平铺：String ↔ 限流与锁，List ↔ 队列，ZSet ↔ 延迟队列。避免「接口都通了但聚合逻辑错了」。' }),
                    h('li', { html: '<b>影响面清单</b>：受影响的代码路径 / key 类型 / 渠道，三张表定稿，既是用例输入，也是上线时看监控的索引。' })));
              },
            },
            {
              label: '事前 ② 六组用例', render(el) {
                el.append(
                  h('p', { html: '每组都写<b>能判定对错的判据</b>，不留「正常、稳定」这种没法验收的词。' }),
                  table(['用例组', '怎么构造', '判据（过 / 不过一眼能看出来）'], [
                    ['环境连通基线', '连通性、认证、命令兼容、key 前缀配置一致、性能基线', '1.5 倍预估高峰下 CPU / 内存低于 <b>70%</b>'],
                    ['核心功能', '多消费者竞争消费；同一收件人 3 条消息 5 秒内聚合；抢锁互斥', '同一条消息只被处理一次；<b>3 条聚合成 1 封</b>；<code>kill -9</code> 后锁靠 TTL 释放'],
                    ['不重不漏专项', '生产者、消费者幂等；注入 30 秒网络与 Redis 故障', '恢复后<b>发送量 = 成功消费量</b>'],
                    ['失败注入', '消费失败按 1 / 3 / 5 秒重试三次', '进死信队列并告警，可手动补偿；聚合失败整批不丢'],
                    ['并发性能', '并发从 100 阶梯加压到 1000；先造积压再扩消费者', '积压<b>线性消化</b>；峰值过后指标能回落'],
                    ['切回演练', '1/27 全流程切换演练，前一晚另做反向回切', '回切后不漏发、不重发'],
                  ]));
              },
            },
            {
              label: '事前 ③ 故障注入', render(el, sc) {
                el.append(
                  h('p', { html: '切换演练只证明「路走得通」，故障演练要证明「<b>出事时兜得住</b>」。沿着链路逐个节点问：挂了、慢了、返错、重复，会怎样？' }),
                  table(['故障类别', '注入手段', '判据'], [
                    ['依赖故障', 'kill 新 Redis 主节点触发主从切换；选主过程中持续写入', '切换期间消息不丢不重；写失败有重试，不静默丢弃'],
                    ['网络故障', '断开服务到新 Redis 的网络；注入延迟与丢包', '能熔断回旧链路；网络恢复后双写自动恢复'],
                    ['容量故障', '打满连接数、打满内存；堵住消费者制造积压', '告警在阈值内触发；扩容后积压线性消化'],
                    ['发布故障', '双写阶段滚动重启；切换中重新部署', '在途消息不丢；重启后开关状态一致，不出现「半双写」'],
                  ]),
                  h('h4', { style: { margin: '18px 0 8px' } }, '压测顺手挖出来的真问题：Webhook 100 并发、2000 请求'),
                  bars(sc, { max: 2000, items: [
                    { label: '优化前漏发', value: 825, display: '825 条', note: '每天 8 点高峰线程池被打满，请求被拒绝', tone: 'bad' },
                    { label: '优化后漏发', value: 0, display: '0 条', note: '调大队列 + 补异常兜底', tone: 'good' },
                  ] }),
                  h('p', { class: 'small muted', style: { marginTop: '8px' } }, '这个场景后来直接进了回归集。'));
              },
            },
            {
              label: '事前 ④ 观测', render(el) {
                el.append(
                  h('p', { html: '三层水位各管一件事：业务层看<b>结果对不对</b>，Redis 层看<b>还剩多少余量</b>，队列层看<b>有没有积压</b>。' }),
                  table(['观测层', '看哪些指标', '硬阈值'], [
                    ['业务层', '各渠道发送成功率、重复发送率、端到端时延 P99', '成功率降超 <b>3%</b> 或 P99 涨超 <b>20%</b> → 立即介入'],
                    ['Redis 层', '新旧集群 QPS、时延、CPU 与内存、连接数', 'CPU / 内存超 <b>80%</b> → 立即介入'],
                    ['队列层', '积压深度、延迟队列待处理数、消费速率', '积压持续增长超 <b>5 分钟</b> → 立即介入'],
                  ]),
                  callout('warn', '上线前先证明「监控本身是好的」', '人为制造一次 Redis 写失败，确认告警真的响、电话和 IM 真的到。否则切换当天「没告警」，分不清是没问题，还是告警没配好。'));
              },
            },
            {
              label: '事中 · 切换当天', render(el) {
                el.append(
                  h('p', { html: '1/29 生产切换。按档位推进，<b>每档先验证再进下一档</b>。除了被动看监控，还要主动验证三件事：' }),
                  cards([
                    { icon: '1️⃣', title: '发得出', html: '用 OpenAPI 触发多渠道消息，确认<b>正确发出</b>。', tone: 'blue' },
                    { icon: '2️⃣', title: '不重复', html: '再发一轮，确认<b>没有重复发出</b>。', tone: 'orange' },
                    { icon: '3️⃣', title: '能聚合', html: '造一条延迟聚合消息，确认<b>正确聚合后发出</b>。', tone: 'violet' },
                  ]),
                  h('p', { style: { marginTop: '12px' }, html: '然后在几个业务页面上实测，确认业务侧真实可感知。闸门是硬的：<b>P1 告警 15 分钟未解，或核心指标负向波动超 5%，5 分钟内决策回滚</b>。' }));
              },
            },
            {
              label: '事后 · 对账收敛', render(el) {
                el.append(
                  h('p', { html: '全量切换后跑状态机对账（下面可以亲手试）。1/27 演练查出 0 条，1/29 生产筛出 5 条，核对确认未发出后走运维重发接口补齐。' }),
                  h('p', { html: '观察过一个周末稳定后，提单下线旧 Redis，并把验证清单沉淀成<b>「中间件迁移验证模板」</b>。' }),
                  callout('info', '这 5 条为什么会漏？', '开关切换需要滚动发布。从档位 2 切到档位 3 的那一瞬间，极少量刚好处在初始化 / 聚合窗口边缘的在途消息，没能被及时消费。这正是事前判断「切换临界点最危险」的那类消息。'));
              },
            },
          ])),

        section('动手试试：什么时候该回滚', { hint: '拖滑块，模拟线上指标变差' },
          h('p', { html: '切换时最怕「凭感觉决定」。所以把<b>介入</b>和<b>回滚</b>的条件提前写成数字，到时候只看数、不争论。' }),
          gateSim()),

        section('动手试试：状态机对账，把漏发的捞出来', { hint: '按 ① ② ③ 的顺序点' },
          reconSim(scope)),

        section('两个常被追问的「为什么」',
          h('div', { class: 'grid c2' },
            h('div', { class: 'card' }, h('h4', null, '为什么不用现成的迁移工具（DTS / RedisShake）？'),
              h('p', { class: 'small', html: '迁移工具适合搬<b>大量、长期保存的静态数据</b>。但消息中心的 Redis 里约 90% 是<b>高周转的瞬态数据</b>：几秒就被消费的队列、几分钟的延迟聚合、短 TTL 的锁。' }),
              h('p', { class: 'small', html: '把队列原样同步一份到新集群，等于同一条消息在两边各有一份，新旧消费者各发一次，<b>就是上面策略 A 的重复告警风暴</b>。而且工具控制不了「旧队列什么时候排空」这个临界点。' })),
            h('div', { class: 'card' }, h('h4', null, '分布式锁为什么没做「跨集群双锁」？'),
              h('p', { class: 'small', html: '切换瞬间，两台机器可能各自在新、旧集群拿到锁，定时任务被执行两次。' }),
              h('p', { class: 'small', html: '评审时和研发核对过：依赖锁的定时任务（聚合扫表、定时重试）<b>本身在业务层是幂等的</b>，重复跑一次不会重复发送，也不会数据错乱。所以不值得为这一瞬间引入双锁的复杂度，而是在测试环境<b>专门验证了「定时任务重复执行」的幂等表现</b>。' })))),

        section('还能怎么优化',
          beforeAfter({
            beforeTag: '这次', afterTag: '下一步',
            before: { title: '事后对账', html: '<ul><li>切完再查表，属于<b>分钟级滞后</b>发现</li><li>漏发靠人跑 SQL、人工触发重发</li></ul>' },
            after: { title: '切换中实时对账 + 自动补偿', html: '<ul><li>过渡窗口里按分钟对比「数据库写入增量」和「新 + 旧消费完成增量」，<b>差值超阈值就暂停切档</b></li><li>把「超过 10 分钟仍停在 INIT / AGGREGATING」做成常驻巡检，自动告警或幂等补偿</li></ul>' },
          })),

        section('考考你',
          quiz({ q: '过渡期（档位 2）里，队列的读写规则是哪一个？', opts: [
            { t: '两边都写、两边都读', why: '这是普通 KV 的规则。队列这么做，每条告警会被发两遍。' },
            { t: '只写新区、两边都读', ok: true, why: '新消息只落新区，旧队列只出不进、被排空。每条消息只存在一处，所以不重不漏。' },
            { t: '只写旧区、只读旧区，停机后一次性搬过去', why: '消息中心不能停，而且延迟队列里还没到点的消息搬过去会和新写入的混在一起。' },
          ] }),
          quiz({ q: '对账 SQL 筛出 5 条「卡住」的消息，下一步应该先做什么？', opts: [
            { t: '立刻调重发接口，越快越好', why: '状态没更新不等于没发出去。如果渠道其实已经发了，重发就成了重复告警。' },
            { t: '先核对各渠道的真实发送记录，确认确实没发出', ok: true, why: '先核对、再重发。确认未发出后才走运维重发接口，重发完再查状态是否都到 SUCCESS。' },
            { t: '回滚到旧 Redis', why: '这时旧队列已经排空，回滚解决不了这 5 条，只会引入新的切换风险。' },
          ] }),
          quiz({ q: '什么情况下才可以从「双写双读」切到「只用新区」？', opts: [
            { t: '新集群 CPU 和内存看起来正常', why: '这只说明新集群扛得住，不代表旧队列里的消息已经发完。' },
            { t: '双写满 10 分钟', why: '时间不是判据。生产上实际持续了二十多分钟，是等出来的，不是定时的。' },
            { t: '确认旧区流量归零、旧队列排空', ok: true, why: '旧队列里还有在途消息时切走，消费端不再读旧队列，这些消息就永远发不出去了。' },
          ] })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「消息中心 Redis 跨区迁移我是 QA Owner，四个阶段切完<b>零 P0、P1</b>，事后对账找回 <b>5 条</b>漏发并重发，最终零丢失。核心是队列<b>只写新、两边读</b>，等旧队列排空再切全量；保障上我事前写死六组判据和回滚阈值，事后用状态机对账兜底。」'),
          callout('pit', '别踩的坑', '只说「零丢失」会被追问到没有细节。主动讲那 5 条——怎么发现的、怎么确认的、怎么补的、下次怎么更早发现——反而更可信。')));
    },
  });
})();
