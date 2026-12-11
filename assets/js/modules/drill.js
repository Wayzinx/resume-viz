/* 故障演练与压测：主动把系统搞坏，看它兜不兜得住 */
(function () {
  'use strict';
  const { h, s, clamp, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, legend, table, stage, bars, diagram, player } = Viz;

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
    const maxR = Math.min(d.W - 6, r.x + r.w / 2 + 6);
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

  /* ============ 03 核心分步动画：注入 → 反应 → 告警 → 恢复 → 对账（带 RTO 时间轴） ============ */
  function mainAnimation(scope) {
    const d = diagram({ w: 960, h: 534 });

    /* 上半区：简化的 JobManager 2.0 调度与拨测拓扑（y: 18..310） */
    d.group('gSys', { x: 244, y: 18, w: 488, h: 274, label: '调度集群（JobManager 2.0 简化视图）', tone: 'blue' });
    d.node('probe', { x: 92, y: 106, w: 152, h: 60, label: '拨测探针', sub: '每 1–2 秒发一次', icon: '🛰️', tone: 'aqua' });
    d.node('mon', { x: 92, y: 236, w: 152, h: 60, label: '监控与告警', sub: '基线看板 · 消息中心', icon: '🔔', tone: 'orange' });
    d.node('jm', { x: 344, y: 106, w: 170, h: 60, label: 'JobManager Master', sub: '管理 Slot 绑定', icon: '🧭', tone: 'blue' });
    d.node('q', { x: 344, y: 224, w: 170, h: 60, label: 'Redis 队列 / Slot', sub: '64 Slot · 按余量拉', icon: '📥', tone: 'aqua' });
    d.node('w1', { x: 626, y: 106, w: 168, h: 60, label: 'Worker 1', sub: 'Slot 0 – 31', icon: '⚙️', tone: 'violet' });
    d.node('w2', { x: 626, y: 224, w: 168, h: 60, label: 'Worker 2', sub: 'Slot 32 – 63', icon: '⚙️', tone: 'violet' });
    d.node('eng', { x: 862, y: 106, w: 148, h: 60, label: '计算引擎', sub: '执行探测与任务', tone: 'orange' });
    d.node('db', { x: 862, y: 236, w: 148, h: 66, shape: 'db', label: 'DB 状态表', sub: '在途任务对账', tone: 'gray' });

    d.edge('ep', 'probe', 'jm', { label: '探测任务', labelDx: -8, labelDy: -14 });
    d.edge('em', 'probe', 'mon', { from: 'b', to: 't', dashed: true, label: '拨测结果', labelDx: -38 });
    d.edge('eq', 'jm', 'q', { from: 'b', to: 't', label: '入队', labelDx: -24 });
    d.edge('eb', 'jm', 'w1', { dashed: true, label: 'Slot 绑定', fromOff: -6, toOff: -12, labelDy: -14 });
    d.edge('ew1', 'q', 'w1', { from: 'r', to: 'l', fromOff: -12, toOff: 12 });
    d.edge('ew2', 'q', 'w2', { from: 'r', to: 'l', fromOff: 12 });
    d.edge('e1e', 'w1', 'eng', { from: 'r', to: 'l', toOff: -10 });
    d.edge('e2e', 'w2', 'eng', { from: 'r', to: 'l', toOff: 10 });
    d.edge('ed', 'eng', 'db', { from: 'b', to: 't', dashed: true, label: '状态落库' });

    /* 下半区：时间轴画布（y: 318..520） */
    const tl = s('g', { class: 'dr-tl' });
    tl.appendChild(s('rect', { class: 'dr-tl-box', x: 20, y: 318, width: 920, height: 202, rx: 12 }));
    tl.appendChild(s('text', { class: 'dr-tl-title', x: 38, y: 342 }, '演练时间轴（示意时间，演示 RTO 与影响窗口的验收口径）'));
    const tlTag = s('text', { class: 'dr-tl-tag', x: 922, y: 342, 'text-anchor': 'end' }, '当前阶段：稳态基线');
    tl.appendChild(tlTag);

    const AY = 438;
    tl.appendChild(s('line', { class: 'dr-tl-axis', x1: 52, y1: AY, x2: 682, y2: AY }));

    /* RTO 高亮区间（独立顶部车道 y=350..446，底边不压下方 pin 和 5× 确认括号；T0=214 → T2=480） */
    const rtoG = s('g', { class: 'dr-tl-part' });
    rtoG.appendChild(s('rect', { class: 'dr-tl-rto-bg', x: 214, y: 350, width: 266, height: 96, rx: 6 }));
    rtoG.appendChild(s('line', { class: 'dr-tl-rto-bar', x1: 216, y1: 367, x2: 478, y2: 367 }));
    rtoG.appendChild(s('line', { class: 'dr-tl-rto-bar', x1: 216, y1: 360, x2: 216, y2: 374 }));
    rtoG.appendChild(s('line', { class: 'dr-tl-rto-bar', x1: 478, y1: 360, x2: 478, y2: 374 }));
    rtoG.appendChild(s('rect', { class: 'dr-tl-pill-bg', x: 281, y: 356, width: 132, height: 22, rx: 11 }));
    rtoG.appendChild(s('text', { class: 'dr-tl-rto-txt', x: 347, y: 367 }, 'RTO = T2 − T0'));
    tl.appendChild(rtoG);

    /* 连续 5 次成功确认括号（x: 480..656，留足与 RTO 框的纵向间距） */
    const stableG = s('g', { class: 'dr-tl-part' });
    stableG.appendChild(s('path', { class: 'dr-tl-brace', d: 'M 480 454 v 9 H 656 v -9' }));
    stableG.appendChild(s('text', { class: 'dr-tl-sub good', x: 568, y: 480, 'text-anchor': 'middle' }, '连续 5 次 SLA 内成功'));
    stableG.appendChild(s('text', { class: 'dr-tl-sub good', x: 568, y: 496, 'text-anchor': 'middle' }, '→ 确认 T2 为稳态恢复点'));
    tl.appendChild(stableG);

    /* 12 个拨测点：0-2 基线绿，3-6 故障红，7-11 连续5次绿 */
    const DOTS_X = [76, 120, 164, 248, 298, 348, 398, 480, 524, 568, 612, 656];
    const dotEls = DOTS_X.map((x, i) => {
      const c = s('circle', { class: 'dr-tl-dot', cx: x, cy: AY, r: 6.5 });
      tl.appendChild(c);
      return { el: c, x, idx: i };
    });

    /* 关键时间点标注（从左到右单调推进：T0=214 → Rebalance=298 → 告警=398 → T2=480） */
    function mkPin(x, top, label, sub, tone, anchor, dx) {
      const g = s('g', { class: 'dr-tl-part tone-' + tone });
      const y1 = top ? 412 : AY + 12, y2 = top ? AY - 9 : 466;
      const tx = x + (dx || 0);
      g.appendChild(s('line', { class: 'dr-tl-pin', x1: x, y1, x2: x, y2 }));
      g.appendChild(s('text', { class: 'dr-tl-lbl', x: tx, y: top ? 404 : 480, 'text-anchor': anchor || 'middle' }, label));
      if (sub) g.appendChild(s('text', { class: 'dr-tl-sub', x: tx, y: top ? 390 : 496, 'text-anchor': anchor || 'middle' }, sub));
      tl.appendChild(g);
      return g;
    }
    const pinT0 = mkPin(214, false, 'T0 · 注入故障', 'kill Worker 2', 'bad');
    pinT0.appendChild(s('line', { class: 'dr-tl-pin', x1: 214, y1: AY - 6, x2: 214, y2: AY + 6 }));
    const pinRe = mkPin(298, false, '🔄 Rebalance', 'Slot 重绑定', 'blue');
    const pinAl = mkPin(398, true, '🔔 告警触发', '', 'orange');
    const pinT2 = mkPin(480, true, 'T2 · 恢复点', '', 'good', 'start', 8);

    /* 右侧对账盖章区（轴止于 682，右侧独立空间 702..920） */
    const reconG = s('g', { class: 'dr-tl-part' });
    reconG.appendChild(s('rect', { class: 'dr-tl-recon', x: 702, y: 362, width: 218, height: 132, rx: 10 }));
    reconG.appendChild(s('text', { class: 'dr-tl-recon-h', x: 811, y: 390 }, '对账窗口 [T0, T2]'));
    reconG.appendChild(s('text', { class: 'dr-tl-recon-b', x: 811, y: 420 }, '丢任务：0 条'));
    reconG.appendChild(s('text', { class: 'dr-tl-recon-b', x: 811, y: 444 }, '重复执行：0 条'));
    reconG.appendChild(s('text', { class: 'dr-tl-recon-b', x: 811, y: 468 }, '卡非终态：0 条 ✓'));
    tl.appendChild(reconG);

    d.svg.appendChild(tl);

    function setTl(cfg) {
      tlTag.textContent = '当前阶段：' + cfg.tag;
      rtoG.classList.toggle('show', !!cfg.rto);
      stableG.classList.toggle('show', !!cfg.stable);
      pinT0.classList.toggle('show', !!cfg.t0);
      pinAl.classList.toggle('show', !!cfg.al);
      pinRe.classList.toggle('show', !!cfg.re);
      pinT2.classList.toggle('show', !!cfg.t2);
      reconG.classList.toggle('show', !!cfg.recon);
      dotEls.forEach((dt, i) => {
        const st = cfg.dots[i] || 'dim';
        dt.el.setAttribute('class', 'dr-tl-dot is-' + st);
      });
    }

    function base() {
      d.reset();
      ['probe', 'mon', 'jm', 'q', 'w1', 'w2', 'eng', 'db'].forEach((id) => d.badge(id, ''));
      d.label('w1', 'Worker 1', 'Slot 0 – 31');
      d.label('w2', 'Worker 2', 'Slot 32 – 63');
      d.label('mon', '监控与告警', '基线看板 · 消息中心');
      d.label('db', 'DB 状态表', '在途任务对账');
    }

    const st = stage({
      bar: [
        h('b', null, '演练场景：Worker 节点故障（kill Pod）'),
        h('span', { class: 'grow' }),
        legend([
          { tone: 'good', label: '拨测正常', shape: 'dot' },
          { tone: 'bad', label: '拨测失败 / 故障', shape: 'dot' },
          { tone: 'orange', label: '告警信号', shape: 'dot' },
        ]),
      ],
      body: d.svg,
      foot: h('span', { class: 'small muted' }, '2 台 Worker 的 Slot 分法与时间轴刻度为演示示意；设计目标（绑定刷新 2 秒内、心跳失效 600 秒）与验收口径来自项目文档。'),
    });

    player(scope, {
      stage: st, autoMs: 7000,
      steps: [
        {
          short: '稳态基线', title: '动手之前：先有持续拨测，记下「正常长什么样」',
          desc: '故障演练不是上来就杀进程。后台先启动<b>拨测探针</b>，每隔 1–2 秒向调度系统提交一个轻量探测任务，记录提交时间、开始执行时间和终态。同时确认所有判据已经写死：预期多久恢复、告警怎么响、在途任务丢几条重几条。',
          enter(ctx) {
            base();
            d.set(['probe', 'q', 'w1', 'w2', 'eng'], 'good');
            setBadge(d, 'probe', '1–2s 拨测', 'good');
            setTl({ tag: '稳态基线（全部绿灯）', dots: ['good', 'good', 'good'] });
            let k = 0;
            loop(ctx.scope, async () => {
              k += 1;
              const e = k % 2 ? ['ep', 'eq', 'ew1', 'e1e'] : ['ep', 'eq', 'ew2', 'e2e'];
              await d.route(ctx.scope, e, { tone: 'good', dur: 420 });
              d.send(ctx.scope, 'ed', { tone: 'gray', dur: 380 });
              d.send(ctx.scope, 'em', { tone: 'good', dur: 400 });
            }, 350);
          },
        },
        {
          short: 'T0 注入故障', title: 'T0 时刻：精确注入故障，杀掉 Worker 2',
          desc: '故障注入脚本在精确的毫秒时刻 <b>T0</b> 杀掉 <b>Worker 2 Pod</b>（也可以注入断网或模拟心跳超时 600 秒）。归 Worker 2 管的 Slot 32–63 暂时没人拉取，原本落在它上面的探测任务和在途作业开始失败，时间轴上的拨测点由绿变红。',
          dur: 8000,
          enter(ctx) {
            base();
            d.set('w2', 'bad'); d.set(['ew2', 'e2e'], 'off');
            d.label('w2', 'Worker 2 · 宕机', 'Pod 被 kill');
            setBadge(d, 'w2', 'T0 掉线', 'bad');
            d.set('q', 'warn'); setBadge(d, 'q', '32–63 积压', 'warn');
            d.set('probe', 'bad'); setBadge(d, 'probe', '探针报错', 'bad');
            setTl({ tag: 'T0 注入故障 · 探针开始失败', t0: true, dots: ['good', 'good', 'good', 'bad', 'bad'] });
            loop(ctx.scope, async () => {
              d.route(ctx.scope, ['ep', 'eq', 'ew1', 'e1e'], { tone: 'good', dur: 450 });
              await d.route(ctx.scope, ['ep', 'eq'], { tone: 'red', label: '滞', dur: 520 });
              d.send(ctx.scope, 'em', { tone: 'red', dur: 420 });
            }, 350);
          },
        },
        {
          short: '系统反应', title: '系统自愈：摘除故障节点，把 Slot 重新分给存活 Worker',
          desc: 'Master 感知到 Worker 2 失联，立刻摘除故障节点并触发 <b>Rebalance</b>：把 Slot 32–63 刷新绑定到存活的 Worker 1 上（设计要求 <b>Slot 绑定关系在 2 秒内刷新</b>；如果是静默失联，心跳每 5 秒一次、600 秒判定失效兜底）。',
          dur: 8200,
          enter(ctx) {
            base();
            d.set('w2', 'off'); d.set(['ew2', 'e2e'], 'off');
            d.label('w2', 'Worker 2 · 已摘除', '不再分配 Slot');
            d.set('probe', 'warn'); setBadge(d, 'probe', '仍在恢复中', 'warn');
            d.set(['jm', 'eb'], 'active'); d.set('eb', 'flow');
            d.set('w1', 'hot');
            d.label('w1', 'Worker 1 · 接管', 'Slot 0 – 63');
            setBadge(d, 'w1', '2s 内刷新', 'aqua');
            d.set('ew1', 'flow');
            setTl({ tag: '系统反应 · Rebalance 刷新绑定', t0: true, re: true, dots: ['good', 'good', 'good', 'bad', 'bad', 'bad'] });
            loop(ctx.scope, async () => {
              d.send(ctx.scope, 'eb', { tone: 'aqua', label: '重绑', dur: 560 });
              await d.route(ctx.scope, ['ep', 'eq', 'ew1', 'e1e'], { tone: 'good', dur: 440 });
            }, 380);
          },
        },
        {
          short: '告警触发', title: '监控告警响起：先证明「出事了真的能被发现」',
          desc: '与此同时，拨测失败和 Worker 掉线触发监控告警，消息中心推告警给值班人。演练里有一条铁律：<b>必须同步验证告警本身是有效的</b>（例如直接改库造一次状态异常）。否则演练里「没告警」，你分不清是系统没事，还是告警压根没配好。',
          dur: 8000,
          enter(ctx) {
            base();
            d.set('w2', 'off'); d.set(['ew2', 'e2e'], 'off');
            d.label('w2', 'Worker 2 · 已摘除', '失联告警已发出');
            d.label('w1', 'Worker 1 · 接管', 'Slot 0 – 63');
            d.set('w1', 'active');
            d.set('probe', 'bad'); setBadge(d, 'probe', '拨测异常', 'bad');
            d.set('mon', 'hot'); d.set('em', 'warn flow');
            d.label('mon', '告警已触发', '节点掉线 · 探针失败');
            setBadge(d, 'mon', '已触达 ✓', 'orange');
            setTl({ tag: '告警触发 · 确认可观测', t0: true, re: true, al: true, dots: ['good', 'good', 'good', 'bad', 'bad', 'bad', 'bad'] });
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'em', { tone: 'orange', label: '告警', dur: 650 });
              d.route(ctx.scope, ['ep', 'eq', 'ew1', 'e1e'], { tone: 'good', dur: 450 });
            }, 420);
          },
        },
        {
          short: 'T2 恢复 · 算 RTO', title: 'T2 稳态恢复：连续 5 次成功，标出 RTO = T2 − T0',
          desc: 'Worker 1 接手后，探测任务重新跑通。<b>注意：成功 1 次不算恢复</b>，可能是偶发通过。工程口径是：探针出现「<b>连续 5 次</b>在预期 SLA 内提交并执行成功」，把这 5 次里的<b>首个时刻记作 T2</b>。时间轴上红色到绿色的跨度 <b>RTO = T2 − T0</b> 就是业务恢复时长。',
          dur: 9000,
          enter(ctx) {
            base();
            d.set('w2', 'off'); d.set(['ew2', 'e2e'], 'off');
            d.label('w2', 'Worker 2 · 已摘除', '等待重建');
            d.label('w1', 'Worker 1 · 稳态', 'Slot 0 – 63');
            d.set(['probe', 'w1', 'eng', 'q'], 'good');
            setBadge(d, 'probe', '连续 5 次 ✓', 'good');
            setBadge(d, 'w1', '接管完成', 'good');
            setTl({
              tag: 'T2 稳态恢复 · RTO = T2 − T0',
              t0: true, al: true, re: true, t2: true, rto: true, stable: true,
              dots: ['good', 'good', 'good', 'bad', 'bad', 'bad', 'bad', 'good', 'good', 'good', 'good', 'good'],
            });
            loop(ctx.scope, async () => {
              await d.route(ctx.scope, ['ep', 'eq', 'ew1', 'e1e'], { tone: 'good', dur: 420 });
              d.send(ctx.scope, 'em', { tone: 'good', dur: 400 });
            }, 320);
          },
        },
        {
          short: '窗口对账 · RPO', title: '最后一步：核对 [T0, T2] 窗口内所有在途任务，验收 RPO',
          desc: '业务恢复不代表零损失。还要拉出 <b>[T0, T2]</b> 这段影响窗口里所有在途任务清单，查 DB 状态流转表和引擎日志，核对三件事：<b>丢了 0 条、重复执行 0 条、卡死在非终态 0 条</b>（同时确认 Worker 2 崩溃前占的 Redis 并发计数能被对账或 TTL 回收）。全对才算这场演练通过。',
          dur: 9000,
          enter(ctx) {
            base();
            d.set('w2', 'off'); d.set(['ew2', 'e2e'], 'off');
            d.label('w2', 'Worker 2 · 已摘除', '在途任务已重调度');
            d.label('w1', 'Worker 1 · 稳态', 'Slot 0 – 63');
            d.set(['db', 'ed', 'eng', 'w1', 'q', 'probe'], 'good');
            d.label('db', 'DB 状态表 · 已对账', '丢 0 · 重 0 · 卡死 0');
            setBadge(d, 'db', 'RPO 通过 ✓', 'good');
            setTl({
              tag: '演练闭环 · RTO 与对账均通过',
              t0: true, al: true, re: true, t2: true, rto: true, stable: true, recon: true,
              dots: ['good', 'good', 'good', 'bad', 'bad', 'bad', 'bad', 'good', 'good', 'good', 'good', 'good'],
            });
            loop(ctx.scope, async () => {
              await d.route(ctx.scope, ['ep', 'eq', 'ew1', 'e1e', 'ed'], { tone: 'good', dur: 420 });
            }, 420);
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 04 动手试试 ①：JobManager 2.0 故障注入台 ============ */
  const FAULTS = {
    normal: {
      btn: '✅ 正常稳态', cat: '基线态', tone: 'good',
      inject: '无故障注入。Worker 按每秒剩余并发从 Slot 拉取任务，探针与三层基线看板全绿。',
      defense: '拉模式背压 + Redis 并发计数 + DB CAS + Master generation 全部待命。',
      alarm: { on: false, text: '无告警 · 三层基线看板绿灯' },
      criteria: '点击上方任意一个「故障按钮」，往系统里主动注入故障，观察哪条防线接住、告警有没有响。',
      verdict: { cls: '', html: '<b>系统当前处于正常态。</b>点上面的 6 个故障按钮，逐个把系统搞坏试试看。' },
    },
    killWorker: {
      btn: '💥 Kill Worker 节点', cat: '机器异常', tone: 'bad',
      inject: '杀掉 Worker 2 Pod / 断网 / 模拟心跳超时 600 秒（同时测试「刚占到 Redis 配额还没 DECR 就挂」的边界）。',
      defense: '① Master 摘除故障节点，<b>2 秒内</b>刷新 Slot 绑定给存活 Worker；② DB CAS 防止重调度时重复执行；③ 定期对账校正或租约 TTL 回收泄漏的并发配额。',
      alarm: { on: true, text: '🔔 告警触发：Worker 侧心跳失联 + 任务侧拨测失败' },
      criteria: '故障节点被摘除并完成 Slot 重分配；在途任务<b>不丢、不重复执行</b>；连续多轮杀节点 Slot 不卡死。',
      verdict: { cls: 'warn', html: '<b>Worker 2 挂了，系统兜住了。</b>Slot 32–63 迁给 Worker 1 接管；配额泄漏靠定期按 DB 实际 RUNNING 数重置计数或 TTL 兜底，不会把 Slot 卡死。' },
    },
    redisDown: {
      btn: '🔌 Redis 不可用', cat: '机器 / 中间件异常', tone: 'bad',
      inject: '不只是停单节点：演的是<b>整个 Redis 不可用</b>——持续写入打满内存看淘汰策略、直接 kill Redis 进程、触发主从切换。',
      defense: '<b>应急降级模式：</b>JobManager 检测到 Redis 不可用后，自动切到本地应急模式——用本地 <code>Slot0</code> 关联所有存活 Worker，绕过 Redis 继续分发。',
      alarm: { on: true, text: '🔔 告警触发：JobManager 侧 Redis 计数异常 + 切应急模式告警' },
      criteria: '自动切换本地应急模式，任务<b>照常提交不断流</b>；Redis 恢复后能平滑切回正常队列模式。',
      verdict: { cls: 'warn', html: '<b>Redis 整体不可用，应急模式接住了。</b>本地 Slot0 直接把存活 Worker 串起来干活，牺牲精细隔离换「任务不断流」。' },
    },
    netDelay: {
      btn: '✂️ 网络分区 / 延迟', cat: '网络异常 · 灰色故障', tone: 'orange',
      inject: '用 <code>tc netem</code> 或 Chaos Mesh 在 Master 与部分 Worker 间断网构造双主；并注入网络延迟与丢包（灰色故障：探活还是绿的，请求在超时）。',
      defense: '① 双主争抢由 <b>Master generation 代次</b>（fencing token）挡住，旧主的分配不生效；② 延迟丢包检验超时、熔断与重试，防止把线程池拖死。',
      alarm: { on: true, text: '🔔 告警触发：JobManager 侧选主状态变更 + 任务侧耗时陡增' },
      criteria: '<b>2 秒内</b>重新选主，不出现两个 Master 同时分配 Slot；延迟下超时与熔断生效，不引发雪崩。',
      verdict: { cls: 'warn', html: '<b>为什么不能只靠「停端口」？</b>停端口立刻报错很好兜；网络延迟和丢包这类「半死不活」的灰色故障，才最容易把重试和线程池拖垮。' },
    },
    storm: {
      btn: '🌪️ 任务风暴', cat: '高并发', tone: 'orange',
      inject: '短时间上线大量任务，几分钟内生成<b>数万个实例</b>批量提交（测试环境亦做等比缩配额：单机配额 200，瞬时提交 300）。',
      defense: '<b>拉模式天然背压：</b>Worker 只按剩余并发拉取，不硬塞。实测单机配额 200 提 300 → <b>200 在跑、100 稳态排队</b>；扩容 1 台后排队 100 个被平滑接走。',
      alarm: { on: true, text: '🔔 告警触发：任务侧排队时长 P95 陡增 + 堆积量超水位' },
      criteria: '不打爆 Worker、不报错、不丢失；盯排队时长、执行耗时、失败率、堆积量四指标，扩容后堆积线性消解。',
      verdict: { cls: 'good', html: '<b>洪峰留在队列里，机器没被打死。</b>对比 1.0 推模式单机过 300 就严重堆积，2.0 拉模式把流量尖峰变成了可控排队。' },
    },
    slotFull: {
      btn: '🧱 打满 Slot / 抢占', cat: '资源隔离', tone: 'violet',
      inject: '打满某队列所有 Slot 的 8 个并发上限；同时把调试和临时查询流量灌进来，测试不同任务类型和 SVIP 租户是否互相挤占。',
      defense: '① Redis <code>INCR &gt; 8</code> 立刻 <code>DECR</code> 回滚，超限任务进<b>延迟队列重投</b>（5 秒起步、每次 +1 秒、最长 30 秒）；② <code>DispatchRule</code> 队列隔离，调试不挤占例行调度。',
      alarm: { on: true, text: '🔔 告警触发：Worker 侧 Slot 使用率持续打满' },
      criteria: '任意时刻 RUNNING 不超上限；超限不报错不丢弃、最终都能被执行；并发释放后高优先级先抢到。',
      verdict: { cls: 'good', html: '<b>不超卖、不丢弃、不互抢。</b>测试阶段曾挖出真实缺陷：多个数据质量弱规则并发卡死在 14 没到上限 16，以及临时查询和调试在资源不足时状态展示不统一。' },
    },
    dbSlow: {
      btn: '🐢 任务大表慢查询', cat: '业务 / 数据面异常', tone: 'bad',
      inject: 'job 表按线上量级备 <b>3000 万行</b>，一边持续提交和上下线 JobManager，一边提高 SQL 并发、构造慢查询与连接池耗尽。',
      defense: '<code>status + queue_id</code> 复合索引与排序字段走索引生效 + 连接池与拉取退避控制，避免每秒轮询把数据库拖进雪崩。',
      alarm: { on: true, text: '🔔 告警触发：JobManager 侧 DB 连接池打满 + RDS 慢查询告警' },
      criteria: '找到 RDS 开始告警的并发水位；告警及时触发、排队不雪崩；慢查询恢复后积压能顺利消化。',
      verdict: { cls: 'warn', html: '<b>拉模式的隐性成本在数据库。</b>每台 Worker 每秒查一次大表，所以压测不能只看接口 QPS，必须备 3000 万行真实量级验 SQL 和索引。' },
    },
  };

  function faultLab(scope) {
    const d = diagram({ w: 920, h: 318 });
    d.node('sch', { x: 92, y: 148, w: 152, h: 62, label: '任务入口', sub: 'Scheduler / 批量提交', icon: '⏰', tone: 'gray' });
    d.node('jm', { x: 324, y: 80, w: 196, h: 60, label: 'JobManager Master', sub: '选主 · 路由 · 绑定', icon: '🧭', tone: 'blue' });
    d.node('rd', { x: 324, y: 214, w: 196, h: 62, label: 'Redis 队列 / Slot', sub: '64 Slot · 延迟队列', icon: '📥', tone: 'aqua' });
    d.node('w1', { x: 576, y: 80, w: 164, h: 60, label: 'Worker 1', sub: 'Slot 0 – 31', icon: '⚙️', tone: 'violet' });
    d.node('w2', { x: 576, y: 214, w: 164, h: 60, label: 'Worker 2', sub: 'Slot 32 – 63', icon: '⚙️', tone: 'violet' });
    d.node('db', { x: 814, y: 80, w: 158, h: 64, shape: 'db', label: 'MySQL 任务表', sub: '3000 万行 · CAS', tone: 'gray' });
    d.node('al', { x: 814, y: 214, w: 158, h: 62, label: '监控与告警', sub: '三层基线看板', icon: '🔔', tone: 'orange' });

    d.edge('sj', 'sch', 'jm', { fromOff: -12 });
    d.edge('sr', 'sch', 'rd', { fromOff: 12 });
    d.edge('jr', 'jm', 'rd', { from: 'b', to: 't', dashed: true });
    d.edge('jw1', 'jm', 'w1', { dashed: true, label: '绑定', fromOff: -6, toOff: -12, labelDy: -14 });
    d.edge('rw1', 'rd', 'w1', { from: 'r', to: 'l', fromOff: -4, toOff: 12 });
    d.edge('rw2', 'rd', 'w2', { from: 'r', to: 'l', fromOff: 12 });
    d.edge('w1d', 'w1', 'db');
    d.edge('w2d', 'w2', 'db', { from: 'r', to: 'l', toOff: 14 });
    d.edge('da', 'db', 'al', { from: 'b', to: 't', dashed: true, label: '指标', labelDx: 24 });

    const elInject = h('div', { class: 'dr-ro-b' });
    const elDefense = h('div', { class: 'dr-ro-b' });
    const elAlarm = h('div', { class: 'dr-alarm' });
    const elCriteria = h('div', { class: 'dr-ro-b' });
    const elCat = h('span');
    const verdict = h('div', { class: 'dr-verdict' });

    let cur = 'normal', run = null;
    const btnMap = {};

    function apply(key) {
      cur = key;
      if (run) run.dispose();
      const sc = run = scope.child();
      Object.keys(btnMap).forEach((k) => btnMap[k].classList.toggle('on', k === key));
      const f = FAULTS[key];
      d.reset();
      ['sch', 'jm', 'rd', 'w1', 'w2', 'db', 'al'].forEach((id) => d.badge(id, ''));
      d.label('jm', 'JobManager Master', '选主 · 路由 · 绑定');
      d.label('rd', 'Redis 队列 / Slot', '64 Slot · 延迟队列');
      d.label('w1', 'Worker 1', 'Slot 0 – 31');
      d.label('w2', 'Worker 2', 'Slot 32 – 63');
      d.label('db', 'MySQL 任务表', '3000 万行 · CAS');
      d.label('al', '监控与告警', '三层基线看板');

      elCat.textContent = '';
      elCat.appendChild(chip(f.cat, f.tone));
      elInject.innerHTML = f.inject;
      elDefense.innerHTML = f.defense;
      elCriteria.innerHTML = f.criteria;
      elAlarm.className = 'dr-alarm ' + (f.alarm.on ? 'on' : 'ok');
      elAlarm.innerHTML = '<span class="dr-led"></span><span>' + f.alarm.text + '</span>';
      verdict.className = 'dr-verdict ' + f.verdict.cls;
      verdict.innerHTML = f.verdict.html;

      if (key === 'normal') {
        d.set(['jm', 'rd', 'w1', 'w2', 'db'], 'good');
        tightNote(d, 'n', { x: 460, y: 292, tone: 'good', text: '稳态运行中 · 点上方任意故障按钮开始注入' });
        let k = 0;
        loop(sc, async () => {
          k += 1;
          await d.route(sc, k % 2 ? ['sr', 'rw1', 'w1d'] : ['sr', 'rw2', 'w2d'], { tone: 'blue', dur: 460 });
        }, 280);
      } else if (key === 'killWorker') {
        d.set('w2', 'bad'); d.set(['rw2', 'w2d'], 'off');
        d.label('w2', 'Worker 2 · 已挂', 'Pod 被 kill');
        setBadge(d, 'w2', '挂了', 'bad');
        d.set(['jm', 'jw1'], 'active'); d.set('jw1', 'flow');
        d.set('w1', 'good'); d.label('w1', 'Worker 1 · 接管', 'Slot 0 – 63');
        setBadge(d, 'w1', '2s 重绑', 'good');
        d.set('al', 'hot'); setBadge(d, 'al', '告警响', 'bad');
        tightNote(d, 'n', { x: 460, y: 292, tone: 'warn', text: '防线生效：Master 2s 内重绑 Slot 到 Worker 1 · DB CAS 防重复 · 对账回收配额' });
        loop(sc, async () => {
          d.send(sc, 'jw1', { tone: 'aqua', dur: 520 });
          await d.route(sc, ['sr', 'rw1', 'w1d'], { tone: 'blue', dur: 460 });
          d.send(sc, 'da', { tone: 'orange', dur: 400 });
        }, 340);
      } else if (key === 'redisDown') {
        d.set('rd', 'bad'); d.set(['sr', 'jr', 'rw1', 'rw2'], 'off');
        d.label('rd', 'Redis · 不可用', 'kill / 打满 / 主从切换');
        setBadge(d, 'rd', '整体故障', 'bad');
        d.set('jm', 'warn'); d.label('jm', 'Master · 应急模式', '切本地 Slot0 绕过 Redis');
        setBadge(d, 'jm', '本地 Slot0', 'warn');
        d.set(['jw1', 'w1d'], 'flow'); d.set(['w1', 'w2'], 'good');
        d.label('w1', 'Worker 1', '接入本地 Slot0');
        d.label('w2', 'Worker 2', '接入本地 Slot0');
        d.set('al', 'hot'); setBadge(d, 'al', '告警响', 'bad');
        tightNote(d, 'n', { x: 460, y: 292, tone: 'warn', text: '防线生效：绕过故障 Redis，自动切本地 Slot0 应急模式，任务照常提交' });
        loop(sc, async () => {
          await d.route(sc, ['sj', 'jw1', 'w1d'], { tone: 'orange', dur: 480 });
          d.send(sc, 'da', { tone: 'orange', dur: 380 });
        }, 320);
      } else if (key === 'netDelay') {
        d.set('jm', 'warn'); d.set('jw1', 'warn');
        d.label('jm', '双主争抢', '旧 g7 vs 新 g8');
        setBadge(d, 'jm', 'generation', 'aqua');
        d.set('w1', 'good'); d.label('w1', 'Worker 1', '只认新代次 g8');
        d.set('w2', 'warn'); d.label('w2', 'Worker 2', '网络延迟 / 丢包');
        setBadge(d, 'w2', '超时熔断', 'warn');
        d.set('al', 'hot'); setBadge(d, 'al', '告警响', 'orange');
        tightNote(d, 'n', { x: 460, y: 292, tone: 'orange', text: '防线生效：generation 挡住旧 Master 脑裂 · 延迟丢包验超时熔断不拖死线程池' });
        loop(sc, async () => {
          d.send(sc, 'jw1', { tone: 'red', ghost: true, label: 'g7', dur: 620 });
          await d.send(sc, 'jw1', { tone: 'aqua', label: 'g8', dur: 620, delay: 240 });
          await d.send(sc, 'rw2', { tone: 'orange', label: '慢', dur: 960 });
        }, 360);
      } else if (key === 'storm') {
        d.set('sch', 'hot'); setBadge(d, 'sch', '数万实例', 'bad');
        d.set('sr', 'flow'); d.set('rd', 'warn');
        d.label('rd', 'Redis 队列 · 背压', '200 在跑 · 100 排队（实测）');
        setBadge(d, 'rd', '排队削峰', 'warn');
        d.set(['w1', 'w2'], 'good');
        setBadge(d, 'w1', '按余量拉', 'good'); setBadge(d, 'w2', '按余量拉', 'good');
        d.set('al', 'hot'); setBadge(d, 'al', '堆积告警', 'orange');
        tightNote(d, 'n', { x: 460, y: 292, tone: 'good', text: '防线生效：拉模式天然背压把洪峰留在队列里，扩容 1 台即可平滑接走排队' });
        loop(sc, async () => {
          d.send(sc, 'sr', { tone: 'red', dur: 280 });
          d.send(sc, 'sr', { tone: 'orange', dur: 280, delay: 130 });
          await d.route(sc, ['rw1', 'w1d'], { tone: 'blue', dur: 480 });
          d.route(sc, ['rw2', 'w2d'], { tone: 'blue', dur: 480 });
        }, 200);
      } else if (key === 'slotFull') {
        d.set('rd', 'active');
        d.label('rd', 'Slot 满 8/8', '超限进延迟队列 5s→30s');
        setBadge(d, 'rd', 'INCR>8 退回', 'violet');
        d.set(['w1', 'w2'], 'good');
        setBadge(d, 'w1', '8 / 8 满', 'violet'); setBadge(d, 'w2', '队列隔离', 'good');
        d.set('al', 'warn'); setBadge(d, 'al', '水位告警', 'warn');
        tightNote(d, 'n', { x: 460, y: 292, tone: 'violet', text: '防线生效：INCR/DECR 守住不超卖 · 超限走延迟队列重投 · 调试不挤占例行调度' });
        loop(sc, async () => {
          await d.send(sc, 'rw1', { tone: 'violet', label: '满→延迟', dur: 620 });
          await d.send(sc, 'rw1', { reverse: true, ghost: true, tone: 'orange', label: '5s重投', dur: 580 });
        }, 320);
      } else if (key === 'dbSlow') {
        d.set('db', 'bad');
        d.label('db', 'MySQL · 慢查询', '3000 万行 · 连接池吃紧');
        setBadge(d, 'db', 'RDS 告警', 'bad');
        d.set(['w1d', 'w2d'], 'warn');
        d.set('al', 'hot'); setBadge(d, 'al', '告警响', 'bad');
        d.set('da', 'flow');
        tightNote(d, 'n', { x: 460, y: 292, tone: 'bad', text: '重点验证：status + queue_id 复合索引生效 · 找到 RDS 告警水位 · 恢复后积压能消化' });
        loop(sc, async () => {
          await Promise.all([
            d.send(sc, 'w1d', { tone: 'orange', label: '慢SQL', dur: 820 }),
            d.send(sc, 'da', { tone: 'red', dur: 480, delay: 260 }),
          ]);
        }, 360);
      }
    }

    const keys = ['killWorker', 'redisDown', 'netDelay', 'storm', 'slotFull', 'dbSlow'];
    const barBtns = keys.map((k) => {
      const b = btn(FAULTS[k].btn, { sm: true, onClick: () => apply(k) });
      btnMap[k] = b;
      return b;
    });
    const resetBtn = btn('↺ 恢复正常', { sm: true, onClick: () => apply('normal') });
    btnMap.normal = resetBtn;

    const readout = h('div', { class: 'dr-ro' },
      h('div', { class: 'dr-ro-top' }, elCat, elAlarm),
      h('div', { class: 'grid c3 dr-ro-grid' },
        h('div', { class: 'dr-ro-card' }, h('div', { class: 'dr-ro-h' }, '① 怎么注入'), elInject),
        h('div', { class: 'dr-ro-card' }, h('div', { class: 'dr-ro-h' }, '② 哪条防线接住了'), elDefense),
        h('div', { class: 'dr-ro-card' }, h('div', { class: 'dr-ro-h' }, '③ 怎么算过（判据）'), elCriteria)),
      h('div', { class: 'dr-demo' }, '演示示意：简化拓扑中 2 台 Worker 的 Slot 分法与代次 g7 / g8 为示意；故障手段、防线与实测数字来自项目文档。'));

    const st = stage({
      bar: [h('b', null, '选择故障'), h('div', { class: 'dr-fbtns' }, barBtns, resetBtn)],
      body: h('div', null, h('div', { class: 'dr-dgwrap' }, d.svg), readout),
      foot: verdict,
    });
    apply('killWorker');
    return st.el;
  }

  /* ============ 07 动手试试 ②：分层压测定位小游戏（Logstash / GetLog） ============ */
  function layerGame(scope) {
    /* 演示数据：固定速率发压 QPS = [20, 40, 60, 80, 100, 120] 下的 P99（ms） */
    const QPS = [20, 40, 60, 80, 100, 120];
    const SCOPES = {
      storage: {
        label: '① 单压存储层', tone: 'violet',
        p99: [42, 48, 54, 62, 72, 84],
        p50: [18, 20, 22, 25, 29, 34],
        cpu: [14, 20, 26, 33, 41, 49],
        wait: [0, 0, 1, 2, 3, 5],
        nodes: { api: 'off', agg: 'off', store: 'active', up: 'off' },
        nodeTxt: { api: '未接入', agg: '未接入', store: '正在单压', up: '未接入' },
        hint: (qps, p99) => '最底层存储稳得很：当前 ' + qps + ' QPS 下 P99 仅 ' + p99 + ' ms（满压 120 QPS 也只有 84 ms，演示），CPU 和排队都健康。<b>排除存储瓶颈</b>，继续往上接一层。',
      },
      aggMock: {
        label: '② 聚合层 + 挡板数据', tone: 'blue',
        p99: [85, 96, 110, 126, 145, 168],
        p50: [42, 48, 55, 63, 72, 82],
        cpu: [18, 25, 32, 39, 46, 54],
        wait: [1, 2, 3, 5, 7, 10],
        nodes: { api: 'off', agg: 'active', store: 'good', up: 'mock' },
        nodeTxt: { api: '未接入', agg: '正在加压', store: '已验证正常', up: '挡板数据 Mock' },
        hint: (qps, p99) => '把上下游日志换成<b>秒回的挡板数据</b>来压 Logstash 聚合层：当前 ' + qps + ' QPS 下 P99 ' + p99 + ' ms（满压 120 QPS 仅 168 ms，演示），曲线依然平缓。说明聚合层自己「算」得并不慢。',
      },
      aggReal: {
        label: '③ 接入真实上下游', tone: 'bad',
        p99: [175, 260, 520, 1180, 1790, 2150],
        p50: [72, 95, 165, 320, 480, 620],
        cpu: [20, 24, 27, 29, 28, 26],
        wait: [4, 14, 46, 138, 265, 390],
        nodes: { api: 'warn', agg: 'bad', store: 'good', up: 'warn' },
        nodeTxt: { api: '被拖慢', agg: '⚠️ 挂起等待', store: '正常', up: '真实上下游（大批量变慢）' },
        hint: (qps, p99, cpu, wt, idx) => idx < 2
          ? '当前 ' + qps + ' QPS 压力尚低（演示 P99 ' + p99 + ' ms，等待 ' + wt + ' 个）。把滑块拉到 80–120 QPS 或点「阶梯加压」，看 60 QPS 后曲线陡然拐弯、P99 飙到基线约 10 倍。'
          : '<b>拐点出现了！</b>60 QPS 后 P99 陡然飙升到基线<b>约 10 倍</b>。看诊断仪：当前 ' + qps + ' QPS 下 <b>CPU 只有 ' + cpu + '%，挂起等待却飙到 ' + wt + ' 个</b>（满压近 400 个，演示）——它在「等」，不在「算」！',
      },
      fixed: {
        label: '④ 修复后复测', tone: 'good',
        p99: [110, 128, 148, 172, 198, 228],
        p50: [48, 56, 65, 76, 88, 102],
        cpu: [22, 30, 38, 46, 55, 64],
        wait: [1, 2, 3, 5, 7, 9],
        nodes: { api: 'good', agg: 'good', store: 'good', up: 'good' },
        nodeTxt: { api: 'QPS 100+ ✓', agg: '先吐已到 · 后追加', store: '正常', up: '真实上下游' },
        hint: () => '<b>修复验证通过：</b>研发改成「先输出已到日志，下游完成后再追加」，不再死等全收齐。同量级复测 P99 回到基线，线上修复后 QPS 达 <b style="white-space:nowrap">100+</b>。',
      },
    };
    const ORDER_KEYS = ['storage', 'aggMock', 'aggReal', 'fixed'];

    let curScope = 'storage', qIdx = 4, sweepRun = null;
    const tested = new Set(['storage']);

    /* 顶部 4 节点链路状态条（HTML Flex/Grid，手机自适应） */
    const nodeEls = {};
    const NODES_META = [
      ['api', '🔌', 'GetLog 接口', '查询入口'],
      ['agg', '🪵', 'Logstash 聚合', '汇聚上下游日志'],
      ['store', '💾', '底层存储', '日志持久化'],
      ['up', '🌊', '上下游日志源', '引擎执行 + 上游输入'],
    ];
    const pipeEl = h('div', { class: 'dr-pipe' }, NODES_META.map(([id, ico, name, role], i) => {
      const sub = h('span', { class: 'dr-pn-st' });
      const card = h('div', { class: 'dr-pn' }, h('b', null, h('span', { class: 'dr-ico' }, ico), name), h('small', null, role), sub);
      nodeEls[id] = { card, sub };
      return [i ? h('span', { class: 'dr-parr', 'aria-hidden': 'true' }, i === 3 ? '↔' : '→') : null, card];
    }));

    /* 左侧 SVG：P99 拐点曲线（多条曲线叠加，方便比较哪层先拐弯） */
    const CW = 460, CH = 248, PAD = { l: 54, r: 32, t: 18, b: 36 };
    const YMAX = 2400;
    const cX = (i) => PAD.l + (i / (QPS.length - 1)) * (CW - PAD.l - PAD.r);
    const cY = (v) => PAD.t + (1 - clamp(v, 0, YMAX) / YMAX) * (CH - PAD.t - PAD.b);
    const chartSvg = s('svg', { class: 'dr-chart', viewBox: '0 0 ' + CW + ' ' + CH });
    const gGrid = s('g', { class: 'dr-cgrid' });
    [0, 600, 1200, 1800, 2400].forEach((v) => {
      const y = cY(v);
      gGrid.appendChild(s('line', { x1: PAD.l, x2: CW - PAD.r, y1: y, y2: y }));
      gGrid.appendChild(s('text', { x: PAD.l - 8, y: y + 4, 'text-anchor': 'end' }, v + 'ms'));
    });
    QPS.forEach((q, i) => {
      gGrid.appendChild(s('text', { x: cX(i), y: CH - 10, 'text-anchor': 'middle' }, q + ' QPS'));
    });
    /* 正常基线参考虚线（200ms 示意；名称放在图例，不与曲线重叠） */
    gGrid.appendChild(s('line', { class: 'dr-cbase', x1: PAD.l, x2: CW - PAD.r, y1: cY(200), y2: cY(200) }));
    chartSvg.appendChild(gGrid);

    const gLines = s('g');
    const gMarker = s('g');
    const vLine = s('line', { class: 'dr-cvline', y1: PAD.t, y2: CH - PAD.b });
    const curDot = s('circle', { class: 'dr-cdot', r: 6 });
    const curTip = s('text', { class: 'dr-ctip' });
    gMarker.append(vLine, curDot, curTip);
    chartSvg.append(gLines, gMarker);

    /* 右侧 RED + USE 实时诊断仪 */
    const mQps = h('b'), mP99 = h('b'), mRatio = h('span', { class: 'dr-ratio' }), mP50 = h('b');
    const bCpu = h('i'), vCpu = h('b'), bWait = h('i'), vWait = h('b');
    const useNote = h('div', { class: 'dr-usenote' });
    const diagBox = h('div', { class: 'dr-diag' },
      h('div', { class: 'dr-diag-h' }, '请求侧（RED · 固定速率开环发压 · 演示数据）'),
      h('div', { class: 'dr-kv3' },
        h('div', null, h('span', null, '发压速率'), mQps),
        h('div', null, h('span', null, 'P50（演示）'), mP50),
        h('div', null, h('span', null, 'P99（演示）'), h('div', { class: 'dr-p99v' }, mP99, mRatio))),
      h('div', { class: 'dr-diag-h', style: { marginTop: '12px' } }, '资源侧（USE · 看在「算」还是在「等」· 演示）'),
      h('div', { class: 'dr-meter' }, h('span', null, 'CPU 使用率'), h('div', { class: 'dr-mtrack' }, bCpu), vCpu),
      h('div', { class: 'dr-meter' }, h('span', null, '挂起等待请求'), h('div', { class: 'dr-mtrack' }, bWait), vWait),
      useNote);

    const hintEl = h('div', { class: 'dr-verdict' });

    /* 底部小挑战：指认瓶颈 */
    const guessMsg = h('div', { class: 'dr-guess-msg' }, '提示：依次点开 ① → ② → ③，再对照诊断仪里 CPU 与挂起请求的变化，选出真正的瓶颈。');
    const GUESSES = [
      { t: '底层存储慢（磁盘 IO 打满）', ok: false, why: '不对。第 ① 步单压底层存储时 P99 平缓，控制变量已经把存储排除了。' },
      { t: 'Logstash CPU 算力不够（解析太重）', ok: false, why: '不对。第 ② 步接挡板压聚合层也正常；而且第 ③ 步 P99 飙到约 10 倍时 CPU 依然不高（演示仅 ~28%），明显不是算力不够。' },
      { t: '聚合层在死等上下游日志全收齐才返回', ok: true, why: '正中根因！CPU 不高、等待请求堆积，属于典型的「在等不在算」（Off-CPU 阻塞）。真实代码里正是日志服务等上下游全收齐才整体展示；改成「先输出已到部分、下游完成后追加」后，点 ④ 看修复曲线！' },
    ];
    const guessBtns = GUESSES.map((g) => {
      const b = btn(g.t, { sm: true, onClick: () => {
        guessBtns.forEach((x) => x.classList.remove('ok', 'no'));
        b.classList.add(g.ok ? 'ok' : 'no');
        guessMsg.className = 'dr-guess-msg ' + (g.ok ? 'good' : 'bad');
        guessMsg.innerHTML = (g.ok ? '✅ ' : '❌ ') + g.why;
      } });
      return b;
    });

    function paint() {
      const sc = SCOPES[curScope];
      tested.add(curScope);

      /* 链路节点状态 */
      NODES_META.forEach(([id]) => {
        const st = sc.nodes[id];
        nodeEls[id].card.className = 'dr-pn st-' + st;
        nodeEls[id].sub.textContent = sc.nodeTxt[id];
      });

      /* 叠加绘制已测试过的各层曲线 */
      gLines.textContent = '';
      ORDER_KEYS.forEach((k) => {
        if (!tested.has(k)) return;
        const item = SCOPES[k];
        const isCur = k === curScope;
        const maxI = isCur ? qIdx : QPS.length - 1;
        let pathD = '';
        for (let i = 0; i <= maxI; i++) pathD += (i ? ' L ' : 'M ') + cX(i).toFixed(1) + ' ' + cY(item.p99[i]).toFixed(1);
        const g = s('g', { class: 'tone-' + item.tone + (isCur ? ' is-cur' : ' is-old') });
        if (maxI > 0) g.appendChild(s('path', { class: 'dr-cpath', d: pathD }));
        for (let i = 0; i <= maxI; i++) g.appendChild(s('circle', { class: 'dr-cpt', cx: cX(i), cy: cY(item.p99[i]), r: isCur ? 3.8 : 2.8 }));
        gLines.appendChild(g);
      });

      /* 当前点标线与标签（避开 200ms 虚线和竖向标线） */
      const x = cX(qIdx), p99 = sc.p99[qIdx], y = cY(p99);
      vLine.setAttribute('x1', x); vLine.setAttribute('x2', x);
      curDot.setAttribute('cx', x); curDot.setAttribute('cy', y);
      curDot.setAttribute('class', 'dr-cdot tone-' + sc.tone);
      curTip.setAttribute('x', qIdx >= 3 ? x - 10 : x + 10);
      curTip.setAttribute('y', p99 < 260 ? cY(200) - 10 : Math.max(PAD.t + 14, y - 10));
      curTip.setAttribute('text-anchor', qIdx >= 3 ? 'end' : 'start');
      curTip.textContent = p99 + 'ms';

      /* 右侧 RED + USE 仪表 */
      const cpu = sc.cpu[qIdx], wt = sc.wait[qIdx];
      const ratio = (p99 / 200).toFixed(1);
      mQps.textContent = QPS[qIdx] + ' QPS';
      mP50.textContent = sc.p50[qIdx] + ' ms';
      mP99.textContent = p99 + ' ms';
      mRatio.textContent = p99 >= 1000 ? '≈ ' + Math.round(p99 / 200) + '× 基线' : ratio + '× 基线';
      mRatio.className = 'dr-ratio ' + (p99 >= 1000 ? 'bad' : p99 >= 400 ? 'warn' : 'good');
      bCpu.style.width = cpu + '%';
      bCpu.className = cpu > 75 ? 'bad' : 'good';
      vCpu.textContent = cpu + '%';
      const wtPct = clamp((wt / 400) * 100, 0, 100);
      bWait.style.width = wt > 0 ? 'max(10px, ' + wtPct.toFixed(1) + '%)' : '0%';
      bWait.className = wt > 80 ? 'bad' : wt > 20 ? 'warn' : 'good';
      vWait.textContent = wt + ' 个';

      if (curScope === 'aggReal' && qIdx >= 3) {
        useNote.className = 'dr-usenote bad';
        useNote.innerHTML = '<b>异常特征：</b>CPU 不高（' + cpu + '%），但等待中的请求飙到 <b>' + wt + ' 个</b>。光看 CPU 火焰图查不出来，必须看<b>线程栈和队列积压</b>。';
      } else if (curScope === 'fixed') {
        useNote.className = 'dr-usenote good';
        useNote.innerHTML = '<b>流式返回生效：</b>已到达日志先吐出去，不再整批阻塞，挂起等待回到个位数（当前 ' + wt + ' 个）。';
      } else {
        useNote.className = 'dr-usenote';
        useNote.innerHTML = '当前资源与排队平稳。拉高 QPS 滑块或点「阶梯加压」，观察曲线是否拐弯。';
      }

      hintEl.className = 'dr-verdict ' + (sc.tone === 'bad' ? 'bad' : sc.tone === 'good' ? 'good' : '');
      hintEl.innerHTML = sc.hint(QPS[qIdx], p99, cpu, wt, qIdx);
    }

    const qSlider = slider({
      label: '发压速率', min: 0, max: QPS.length - 1, step: 1, value: qIdx,
      fmt: (i) => QPS[i] + ' QPS',
      onInput: (i) => { if (sweepRun) sweepRun.dispose(); qIdx = i; paint(); },
    });

    const scopeSeg = seg({
      options: ORDER_KEYS.map((k) => ({ value: k, label: SCOPES[k].label })),
      value: curScope,
      onChange: (k) => { if (sweepRun) sweepRun.dispose(); curScope = k; paint(); },
    });

    async function sweep() {
      if (sweepRun) sweepRun.dispose();
      const sc = sweepRun = scope.child();
      for (let i = 0; i < QPS.length; i++) {
        qIdx = i;
        qSlider.set(i);
        paint();
        await sc.sleep(360);
      }
    }

    const st = stage({
      bar: [
        scopeSeg,
        h('span', { class: 'grow' }),
        qSlider,
        btn('▶ 阶梯加压', { kind: 'primary', sm: true, onClick: sweep }),
      ],
      body: h('div', null,
        pipeEl,
        h('div', { class: 'grid c2 dr-lg-main' },
          h('div', { class: 'dr-chart-box' },
            h('div', { class: 'dr-cap' }, 'P99 时延曲线（保留已测各层，对比谁先拐弯）'),
            chartSvg,
            legend([
              { tone: 'violet', label: '① 单压存储', shape: 'line' },
              { tone: 'blue', label: '② 聚合+挡板', shape: 'line' },
              { tone: 'bad', label: '③ 接真实上下游', shape: 'line' },
              { tone: 'good', label: '④ 修复后', shape: 'line' },
              { tone: 'gray', label: '200ms 基线（示意）', shape: 'line' },
            ]),
            h('div', { class: 'dr-demo' }, '演示数据：曲线毫秒数、QPS、CPU 与等待请求数均为示意，用来还原「逐层隔离、在聚合层看到 P99 劣化约\u00a010\u00a0倍」的定位过程。')),
          diagBox),
        h('div', { class: 'dr-guess' },
          h('div', { class: 'dr-cap' }, '🎯 测完 ① ② ③，你指认瓶颈在哪？'),
          h('div', { class: 'row' }, guessBtns),
          guessMsg)),
      foot: hintEl,
    });
    paint();
    return st.el;
  }

  /* ============ 页面注册 ============ */
  Viz.register({
    id: 'drill', group: 'qa', icon: '🧯',
    title: '故障演练与压测：主动把系统搞坏，看它兜不兜得住',
    short: '故障演练与压测',
    tags: ['故障注入', 'RTO 验收', '分层压测'],
    lead: '正常功能都通过，只证明「没出事时能跑」。线上真正要命的是节点挂了、网络慢了、洪峰来了。这一页讲怎么<b>主动把系统搞坏</b>，怎么用数据验收恢复时长（RTO），以及怎么靠<b>分层压测</b>把变慢 10 倍的瓶颈一层层挖出来。',
    resume: '组织 JobManager 四类 20+ 故障场景演练，发现 26 个缺陷；通过 Logstash 分层压测定位 GetLog P99 劣化约 10 倍，推动 9 项优化落地，日志稳定性问题降为 0。',
    css: `
.m-drill .dr-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-drill .dr-verdict.good { border-left-color: var(--good); }
.m-drill .dr-verdict.bad { border-left-color: var(--bad); }
.m-drill .dr-verdict.warn { border-left-color: var(--warn); }
.m-drill .dr-demo { font-size: 12px; color: var(--text-3); margin-top: 8px; line-height: 1.55; }
.m-drill .dr-cap { font-size: 12.5px; font-weight: 650; color: var(--text-2); margin-bottom: 8px; }
.m-drill .dr-xscroll { overflow-x: auto; }
.m-drill .dr-xscroll .tbl { min-width: 680px; }
.m-drill .dr-xscroll .tbl td:first-child { font-weight: 600; white-space: nowrap; }

/* 核心动画 SVG 时间轴 */
.m-drill .dr-tl-box { fill: var(--surface-2); stroke: var(--border); stroke-width: 1.2; }
.m-drill .dr-tl-title { fill: var(--text); font-size: 12.5px; font-weight: 650; }
.m-drill .dr-tl-tag { fill: var(--c-blue); font-size: 12px; font-weight: 650; }
.m-drill .dr-tl-axis { stroke: var(--border-strong); stroke-width: 2; stroke-linecap: round; }
.m-drill .dr-tl-dot { fill: var(--surface); stroke: var(--border-strong); stroke-width: 2; transition: all 0.3s; }
.m-drill .dr-tl-dot.is-dim { opacity: 0.28; }
.m-drill .dr-tl-dot.is-good { fill: var(--good); stroke: var(--surface); stroke-width: 2; }
.m-drill .dr-tl-dot.is-bad { fill: var(--bad); stroke: var(--surface); stroke-width: 2; }
.m-drill .dr-tl-part { opacity: 0; transition: opacity 0.35s; }
.m-drill .dr-tl-part.show { opacity: 1; }
.m-drill .dr-tl-rto-bg { fill: color-mix(in srgb, var(--bad) 11%, transparent); stroke: color-mix(in srgb, var(--bad) 36%, transparent); stroke-dasharray: 4 3; }
.m-drill .dr-tl-rto-bar { stroke: var(--bad); stroke-width: 2; }
.m-drill .dr-tl-pill-bg { fill: var(--bad); }
.m-drill .dr-tl-rto-txt { fill: #fff; font-size: 11px; font-weight: 700; font-family: var(--mono); text-anchor: middle; dominant-baseline: central; }
.m-drill .dr-tl-pin { stroke: var(--tone, var(--text-3)); stroke-width: 1.8; stroke-dasharray: 3 3; }
.m-drill .dr-tl-lbl { fill: var(--tone, var(--text)); font-size: 11.5px; font-weight: 700; }
.m-drill .dr-tl-sub { fill: var(--text-3); font-size: 10.5px; }
.m-drill .dr-tl-sub.good { fill: var(--good); font-weight: 650; }
.m-drill .dr-tl-brace { fill: none; stroke: var(--good); stroke-width: 1.6; }
.m-drill .dr-tl-recon { fill: color-mix(in srgb, var(--good) 11%, var(--surface)); stroke: color-mix(in srgb, var(--good) 48%, var(--border)); stroke-width: 1.4; }
.m-drill .dr-tl-recon-h { fill: var(--good); font-size: 12px; font-weight: 700; text-anchor: middle; }
.m-drill .dr-tl-recon-b { fill: var(--text); font-size: 11.5px; font-weight: 600; text-anchor: middle; }

/* 故障注入台 */
.m-drill .dr-fbtns { display: flex; flex-wrap: wrap; gap: 6px; flex: 1; }
.m-drill .dr-ro { margin-top: 12px; border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 12px 14px; background: var(--surface-2); }
.m-drill .dr-ro-top { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.m-drill .dr-alarm { display: inline-flex; align-items: center; gap: 8px; padding: 3px 11px; border-radius: 999px; font-size: 12.5px; font-weight: 650; border: 1px solid var(--border); background: var(--surface); color: var(--text-2); }
.m-drill .dr-alarm .dr-led { width: 8px; height: 8px; border-radius: 50%; background: var(--good); flex: none; }
.m-drill .dr-alarm.on { border-color: color-mix(in srgb, var(--bad) 55%, var(--border)); background: color-mix(in srgb, var(--bad) 10%, var(--surface)); color: var(--bad); }
.m-drill .dr-alarm.on .dr-led { background: var(--bad); animation: blink 0.9s ease-in-out infinite; }
.m-drill .dr-ro-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px 12px; }
.m-drill .dr-ro-h { font-size: 12px; font-weight: 700; color: var(--text-3); margin-bottom: 4px; }
.m-drill .dr-ro-b { font-size: 13.5px; color: var(--text-2); line-height: 1.55; }

/* 分层压测小游戏 */
.m-drill .dr-pipe { display: flex; align-items: stretch; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
.m-drill .dr-pn { flex: 1 1 150px; min-width: 0; border: 1.5px solid var(--border); border-radius: var(--radius-sm); padding: 8px 10px; background: var(--surface-2); display: flex; flex-direction: column; gap: 2px; transition: all 0.25s; }
.m-drill .dr-pn b { font-size: 13px; color: var(--text); display: inline-flex; align-items: center; gap: 5px; }
.m-drill .dr-ico { flex: none; }
.m-drill .dr-pn small { font-size: 11.5px; color: var(--text-3); }
.m-drill .dr-pn-st { margin-top: 4px; font-size: 11.5px; font-weight: 650; font-family: var(--mono); color: var(--text-2); }
.m-drill .dr-pn.st-off { opacity: 0.58; border-style: dashed; }
.m-drill .dr-pn.st-mock { border-style: dashed; border-color: var(--c-violet); background: color-mix(in srgb, var(--c-violet) 9%, var(--surface)); }
.m-drill .dr-pn.st-mock .dr-pn-st { color: var(--c-violet); }
.m-drill .dr-pn.st-active { border-color: var(--c-blue); background: color-mix(in srgb, var(--c-blue) 10%, var(--surface)); }
.m-drill .dr-pn.st-active .dr-pn-st { color: var(--c-blue); }
.m-drill .dr-pn.st-good { border-color: var(--good); background: color-mix(in srgb, var(--good) 9%, var(--surface)); }
.m-drill .dr-pn.st-good .dr-pn-st { color: var(--good); }
.m-drill .dr-pn.st-warn { border-color: var(--warn); background: color-mix(in srgb, var(--warn) 12%, var(--surface)); }
.m-drill .dr-pn.st-warn .dr-pn-st { color: var(--c-orange); }
.m-drill .dr-pn.st-bad { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 12%, var(--surface)); }
.m-drill .dr-pn.st-bad .dr-pn-st { color: var(--bad); }
.m-drill .dr-parr { display: flex; align-items: center; color: var(--text-3); font-weight: 700; font-size: 15px; }
@media (max-width: 720px) { .m-drill .dr-parr { display: none; } }

.m-drill .dr-lg-main { align-items: stretch; }
.m-drill .dr-chart-box, .m-drill .dr-diag { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 12px 14px; background: var(--surface); min-width: 0; display: flex; flex-direction: column; }
.m-drill svg.dr-chart { display: block; width: 100%; height: auto; margin-bottom: 8px; }
.m-drill .dr-cgrid line { stroke: var(--border); stroke-width: 1; }
.m-drill .dr-cgrid text { fill: var(--text-3); font-size: 11.5px; font-family: var(--mono); }
.m-drill .dr-cgrid .dr-cbase { stroke: var(--text-3); stroke-dasharray: 4 4; stroke-width: 1.3; opacity: 0.72; }
.m-drill .dr-cpath { fill: none; stroke: var(--tone); stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
.m-drill .dr-cpt { fill: var(--tone); stroke: var(--surface); stroke-width: 1.5; }
.m-drill g.is-old { opacity: 0.42; }
.m-drill .dr-cvline { stroke: var(--border-strong); stroke-width: 1.2; stroke-dasharray: 3 3; }
.m-drill .dr-cdot { fill: var(--tone); stroke: var(--surface); stroke-width: 2.2; }
.m-drill .dr-ctip { fill: var(--text); font-size: 11.5px; font-weight: 700; font-family: var(--mono); paint-order: stroke; stroke: var(--surface); stroke-width: 5px; stroke-linejoin: round; }

.m-drill .dr-diag-h { font-size: 12px; font-weight: 700; color: var(--text-3); margin-bottom: 8px; }
.m-drill .dr-kv3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.m-drill .dr-kv3 > div { background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px; padding: 8px 10px; }
.m-drill .dr-kv3 span { display: block; font-size: 11.5px; color: var(--text-3); }
.m-drill .dr-kv3 b { font-family: var(--mono); font-size: 16px; color: var(--text); }
.m-drill .dr-p99v { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; }
.m-drill .dr-ratio { display: inline-block; font-family: var(--mono); font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 999px; }
.m-drill .dr-ratio.good { background: color-mix(in srgb, var(--good) 14%, var(--surface)); color: var(--good); }
.m-drill .dr-ratio.warn { background: color-mix(in srgb, var(--warn) 18%, var(--surface)); color: var(--c-orange); }
.m-drill .dr-ratio.bad { background: color-mix(in srgb, var(--bad) 15%, var(--surface)); color: var(--bad); }
.m-drill .dr-meter { display: grid; grid-template-columns: 92px minmax(0, 1fr) 54px; gap: 8px; align-items: center; font-size: 12.5px; color: var(--text-2); margin-bottom: 8px; }
.m-drill .dr-meter b { font-family: var(--mono); text-align: right; color: var(--text); white-space: nowrap; }
.m-drill .dr-mtrack { height: 11px; border-radius: 6px; background: var(--surface-3); overflow: hidden; }
.m-drill .dr-mtrack i { display: block; height: 100%; border-radius: 6px; transition: width 0.25s; background: var(--good); }
.m-drill .dr-mtrack i.warn { background: var(--warn); }
.m-drill .dr-mtrack i.bad { background: var(--bad); }
.m-drill .dr-usenote { margin-top: auto; padding: 8px 10px; border-radius: 8px; font-size: 13px; color: var(--text-2); background: var(--surface-2); border: 1px solid var(--border); }
.m-drill .dr-usenote.bad { border-color: color-mix(in srgb, var(--bad) 50%, var(--border)); background: color-mix(in srgb, var(--bad) 8%, var(--surface)); color: var(--text); }
.m-drill .dr-usenote.good { border-color: color-mix(in srgb, var(--good) 50%, var(--border)); background: color-mix(in srgb, var(--good) 8%, var(--surface)); }

.m-drill .dr-guess { margin-top: 12px; padding: 12px 14px; border: 1px dashed var(--border-strong); border-radius: var(--radius-sm); background: var(--surface-2); }
.m-drill .dr-guess .btn.ok { border-color: var(--good); background: color-mix(in srgb, var(--good) 12%, var(--surface)); }
.m-drill .dr-guess .btn.no { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 10%, var(--surface)); }
.m-drill .dr-guess-msg { margin-top: 8px; font-size: 13.5px; color: var(--text-2); }
.m-drill .dr-guess-msg.good { color: var(--text); }
.m-drill .dr-guess-msg.bad { color: var(--bad); }
.m-drill .bars .bar-row .bf { max-width: calc(100% - 250px); }
.m-drill .dr-chart-box .legend span.tone-gray i.line { background: repeating-linear-gradient(90deg, var(--text-3) 0 4px, transparent 4px 7px); }

/* 深色模式对比度适配（全走 token） */
:root[data-theme="dark"] .m-drill { --bad: var(--c-red); }
:root[data-theme="dark"] .m-drill a { color: color-mix(in srgb, var(--c-blue) 62%, var(--text)); }
:root[data-theme="dark"] .m-drill code { background: var(--surface-3); border-color: var(--border-strong); color: var(--text); }
:root[data-theme="dark"] .m-drill .muted,
:root[data-theme="dark"] .m-drill .sec > .sec-h .no,
:root[data-theme="dark"] .m-drill .sec > .sec-h .hint,
:root[data-theme="dark"] .m-drill .metric .mn,
:root[data-theme="dark"] .m-drill .bar-row .bn,
:root[data-theme="dark"] .m-drill .tbl th,
:root[data-theme="dark"] .m-drill .player-narr .pc,
:root[data-theme="dark"] .m-drill .player-steps button:not(.on),
:root[data-theme="dark"] .m-drill .ba .ba-arrow,
:root[data-theme="dark"] .m-drill .dr-kv3 span,
:root[data-theme="dark"] .m-drill .dr-diag-h,
:root[data-theme="dark"] .m-drill .dr-demo,
:root[data-theme="dark"] .m-drill .dr-pn small { color: color-mix(in srgb, var(--text-2) 72%, var(--text-3)); }
:root[data-theme="dark"] .m-drill .muted b { color: var(--text-2); }
:root[data-theme="dark"] .m-drill .sec > .sec-h .no { border-color: var(--border-strong); }
:root[data-theme="dark"] .m-drill .dr-ro-h { color: var(--text); }
:root[data-theme="dark"] .m-drill .btn[disabled] { opacity: 0.56; }
:root[data-theme="dark"] .m-drill .seg button.on { background: color-mix(in srgb, var(--accent) 18%, var(--surface-3)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 52%, var(--border-strong)), var(--shadow-sm); }
:root[data-theme="dark"] .m-drill .ba .card.tone-bad,
:root[data-theme="dark"] .m-drill .ba .chip.tone-bad,
:root[data-theme="dark"] .m-drill .chip.tone-bad { --tone: var(--c-red); }
:root[data-theme="dark"] .m-drill .ba .chip.tone-good { --tone: color-mix(in srgb, var(--good) 72%, var(--text)); }
:root[data-theme="dark"] .m-drill .callout .co-b b,
:root[data-theme="dark"] .m-drill .callout .co-b strong { color: var(--text); }
:root[data-theme="dark"] .m-drill .callout.tone-serious { --tone: var(--c-red); }
:root[data-theme="dark"] .m-drill .callout.tone-serious .co-ico { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--text) 14%, var(--surface)); font-size: 16px; }
:root[data-theme="dark"] .m-drill .dg .nd .sb { fill: color-mix(in srgb, var(--text-2) 82%, var(--text-3)); }
:root[data-theme="dark"] .m-drill .dg .nd.is-off .sh { fill: var(--surface); stroke: var(--border-strong); }
:root[data-theme="dark"] .m-drill .dg .nd.is-off .lb { fill: var(--text-2); }
:root[data-theme="dark"] .m-drill .dg .nd.is-off .sb { fill: color-mix(in srgb, var(--text-2) 72%, var(--text-3)); }
:root[data-theme="dark"] .m-drill .dg .eg { color: color-mix(in srgb, var(--text-2) 48%, var(--border-strong)); }
:root[data-theme="dark"] .m-drill .dg .eg.is-off { color: var(--border-strong); opacity: 1; }
:root[data-theme="dark"] .m-drill .dg .bdg rect { fill: color-mix(in srgb, var(--tone, var(--text)) 64%, var(--bg)); }
:root[data-theme="dark"] .m-drill .dg .bdg.tone-warn rect { fill: color-mix(in srgb, var(--c-yellow) 52%, var(--bg)); }
:root[data-theme="dark"] .m-drill .dg .tk rect,
:root[data-theme="dark"] .m-drill .dg .tk circle { fill: color-mix(in srgb, var(--tone, var(--c-blue)) 72%, var(--bg)); }
:root[data-theme="dark"] .m-drill .player-steps button.on i { background: color-mix(in srgb, var(--accent) 68%, var(--bg)); }
:root[data-theme="dark"] .m-drill .dr-tl-axis { stroke: color-mix(in srgb, var(--text-2) 50%, var(--border-strong)); }
:root[data-theme="dark"] .m-drill .dr-tl-dot.is-dim { opacity: 0.68; stroke: color-mix(in srgb, var(--text-2) 45%, var(--border-strong)); }
:root[data-theme="dark"] .m-drill .dr-tl-tag { fill: color-mix(in srgb, var(--c-blue) 62%, var(--text)); }
:root[data-theme="dark"] .m-drill .dr-tl-part.tone-bad { --tone: color-mix(in srgb, var(--c-red) 82%, var(--text)); }
:root[data-theme="dark"] .m-drill .dr-tl-part.tone-orange { --tone: color-mix(in srgb, var(--c-orange) 72%, var(--text)); }
:root[data-theme="dark"] .m-drill .dr-tl-part.tone-blue { --tone: color-mix(in srgb, var(--c-blue) 66%, var(--text)); }
:root[data-theme="dark"] .m-drill .dr-tl-part.tone-good,
:root[data-theme="dark"] .m-drill .dr-tl-sub.good,
:root[data-theme="dark"] .m-drill .dr-tl-recon-h { --tone: color-mix(in srgb, var(--good) 68%, var(--text)); fill: color-mix(in srgb, var(--good) 68%, var(--text)); }
:root[data-theme="dark"] .m-drill .dr-tl-pill-bg { fill: color-mix(in srgb, var(--c-red) 62%, var(--bg)); }
:root[data-theme="dark"] .m-drill .dr-alarm.on { color: color-mix(in srgb, var(--c-red) 80%, var(--text)); border-color: color-mix(in srgb, var(--c-red) 62%, var(--border)); background: color-mix(in srgb, var(--c-red) 14%, var(--surface)); }
:root[data-theme="dark"] .m-drill .dr-alarm.on .dr-led { background: var(--c-red); }
:root[data-theme="dark"] .m-drill .dr-pn.st-off { opacity: 1; background: var(--bg); border-color: var(--border-strong); }
:root[data-theme="dark"] .m-drill .dr-pn.st-off b { color: var(--text-2); }
:root[data-theme="dark"] .m-drill .dr-pn.st-off small,
:root[data-theme="dark"] .m-drill .dr-pn.st-off .dr-pn-st { color: color-mix(in srgb, var(--text-2) 66%, var(--text-3)); }
:root[data-theme="dark"] .m-drill .dr-pn.st-active .dr-pn-st { color: color-mix(in srgb, var(--c-blue) 62%, var(--text)); }
:root[data-theme="dark"] .m-drill .dr-pn.st-good .dr-pn-st { color: color-mix(in srgb, var(--good) 68%, var(--text)); }
:root[data-theme="dark"] .m-drill .dr-pn.st-warn .dr-pn-st { color: color-mix(in srgb, var(--warn) 78%, var(--text)); }
:root[data-theme="dark"] .m-drill .dr-pn.st-bad .dr-pn-st { color: color-mix(in srgb, var(--c-red) 80%, var(--text)); }
:root[data-theme="dark"] .m-drill .dr-pn.st-mock .dr-pn-st { color: color-mix(in srgb, var(--c-violet) 72%, var(--text)); }
:root[data-theme="dark"] .m-drill .dr-cgrid line { stroke: color-mix(in srgb, var(--border-strong) 62%, var(--surface)); }
:root[data-theme="dark"] .m-drill .dr-cgrid text { fill: color-mix(in srgb, var(--text-2) 74%, var(--text-3)); }
:root[data-theme="dark"] .m-drill .dr-cgrid .dr-cbase { stroke: color-mix(in srgb, var(--text-2) 55%, var(--border-strong)); }
:root[data-theme="dark"] .m-drill g.is-old { opacity: 0.62; }
:root[data-theme="dark"] .m-drill .dr-mtrack { border: 1px solid var(--border); }
:root[data-theme="dark"] .m-drill .dr-ratio.good { color: color-mix(in srgb, var(--good) 68%, var(--text)); }
:root[data-theme="dark"] .m-drill .dr-ratio.warn { color: color-mix(in srgb, var(--warn) 78%, var(--text)); }
:root[data-theme="dark"] .m-drill .dr-ratio.bad,
:root[data-theme="dark"] .m-drill .dr-guess-msg.bad { color: color-mix(in srgb, var(--c-red) 80%, var(--text)); }
:root[data-theme="dark"] .m-drill .quiz .qo button:not(.ok):not(.no) { background: var(--surface-2); border-color: color-mix(in srgb, var(--border-strong) 75%, var(--border)); }
:root[data-theme="dark"] .m-drill .quiz .qo button:not(.ok):not(.no):hover { background: var(--surface-3); border-color: var(--border-strong); }
:root[data-theme="dark"] .m-drill .quiz .qo button.ok,
:root[data-theme="dark"] .m-drill .quiz .qo button.ok:hover { border-color: color-mix(in srgb, var(--good) 72%, var(--text)); background: color-mix(in srgb, var(--good) 16%, var(--surface-2)); }
:root[data-theme="dark"] .m-drill .quiz .qo button.no,
:root[data-theme="dark"] .m-drill .quiz .qo button.no:hover { border-color: var(--c-red); background: color-mix(in srgb, var(--c-red) 15%, var(--surface-2)); }

@media (max-width: 720px) {
  .m-drill .sec > .sec-h { align-items: flex-start; }
  .m-drill .sec > .sec-h .no { margin-top: 3px; transform: none; }
  .m-drill .stage-bar > b { flex-basis: 100%; }
  .m-drill .ba .card h4 { flex-wrap: wrap; row-gap: 4px; }
  .m-drill .slider { width: 100%; }
  .m-drill .slider > span, .m-drill .slider output { white-space: nowrap; }
  .m-drill .slider input[type="range"] { flex: 1; min-width: 80px; width: auto; }
  .m-drill .dr-dgwrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
  .m-drill .dr-dgwrap::before { content: "← 左右滑动看全图 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 4px; }
  .m-drill .dr-xscroll::before { content: "← 左右滑动看全表 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 6px; }
  .m-drill .dr-xscroll .tbl { min-width: 580px; }
  .m-drill .dr-kv3 { grid-template-columns: minmax(0, 1fr); }
  .m-drill .bars .bar-row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .m-drill .bars .bar-row .bl { text-align: left; }
  .m-drill .bars .bar-row .bt { height: auto; flex-wrap: wrap; gap: 4px 8px; }
  .m-drill .bars .bar-row .bf { max-width: calc(100% - 84px); }
  .m-drill .bars .bar-row .bn { white-space: normal; flex-basis: 100%; }
}
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：消防演习 + 电梯承重测试', '新大楼修好后，带人走一遍安全通道，只能证明<b>「路通着」</b>。真正的消防演习，是主动拉闸断电、封掉一个楼梯口、拉响警报，看应急灯亮不亮、多久能撤完、最后点名少没少人。而电梯上线前还要往里塞满沙袋，看多重会报警停载，这就是压测。<br>这里：走一遍通道 = 正常功能与切换演练；拉闸封楼梯 = 故障注入；应急照明 = 降级与应急模式；全员撤离耗时 = RTO；撤完点名一个不缺 = 事后对账（RPO）；往电梯塞沙袋 = 性能压测。'),
          metrics([
            { v: '15', u: '个场景', l: 'JobManager 2.0 故障演练', n: '团队口径；分资源隔离、高并发、业务异常、机器异常四类', tone: 'blue' },
            { v: '26 / 12', l: '问题与待改进项 / 缺陷', n: '团队口径；26 个问题中含缺陷 12 个（4 个 P0、8 个 P1）', tone: 'orange' },
            { v: '2', u: '例 P1', l: '上线后巡检拦截', n: '我提的；本人负责存量任务行为回归与部分压测', tone: 'violet' },
            { v: '≈ 10×', l: 'GetLog P99 劣化定位', n: '参与定位；9 项改进闭环 5 项，Q3 日志稳定性问题 <span style="white-space:nowrap">2 → 0</span>', tone: 'aqua' },
          ]),
          callout('info', '前情与分工说明', 'JobManager 2.0 「推改拉」的架构原理、Slot 与三道防线见 <a href="#/jobmanager">JobManager 2.0 页</a>，这里不再重复讲架构，专讲<b>故障演练、RTO 验收与性能压测</b>。JobManager 2.0 演练是团队项目，本人负责存量任务行为回归和部分压测场景；日志压测本人参与定位。')),

        section('为什么要主动注入故障？场景怎么设计才全？', { hint: '不是拍脑袋，也不是只靠事故反推' },
          beforeAfter({
            beforeTag: '切换演练 / 正常测试', afterTag: '故障演练（混沌工程）',
            before: { title: '只证明「路走得通」', html: '<ul><li>按剧本顺利走完一遍流程，一切顺利通过</li><li>一旦线上真的机器挂了、Redis 慢了、流量暴涨，兜底逻辑从没被真实触发过</li></ul>' },
            after: { title: '证明「出事时兜得住」', html: '<ul><li>在可控范围里<b>主动把节点搞挂、把网络搞慢、把队列打满</b></li><li>提前验证降级、重分配、告警和恢复时间是否真的管用</li></ul>' },
          }),
          h('p', { style: { marginTop: '14px' }, html: '怎么保证演练场景不漏掉致命风险？不能靠「凭经验想想」，也不能只靠「出过什么事故就演什么」（只靠反推会漏掉还没出过事的风险）。成熟做法是<b>正向梳理 + 历史反推</b>，按下面三步梳理并定好规矩才动手：' }),
          cards([
            { icon: '🧭', title: '① 正向梳理：依赖 × 四种故障模式', html: '沿调度链路把每个依赖（JobManager、Worker、Redis、MySQL、MQ、计算引擎）拉出来，逐个问四句话：<b>挂了、慢了、返错、重复</b>会怎样？有没有兜底？（业界叫失效模式分析 FMEA）。再拿历史线上事故回头查漏补缺。', tone: 'blue' },
            { icon: '🗂️', title: '② 按业务风险归成四类', html: '在 JobManager 2.0 演练里，团队把最相关的场景归成四类：<b>资源隔离、高并发、业务异常、机器异常</b>，共 15 个场景，按影响面排优先级。', tone: 'violet' },
            { icon: '📏', title: '③ 动手前先定四件事', html: '每个场景注入前必须写死：<b>注入方式</b>、<b>稳态判据</b>（告警多久触发、多久恢复、丢几条重几条）、<b>爆炸半径与止损条件</b>、<b>回滚方案</b>。先定判据再注入，避免演完争论「算不算过」。', tone: 'aqua' },
          ]),
          h('div', { class: 'card', style: { marginTop: '14px' } },
            h('h4', null, '故障怎么注入？分四层，不能只靠「停端口」'),
            h('p', { class: 'small', style: { color: 'var(--text-2)', marginTop: '4px' }, html: '停端口是最干脆的挂法，客户端立刻报错、兜底很容易触发，反而容易失真。线上更致命的是<b>变慢和半可用（灰色故障）</b>：探活是绿的，请求却在超时，重试会把线程池拖死。所以注入要分四层，用 Chaos Mesh、ChaosBlade 或 <code>tc netem</code> 这类工具控制范围、到点自动恢复：' }),
            h('div', { class: 'dr-xscroll' }, table(['注入层次', '常见手段', '主要验什么'], [
              ['进程层', 'kill 进程、触发 OOM、让进程 hang 死', '选主、节点摘除、在途任务重调度不丢不重'],
              ['网络层', '<code>tc netem</code> / Chaos Mesh 注延迟、丢包、网络分区', '脑裂防护（generation）、灰色故障下超时与熔断不拖死线程池'],
              ['中间件层', '独立实例主动触发 Redis 主从切换、持续写入打满内存', '主从切换不丢数据、整体不可用切应急模式'],
              ['资源层', '打满 CPU、内存、DB 连接数、Slot 并发上限', '背压、限流、排队隔离、水位告警是否及时触发'],
            ])))),

        section('核心动画：一次故障演练从注入到对账', { hint: '6 步走完，看底部时间轴怎么标出 RTO' },
          h('p', { html: '以 JobManager 2.0 的<b>「Worker 节点故障（kill Pod）」</b>为例，把一场标准演练完整走一遍：<b>稳态基线 → T0 注入 → 系统反应 → 告警触发 → T2 恢复（算 RTO） → 窗口对账（验 RPO）</b>。' }),
          mainAnimation(scope)),

        section('动手试试 ①：JobManager 2.0 故障注入台', { hint: '点上面任意故障按钮，看系统反应和告警' },
          h('p', { html: '下面还原了 JobManager 2.0 演练里的 6 类核心故障。点一个按钮把对应故障注进去，看简化拓扑上发生了什么、<b>哪条防线接住了</b>、告警有没有响、怎么算过。' }),
          faultLab(scope),
          h('div', { class: 'card', style: { marginTop: '14px' } },
            h('h4', null, '团队演练产出与发现的典型问题'),
            h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: 'JobManager 2.0 故障演练团队共覆盖四类（资源隔离、高并发、业务异常、机器异常）<b>15 个场景</b>，累计发现 <b>26 个问题 / 待改进项</b>，其中缺陷 <b>12 个（4 个 P0、8 个 P1）</b>。' }),
            bars(scope, { max: 26, items: [
              { label: '问题与待改进项（总计）', value: 26, display: '26 个', note: '团队口径 · 15 场景召回', tone: 'blue' },
              { label: '其中：确认缺陷', value: 12, display: '12 个', note: '4 个 P0 + 8 个 P1', tone: 'orange' },
              { label: 'P0 阻断级缺陷', value: 4, display: '4 个', note: '上线前必须修复闭环', tone: 'bad' },
              { label: '上线后巡检拦截（我提）', value: 2, display: '2 例 P1', note: '华南上下游接口报错、Flink 集群资源不足', tone: 'violet' },
            ] }),
            h('p', { class: 'small muted', style: { marginTop: '10px' }, html: '除故障演练外，测试阶段团队还挖出路由错队列（数据质量强规则 Slot 为空、Notebook 掉默认队列）、并发卡死在 14 未达上限 16、临时查询与调试状态展示不统一、新版 IDE 优先级未透传等典型架构坑（详见 <a href="#/jobmanager">JobManager 2.0 页</a>）。' }))),

        section('RTO 怎么验、影响时长怎么量、基线看板看什么', { hint: '不靠肉眼盯，不靠「事后回归」糊弄' },
          cards([
            { icon: '⏱️', title: 'RTO 是什么、怎么验？', html: '<b>RTO</b> = 故障发生到业务恢复正常的时长。不能靠人盯着页面看，也不能等好了跑一遍回归就算过：注入工具记 <b>T0</b>，后台拨测探针每 1–2 秒持续跑核心链路，出现「<b>连续 5 次</b>在 SLA 内成功」的首个时刻记 <b>T2</b>，<code>RTO = T2 − T0</code>，看板自动和目标比。', tone: 'blue' },
            { icon: '📐', title: '怎么量化故障影响时长？', html: '事后回归只能证明「现在好了」，量不出刚才影响了多久。影响时长靠<b>演练全程不间断的拨测</b>：探针成功率低于阈值的窗口就是影响时长；同时统计窗口内失败的请求数和任务数，并对齐注入时间线，<b>区分故障本身和恢复操作带来的二次影响</b>。', tone: 'orange' },
            { icon: '🔔', title: '先证明「监控本身是好的」', html: '演练里如果从头到尾没响告警，分不清是系统稳如泰山，还是告警规则压根没生效。所以必须<b>人为制造一次异常</b>（例如直接改库造状态异常），确认告警真的触发并送达。', tone: 'violet' },
          ]),
          h('div', { class: 'card', style: { marginTop: '14px' } },
            h('h4', null, '调度基线看板：按架构分三层盯异常'),
            h('p', { class: 'small muted', style: { margin: '4px 0 10px' } }, '这是团队性能方案的分层设计，我负责的是指标定义与判读口径。演练和压测时不是只看「通不通」，而是三层对照看有没有隐性劣化：'),
            h('div', { class: 'dr-xscroll' }, table(['观测层', '核心指标', '重点盯什么异常'], [
              ['任务侧', '排队时长、执行耗时、失败率、堆积量', '排队延迟 P95 陡增、堆积量持续上涨不回落'],
              ['Worker 侧', 'Slot 使用率、心跳状态、拉取速率', '单台 Worker 接收数远高于其他机器（负载失衡）、心跳掉线'],
              ['JobManager 侧', '选主状态、Slot 分配、Redis 计数异常', '频繁选主、线程池或 DB 连接池打满、Redis 计数和实际 RUNNING 对不上'],
            ])))),

        section('性能压测：容量上限、背压，以及场景依据什么设计', { hint: '先找风险点，再按真实流量施压' },
          h('p', { html: '压测不是把 QPS 往死里拉。先回答两个问题：<b>压测场景依据什么来设计</b>，以及<b>拉模式改造后压测到底盯什么</b>。' }),
          h('div', { class: 'grid c2' },
            h('div', { class: 'card' },
              h('h4', null, '压测场景怎么定：两类依据 + 准出红线'),
              h('ul', { class: 'small', style: { color: 'var(--text-2)', marginTop: '6px' } },
                h('li', { html: '<b>代码事实驱动：</b>MR 合入更新 CodeGraph 后，AI 结合历史故障沉淀的性能规则（如批量提交看拉取模式、批量查询看上限与兜底）扫新增代码。上线前曾直接扫出<b>中台并发上限硬编码 500、但引擎实际只扛 200</b> 的容量错配，提前对齐避免打爆。' }),
                h('li', { html: '<b>业务真实流量：</b>按真实负载造<b>日常、峰值、突发</b>三类流量，以及<b>冷查询、热查询、长时间范围</b>三类查询形态。' }),
                h('li', { html: '<b>准出红线提前定：</b>P99 不劣化、零任务堆积、注入故障全兜住。' }))),
            h('div', { class: 'card' },
              h('h4', null, '为什么压 P99 要用「固定速率发压」？'),
              h('p', { class: 'small', style: { color: 'var(--text-2)', marginTop: '6px' }, html: '平均值会把少数极慢的请求摊平，所以必须看 <b>P99</b>（最慢的那 1% 请求）。' }),
              h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '但如果你用「等上一个返回再发下一个」的闭环方式压，服务一卡，压力机也跟着停下来等，<b>最慢的那批排队请求根本没被统计进去</b>，测出来的 P99 是假的。必须用<b>固定速率（开环）发压</b>，到点就发，才能真实暴露排队雪崩。' }))),
          h('div', { class: 'card', style: { marginTop: '14px' } },
            h('h4', null, 'JobManager 2.0 压测重点：容量上限与背压'),
            h('p', { class: 'small muted', style: { margin: '4px 0 10px' }, html: '推改拉的代价是每台 Worker 每秒查一次任务大表，所以压测重点落在 <b>SQL、索引、并发配额与扩缩容</b>，而不只是接口 QPS：' }),
            h('div', { class: 'dr-xscroll' }, table(['压测专项', '构造方式', '验收关注点'], [
              ['任务大表拔高', 'job 表按线上量级备 <b>3000 万行</b>，持续提交 + 上下线 JobManager 逐步提 SQL 并发', '摸出 RDS 开始告警的水位；确认 <code>status + queue_id</code> 复合索引与排序字段走索引'],
              ['任务风暴（批量提交）', '短时间上线大量任务，几分钟内生成<b>数万个实例</b>批量提交', '盯排队时长、执行耗时、失败率、堆积量四指标不雪崩'],
              ['容量与扩缩容', '单机配额等比缩到 200 提交 300；再扩 1 台、扩 2 台；3 台单机 100 提交 200', '200 跑 + 100 排队；扩 1 台平滑接走；3 台各分 <b>60–70 个</b>，不出现一台打满两台空闲'],
              ['超限延迟重投', '打满 Slot 并发上限，触发延迟重投队列', '延迟 <b>5 秒起步、每次 +1 秒、最长 30 秒</b>，不报错、不丢弃、最终都能执行'],
            ])))),

        section('动手试试 ②：分层压测定位 GetLog P99 劣化约 10 倍', { hint: '从底向上逐层加压，看哪条曲线先拐弯' },
          h('p', { html: '真实案例（日志新架构压测，我参与定位）：大批量任务下，查任务日志的 <code>GetLog</code> 接口 <b>P99 比基线劣化约 10 倍</b>。整条链路经过查询接口、Logstash 聚合、底层存储和上下游日志源，怎么快速锁定是哪一层拖慢的？<b>用控制变量法，从最底层往上逐层加压，没接入的依赖用挡板代替。</b>下面你来亲手定位一遍。' }),
          layerGame(scope),
          h('div', { style: { marginTop: '14px' } }, beforeAfter({
            beforeTag: '定位出的根因', afterTag: '改造与结果',
            before: { title: '等上下游全部收齐才整体返回', html: '<ul><li>大批量任务时，只要下游堆积或上游变慢，聚合层请求就一直挂着</li><li><code>GetLog</code> P99 劣化<b>约 10 倍</b>，吞吐大幅下滑</li></ul>' },
            after: { title: '先输出已到部分，下游完成再追加', html: '<ul><li>修复后同量级复测恢复正常，QPS 达到 <b>100+</b></li><li>文档口径：产出 <b>9 个改进项，闭环 5 个</b>；Q3 日志稳定性问题从 <b style="white-space:nowrap">2 降到 0</b></li></ul>' },
          }))),

        section('复盘与下一步：当时没补完的缺口',
          beforeAfter({
            beforeTag: '当时遗留的缺口', afterTag: '下一步演进',
            before: { title: '专项演练为主，还有四类盲区', html: '<ul><li>评审指出的三个缺口当时没补完：<b>滚动升级的混合态</b>、<b>全链路容量压测</b>、<b>告警的端到端验证</b></li><li><b>慢故障</b>（Redis 变慢而非直接不可用）当时还没覆盖全</li></ul>' },
            after: { title: '工具化、常态化准出', html: '<ul><li>用 Chaos Mesh / ChaosBlade 把故障注入工具化，补齐网络延迟、慢依赖等灰色故障</li><li>推进历史 RTO 演练接入自动化演练平台，从发版前专项走向常态化发布准出标准</li></ul>' },
          })),

        section('考考你',
          quiz({ q: '故障演练里，只让研发「停掉服务端口」来模拟故障，为什么容易失真？', opts: [
            { t: '停端口操作步骤太多，太慢了', why: '恰恰相反，停端口是最省事的做法。失真不是因为慢，而是因为故障形态太单一。' },
            { t: '停端口是最干脆的挂法，客户端立刻报错触发兜底；线上更致命的是变慢、半可用（灰色故障）', ok: true, why: '真实线上很多事故探活还是绿的，但请求持续超时，重试很快把线程池拖死。所以要在网络层用 tc netem / Chaos Mesh 注延迟和丢包。' },
            { t: '停端口一定会把数据库数据弄丢', why: '停服务端口本身不等于丢库；真正漏测的是超时、熔断和重试在「慢依赖」下的表现。' },
          ] }),
          quiz({ q: '演练结束后，哪种做法才算科学验收了 RTO 和故障影响时长？', opts: [
            { t: '等恢复后跑一遍功能回归测试，通过了就把总耗时当 RTO', why: '事后回归只能证明「现在好了」，量不出故障到底影响了多久，也看不清恢复瞬间的抖动。' },
            { t: '记下注入时刻 T0，全程每 1–2 秒持续拨测，以「连续 5 次 SLA 内成功」的首个时刻记 T2，算 T2 − T0 并核对 [T0, T2] 在途任务', ok: true, why: '这样同时量出了 RTO、影响窗口时长和 RPO（在途任务丢 0、重 0、卡死 0），还能区分故障本身与恢复操作带来的二次影响。' },
            { t: '只要监控大盘红灯灭了，就说明零损失', why: '告警恢复不代表窗口里的在途任务没丢没重，必须跑数据面对账。' },
          ] }),
          quiz({ q: '分层压测 GetLog 时，接入真实上下游后 P99 劣化约 10 倍，但聚合层 CPU 并不高、反而有大量请求挂起等待，这说明什么？', opts: [
            { t: '压力机并发没打够，继续加并发把 CPU 打满就行', why: 'P99 已经劣化 10 倍且大量请求挂起，不是压力不够，而是阻塞等待把吞吐卡死了。' },
            { t: '瓶颈一定在最底层的存储', why: '单压存储和「聚合 + 挡板」时 P99 都很平稳，控制变量已经排除了底层存储。' },
            { t: '聚合层在「等」而不是在「算」，应查线程栈和队列积压', ok: true, why: '这对应 Off-CPU 分析。真实根因就是聚合层死等上下游日志全部收齐才返回；改成流式先输出已到部分后 QPS 达到 100+。' },
          ] })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「故障演练我们按架构正向梳理依赖拓扑 × 挂/慢/错/重四种模式，历史事故用来查漏。JobManager 2.0 团队一共演了 <b>15 个场景</b>、发现 <b>26 个问题</b>（其中缺陷 <b>12 个</b>：4 P0、8 P1），我负责存量回归和部分压测，上线后巡检拦了 <b>2 例 P1</b>；日志新架构我参与分层压测定位到 GetLog P99 劣化<b>约 10 倍</b>，修复后 QPS 100+，Q3 日志稳定性问题从 <b>2 降到 0</b>。」'),
          callout('pit', '别踩的坑', '三件事要说准：① 不要说「让研发停端口」或「人肉看日志」——讲四层注入（含网络延迟丢包）、全程拨测算 <code>T2 − T0</code> 和窗口对账；② 讲清楚为什么按分层控变量定位日志慢查询（CPU 不高、在等不在算）；③ 角色和数字严格按文档口径（团队 15 场景 / 26 问题 / 12 缺陷；日志 9 项改进闭环 5 项，角色是参与定位），不揽组织权，也不自贬。')));
    },
  });
})();
