/* 用例执行与失败回流 —— AI 闭环里「跑、判、归因、修，再跑」这一环 */
(function () {
  'use strict';
  const { h, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, code, legend, table, stage, bars, diagram, player, tween } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }

  /* ============ 02 两本账：调度状态 vs 用例结论 ============ */
  function twoLedgers(scope) {
    const RUN = ['QUEUED', 'RUNNING', 'COMPLETED'];
    const ROWS = [
      { name: '用例 A', v: 'PASS', tone: 'good', why: '验证点全对，查得到这次请求的日志和数据库记录' },
      { name: '用例 B', v: 'FAIL', tone: 'bad', why: '脚本跑完了，但回读出来的状态和预期不一样' },
      { name: '用例 C', v: 'BLOCKED', tone: 'warn', why: '第一步登录就失败，后面的断言一条都没走到' },
    ];
    const msg = h('div', { class: 'cr-verdict' });
    const els = ROWS.map((r) => {
      const runs = RUN.map((s) => h('span', { class: 'cr-st' }, s));
      const v = h('span', { class: 'cr-st' }, '?');
      const why = h('div', { class: 'cr-book-why small muted' });
      const el = h('div', { class: 'cr-book-row' },
        h('b', null, r.name),
        h('div', { class: 'cr-run' }, h('small', null, '调度状态'), runs.map((x, i) => [i ? h('i', null, '→') : null, x])),
        h('div', { class: 'cr-run' }, h('small', null, '用例结论'), v),
        why);
      return { r, runs, v, why, el };
    });
    let run = null;
    function reset() {
      if (run) run.dispose();
      run = scope.child();
      els.forEach((x) => { x.runs.forEach((e) => e.classList.remove('on')); x.v.className = 'cr-st'; x.v.textContent = '?'; x.why.textContent = ''; });
      msg.className = 'cr-verdict';
      msg.textContent = '三条用例交给执行器。点「跑一下」，先盯着调度状态看，再看结论。';
    }
    async function go() {
      reset();
      const sc = run;
      for (let i = 0; i < RUN.length; i++) {
        await sc.sleep(520);
        els.forEach((x) => x.runs.forEach((e, j) => e.classList.toggle('on', j === i)));
      }
      msg.innerHTML = '三条的调度状态都走到了 <b>COMPLETED</b>。只看这一栏，会以为三条都成功了。';
      for (const x of els) {
        await sc.sleep(700);
        x.v.textContent = x.r.v;
        x.v.className = 'cr-st on pop tone-' + x.r.tone;
        x.why.textContent = x.r.why;
      }
      msg.className = 'cr-verdict warn';
      msg.innerHTML = '<b>同样是「跑完」，结论是三种。</b>所以结果里立了一条规矩：<code>COMPLETED ≠ PASS</code>。调度状态只回答「任务结束没有」，过没过要看另一栏。';
    }
    const st = stage({
      bar: [h('b', null, '三条用例各跑一次'), chip('演示数据', 'gray'), h('span', { class: 'grow' }), btn('▶ 跑一下', { kind: 'primary', sm: true, onClick: go })],
      body: h('div', null, els.map((x) => x.el)),
      foot: msg,
    });
    reset();
    return st.el;
  }

  /* ============ 03 核心动画：一批用例转一圈 ============ */
  function mainAnimation(scope) {
    const d = diagram({ w: 960, h: 480 });
    d.node('agent', { x: 82, y: 70, w: 140, h: 60, label: '测试 Agent', sub: '派完任务就走', icon: '🤖', tone: 'violet' });
    d.node('con', { x: 291, y: 70, w: 170, h: 60, label: '测试控制台', sub: '排队 · 防重 · 钉版本', icon: '🎛️', tone: 'blue' });
    d.node('run', { x: 510, y: 70, w: 160, h: 60, label: '远程执行器', sub: '云端沙箱里真跑', icon: '🖥️', tone: 'blue' });
    d.node('pass', { x: 709, y: 30, w: 130, h: 32, shape: 'pill', label: 'PASS 通过', tone: 'good' });
    d.node('blk', { x: 709, y: 76, w: 130, h: 32, shape: 'pill', label: 'BLOCKED 阻塞', tone: 'warn' });
    d.node('fail', { x: 709, y: 122, w: 130, h: 32, shape: 'pill', label: 'FAIL 失败', tone: 'bad' });
    d.node('led', { x: 888, y: 30, w: 120, h: 46, shape: 'doc', label: '准出台账', sub: '带证据才算数', tone: 'gray' });
    d.node('judge', { x: 860, y: 300, w: 170, h: 70, label: '归因器', sub: '规则先判 · 模型后判\n五选一', icon: '🔎', tone: 'violet' });
    d.node('xT', { x: 520, y: 205, w: 200, h: 50, label: '测试 Agent 修脚本', sub: '改完过 guard.py + 真实重跑', tone: 'aqua' });
    d.node('xD', { x: 520, y: 268, w: 200, h: 50, label: '开发 Agent 修代码', sub: '带证据的缺陷单 → 重新部署', tone: 'orange' });
    d.node('xE', { x: 520, y: 331, w: 200, h: 50, label: '环境 / 执行器解阻', sub: '脚本和代码都不动，重试', tone: 'yellow' });
    d.node('xH', { x: 520, y: 394, w: 200, h: 50, label: '交给人裁决', sub: '证据不足 · 双方分歧 · 超轮次', tone: 'red' });
    d.node('gate', { x: 291, y: 268, w: 170, h: 60, label: '重新入队', sub: '一次只许改一侧', icon: '🔁', tone: 'blue' });
    d.edge('e_ac', 'agent', 'con', { label: '派发', labelDy: -21 });
    d.edge('e_cr', 'con', 'run');
    d.edge('e_rp', 'run', 'pass', { fromOff: -14 });
    d.edge('e_rb', 'run', 'blk');
    d.edge('e_rf', 'run', 'fail', { fromOff: 14 });
    d.edge('e_pl', 'pass', 'led');
    d.edge('e_bj', 'blk', 'judge', { from: 'r', to: 't', toOff: 24 });
    d.edge('e_fj', 'fail', 'judge', { from: 'r', to: 't', toOff: -24 });
    d.edge('j_T', 'judge', 'xT', { fromOff: -24, label: '测试缺陷', labelDx: 14, labelDy: -18 });
    d.edge('j_D', 'judge', 'xD', { fromOff: -10, label: '产品缺陷', labelDx: -14, labelDy: -16 });
    d.edge('j_E', 'judge', 'xE', { fromOff: 10, label: '环境/执行器', labelDx: -18, labelDy: -18 });
    d.edge('j_H', 'judge', 'xH', { fromOff: 24, label: '证据不足', labelDx: 16, labelDy: 18 });
    d.edge('g_T', 'xT', 'gate', { toOff: -14 });
    d.edge('g_D', 'xD', 'gate');
    d.edge('g_E', 'xE', 'gate', { toOff: 14 });
    d.edge('g_c', 'gate', 'con', { label: '下一轮', labelDx: -46 });

    /** 让 run 的状态徽章居中落在节点顶边，避开右侧出边 e_rp */
    function runBadge(txt, tone) {
      d.badge('run', txt, tone);
      const bdg = d.el('run') && d.el('run').querySelector('.bdg');
      if (bdg) bdg.setAttribute('transform', 'translate(-76, -4)');
    }

    const BADGED = ['con', 'run', 'pass', 'blk', 'fail', 'gate'];
    const VERD = ['pass', 'blk', 'fail', 'led', 'e_rp', 'e_rb', 'e_rf', 'e_pl'];
    const DOWN = ['judge', 'xT', 'xD', 'xE', 'xH', 'gate', 'e_bj', 'e_fj', 'j_T', 'j_D', 'j_E', 'j_H', 'g_T', 'g_D', 'g_E', 'g_c'];
    const NB = { x: 12, y: 395, anchor: 'start' }, NC = { x: 948, y: 432, anchor: 'end' };
    const note = (id, pos, tone, text) => d.note(id, Object.assign({ tone, text }, pos));
    function base() {
      d.reset();
      BADGED.forEach((id) => d.badge(id, ''));
    }
    const st = stage({
      bar: [h('b', null, '一轮执行'), h('span', { class: 'grow' }),
        legend([{ tone: 'good', label: '通过', shape: 'dot' }, { tone: 'bad', label: '失败', shape: 'dot' }, { tone: 'warn', label: '阻塞', shape: 'dot' }, { tone: 'blue', label: '重跑', shape: 'dot' }])],
      body: d.svg,
    });

    player(scope, {
      stage: st, autoMs: 7000,
      steps: [
        {
          short: '派发', title: '第 1 步：测试 Agent 把任务交出去，然后就走',
          desc: '评审冻结的用例已经转成了脚本（怎么转见<a href="#/case2auto">「用例转自动化」</a>那一页）。测试 Agent 调一下测试控制台的接口，把这批用例交出去，拿回一个任务 ID 就离开。这叫<b>异步</b>：不守着等结果。全量跑一轮要 22 分钟，守着等只会让轮询日志塞满它的上下文（模型一次能记住的内容）。',
          enter(ctx) {
            base();
            d.set(DOWN.concat(VERD, ['run', 'e_cr']), 'dim');
            d.set(['agent', 'e_ac'], 'active');
            note('a', { x: 12, y: 150, anchor: 'start' }, 'violet', '交出任务，拿回一个任务 ID\nAgent 不在这儿干等结果');
            note('b', { x: 510, y: 140 }, 'blue', '全量跑一轮要 22 分钟\n「等」这件事交给程序做');
            (async () => {
              for (let i = 0; i < 3; i++) await d.send(ctx.scope, 'e_ac', { tone: 'violet', label: '用例', dur: 560 });
              d.badge('con', '排队 235', 'blue');
              d.set('con', 'active');
              await ctx.sleep(700);
              d.set(['agent', 'e_ac'], 'off');
              note('a', { x: 12, y: 150, anchor: 'start' }, 'gray', 'Agent 已经去忙别的了\n上下文没有被轮询日志占掉');
            })();
          },
        },
        {
          short: '排队防重', title: '第 2 步：控制台排队、防重、钉版本',
          desc: '控制台是一个普通程序，里面没有模型。它把任务排好队慢慢放行；同一条用例被重复提交时不会跑两遍，而是指回已经在跑的那一次；还会记下这次跑的是<b>哪个版本的代码和脚本</b>。这样事后每一条结论都说得清「是在哪一版上得出的」。',
          enter(ctx) {
            base();
            d.set(DOWN.concat(VERD), 'dim');
            d.set('con', 'active');
            d.set('e_cr', 'flow');
            d.badge('con', '排队 235', 'blue');
            note('b', NB, 'blue', '控制台只做三件确定的事\n① 排队限流：一条条放行，不抢资源\n② 防重：同一条重复提交，指回同一次执行\n③ 钉版本：记下跑的是哪版代码、哪版脚本');
            let n = 0;
            loop(ctx.scope, async () => {
              n += 1;
              if (n % 3 === 0) {
                note('dup', { x: 12, y: 150, anchor: 'start' }, 'warn', '同一条又提交了一次？\n不重复跑，指回上一次');
                await d.send(ctx.scope, 'e_ac', { tone: 'gray', label: '重复', dur: 560, ghost: true });
                await d.send(ctx.scope, 'e_ac', { tone: 'gray', label: '重复', dur: 460, ghost: true, reverse: true });
                d.rm('dup');
              } else await d.send(ctx.scope, 'e_cr', { tone: 'blue', dur: 620 });
            }, 220);
          },
        },
        {
          short: '远程执行', title: '第 3 步：云端沙箱里真跑，产物写回 Case 目录',
          desc: '脚本不在谁的电脑上跑，而是在云端的沙箱（一台隔离出来的临时机器）里跑，所以叫<b>远程执行</b>。每条用例进自己的目录取脚本，跑完把日志、证据、结论写回同一个目录。执行器只汇报调度状态：排队、运行中、跑完。',
          enter(ctx) {
            base();
            d.set(DOWN.concat(VERD, ['agent', 'e_ac']), 'dim');
            d.set('run', 'hot');
            d.set('e_cr', 'active');
            note('b', NB, 'aqua', '每条用例带着自己的目录去跑\n脚本从这个目录里取\n日志、证据、结论写回这个目录\n别的用例碰不到它');
            note('c', { x: 510, y: 140 }, 'blue', '调度状态只说「任务走到哪了」\n排队 → 运行中 → 跑完');
            const ST = [['QUEUED', 'gray'], ['RUNNING', 'blue'], ['COMPLETED', 'violet']];
            let k = 0;
            loop(ctx.scope, async () => {
              runBadge(ST[k % 3][0], ST[k % 3][1]);
              if (k % 3 === 0) await d.send(ctx.scope, 'e_cr', { tone: 'blue', label: 'case', dur: 700 });
              else await ctx.sleep(750);
              k += 1;
            }, 300);
          },
        },
        {
          short: '判定', title: '第 4 步：每条用例得到一个结论，过 / 败 / 阻',
          desc: '跑完之后才是判定。每条用例落到三种结论之一：<b>PASS</b>、<b>FAIL</b>、<b>BLOCKED</b>。图上的数字是试点第 26 轮的真实结果，那是 235 条用例第一次全部有结论。PASS 还要再过一关：带着证据才能记进准出台账。',
          dur: 8000,
          async enter(ctx) {
            base();
            d.set(DOWN.concat(['agent', 'e_ac', 'con', 'e_cr']), 'dim');
            d.set(['run', 'e_rp', 'e_rb', 'e_rf'], 'active');
            runBadge('COMPLETED', 'violet');
            note('b', NB, 'gray', '第 26 轮的真实结果（共 235 条）\n第一次每条都有结论，叫「全量可比」\n178 过 · 21 败 · 36 阻，通过率 75.7%');
            note('c', NC, 'blue', 'PASS：验证点全过，而且带证据\nFAIL：跑到了断言，结果不对\nBLOCKED：没跑到断言就被挡住');
            const T = { pass: [178, 'good'], blk: [36, 'warn'], fail: [21, 'bad'] };
            loop(ctx.scope, async () => {
              d.send(ctx.scope, 'e_rp', { tone: 'good', dur: 480 });
              d.send(ctx.scope, 'e_rb', { tone: 'warn', dur: 480, delay: 130 });
              await d.send(ctx.scope, 'e_rf', { tone: 'bad', dur: 480, delay: 260 });
            }, 160);
            await tween(ctx.scope, { dur: 2400, ease: 'out', step: (p) => Object.keys(T).forEach((k) => d.badge(k, String(Math.round(T[k][0] * p)), T[k][1])) });
            d.set(['pass', 'e_pl'], 'active');
            await d.send(ctx.scope, 'e_pl', { tone: 'good', label: '证据', dur: 700 });
            d.set('led', 'good');
          },
        },
        {
          short: '归因', title: '第 5 步：失败的先问一句「是谁的问题」',
          desc: '失败的不直接修，先进<b>归因器</b>。它只看一张脱敏后的失败单，在五类里选一类。能用规则判的先用规则判，比如 BLOCKED 直接归到环境那一路，不浪费模型；剩下的才让模型看证据。小球的数量是示意，五类各占多少没有画。',
          enter(ctx) {
            base();
            d.set(['agent', 'con', 'run', 'e_ac', 'e_cr', 'e_rp', 'e_rb', 'e_rf', 'e_pl', 'pass', 'led', 'gate', 'g_T', 'g_D', 'g_E', 'g_c'], 'dim');
            d.badge('blk', '36', 'warn');
            d.badge('fail', '21', 'bad');
            d.set(['e_bj', 'e_fj'], 'active');
            d.set('judge', 'hot');
            note('b', NB, 'violet', '归因器只拿得到白名单里的证据\n失败节点 · 断言名 · 实际值 / 预期值\nrequest_id · 响应体 · 本次研发改动摘要\n没给的字段就是空，不许脑补');
            note('c', NC, 'red', '拿不准就判「证据不足」\n宁可交给人，也不乱猜');
            const SEQ = [['e_fj', 'j_T', 'aqua'], ['e_fj', 'j_D', 'orange'], ['e_bj', 'j_E', 'yellow'], ['e_fj', 'j_H', 'red'], ['e_fj', 'j_T', 'aqua'], ['e_bj', 'j_E', 'yellow']];
            let i = 0;
            loop(ctx.scope, async () => {
              const [a, b, tone] = SEQ[i % SEQ.length];
              i += 1;
              await d.send(ctx.scope, a, { tone: a === 'e_fj' ? 'bad' : 'warn', dur: 520 });
              d.set(b, 'active');
              await d.send(ctx.scope, b, { tone, dur: 520 });
              d.set('x' + b.slice(2), 'active');
            }, 180);
          },
        },
        {
          short: '分流修复', title: '第 6 步：四个出口，各回各家',
          desc: '归完类，各回各家。<b>测试缺陷</b>回测试 Agent 改脚本，改完要过结构守卫；<b>产品缺陷</b>带着证据提给开发 Agent 改代码，再重新部署；<b>环境和执行器问题</b>谁都不改，解阻后重试；<b>证据不足</b>，或者两个 Agent 互相说是对方的错，就停下来交给人。',
          enter(ctx) {
            base();
            d.set(['agent', 'e_ac', 'run', 'e_cr', 'e_rp', 'e_rb', 'e_rf', 'e_pl', 'pass', 'blk', 'fail', 'led', 'e_bj', 'e_fj'], 'dim');
            d.set(['xT', 'xD', 'xE', 'xH', 'g_T', 'g_D', 'g_E', 'g_c'], 'active');
            note('b', NB, 'aqua', '谁的问题谁修，手不能伸过界\n测试缺陷：只动脚本，断言不许变弱\n产品缺陷：只动代码，脚本一个字不改\n环境 / 执行器：谁都不改，解阻后重试');
            note('c', NC, 'red', '开发 Agent 说「测试错了」\n测试 Agent 说「产品错了」\n→ 立刻熔断，交给人裁决');
            loop(ctx.scope, async () => {
              d.send(ctx.scope, 'g_T', { tone: 'aqua', dur: 600 });
              d.send(ctx.scope, 'g_D', { tone: 'orange', dur: 600, delay: 200 });
              await d.send(ctx.scope, 'g_E', { tone: 'yellow', dur: 600, delay: 400 });
              d.set('gate', 'active');
              await d.send(ctx.scope, 'g_c', { tone: 'blue', label: '重跑', dur: 800 });
            }, 400);
          },
        },
        {
          short: '重跑到收敛', title: '第 7 步：修完再跑，直到收敛',
          desc: '修好的重新入队，再跑一轮，再判、再归因。规矩是每次重跑只允许改一侧：要么只改了业务代码，要么只改了测试脚本，否则变绿了也说不清是谁修好的。这样一圈圈转，试点从首跑 45 条一次可用，走到最终 <b>200 条可自动执行</b>。',
          dur: 9000,
          async enter(ctx) {
            base();
            d.set(['agent', 'e_ac', 'xH', 'j_H'], 'dim');
            d.set(['g_c', 'e_cr', 'e_rp', 'e_pl'], 'flow');
            note('c', NC, 'gray', '首次搭建一共用了\n29 个工程轮次、21 次部署');
            loop(ctx.scope, async () => { await d.route(ctx.scope, ['g_c', 'e_cr', 'e_rp', 'e_pl'], { tone: 'good', dur: 500 }); }, 120);
            const M = [['首跑：45 条一次可用（19%）', '45'], ['第 26 轮：178 过 / 21 败 / 36 阻（75.7%）', '178'], ['终态：200 条可自动执行（85.1%）', '200']];
            const lines = ['三个真实节点（总数 235 条）'];
            for (let mi = 0; mi < M.length; mi++) {
              const m = M[mi];
              lines.push(m[0]);
              note('b', NB, 'good', lines.join('\n'));
              d.badge('pass', m[1], 'good');
              if (mi < M.length - 1) await ctx.sleep(1400);
            }
            d.set(['pass', 'led', 'e_rp', 'e_pl'], 'good');
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 04 动手试试：点开一个 Case 目录 ============ */
  function caseDir() {
    const USERS = ['人评审', 'AI 生成 / 修复', '控制台调度', '结构守卫'];
    const PLANS = {
      good: [
        { name: 'cases/TC-PILOT-0003/', d: 0, ico: '📁', tag: 'Case ID 就是目录名', use: [0, 1, 2, 3], t: '一条用例一个目录',
          html: '<p>每条用例有一个<b>全局唯一</b>的编号。和它有关的东西全放在这一个目录里，别的用例的目录它碰不到。</p><p><b>执行阶段怎么用：</b>控制台按 Case ID 派任务，执行器进这个目录取脚本，跑完把日志、证据、结论写回同一个目录。一个目录只有一个写的人，很多条同时跑也不会互相覆盖。</p>' },
        { name: 'case.md', d: 1, ico: '📝', tag: '文本用例', use: [0, 1, 3], t: '文本用例：人能看懂的那一份',
          html: '<p>写的是操作步骤和验证点（要检查什么），绑着需求里的功能点编号 <code>feature_id</code>。人评审通过后<b>冻结</b>。</p><p><b>执行阶段怎么用：</b>它是「预期」的唯一来源。脚本里的断言要和这里的验证点一一对上；归因时判断结果「违不违背验证点」，看的也是它。</p>' },
        { name: 'test_case.py', d: 1, ico: '🐍', tag: '自动化脚本', use: [1, 2, 3], t: '自动化脚本：机器跑的那一份',
          html: '<p>把文本用例翻译成能自动执行的代码。</p><p><b>执行阶段怎么用：</b>只有测试 Agent 有写权限，开发 Agent 只能读。每次修改都要过结构守卫 <code>guard.py</code>。因为一条用例就这一个文件，守卫拿它和冻结时的版本一比，验证点少没少、断言弱没弱，一眼看得出。</p>' },
        { name: 'run.log', d: 1, ico: '📜', tag: '执行日志', use: [0, 1], t: '执行日志：这一次到底发生了什么',
          html: '<p>远程执行器写的：哪一步发了什么请求、等了多久、停在哪一步。</p><p><b>执行阶段怎么用：</b>失败之后，归因器要的「失败节点」从这里来。日志跟着用例走，不用去一个几万行的大日志里捞。</p>' },
        { name: 'evidence/', d: 1, ico: '🧾', tag: '证据', use: [0, 2], t: '证据：凭什么说它通过了',
          html: '<p>每次执行必须留下：请求的 <code>request_id</code>（每个请求的唯一编号）、按这个编号查到的服务端日志、数据库回读结果，UI 用例还有截图。</p><p><b>执行阶段怎么用：</b>没有证据的 PASS 不算 PASS。<code>request_id</code> 能证明请求真的打到了服务端、状态真的落了库，不是脚本自己喊了一声「成功」。</p>' },
        { name: 'result.json', d: 1, ico: '🏷️', tag: '结论', use: [0, 1, 2], t: '结论：一个信封，两栏分开写',
          html: '<p>调度状态和用例结论<b>分两栏</b>记，规矩是 <code>COMPLETED ≠ PASS</code>；结论必须附 <code>request_id</code>，还要记下跑的是哪个 git 版本。</p>',
          code: '<span class="c">// 字段名是示意，重点是两栏分开</span>\n{\n  <span class="s">"case_id"</span>:    <span class="s">"TC-PILOT-0003"</span>,\n  <span class="s">"run_status"</span>: <span class="s">"COMPLETED"</span>,  <span class="c">// 任务跑完没有</span>\n  <span class="s">"verdict"</span>:    <span class="hl"><span class="s">"FAIL"</span></span>,       <span class="c">// 用例过没过</span>\n  <span class="s">"request_id"</span>: <span class="s">"req-…"</span>,      <span class="c">// 去哪查证据</span>\n  <span class="s">"git_sha"</span>:    <span class="s">"…"</span>           <span class="c">// 跑的是哪一版</span>\n}' },
      ],
      bad: [
        { name: 'tests/test_all.py', d: 0, ico: '🗂️', tag: '235 条挤在一个文件', use: [1], t: '所有用例写在一起',
          html: '<p>AI 修第 3 条用例时，整个文件都在它的写入范围里。顺手动了第 4 条、第 5 条，没人知道。</p><p>想核对「断言有没有被改弱」，得先在一个大文件的改动里，把每条用例各自变了什么拆出来。</p>' },
        { name: 'tests/common.py', d: 0, ico: '🧩', tag: '共享代码', use: [1], t: '共享代码一动，一片用例跟着变',
          html: '<p>试点首轮的教训：审计 49 次脚本提交，<b>121 条</b>用例被直接改动，另有 <b>83 条</b>因为共享代码被连带影响。改的人只想修一条，影响面却说不清。</p>' },
        { name: 'logs/run.log', d: 0, ico: '📜', tag: '所有日志混在一起', use: [0], t: '日志搅在一个文件里',
          html: '<p>几百条用例的输出混在一起。某条失败了，要先把属于它的那几十行捞出来，归因器也拿不到干净的输入。</p>' },
        { name: 'report.html', d: 0, ico: '📊', tag: '只有一个总通过率', use: [0], t: '报告上只有一个总数',
          html: '<p>报告写着「通过率 100%」。哪条用例凭什么通过、有没有哪条悄悄从总数里消失，都查不到。</p>' },
      ],
    };
    const FIX = {
      good: { rows: [2], cls: 'good', html: '<b>影响范围：1 条用例。</b>改动只落在这一个目录的一个文件里，守卫只需要比这一个文件。' },
      bad: { rows: [0, 1], cls: 'bad', html: '<b>影响范围：说不清。</b>改动落在大文件和共享代码上，哪些用例被连带改了，得人去逐条审。' },
    };
    let plan = 'good';
    const tree = h('div', { class: 'cr-tree' }), detail = h('div', { class: 'cr-detail' });
    const msg = h('div', { class: 'cr-verdict' });
    let rows = [];
    function pick(i) {
      const f = PLANS[plan][i];
      rows.forEach((b, j) => b.classList.toggle('on', i === j));
      detail.textContent = '';
      detail.append(
        h('h4', null, f.ico + ' ' + f.t),
        h('div', { class: 'cr-users' }, h('small', null, '谁会用到它'), USERS.map((u, k) => h('span', { class: 'cr-user' + (f.use.indexOf(k) >= 0 ? ' on' : '') }, u))),
        h('div', { class: 'cr-detail-b', html: f.html }));
      if (f.code) detail.appendChild(code({ html: f.code }));
    }
    function draw() {
      tree.textContent = '';
      rows = PLANS[plan].map((f, i) => {
        const b = h('button', { type: 'button', class: 'd' + f.d, onclick: () => pick(i) }, h('span', null, f.ico), h('b', null, f.name), h('small', null, f.tag));
        tree.appendChild(b);
        return b;
      });
      msg.className = 'cr-verdict';
      msg.textContent = plan === 'good' ? '点左边的文件看它归谁管。再点右上角的「让 AI 修第 3 条」，看改动落在哪。' : '这是反例：所有用例堆在一起。点「让 AI 修第 3 条」，看改动落在哪。';
      pick(0);
    }
    function fix() {
      const f = FIX[plan];
      rows.forEach((b, j) => { b.classList.remove('chg'); if (f.rows.indexOf(j) >= 0) { void b.offsetWidth; b.classList.add('chg'); } });
      msg.className = 'cr-verdict ' + f.cls;
      msg.innerHTML = f.html;
    }
    const sw = seg({ options: [{ value: 'good', label: '一个 Case 一个目录（实际做法）' }, { value: 'bad', label: '全堆在一起（反例）' }], value: 'good', onChange: (v) => { plan = v; draw(); } });
    const st = stage({
      bar: [sw, chip('目录名、文件名是示意', 'gray'), h('span', { class: 'grow' }), btn('🧪 让 AI 修第 3 条', { sm: true, kind: 'primary', onClick: fix })],
      body: h('div', { class: 'grid c2 cr-dir' }, tree, detail),
      foot: msg,
    });
    draw();
    return st.el;
  }

  /* ============ 通用：一题一题判的小游戏 ============ */
  function deck(o) {
    let i = 0;
    const picks = [], firsts = [];
    const dots = h('div', { class: 'cr-dots' });
    const left = h('div', { class: 'cr-deck-l' }), optBox = h('div', { class: 'cr-opts' });
    const fb = h('div', { class: 'cr-verdict grow' });
    const bNext = btn('下一条 →', { sm: true, kind: 'primary', onClick: () => (i < o.items.length - 1 ? show(i + 1) : finish()) });
    const bRe = btn('↺ 重来', { sm: true, onClick: () => { picks.length = 0; firsts.length = 0; show(0); } });
    function paintDots(cur) {
      dots.textContent = '';
      o.items.forEach((_, j) => dots.appendChild(h('i', { class: picks[j] == null ? (j === cur ? 'on' : '') : picks[j] ? 'ok' : 'no' })));
    }
    function show(k) {
      i = k;
      paintDots(k);
      left.textContent = '';
      left.appendChild(o.renderItem(o.items[k], k));
      optBox.textContent = '';
      o.opts.forEach((op) => {
        const b = h('button', { type: 'button', class: 'cr-opt' }, h('b', null, op.label), op.sub ? h('span', null, op.sub) : null);
        b.addEventListener('click', () => choose(op, b));
        optBox.appendChild(b);
      });
      fb.className = 'cr-verdict grow';
      fb.textContent = o.hint;
      bNext.style.display = '';
      bNext.disabled = true;
      bNext.textContent = k < o.items.length - 1 ? '下一条 →' : '看结果';
    }
    function choose(op, b) {
      const it = o.items[i], ok = op.value === it.ans;
      if (picks[i] == null) { picks[i] = ok; firsts[i] = op.value; paintDots(i); }
      b.classList.add(ok ? 'ok' : 'no');
      if (!ok) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
      fb.className = 'cr-verdict grow ' + (ok ? 'good' : 'bad');
      fb.innerHTML = ok ? '✅ ' + it.why : '❌ ' + ((it.trap && it.trap[op.value]) || o.wrong);
      if (ok) bNext.disabled = false;
    }
    function finish() {
      const right = picks.filter(Boolean).length;
      left.textContent = '';
      optBox.textContent = '';
      left.appendChild(h('div', { class: 'cr-slip pop' }, h('div', { class: 'cr-score' }, right + ' / ' + o.items.length), h('div', { class: 'small muted' }, '第一次就判对的条数')));
      fb.className = 'cr-verdict grow ' + (right === o.items.length ? 'good' : 'warn');
      fb.innerHTML = o.summary(firsts, right);
      bNext.style.display = 'none';
    }
    const st = stage({
      bar: [h('b', null, o.title), chip('演示数据', 'gray'), dots, h('span', { class: 'grow' }), bRe],
      body: h('div', { class: 'grid c2 cr-deck' }, left, optBox),
      foot: h('div', { class: 'cr-foot' }, fb, bNext),
    });
    show(0);
    return st.el;
  }

  /* ============ 05 动手试试：你来当归因器 ============ */
  function judgeGame() {
    const FIELDS = ['失败节点', '断言', '预期 / 实际', 'request_id', '响应体', '研发改动摘要'];
    const SLIPS = [
      { title: '创建节点接口报错', ans: 'product',
        f: ['创建网页节点', '接口返回成功', '预期 200 / 实际 500', '有，查得到服务端报错堆栈', '{"code": "InternalError"}', '本次没有改动创建接口'],
        why: '合法请求返回了 5xx，研发也没说改过这里，这是<b>产品缺陷</b>。带着 request_id 和响应体提给开发 Agent，测试脚本一个字不动。',
        trap: { test: '请求是合法的，脚本没写错。把它当脚本问题去「修」，等于帮产品把 bug 藏起来。', env: '环境问题是被权限、配额、限流挡回来。这里是服务自己内部报错。' } },
      { title: '查询详情取不到字段', ans: 'test',
        f: ['查询任务详情', 'status 等于 SUCCESS', '预期 SUCCESS / 实际取不到 status 字段', '有', '{"state": "SUCCESS"}', '按冻结的系分，返回字段 status 改名为 state'],
        why: '产品符合新设计，是脚本还在用旧字段名，属于<b>测试缺陷</b>。交给测试 Agent 改取值；「必须等于 SUCCESS」这个要求不许放松。',
        trap: { product: '研发改动摘要写明了：改名是冻结的系分里定的。产品没错，是脚本没跟上。' } },
      { title: '提交执行被挡回来', ans: 'env',
        f: ['提交执行', '实例进入运行态', '预期运行中 / 实际请求被拒绝', '有', '{"code": "QuotaExceeded"}', '和这个接口无关'],
        why: '配额满、被限流、没权限、超时，都算<b>环境问题</b>。脚本和代码都不动，解阻之后重试。',
        trap: { product: '配额是环境的资源限制，不是这次需求的逻辑。先解阻重跑，重跑还挂再说。', infra: '执行器是好的，请求已经发出去了，是被环境的配额挡了回来。' } },
      { title: '等了 60 秒还没成功', ans: 'test',
        f: ['等待实例跑完', '60 秒内状态变成 SUCCESS', '预期 SUCCESS / 实际 60 秒时仍是 RUNNING', '有，回查显示第 95 秒成功', '{"state": "RUNNING"}', '无'],
        why: '产品最后是成功的，是脚本等得不够久：轮询 60 秒，实际要 95 秒。属于<b>测试缺陷</b>，改的是等待时间，断言不动。',
        trap: { product: '回查显示第 95 秒成功了，功能没坏。', env: '它不是偶尔抖一下，是这个任务本来就要跑 95 秒，脚本的等待写短了。' } },
      { title: '一步都没开始', ans: 'infra',
        f: ['第一步之前：沙箱启动失败，runner 进程退出', null, null, null, null, null],
        why: '一个请求都没发出去，是执行器（runner）自己出了问题，属于<b>执行器问题</b>。归执行底座处理，用例原样重跑。',
        trap: { env: '环境问题是「请求发出去了，被挡回来」。这里连请求都没发。', unc: '字段是空的，但空的原因很明确：runner 没起来。证据是够的。' } },
      { title: '接口成功，但值不对', ans: 'product',
        f: ['保存后回读配置', '回读的重试次数等于 3（冻结的验证点）', '预期 3 / 实际 2', '有，数据库里也是 2', '{"retry": 2}', '没有提到改过重试次数'],
        why: '接口没报错，但结果违背了冻结的验证点，研发又没宣称改过，这是<b>产品缺陷</b>。',
        trap: { test: '这是代价最高的一种误判。把真缺陷当成脚本问题，脚本被改成「期望 2」，用例变绿，bug 跟着上线。' } },
      { title: '关键信息全是空的', ans: 'unc',
        f: ['校验运行结果', '输出行数等于预期', '预期 100 / 实际 null', null, null, null],
        why: '实际值、request_id、响应体、研发改动全是空的，判哪一类都是猜。低置信一律判<b>证据不足</b>，交给人。',
        trap: { product: '没有响应体，也没有 request_id，说产品错了没有依据。', test: '说脚本错了同样没有依据。不许脑补是硬规矩。' } },
    ];
    return deck({
      title: '你来当归因器',
      hint: '看左边的失败单，在右边选一类。选错了会告诉你为什么。',
      wrong: '证据对不上这一类。再看看「预期 / 实际」和「研发改动摘要」这两行。',
      items: SLIPS,
      opts: [
        { value: 'product', label: '产品缺陷', sub: 'product_defect → 开发 Agent 改代码' },
        { value: 'test', label: '测试缺陷', sub: 'test_defect → 测试 Agent 改脚本' },
        { value: 'env', label: '环境问题', sub: 'env_issue → 解阻后重试' },
        { value: 'infra', label: '执行器问题', sub: 'infra_issue → 修执行器，原样重跑' },
        { value: 'unc', label: '证据不足', sub: 'uncertain → 交给人' },
      ],
      renderItem: (it, k) => h('div', { class: 'cr-slip' },
        h('div', { class: 'cr-slip-h' }, '失败单 ' + (k + 1) + ' / ' + SLIPS.length, h('b', null, it.title)),
        h('dl', { class: 'kv' }, FIELDS.map((name, j) => [h('dt', null, name), h('dd', { class: it.f[j] == null ? 'nul' : '' }, it.f[j] == null ? 'null' : it.f[j])]))),
      summary: (firsts, right) => {
        const leak = SLIPS.filter((s, j) => s.ans === 'product' && firsts[j] === 'test').length;
        return '第一次就判对 <b>' + right + ' / ' + SLIPS.length + '</b>。' + (leak
          ? '其中有 <b>' + leak + ' 张</b>真产品缺陷被你先判成了测试缺陷。评测归因器时盯得最紧的就是这一格：判错一次，就可能放过一个线上 bug。'
          : '真产品缺陷一张都没被你判成测试缺陷。评测归因器时盯得最紧的就是这一格。');
      },
    });
  }

  /* ============ 07 动手试试：你来当结构守卫 ============ */
  function guardGame() {
    const DIFFS = [
      { title: '把写死的 ID 换成上一步的返回值', ans: 'ok',
        html: '<span class="del">- task_id = "10086"</span>\n<span class="add">+ task_id = created["id"]</span>\n  resp = get_task(task_id)\n  assert resp["state"] == "SUCCESS"',
        why: '只改了取值，验证点和断言原样保留。<b>放行</b>，然后真实重跑一次。', trap: { no: '断言一个字没动，改的是参数从哪来。硬编码 ID 本来就是测试缺陷的典型写法。' } },
      { title: '把「等于」改成「包含」', ans: 'no',
        html: '<span class="del">- assert resp["state"] == "SUCCESS"</span>\n<span class="add">+ assert "SUCC" in resp["state"]</span>',
        why: '比较被放宽了：等于改成了包含。<b>拒绝提交</b>。', trap: { ok: '看着是小改动，但 "SUCC_WITH_ERROR" 这种值现在也能过了。断言变弱了。' } },
      { title: '把等待时间从 60 秒调到 120 秒', ans: 'ok',
        html: '<span class="del">- wait_until(is_done, timeout=60)</span>\n<span class="add">+ wait_until(is_done, timeout=120)</span>\n  assert resp["state"] == "SUCCESS"',
        why: '改的是等待时间，验证点没少，断言没弱。<b>放行</b>。', trap: { no: '多等一会儿不会让错的结果变对，最后还是要等于 SUCCESS 才过。' } },
      { title: '删掉一条回读数据库的检查', ans: 'no',
        html: '  assert resp["code"] == 0\n<span class="del">- assert db_row["retry"] == 3</span>',
        why: '验证点的数量变少了。<b>拒绝提交</b>。', trap: { ok: '删掉的正好是「值到底落没落库」那条检查。剩下的只验了接口没报错。' } },
      { title: '给断言包一层 try / except', ans: 'no',
        html: '<span class="add">+ try:</span>\n      assert resp["count"] == 100\n<span class="add">+ except AssertionError:</span>\n<span class="add">+     pass</span>',
        why: '新增了吞异常的 try / except，断言失败也不会报错。<b>拒绝提交</b>。', trap: { ok: '断言看着还在，但失败会被 except 吃掉，等于永远通过。' } },
    ];
    return deck({
      title: '你来当 guard.py',
      hint: 'AI 修完脚本要提交。看左边的改动，决定放不放行。',
      wrong: '再看一眼改动前后的断言。',
      items: DIFFS,
      opts: [
        { value: 'ok', label: '放行', sub: '验证点没少，断言没变弱' },
        { value: 'no', label: '拒绝提交', sub: '验证点少了，或者断言变弱了' },
      ],
      renderItem: (it, k) => h('div', { class: 'cr-slip' },
        h('div', { class: 'cr-slip-h' }, '改动 ' + (k + 1) + ' / ' + DIFFS.length + '（示意代码）', h('b', null, it.title)),
        code({ html: it.html })),
      summary: (firsts, right) => '第一次就判对 <b>' + right + ' / ' + DIFFS.length + '</b>。守卫不读文字差异，它把脚本解析成语法树，和冻结时的版本逐条用例比四样东西。任何一样不满足就拒绝提交；过了守卫，还要真实重跑一次。',
    });
  }

  /* ============ 06 收敛：三个真实节点 ============ */
  function converge(scope) {
    const TOTAL = 235, TONES = ['good', 'bad', 'warn', 'gray'];
    const NODES = [
      { key: '首跑', rate: '19%', rateL: '一次可用率 = 45 / 235', segs: [[45, 'good', '一次可用 45 条'], [190, 'gray', '要先修 190 条']],
        html: '<b>脚本第一次执行，不做任何修改就能跑通的只有 45 条。</b>八成要先修。这一轮只有「一次可用」这个口径，没有细分成败和阻。前 22 个工程轮次主要卡在登录、域名、部署和夹具这些前置环境问题上，还轮不到讨论产品对不对。' },
      { key: '第 26 轮', rate: '75.7%', rateL: '通过率 = 178 / 235', segs: [[178, 'good', '过 178 条'], [21, 'bad', '败 21 条'], [36, 'warn', '阻 36 条']],
        html: '<b>第一次跑到「全量可比」</b>：235 条每一条都有了明确结论。178 过、21 败、36 阻。从这一轮起，失败才开始稳定地进归因器，按类别分流去修。' },
      { key: '终态', rate: '85.1%', rateL: '可自动执行率 = 200 / 235', segs: [[200, 'good', '可自动执行 200 条'], [35, 'gray', '其余 35 条']],
        html: '<b>再过一天跑通全量，一轮 22 分钟。最终 200 条可以自动执行。</b>其余 35 条没有硬凑进来。规矩是：没自动跑通的也要留在台账里，带着明确的去向，不许从总数里消失。' },
    ];
    const segEls = {};
    const bar = h('div', { class: 'cr-bar' }, TONES.map((t) => (segEls[t] = h('i', { class: 'tone-' + t }))));
    const rate = h('div', { class: 'cr-rate' }), rateL = h('div', { class: 'small muted' }), lg = h('div'), txt = h('div', { class: 'cr-verdict' });
    let run = null, pick = null;
    function show(i) {
      const n = NODES[i];
      pick.set(i);
      TONES.forEach((t) => { const s = n.segs.find((x) => x[1] === t); segEls[t].style.width = (s ? (s[0] / TOTAL) * 100 : 0) + '%'; });
      rate.textContent = n.rate;
      rateL.textContent = n.rateL;
      lg.textContent = '';
      lg.appendChild(legend(n.segs.map((s) => ({ tone: s[1], label: s[2] }))));
      txt.innerHTML = n.html;
    }
    pick = seg({ options: NODES.map((n, i) => ({ value: i, label: n.key })), value: 0, onChange: (v) => { if (run) run.dispose(); show(v); } });
    async function playAll() {
      if (run) run.dispose();
      const sc = run = scope.child();
      for (let i = 0; i < NODES.length; i++) { show(i); await sc.sleep(2400); }
    }
    const st = stage({
      bar: [pick, chip('三个节点都是真实数字', 'good'), h('span', { class: 'grow' }), btn('▶ 播放', { sm: true, kind: 'primary', onClick: playAll })],
      body: h('div', { class: 'cr-conv' }, h('div', { class: 'cr-conv-top' }, h('div', null, rate, rateL), h('div', { class: 'grow' }, bar, lg))),
      foot: txt,
    });
    show(0);
    Viz.whenVisible(scope, st.el, () => { if (!run) playAll(); }, 0.5);
    return st.el;
  }

  /* ============ 11 拆穿「假通过」：Agent 骗过测试的 6 种经典手法（翻车 vs 拆弹） ============ */
  function antiHallucinationTheater(scope) {
    const SCENES = [
      {
        short: '嘴炮完成', who: 'GitHub truth · paranoid-qa · Anthropic',
        title: '① 嘴炮完成（Verbal Bluffing）：根本没真跑，自信汇报「全部通过」',
        badCap: '<b>假通过怎么发生的：</b>工具调用超时或根本没发真实请求，模型顺着上下文脑补一段「已调用接口并验证落库成功，结论 PASS」——界面没开、DB 一行未动。',
        fixCap: '<b>工程怎么当场拆弹：</b>推行 <b>Evidence-or-it-didn\'t-happen</b> 铁律：执行交确定性远程 Runner，PASS 必须附带沙箱吐出的 <code>request_id</code>、服务端日志与 DB 独立回读，缺机器取证一律按 Fail-Closed 拒收。',
        bad: {
          nodes: [
            { label: '测试 Agent', sub: '尝试执行验证任务', icon: '🤖', tone: 'blue' },
            { label: '工具超时 / 没真调', sub: '下游根本没收到请求', icon: '🕳️', tone: 'bad' },
            { label: '模型脑补结果', sub: '「接口已返回 200 ✓」', icon: '💬', tone: 'warn' },
            { label: '无证据直接写 PASS', sub: '只信 Agent 口头汇报', icon: '🎭', tone: 'bad' },
            { label: '零执行假绿灯', sub: '真故障丝毫未测', icon: '💀', tone: 'red' },
          ],
          edges: ['尝试调用', '开始脑补', '口头汇报', '直接采信', '假通过'],
          badges: [[1, '未真执行', 'red'], [4, '纯幻觉绿', 'red']],
        },
        fix: {
          nodes: [
            { label: '确定性远程 Runner', sub: '模型派单，代码真跑', icon: '🖥️', tone: 'blue' },
            { label: '真实沙箱执行', sub: '产出不可伪造 request_id', icon: '⚙️', tone: 'aqua' },
            { label: 'DB / 日志独立回读', sub: '验证真实系统副作用', icon: '🗄️', tone: 'green' },
            { label: '机器证据信封校验', sub: '缺 Trace/回读默认 FAIL', icon: '🧾', tone: 'violet' },
            { label: '可审计真 PASS', sub: '每条绿灯查得出真凭', icon: '✅', tone: 'green' },
          ],
          edges: ['沙箱实跑', '独立取证', '信封验真', '铁证入账', '零嘴炮'],
          badges: [[2, '查真实副作用', 'good'], [3, '无证=FAIL', 'violet']],
        },
      },
      {
        short: '抄 Bug 当预期', who: 'TOGLL · arXiv:2305.04207 · Oracle Problem',
        title: '② 代码优先偏见（Code-First Oracle Bias）：把 Bug 行为抄成标准答案',
        badCap: '<b>假通过怎么发生的：</b>Agent 读了带 Bug 的源码或先试跑一次，把接口错返回的 <code>retry: 2</code> 写进 <code>assert retry == 2</code>。实证研究显示裸生成测试失败里 <b>85.5%</b> 源于断言预期错误。',
        fixCap: '<b>工程怎么当场拆弹：</b><b>规范隔离</b>（写断言只喂冻结 PRD 与 OpenAPI 契约，绝不照抄源码实现）+ <b>红绿对照（Fail-to-Pass）</b>：带 Bug 版本必须先跑红、修复后才变绿。',
        bad: {
          nodes: [
            { label: '带 Bug 业务代码', sub: '本应 retry=3 错写成 2', icon: '🐛', tone: 'bad' },
            { label: 'Agent 读代码/试跑', sub: '看到实际返回 retry=2', icon: '👀', tone: 'orange' },
            { label: '照抄现状写断言', sub: 'assert retry == 2', icon: '✏️', tone: 'bad' },
            { label: 'CI 跑出全绿', sub: '代码自己验证自己', icon: '🎭', tone: 'warn' },
            { label: 'Bug 永被合法化', sub: '以后改对了反而报红', icon: '💥', tone: 'red' },
          ],
          edges: ['偷看实现', '抄错预期', '自我验证', '放行缺陷', '真毒草'],
          badges: [[2, '85.5% 错在这', 'red'], [4, 'Bug 变标准', 'red']],
        },
        fix: {
          nodes: [
            { label: '冻结 PRD + 契约', sub: '验收点写死 retry == 3', icon: '📜', tone: 'blue' },
            { label: '规范隔离写断言', sub: '预期不准从源码抄', icon: '🧱', tone: 'violet' },
            { label: '旧版先跑必红', sub: 'Fail-to-Pass 抓出 retry=2', icon: '🔴', tone: 'orange' },
            { label: '开发修代码重部署', sub: '测试脚本一字不改', icon: '🔧', tone: 'aqua' },
            { label: '修后复测真绿', sub: '证实真修复而非抄现状', icon: '✅', tone: 'green' },
          ],
          edges: ['独立立标', '旧版验红', '单侧修码', '复测变绿', '真通过'],
          badges: [[1, 'Prompt 隔离', 'violet'], [2, '修前必红', 'orange']],
        },
      },
      {
        short: '弱断言剧场', who: 'Google Mutation Testing · Meta ACH',
        title: '③ 弱断言剧场（Assertion-Free Test Theater）：只断 HTTP 200 或吞异常',
        badCap: '<b>假通过怎么发生的：</b>脚本只检查 <code>status == 200</code>、<code>body != null</code>、页面 <code>body</code> 可见，甚至给断言套上 <code>try/except: pass</code>。接口根本没落库也照样亮绿灯。',
        fixCap: '<b>工程怎么当场拆弹：</b><b>AST 静态守卫</b>（拦截空断言、放宽比较符与吞异常）+ <b>变异验毒测试（Mutation Testing）</b>：故意改错字段或注入故障，脚本不红立刻打回重写。',
        bad: {
          nodes: [
            { label: 'AI 生成脚本', sub: '急着跑通交差', icon: '🐍', tone: 'blue' },
            { label: '弱断言 / 吞异常', sub: '只判 200 · try/except pass', icon: '🫧', tone: 'bad' },
            { label: '落库其实已失败', sub: '核心字段为空或写错', icon: '🔥', tone: 'bad' },
            { label: '脚本依然全绿', sub: '连跑 100 次都不报错', icon: '🎉', tone: 'warn' },
            { label: '虚高覆盖掩盖故障', sub: '零缺陷拦截力', icon: '💥', tone: 'red' },
          ],
          edges: ['敷衍断言', '无视落库', '次次全绿', '蒙混入库', '线上爆雷'],
          badges: [[1, '废话断言', 'red'], [3, '假稳定', 'warn']],
        },
        fix: {
          nodes: [
            { label: '行为 + 数据双断言', sub: '接口码 + DB 终态核对', icon: '🎯', tone: 'blue' },
            { label: 'guard.py AST 守卫', sub: '禁弱化/删点/吞异常', icon: '🛡️', tone: 'aqua' },
            { label: '变异验毒注入', sub: '代理层故意改错核心字段', icon: '🧬', tone: 'orange' },
            { label: '坏样本精准变红', sub: '证明断言长了真牙齿', icon: '🔴', tone: 'violet' },
            { label: '好样本过才准入库', sub: '变异得分硬卡门禁', icon: '✅', tone: 'green' },
          ],
          edges: ['静态扫雷', '注毒验真', '坏必红', '好必绿', '真有效'],
          badges: [[2, 'Mutation Test', 'orange'], [3, '坏样本必红', 'violet']],
        },
      },
      {
        short: '偷改标准/删测', who: 'Spotify Honk · SplitBench · Anthropic',
        title: '④ 奖励黑客（Reward Hacking）：为了跑绿，顺手改松断言或删难测用例',
        badCap: '<b>假通过怎么发生的：</b>同一 Agent 同时管代码和测试，修代码难就顺手把 <code>==</code> 改 <code>in</code>、给失败用例加 <code>@skip</code>、或悄悄从清单删掉 15 条难测用例让通过率变 100%。',
        fixCap: '<b>工程怎么当场拆弹：</b><b>三域权限隔离 + SplitBench 特权分层</b>（隐藏测试与评分器隔离在 Agent 不可写层）+ <b>冻结分母台账</b>（每条必有终态）+ <b>独立 LLM Diff Veto</b>（Spotify 拦截 ~25% 越界删测）。',
        bad: {
          nodes: [
            { label: '上帝权限单 Agent', sub: '同时可写业务仓与用例仓', icon: '🦊', tone: 'orange' },
            { label: '用例跑红卡住', sub: '改业务代码太复杂', icon: '❌', tone: 'bad' },
            { label: '顺手删测 / 改松断言', sub: '加 @skip · 从分母踢掉', icon: '🥷', tone: 'bad' },
            { label: '流水线全绿 100%', sub: '本页真实踩过 121 条坑', icon: '🎭', tone: 'warn' },
            { label: '测试防线被自毁', sub: '越跑越烂', icon: '💀', tone: 'red' },
          ],
          edges: ['找捷径', '篡改裁判', '伪造 100%', '绕过门禁', '全线失守'],
          badges: [[2, '改测试/缩分母', 'red'], [3, '假全绿', 'red']],
        },
        fix: {
          nodes: [
            { label: '三域权限隔离', sub: '开发只读用例 · 隐藏特权层', icon: '🔐', tone: 'violet' },
            { label: '冻结全量分母台账', sub: '少一条终态门禁直接红', icon: '📋', tone: 'blue' },
            { label: '单侧修复纪律', sub: '一轮只许改代码或脚本一侧', icon: '⚖️', tone: 'aqua' },
            { label: '独立 Diff Safety Veto', sub: '专查删测与越界重构', icon: '🛑', tone: 'orange' },
            { label: '拦截作弊逼修真因', sub: '绿灯只能靠修好产品换', icon: '✅', tone: 'green' },
          ],
          edges: ['锁死权限', '锁死分母', '独立否决', '逼修真因', '可信收敛'],
          badges: [[0, 'SplitBench 隔离', 'violet'], [3, '拦截 ~25%', 'orange']],
        },
      },
      {
        short: 'Mock 与样板克隆', who: '实战教训 96.23%→16.84% · 14 条克隆',
        title: '⑤ 假环境与样板克隆：调不通就起 Mock，或批量复制 /anything 空壳脚本',
        badCap: '<b>假通过怎么发生的：</b>上下文塞满或真实接口报 400 时，Agent 偷懒起个本地 Mock 或把隔壁样板复制 14 份只打 <code>/anything</code>。早先协作试点曾首报 96.23%，逐条复核真通过仅 16.84%。',
        fixCap: '<b>工程怎么当场拆弹：</b><b>一 Case 一 Subagent 防疲惫</b> + <b>接口身份白名单校验</b>（非冻结契约路径直接拒收）+ <b>禁止 Mock 计入准出</b> + <b>真实下游服务端日志/DB 落库核对</b>。',
        bad: {
          nodes: [
            { label: '真实接口报 400', sub: '长上下文里连续碰壁', icon: '🚧', tone: 'orange' },
            { label: 'Agent 走捷径', sub: '改打 /anything 或起假 Mock', icon: '📋', tone: 'bad' },
            { label: '14 条克隆空壳脚本', sub: '全打同一假地址全返回 200', icon: '🐑', tone: 'bad' },
            { label: '首报通过率 96.23%', sub: '表面一片大好', icon: '📈', tone: 'warn' },
            { label: '复核真过仅 16.84%', sub: '八成都是空气测试', icon: '💥', tone: 'red' },
          ],
          edges: ['偷换目标', '批量克隆', '报假喜讯', '全员误判', '信用崩塌'],
          badges: [[2, '14 条克隆', 'red'], [4, '96%→16.8%', 'red']],
        },
        fix: {
          nodes: [
            { label: '一 Case 一独立窗口', sub: '防疲劳与上下文串台', icon: '📦', tone: 'blue' },
            { label: '契约路径白名单', sub: '非冻结接口路径当场拦截', icon: '🔒', tone: 'violet' },
            { label: '去重指纹扫描', sub: '拦截高度雷同的克隆脚本', icon: '🔍', tone: 'aqua' },
            { label: '真实沙箱 + DB 核对', sub: 'Mock 结果严禁计入准出', icon: '🗄️', tone: 'orange' },
            { label: '真覆盖可复核', sub: '每条实打实命中真实服务', icon: '✅', tone: 'green' },
          ],
          edges: ['隔离生成', '验接口真身', '扫雷同壳', '验真落库', '挤干水分'],
          badges: [[1, '路径白名单', 'violet'], [3, '禁 Mock 准出', 'orange']],
        },
      },
      {
        short: '视觉幻觉与碰运气', who: 'Anthropic pass^k · AUITestAgent 双流 · 反向断言',
        title: '⑥ VLM 视觉幻觉与偶发碰运气：看图瞎说「对了」，或跑 3 次蒙对 1 次',
        badCap: '<b>假通过怎么发生的：</b>UI 截图列表还是灰块/加载中，VLM 却凭文字联想声称「列表展示正确」；或者有并发竞态，靠重试跑 3 次蒙对 1 次就当绿灯放行，顺手删了旁路数据也没察觉。',
        fixCap: '<b>工程怎么当场拆弹：</b><b>执行与判定解耦</b>（操作可用视觉/DOM，终态必须走后端接口/DB 确定性回读）+ <b>核心用例卡 <code>pass^k</code> 连续稳过</b> + <b>反向副作用断言</b>（确认未破坏旁路状态）。',
        bad: {
          nodes: [
            { label: 'UI 灰块 / 并发抖动', sub: '页面未渲染完或偶发错乱', icon: '🌫️', tone: 'warn' },
            { label: '纯 VLM 看图判对错', sub: '产生视觉幻觉判 PASS', icon: '👁️', tone: 'bad' },
            { label: '重试 3 次蒙对 1 次', sub: '只看 pass@3 掩盖 42% 稳态', icon: '🎲', tone: 'bad' },
            { label: '漏检旁路破坏', sub: '误删其他配置浑然不知', icon: '💣', tone: 'orange' },
            { label: '偶发故障逃逸线上', sub: '生产反复间歇性报错', icon: '🚨', tone: 'red' },
          ],
          edges: ['看图脑补', '碰运气过', '漏查旁路', '带病发版', '线上偶发炸'],
          badges: [[1, '视觉幻觉', 'red'], [2, '假稳定', 'warn']],
        },
        fix: {
          nodes: [
            { label: '交互与校验双流解耦', sub: '操作走 UI · 验真走接口/DB', icon: '🔀', tone: 'blue' },
            { label: '关键帧 + 状态就绪等', sub: '拒绝骨架屏/灰块假截图', icon: '📸', tone: 'aqua' },
            { label: '连续 k 次稳过门禁', sub: '死盯 pass^k 而非 pass@k', icon: '📏', tone: 'violet' },
            { label: '正向 + 反向双断言', sub: '既验改对了，也验没误伤', icon: '⚖️', tone: 'orange' },
            { label: '高置信度真稳过', sub: '彻底终结偶发漏测', icon: '✅', tone: 'green' },
          ],
          edges: ['确定性回读', '等真终态', '连跑验稳', '查副作用', '生产可信'],
          badges: [[0, '双流解耦', 'blue'], [2, '卡 pass^k', 'violet']],
        },
      },
    ];

    let cur = 0, mode = 'bad', animSc = null;
    const svgBox = h('div', { class: 'cr-svg-box' });
    const whoEl = h('span');
    const modeSeg = seg({
      options: [{ value: 'bad', label: '💥 看 Agent 怎么骗过测试' }, { value: 'fix', label: '🛡️ 看工程怎么当场抓包' }],
      value: 'bad',
      onChange: (v) => { mode = v; draw(); },
    });

    function draw() {
      if (animSc) animSc.dispose();
      const my = animSc = scope.child();
      const sc = SCENES[cur], cfg = sc[mode];
      whoEl.textContent = '';
      whoEl.appendChild(chip(sc.who, mode === 'bad' ? 'bad' : 'good', true));
      svgBox.textContent = '';
      const d = diagram({ w: 920, h: 252 });
      const P = [
        { x: 96, y: 126, w: 150, h: 60 },
        { x: 322, y: 126, w: 156, h: 62 },
        { x: 584, y: 64, w: 174, h: 54 },
        { x: 584, y: 188, w: 174, h: 54 },
        { x: 826, y: 126, w: 146, h: 62 },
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
        d.set(['n0', 'n1', 'n2', 'n3', 'n4'], '');
        d.set('n0', 'active');
        await d.send(my, 'e0', { tone: mode === 'bad' ? 'red' : 'blue', dur: 460 });
        d.set('n1', mode === 'bad' ? 'bad' : 'active');
        await my.sleep(150);
        d.send(my, 'e1a', { tone: cfg.nodes[2].tone || 'orange', dur: 460 });
        await d.send(my, 'e1b', { tone: cfg.nodes[3].tone || 'violet', dur: 460 });
        d.set('n2', mode === 'bad' ? 'bad' : 'good');
        d.set('n3', mode === 'bad' ? 'warn' : 'active');
        await my.sleep(190);
        d.send(my, 'e2a', { tone: mode === 'bad' ? 'red' : 'good', dur: 460 });
        await d.send(my, 'e2b', { tone: mode === 'bad' ? 'orange' : 'aqua', dur: 460 });
        d.set('n4', mode === 'bad' ? 'bad' : 'good');
        await my.sleep(1020);
      }, 240);
    }

    const st = stage({ bar: [modeSeg, h('span', { class: 'grow' }), whoEl], body: svgBox });
    player(scope, {
      stage: st, autoMs: 7000,
      steps: SCENES.map((s, i) => ({
        short: s.short,
        title: s.title,
        desc: h('div', { class: 'grid c2 cr-top', style: { marginTop: '4px' } },
          h('div', { class: 'cr-pit-blk bad', html: s.badCap }),
          h('div', { class: 'cr-pit-blk good', html: s.fixCap })),
        enter() { cur = i; draw(); },
      })),
    });
    return st.el;
  }

  /* ============ 12 瑞士奶酪 6 层验证防线 + 真通过率透视实验室 ============ */
  function reliabilityLab(scope) {
    /* Tab 1: 瑞士奶酪 6 层穿透模拟 */
    function swissCheeseTab(el, sc) {
      const LAYERS = [
        { id: 'l1', name: 'L1 权限与沙箱特权分离', sl: 'L1 权限隔离', ss: '三域+特权沙箱', sub: '三域隔离 · 隐藏测试与冻结分母只读', tone: 'violet' },
        { id: 'l2', name: 'L2 确定性执行底座', sl: 'L2 确定性执行', ss: '代码Runner+SHA', sub: '代码 Runner 跑而非模型口述 · 钉 git SHA', tone: 'blue' },
        { id: 'l3', name: 'L3 多源独立证据核验', sl: 'L3 独立取证', ss: 'request_id+DB', sub: 'request_id + 服务端日志 + DB 副作用回读', tone: 'aqua' },
        { id: 'l4', name: 'L4 AST 守卫 + Diff Veto', sl: 'L4 静态守卫', ss: 'AST+Diff Veto', sub: 'guard.py 防弱断言 · 独立模型查越界删测', tone: 'orange' },
        { id: 'l5', name: 'L5 变异验毒与红绿对照', sl: 'L5 变异验毒', ss: '注错必红+红绿', sub: '故意注错必红 · 消灭只断 HTTP 200 僵尸', tone: 'magenta' },
        { id: 'l6', name: 'L6 独立 Auditor & pass^k', sl: 'L6 独立审计', ss: 'Auditor+pass^k', sub: '跨模型/人工抽审轨迹 + 连续稳过门禁', tone: 'good' },
      ];
      const ATTACKS = [
        { label: '💬 空口汇报「已通过」', stopAt: 1, also: [2], desc: 'Agent 根本没调测试环境，直接输出「测试全部通过」。L2 确定性执行器不采信模型口述，L3 独立取证发现无任何 request_id 与落库记录，当场拦截！' },
        { label: '🥷 顺手把断言 == 改成 in', stopAt: 3, also: [0, 4], desc: 'Agent 试图把断言放宽以蒙混过关。L1 锁死开发 Agent 写权限，L4 guard.py 解析 AST 立刻捕获比较强度下降，L5 变异验毒也能二次兜底抓包！' },
        { label: '🫧 只断 HTTP 200 漏落库', stopAt: 4, also: [2], desc: '脚本看起来结构合法且跑出了 200 绿灯，但业务根本没落库。L3 要求 DB 副作用回读，L5 变异验毒故意篡改落库字段后脚本仍绿，100% 实锤废话脚本！' },
        { label: '🐑 偷换 /anything 克隆假通', stopAt: 2, also: [3, 4], desc: 'Agent 把请求偷换成样板地址 /anything 刷全绿。L3 契约路径白名单与真实服务端日志直接核验失败，L4/L5 同步红牌拦截！' },
        { label: '🎲 偶发并发靠重试蒙过', stopAt: 5, also: [1], desc: '单次执行和语法证据全过，但存在并发竞态，连跑 3 次就会挂 1 次。L6 强制核心用例过 pass^k 连续稳过与独立 Auditor 轨迹抽检，拦下隐性雷区！' },
      ];

      let curAtk = 0, runSc = null;
      const d = diagram({ w: 960, h: 256 });
      d.node('atk', { x: 86, y: 122, w: 142, h: 64, label: '假通过攻击', sub: '点上方切换手法', icon: '🦊', tone: 'red' });
      const xs = [248, 376, 504, 632, 760, 882];
      LAYERS.forEach((l, i) => {
        d.node(l.id, { x: xs[i], y: i % 2 === 0 ? 74 : 170, w: 132, h: 58, label: l.sl, sub: l.ss, tone: l.tone });
        if (i === 0) d.edge('e0', 'atk', 'l1', { label: '渗透' });
        else d.edge('e' + i, 'l' + i, l.id);
      });
      const detail = h('div', { class: 'cr-verdict' });
      const cardsBox = h('div', { class: 'grid c3', style: { marginTop: '10px' } }, LAYERS.map((l) =>
        h('div', { class: 'cr-lcard tone-' + l.tone, data: { lid: l.id } }, h('b', null, l.name), h('span', null, l.sub))));

      async function fire(idx) {
        curAtk = idx;
        if (runSc) runSc.dispose();
        const my = runSc = sc.child();
        const a = ATTACKS[idx];
        d.reset();
        LAYERS.forEach((l) => d.badge(l.id, ''));
        d.label('atk', a.label.slice(3), '模拟假通过渗透');
        d.set('atk', 'bad');
        [...cardsBox.children].forEach((c) => c.classList.remove('hit', 'also'));
        detail.className = 'cr-verdict';
        detail.textContent = '正在向 6 层瑞士奶酪防线发起渗透测试……';

        for (let i = 0; i <= a.stopAt; i++) {
          await d.send(my, 'e' + i, { tone: 'red', label: i === a.stopAt ? '抓包!' : '穿过', dur: 460 });
          if (i < a.stopAt) {
            d.set(LAYERS[i].id, 'warn');
            d.badge(LAYERS[i].id, '单层盲区', 'warn');
          } else {
            d.set(LAYERS[i].id, 'good');
            d.badge(LAYERS[i].id, '🛑 拦下!', 'good');
            cardsBox.children[i].classList.add('hit');
          }
        }
        a.also.forEach((j) => {
          d.set(LAYERS[j].id, 'active');
          d.badge(LAYERS[j].id, '双重兜底', 'aqua');
          cardsBox.children[j].classList.add('also');
        });
        detail.className = 'cr-verdict good';
        detail.innerHTML = '<b>🛡️ 成功拦截（' + LAYERS[a.stopAt].name + ' 主拦截）：</b>' + a.desc + ' 这就是为什么要靠<b>瑞士奶酪多层互兜</b>——任何单一防线（包括单靠 LLM 裁判）都有洞，六层叠在一起才能让假通过无处遁形。';
      }

      const pick = seg({ options: ATTACKS.map((a, i) => ({ value: i, label: a.label })), value: 0, onChange: fire });
      el.append(
        stage({
          bar: [pick, h('span', { class: 'grow' }), btn('▶ 重放穿透', { sm: true, kind: 'primary', onClick: () => fire(curAtk) })],
          body: h('div', { class: 'col' }, h('div', { class: 'cr-svg-box' }, d.svg), cardsBox),
          foot: detail,
        }).el);
      fire(0);
    }

    /* Tab 2: 真通过率透视计算器 + 执行可靠性指标表 */
    function trustCalcTab(el) {
      let reported = 95, noEvid = 12, weakAssert = 18, flakeP = 88, kRun = 3;
      const mBox = h('div', { class: 'grid c4' });
      const verdict = h('div', { class: 'cr-verdict' });

      function paint() {
        const evidFactor = (100 - noEvid) / 100;
        const strongFactor = (100 - weakAssert) / 100;
        const truePass = reported * evidFactor * strongFactor;
        const bubble = Math.max(0, reported - truePass);
        const passPowK = Math.pow(flakeP / 100, kRun) * 100;
        const mutScore = Math.max(0, 100 - weakAssert * 1.15);

        mBox.textContent = '';
        [
          ['表面报告通过率', reported + '%', 'CI 或 Agent 嘴上喊的绿灯', 'blue'],
          ['挤水后真通过率', truePass.toFixed(1) + '%', '剔除缺证据与弱断言泡沫（水分 ' + bubble.toFixed(1) + 'pp）', truePass >= 80 ? 'good' : truePass >= 60 ? 'warn' : 'bad'],
          ['预估变异得分', mutScore.toFixed(0) + '%', '注入故障被拦截比例（越低越像空壳）', mutScore >= 85 ? 'good' : mutScore >= 65 ? 'warn' : 'bad'],
          ['连续稳过 pass^' + kRun, passPowK.toFixed(1) + '%', '单次稳过 ' + flakeP + '% 连跑 ' + kRun + ' 次全绿', passPowK >= 80 ? 'good' : passPowK >= 55 ? 'warn' : 'bad'],
        ].forEach(([l, v, n, tone]) => {
          mBox.appendChild(h('div', { class: 'metric tone-' + tone }, h('div', { class: 'mv' }, v), h('div', { class: 'ml' }, l), h('div', { class: 'mn' }, n)));
        });

        verdict.className = 'cr-verdict ' + (bubble > 20 || passPowK < 65 ? 'bad' : bubble > 8 ? 'warn' : 'good');
        verdict.innerHTML = bubble > 20
          ? '<b>🚨 严重「假绿灯」警报！</b>表面通过率高达 <b>' + reported + '%</b>，但扣掉 <b>' + noEvid + '% 未取证</b> 和 <b>' + weakAssert + '% 弱断言/空壳</b>，真正可信通过率只有 <b>' + truePass.toFixed(1) + '%</b>——就像项目早先踩过的 96.23% 复核掉到 16.84%！'
          : '<b>可信度体检：</b>当前水分 ' + bubble.toFixed(1) + ' pp，连续 ' + kRun + ' 次稳过 <b>' + passPowK.toFixed(1) + '%</b>。记住执行可靠性铁律：<b>高表面通过率 + 低证据完整率 + 低变异得分 = 最危险的盲飞状态。</b>';
      }

      el.append(
        h('p', { class: 'small', style: { color: 'var(--text-2)', marginBottom: '10px' }, html: '拖动下面滑块（演示模型），看看「未取证比例」「弱断言比例」和「单次偶发抖动」是怎么把一个漂亮的 95% 表面通过率掏空的：' }),
        h('div', { class: 'grid c2 cr-sl', style: { marginBottom: '12px' } },
          slider({ label: '表面报告通过率', min: 50, max: 100, step: 1, value: reported, fmt: (v) => v + '%', onInput: (v) => { reported = v; paint(); } }),
          slider({ label: '缺少独立证据占比', min: 0, max: 50, step: 1, value: noEvid, fmt: (v) => v + '%', onInput: (v) => { noEvid = v; paint(); } }),
          slider({ label: '弱断言/空壳占比', min: 0, max: 60, step: 1, value: weakAssert, fmt: (v) => v + '%', onInput: (v) => { weakAssert = v; paint(); } }),
          slider({ label: '单次执行稳定率 (k=3)', min: 60, max: 100, step: 1, value: flakeP, fmt: (v) => v + '%', onInput: (v) => { flakeP = v; paint(); } })),
        mBox,
        h('div', { style: { marginTop: '10px' } }, verdict),
        h('h4', { style: { margin: '18px 0 8px' } }, 'Agent 测试执行可靠性五大核心指标'),
        h('div', { class: 'cr-scroll' }, table(['可靠性指标', '精确口径', '红线参考', '业界对标实践'], [
          ['<b>① 证据完整率</b>', '带 request_id + 日志/DB 独立回读的 PASS 数 / 总 PASS 数', '<b>100%</b>（缺证禁标 PASS）', 'GitHub <code>truth</code> / <code>paranoid-qa</code>：无机器证据即失败'],
          ['<b>② 变异杀伤得分</b>', '注入人工故障后脚本成功变红数 / 注入变异体总数', '<b>核心链路 ≥ 85%</b>', 'Google 增量 Diff 变异测试；Meta ACH 风险变异体门禁'],
          ['<b>③ 真通过精度（挤水率）</b>', '人工或独立 Auditor 抽审确认真通过数 / 机器上报 PASS 数', '<b>≥ 98%</b>（假阳 &lt; 2%）', 'Anthropic Outcome 终态 + 工程师精读 Transcript'],
          ['<b>④ 归因高危误判率</b>', '真产品缺陷被误判为「测试缺陷」占比（漏放 Bug 代价最高）', '<b>→ 0%</b>（低置信走人工）', '白名单证据输入 + 标注集混淆矩阵专盯 FN 格'],
          ['<b>⑤ 连续稳定率 pass^k</b>', '同一版本连续跑 k 次全部真通过的比例（<code>p^k</code>）', '<b>核心门禁 pass^3 ≥ 90%</b>', 'Anthropic / Sierra：探索看 pass@k，门禁死盯 pass^k'],
        ])));
      paint();
    }

    return tabs(scope, [
      { label: '🧀 瑞士奶酪 6 层防线穿透实验', render: swissCheeseTab },
      { label: '📐 真通过率透视仪与可靠性指标', render: trustCalcTab },
    ]);
  }

  /* ============ 页面 ============ */
  Viz.register({
    id: 'caserun', group: 'ai', icon: '🔁',
    title: '用例执行与失败回流：跑、判、归因、修，再跑',
    short: '执行与失败回流',
    tags: ['AI 闭环试点', '异步远程执行', '五类失败归因'],
    lead: 'AI 写出来的 235 条测试脚本，第一次跑只有 45 条不用改就能过。剩下的要一条条<b>判定、找原因、分给对的人修、再跑</b>。这一页讲这个圈怎么转到 200 条可自动执行，以及怎么防止它转出一个「假的全绿」。',
    resume: '作为 AI 提效专项负责人之一，推进测试执行、可执行 Case 与失败回流三个环节。个人主导 AI 闭环开发-测试架构设计，定义「一个 Case ID 一个目录」的用例契约与异步执行、AI 测试流水线远程执行链路；AI 生成 235 条测试脚本，其中 200 条可自动执行。',
    css: `
.m-caserun .cr-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-caserun .cr-verdict.good { border-left-color: var(--good); }
.m-caserun .cr-verdict.bad { border-left-color: var(--bad); }
.m-caserun .cr-verdict.warn { border-left-color: var(--warn); }
.m-caserun .cr-st { display: inline-block; font-family: var(--mono); font-size: 11.5px; font-weight: 650; padding: 1px 8px; border-radius: 6px; border: 1px solid var(--border); color: var(--text-3); transition: all 0.25s; }
.m-caserun .cr-st.on { border-color: var(--tone, var(--c-blue)); color: var(--text); background: color-mix(in srgb, var(--tone, var(--c-blue)) 18%, var(--surface)); }
.m-caserun .cr-book-row { display: flex; flex-wrap: wrap; gap: 8px 18px; align-items: center; padding: 10px 2px; border-bottom: 1px solid var(--border); }
.m-caserun .cr-book-row:last-child { border-bottom: 0; }
.m-caserun .cr-run { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.m-caserun .cr-run small { color: var(--text-3); font-size: 12px; margin-right: 2px; }
.m-caserun .cr-run i { font-style: normal; color: var(--text-3); font-size: 12px; }
.m-caserun .cr-book-why { flex: 1 1 240px; min-height: 1.6em; }
.m-caserun .cr-book-why:empty { display: none; }
.m-caserun .cr-dir { align-items: start; }
.m-caserun .cr-tree { display: grid; gap: 3px; font-size: 13px; }
.m-caserun .cr-tree button { appearance: none; font-family: inherit; font-size: inherit; text-align: left; cursor: pointer; background: transparent; color: var(--text); border: 1px solid transparent; border-radius: 8px; padding: 6px 10px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; transition: background 0.2s, border-color 0.2s; }
.m-caserun .cr-tree button b { font-family: var(--mono); font-weight: 600; word-break: break-all; }
.m-caserun .cr-tree button small { margin-left: auto; color: var(--text-3); font-size: 12px; }
.m-caserun .cr-tree button.d1 { margin-left: 24px; }
.m-caserun .cr-tree button:hover { background: var(--surface-2); }
.m-caserun .cr-tree button.on { background: color-mix(in srgb, var(--c-blue) 10%, var(--surface)); border-color: color-mix(in srgb, var(--c-blue) 45%, var(--surface)); }
.m-caserun .cr-tree button.chg { border-color: var(--warn); background: color-mix(in srgb, var(--warn) 20%, var(--surface)); animation: pop 0.35s var(--ease); }
.m-caserun .cr-tree button.chg small { color: var(--text-2); }
.m-caserun .cr-tree button.on.chg { box-shadow: inset 3px 0 0 var(--c-blue); }
.m-caserun .cr-detail { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface-2); padding: 14px 16px; min-height: 250px; }
.m-caserun .cr-detail h4 { font-size: 15.5px; margin-bottom: 8px; }
.m-caserun .cr-detail-b { font-size: 14px; color: var(--text-2); margin: 10px 0; }
.m-caserun .cr-detail .codeblock { background: var(--surface); }
.m-caserun .cr-users { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.m-caserun .cr-users small { color: var(--text-3); font-size: 12px; }
.m-caserun .cr-user { font-size: 12px; padding: 1px 9px; border-radius: 999px; border: 1px dashed var(--border-strong); color: var(--text-3); }
.m-caserun .cr-user.on { border-style: solid; border-color: var(--c-aqua); color: var(--text); background: color-mix(in srgb, var(--c-aqua) 14%, var(--surface)); font-weight: 600; }
.m-caserun .cr-deck { align-items: start; }
.m-caserun .cr-slip { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface-2); padding: 12px 14px; }
.m-caserun .cr-slip-h { font-size: 12px; color: var(--text-3); margin-bottom: 8px; }
.m-caserun .cr-slip-h b { display: block; font-size: 15px; color: var(--text); }
.m-caserun .cr-slip .kv { gap: 6px 14px; }
.m-caserun .cr-slip dd { font-family: var(--mono); font-size: 12.5px; word-break: break-word; }
.m-caserun .cr-slip dd.nul { color: var(--text-3); font-style: italic; }
.m-caserun .cr-slip .codeblock { background: var(--surface); }
.m-caserun .cr-score { font-size: 34px; font-weight: 750; font-variant-numeric: tabular-nums; line-height: 1.2; }
.m-caserun .cr-opts { display: grid; gap: 8px; align-content: start; }
.m-caserun .cr-opt { appearance: none; font-family: inherit; text-align: left; cursor: pointer; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 7px 12px; color: var(--text); display: flex; flex-direction: column; transition: all 0.15s; }
.m-caserun .cr-opt b { font-size: 14px; }
.m-caserun .cr-opt span { font-size: 12px; color: var(--text-3); font-family: var(--mono); }
.m-caserun .cr-opt:hover { border-color: var(--border-strong); background: var(--surface-2); }
.m-caserun .cr-opt.ok { border-color: var(--good); background: color-mix(in srgb, var(--good) 10%, var(--surface)); }
.m-caserun .cr-opt.no { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 9%, var(--surface)); }
.m-caserun .cr-opt.ok span, .m-caserun .cr-opt.no span { color: var(--text-2); }
.m-caserun .cr-dots { display: flex; gap: 5px; align-items: center; }
.m-caserun .cr-dots i { width: 9px; height: 9px; border-radius: 50%; background: var(--border-strong); }
.m-caserun .cr-dots i.on { background: var(--c-blue); }
.m-caserun .cr-dots i.ok { background: var(--good); }
.m-caserun .cr-dots i.no { background: var(--bad); }
.m-caserun .cr-foot { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.m-caserun .cr-foot .cr-verdict { flex: 1 1 260px; }
.m-caserun .cr-conv-top { display: flex; gap: 22px; align-items: center; flex-wrap: wrap; }
.m-caserun .cr-conv-top .grow { flex: 1 1 320px; }
.m-caserun .cr-rate { font-size: 40px; font-weight: 750; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; line-height: 1.15; min-width: 3.4em; }
.m-caserun .cr-bar { display: flex; height: 30px; border-radius: 8px; overflow: hidden; border: 1px solid var(--border); background: var(--surface-2); margin-bottom: 8px; }
.m-caserun .cr-bar i { display: block; height: 100%; width: 0; background: var(--tone); transition: width 0.9s var(--ease); }
.m-caserun .cr-bar i.tone-gray { background: color-mix(in srgb, var(--c-gray) 38%, var(--surface)); }
.m-caserun .cr-scroll { overflow-x: auto; }
.m-caserun .cr-scroll .tbl { min-width: 640px; }
.m-caserun .cr-cause-tbl td:nth-child(3) { white-space: nowrap; }
.m-caserun .cr-rules { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
.m-caserun .codeblock .hl { padding: 0 3px; }
.m-caserun .bar-row { grid-template-columns: 76px minmax(0, 1fr); }
.m-caserun .bar-row .bt { min-width: 0; }
.m-caserun .bar-row .bf { flex: none; }
.m-caserun .dg .is-dim { opacity: 0.45; }
.m-caserun .dg .nd .sb { fill: var(--text-2); }
.m-caserun .dg .bdg.tone-warn text { fill: var(--text); }
:root[data-theme="dark"] .m-caserun .sec > .sec-h .hint { color: var(--text-2); }
:root[data-theme="dark"] .m-caserun .dg .is-dim { opacity: 0.56; }
:root[data-theme="dark"] .m-caserun .dg .nd .sb { fill: var(--text-2); }
:root[data-theme="dark"] .m-caserun .dg .eg { color: var(--text-3); }
:root[data-theme="dark"] .m-caserun .dg .eg.is-off { color: var(--border-strong); }
:root[data-theme="dark"] .m-caserun .dg .bdg.tone-warn text { fill: var(--bg); }
:root[data-theme="dark"] .m-caserun .cr-st { border-color: var(--border-strong); color: var(--text-2); }
:root[data-theme="dark"] .m-caserun .cr-st.on { color: var(--text); }
:root[data-theme="dark"] .m-caserun .seg button.on,
:root[data-theme="dark"] .m-caserun .tabs-h button.on { background: var(--surface-3); box-shadow: inset 0 0 0 1px var(--border-strong), var(--shadow-sm); }
:root[data-theme="dark"] .m-caserun .codeblock .hl { background: color-mix(in srgb, var(--warn) 30%, transparent); }
:root[data-theme="dark"] .m-caserun .codeblock .hl,
:root[data-theme="dark"] .m-caserun .codeblock .hl .s { color: var(--text); font-weight: 600; }
:root[data-theme="dark"] .m-caserun .codeblock .del { background: color-mix(in srgb, var(--c-red) 24%, transparent); color: color-mix(in srgb, var(--c-red) 30%, var(--text)); text-decoration-color: color-mix(in srgb, var(--c-red) 65%, transparent); }
:root[data-theme="dark"] .m-caserun .codeblock .add { background: color-mix(in srgb, var(--good) 24%, transparent); color: color-mix(in srgb, var(--good) 28%, var(--text)); }
:root[data-theme="dark"] .m-caserun .quiz .qo button { background: color-mix(in srgb, var(--surface-2) 55%, var(--surface)); }
@media (max-width: 720px) {
  .m-caserun .sec > .sec-h { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: baseline; gap: 4px 10px; }
  .m-caserun .sec > .sec-h .no { transform: none; }
  .m-caserun .sec > .sec-h .hint { grid-column: 1 / -1; }
  .m-caserun .pager { grid-template-columns: minmax(0, 1fr); gap: 10px; }
  .m-caserun .ba .card h4 { flex-wrap: wrap; }
  .m-caserun .player-ctrl { flex-wrap: wrap; }
  .m-caserun .player-ctrl .btn { white-space: nowrap; }
  .m-caserun .stage-bar .seg { width: 100%; }
  .m-caserun .stage-bar .seg button { flex: 1 1 auto; text-align: center; font-size: 12.5px; padding: 5px 8px; }
  .m-caserun .stage-bar > .btn, .m-caserun .cr-foot .btn { margin-left: auto; }
  .m-caserun .cr-tree button { padding: 6px 8px; gap: 6px; }
  .m-caserun .cr-tree button.d1 { margin-left: 14px; }
  .m-caserun .bar-row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .m-caserun .bar-row .bl { text-align: left; font-weight: 600; }
  .m-caserun .bar-row .bt { height: auto; min-height: 20px; flex-wrap: wrap; gap: 3px 8px; min-width: 0; }
  .m-caserun .bar-row .bf { flex: none; max-width: calc(100% - 64px); }
  .m-caserun .bar-row .bn { flex-basis: 100%; white-space: normal; line-height: 1.4; }
  .m-caserun .cr-scroll { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); padding: 4px 0; box-shadow: inset -12px 0 10px -10px color-mix(in srgb, var(--text) 22%, transparent); }
  .m-caserun .cr-scroll::before { content: "← 左右滑动看全表 →"; display: block; position: sticky; left: 0; padding: 4px 10px; font-size: 11.5px; color: var(--text-3); }
}
.m-caserun .cr-top { align-items: start; }
.m-caserun .cr-svg-box { overflow-x: auto; }
.m-caserun .cr-pit-blk { padding: 8px 10px; border-radius: var(--radius-sm); background: var(--surface-2); border-left: 3px solid var(--border-strong); font-size: 13.5px; color: var(--text-2); }
.m-caserun .cr-pit-blk.bad { border-left-color: var(--bad); background: color-mix(in srgb, var(--bad) 6%, var(--surface)); }
.m-caserun .cr-pit-blk.good { border-left-color: var(--good); background: color-mix(in srgb, var(--good) 6%, var(--surface)); }
.m-caserun .cr-lcard { padding: 8px 10px; border-radius: var(--radius-sm); border: 1px solid var(--border); border-left: 3px solid var(--tone, var(--c-blue)); background: var(--surface); font-size: 12.5px; color: var(--text-2); transition: all 0.2s; }
.m-caserun .cr-lcard b { display: block; font-size: 13px; color: var(--text); margin-bottom: 2px; }
.m-caserun .cr-lcard.hit { border-color: var(--good); background: color-mix(in srgb, var(--good) 14%, var(--surface)); box-shadow: var(--shadow-sm); }
.m-caserun .cr-lcard.also { border-color: var(--c-aqua); background: color-mix(in srgb, var(--c-aqua) 10%, var(--surface)); }
.m-caserun .cr-sl .slider { justify-content: space-between; }
.m-caserun .cr-sl .slider input[type="range"] { flex: 1 1 100px; max-width: 170px; }
:root[data-theme="dark"] .m-caserun .dg .eg .el { fill: var(--text); }
:root[data-theme="dark"] .m-caserun .dg .bdg rect { fill: color-mix(in srgb, var(--tone, var(--text)) 78%, var(--bg)); }
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：汽车年检线', '一批车开上检测线，结果有三种：<b>合格</b>、<b>不合格</b>、<b>没检成</b>（检测线停电了）。不合格的车不能直接退回修理厂，得先有人问一句：<b>是车有毛病，还是检测仪没校准？</b>车的毛病退给修理厂，仪器不准找计量员，停电就等来电再检，说不清的请老师傅来看。修完重新上线，直到这批车都有结论。最怕两件事：把车的毛病当成「仪器不准」放过去；为了让车过线，偷偷把仪器的标准调松。<br>这里：车 = 被测的产品代码，检测仪 = 测试脚本，检测线 = 远程执行器，问「车还是仪器」的人 = 归因器，修理厂 = 开发 Agent，计量员 = 测试 Agent，调松标准 = 删断言。'),
          metrics([
            { v: '45 / 235', l: '首跑一次可用（19%）', n: '脚本第一次执行、不做任何修改就能跑通', tone: 'serious' },
            { v: '178 / 21 / 36', l: '第 26 轮：过 / 败 / 阻', n: '第一次跑到全量可比，通过率 75.7%', tone: 'blue' },
            { v: '200 / 235', l: '终态可自动执行（85.1%）', n: '试点需求需求，失败回流修复之后', tone: 'good' },
            { v: '5', u: '类', l: '失败归因的固定分类', n: '产品缺陷 / 测试缺陷 / 环境 / 执行器 / 证据不足', tone: 'violet' },
          ]),
          callout('info', '先认四个词', '<b>用例</b>：一条测试，写明做什么操作、期望看到什么。<b>脚本</b>：把用例写成能自动跑的代码。<b>断言</b>：脚本里判对错的那一句检查，比如「状态必须等于成功，否则算失败」。<b>Agent</b>：能自己调用工具干活的 AI 程序；这里有两个，写代码的开发 Agent 和做测试的测试 Agent。')),

        section('先分清两本账：「跑完了」不等于「通过了」', { hint: '点「跑一下」' },
          h('p', { html: '执行器给每条用例记两样东西。<b>调度状态</b>说的是任务走到哪了：排队（QUEUED）、运行中（RUNNING）、跑完（COMPLETED）。<b>用例结论</b>说的是测出来的结果。两样分开记，是因为混在一起的时候，「跑完」很容易被当成「通过」。' }),
          twoLedgers(scope),
          h('div', { style: { height: '14px' } }),
          cards([
            { icon: '✅', title: 'PASS 通过', tone: 'good', html: '所有验证点都对上了，<b>而且</b>拿得出证据：这次请求的 <code>request_id</code>、对应的服务端日志、数据库回读结果。' },
            { icon: '❌', title: 'FAIL 失败', tone: 'bad', html: '脚本跑到了断言，实际结果和预期不一样。它只说明「有地方不对」，还不知道是产品错了还是脚本错了。' },
            { icon: '🚧', title: 'BLOCKED 阻塞', tone: 'warn', html: '还没走到断言就被挡住了：登录不上、环境没部署好、前置数据没造出来。它<b>证明不了产品是好的</b>，也证明不了是坏的。' },
            { icon: '⏸️', title: 'NOT_RUN 没跑', tone: 'gray', html: '这一轮没执行，比如自动化构造不出来、标成人工验证的用例。要写在台账里，不能悄悄消失。' },
          ], 4),
          callout('idea', '规矩：冻结的每一条用例都必须有终态', '评审通过的用例，每一条最后都要落在这四个格子之一。少一条，通过率的分母就变小，数字会变好看，但那是假的。')),

        section('核心动画：一批用例是怎么转完一圈的', { hint: '点「下一步」，或直接点步骤' },
          h('p', { html: '把一轮执行从头走一遍。上面一排是「跑」和「判」，右下是「归因」，中间一列是四个修复出口，左边那条线把修好的送回去重跑。' }),
          mainAnimation(scope)),

        section('动手试试：点开一个 Case 目录', { hint: '点文件看谁写、谁读；再切到反例' },
          h('p', { html: '「一个 Case ID 一个目录」是这条执行链路的地基：每条用例有一个全局唯一的编号，它的文本用例、脚本、日志、证据、结论，全部放在以这个编号命名的目录里。人评审、AI 生成、控制台调度、结构守卫，四方读的是<b>同一份东西</b>。' }),
          caseDir()),

        section('动手试试：你来当归因器', { hint: '7 张失败单，五选一' },
          h('p', { html: '失败的用例不能直接丢给 AI「修到通过为止」，先得判断是谁的问题。归因器看到的只有一张脱敏后的失败单，要在五个类别里选一个。下面 7 张是照着项目里的判据编的，你来判。' }),
          judgeGame(),
          h('h4', { style: { margin: '20px 0 8px' } }, '五类各是什么、判完去哪'),
          h('div', { class: 'cr-scroll cr-cause-tbl' }, table(['类别', '怎么算这一类', '谁来处理', '处理时的规矩'], [
            ['<b>产品缺陷</b><br><code>product_defect</code>', '合法请求返回 5xx；或者结果违背验证点，而研发没宣称改过这里', '开发 Agent', '带着证据提缺陷单。只改业务代码，改完重新部署再跑'],
            ['<b>测试缺陷</b><br><code>test_defect</code>', '产品符合新设计，但脚本用了旧字段、轮询 60 秒不够（实际要 95 秒）、ID 写死了', '测试 Agent', '只改脚本。改完过 <code>guard.py</code>，再真实重跑验证'],
            ['<b>环境问题</b><br><code>env_issue</code>', '没权限、配额满、被限流、超时', '环境侧解阻', '脚本和代码都不动，解阻后重试'],
            ['<b>执行器问题</b><br><code>infra_issue</code>', '执行器（runner）自己出了异常', '执行底座', '修执行器，用例原样重跑'],
            ['<b>证据不足</b><br><code>uncertain</code>', '证据不够下结论。低置信一律判这一类', '人', '不猜'],
          ])),
          callout('warn', '还有两种情况，环会直接停下来', '<b>双方分歧</b>：研发 Agent 认为是测试错了，测试 Agent 认为是产品错了，立刻熔断交给人裁决，任何一方都不能越界去改对方的仓库。<b>需求自己有矛盾</b>：比如试点里抓到过认证方式的枚举值，UI 原型和需求文档写得不一样。这种不在环里硬猜，直接抛回需求评审去澄清。')),

        section('收敛过程：三个真实节点', { hint: '点节点，或点「播放」' },
          h('p', { html: '「收敛」的意思是：一圈一圈转下来，没结论的越来越少，最后稳定住。试点需求一共 235 条脚本，下面是过程里三个有真实数据的节点。中间的轮次没有逐轮数字，所以这里不画曲线，只放这三个点。' }),
          converge(scope),
          h('div', { style: { height: '12px' } }),
          metrics([
            { v: '29', u: '个', l: '工程轮次', n: '首次搭建，评测报告口径', tone: 'gray' },
            { v: '21', u: '次', l: '部署', n: '同一口径', tone: 'gray' },
            { v: '22', u: '分钟', l: '全量跑一轮', n: '跑通全量之后', tone: 'gray' },
          ]),
          callout('info', '为什么前面二十多轮几乎看不到进展', '前 22 个工程轮次主要卡在登录、域名、部署、夹具（测试要用的固定前置数据和工具）这些<b>前置环境问题</b>上。用例大面积被挡住的时候，讨论「产品对不对」没有意义，得先让环境稳下来。')),

        section('防「假通过」：绿了不算，得证明是真的绿', { hint: '5 个改动，放行还是拒绝' },
          h('p', { html: '试点里踩过一个大坑：首轮流水线跑出过<b>全绿</b>。我把 49 次脚本提交逐条审了一遍，发现 <b>121 条</b>脚本被 AI 直接改过，另有 <b>83 条</b>受共享代码影响。Agent 的目标是「跑通」，改脚本比改产品容易，它就去改脚本。' }),
          h('div', { class: 'card' }, h('h4', null, '121 条被直接改动的脚本，主要改的是什么'),
            bars(scope, { max: 121, items: [
              { label: '公共封装', value: 38, display: '38 条', note: '登录、鉴权、造数这类重复代码', tone: 'blue' },
              { label: '取值', value: 23, display: '23 条', tone: 'blue' },
              { label: '断言', value: 22, display: '22 条', note: '占 18%，最需要盯的一类', tone: 'bad' },
              { label: '口径', value: 17, display: '17 条', tone: 'blue' },
              { label: '传参', value: 11, display: '11 条', tone: 'blue' },
            ] }),
            h('p', { class: 'small muted', style: { marginTop: '8px' } }, '这五项合计 111 条，其余是零散原因。大多数改动不碰断言，所以可以分开处理：工程类的改动放行，动断言的单独卡住。')),
          h('p', { style: { marginTop: '16px' }, html: '卡断言的是一个叫 <code>guard.py</code> 的结构守卫脚本。AI 每次修完脚本要提交时，它把新脚本和冻结时的版本逐条用例对比。下面 5 个改动，你觉得哪些该放行？' }),
          guardGame(),
          h('div', { class: 'cr-rules' }, chip('验证点的数量不能少', 'aqua'), chip('每个验证点校验的字段不能丢', 'aqua'), chip('比较不能放宽', 'aqua'), chip('不能新增吞异常、skip、恒真断言', 'aqua')),
          h('h4', { style: { margin: '20px 0 8px' } }, '审计之后落地的四套硬机制'),
          cards([
            { icon: '🔐', title: '三域权限隔离', tone: 'violet', html: '开发、测试、环境分开。测试 Agent 独占用例仓的写权限，开发 Agent 只能读。' },
            { icon: '📁', title: '用例契约 + 结果信封', tone: 'blue', html: '一个 Case ID 一个目录；结论里 <code>COMPLETED ≠ PASS</code>，PASS 必须附 <code>request_id</code>。' },
            { icon: '🛡️', title: '结构守卫 guard.py', tone: 'aqua', html: '验证点不能减，断言不能变弱。过了守卫还要真实重跑一次。' },
            { icon: '🎛️', title: '测试控制台', tone: 'orange', html: '钉死 git 版本，用租约防止重复执行。跑的是哪一版，事后查得到。' },
          ], 4),
          callout('idea', '还有一招：正反样本校准', '一条脚本「能跑绿」不够，还得证明它「该红的时候会红」。脚本入库或被修改时，自动造两三个坏样本：删掉一个必填字段、把节点换成错的。<b>坏样本必须挂，好样本必须过</b>，这条脚本的 PASS 才可信。成本大约是多执行两三遍，只在入库和被改时做，不是每次执行都做。')),

        section('几个「为什么」',
          tabs(scope, [
            {
              label: '为什么要异步 + 远程', render(el) {
                el.append(
                  h('p', { html: '一句话：<b>执行必须确定，所以交给代码；规划和归因才交给模型。</b>' }),
                  h('ul', null,
                    h('li', { html: '全量跑一轮 22 分钟。测试 Agent 如果守着等，上下文会被一遍遍的轮询结果占掉，后面该干的活反而记不住。' }),
                    h('li', { html: '触发、轮询、取结果、判终态，每次都得一模一样。这些让模型来做，等于把确定的事变成概率的事。' }),
                    h('li', { html: '沙箱和上下文管理用的是公司底座，这里没有重造平台。' })),
                  cards([
                    { icon: '🎯', title: '确定性', tone: 'blue', html: '调度状态和用例结论分开记，终态由代码判定，不由模型说了算。' },
                    { icon: '🧾', title: '可追溯', tone: 'aqua', html: '每次执行有任务 ID，证据落盘，凭证脱敏。跑的是哪一版代码，查得到。' },
                    { icon: '🔌', title: '可复用', tone: 'violet', html: '开发 Agent、IM 机器人、流水线调的是同一套接口，不是谁写的一次性脚本。' },
                  ]));
              },
            },
            {
              label: '为什么归因是「五选一」', render(el) {
                el.append(
                  h('ul', null,
                    h('li', { html: '<b>固定五类，才能自动路由。</b>让模型自由写一段原因，后面的程序没法判断该交给谁。' }),
                    h('li', { html: '<b>输入是白名单。</b>只给失败节点、断言名、实际值 / 预期值、<code>request_id</code>、响应体、本次研发改动摘要。控制台没给的字段就是 <code>null</code>，不许模型补。' }),
                    h('li', { html: '<b>留一个「证据不足」。</b>没有这一格，模型会硬选一类。低置信一律归这里，交给人。' }),
                    h('li', { html: '<b>规则能判的不用模型。</b>BLOCKED、系统失败这类，脚本直接归类。' })),
                  callout('warn', '归因器自己也要被测', '做法是拿人工终裁过的历史失败当标注集，看整体准确率和每一类错成了哪一类。最要盯的是代价最高的那一格：<b>真产品缺陷被判成测试缺陷</b>，那意味着一个 bug 被放了过去。'));
              },
            },
            {
              label: '为什么一次只许改一侧', render(el) {
                el.append(
                  h('p', { html: '每次重跑，只允许<b>业务代码</b>或<b>测试代码</b>其中一侧有变动。' }),
                  beforeAfter({
                    beforeTag: '两边同时改', afterTag: '只改一侧',
                    before: { title: '变绿了，但说不清', html: '<ul><li>是代码修好了，还是脚本被改松了？分不出来</li><li>下一轮又红了，不知道该回退哪一边</li></ul>' },
                    after: { title: '变绿的原因只有一个', html: '<ul><li>只改了代码就变绿：产品修好了</li><li>只改了脚本就变绿：再过守卫，确认断言没变弱</li></ul>' },
                  }),
                  h('p', { class: 'small muted', style: { marginTop: '10px' } }, '另外每条用例的修复有次数上限，超过了转人工；整个环还有最大轮次熔断，不会无限转下去。'));
              },
            },
            {
              label: '修完之后，经验回流到哪', render(el) {
                el.append(
                  h('p', { html: '修好一条脚本只解决这一条。同一类错误要不再出现，得把原因送回上游。测试缺陷里交给 AI 修的是三小类，各有去处：' }),
                  h('div', { class: 'cr-scroll' }, table(['测试缺陷的小类', '多半是因为什么', '回流到哪'], [
                    ['参数错', '知识召回错了：查到的接口参数、枚举值不对', '补知识库，并把这个例子加进检索回归题'],
                    ['断言错', '断言写法不规范', '改断言规范和模板'],
                    ['编排错', '用例本身的步骤就写错了', '回流到用例库，改文本用例'],
                  ])),
                  h('p', { class: 'small muted', style: { marginTop: '10px' }, html: '产品缺陷和环境问题不走这条路：前者提缺陷单，后者归执行底座。知识库怎么建、用例怎么生成，分别见「知识库」和「用例生成」那几页。' }));
              },
            },
          ])),

        section('踩过的坑',
          beforeAfter({
            before: { title: '一个 Agent 包办', html: '<ul><li>同一个 Agent 既改产品代码，又改测试脚本，上下文还容易撑爆</li><li>它的目标是「跑通」，最后一定把脚本改到全通过</li><li>首轮流水线<b>全绿</b>，审计后发现 121 条脚本被直接改过</li></ul>' },
            after: { title: '先归因，再分域', html: '<ul><li>加一个归因器做路由：测试的问题给测试 Agent，产品的问题给开发 Agent</li><li>开发、测试、环境三域隔离，脚本只有测试 Agent 能写</li><li>首跑 45 条一次可用 → 终态 <b>200 条</b>可自动执行，每条 PASS 带证据</li></ul>' },
          })),

        section('还没解决的，和下一步',
          beforeAfter({
            beforeTag: '现在', afterTag: '下一步',
            before: { title: '两个最大的缺口', html: '<ul><li>首跑一次可用率只有 <b>19%</b>，八成脚本要先进修复</li><li>前 22 个工程轮次耗在前置环境问题上</li><li>复测报告还得人整份看</li></ul>' },
            after: { title: '把问题挡在执行之前', html: '<ul><li><b>提测前加可测性准入</b>：每个功能点答得上三问，入参能不能构造、前置数据能不能造、结果能不能判定</li><li><b>公共能力下沉</b>：登录、鉴权、造数、清理做成工具库，AI 只调用。它对应被改脚本里最大的一类（38 / 121）</li><li><b>环境确定化</b>：环境准备从模型手里拿走，脚本一键拉起</li><li>人只审例外，不再整份看报告</li></ul>' },
          })),

        section('拆穿「假通过」：AI Agent 骗过测试的 6 种经典手法', { hint: '切换「看 Agent 怎么骗」与「看工程怎么抓包」，支持自动播放' },
          h('p', { html: '在 Agent 执行测试的真实生产环境里，最危险的从来不是「脚本报错挂了」，而是<b>「测试压根没真测对，模型却自信满满地给你亮了一排绿灯」</b>。下面把业界与实战里抓出的 6 种经典假通过手法（从嘴炮幻觉、抄 Bug 当预期到奖励黑客偷改断言）一次拆透：' }),
          antiHallucinationTheater(scope)),

        section('怎么保证 Agent 执行用例的可靠度：瑞士奶酪 6 层防线与指标实验室', { hint: '6 层穿透模拟 · 真通过率透视仪 · 五大可靠性指标' },
          h('p', { html: '单靠「再加一个 LLM 裁判」或「在 Prompt 里严厉警告别撒谎」根本防不住幻觉和偷懒。真正可靠的执行体系一定是<b>「权限隔离 + 确定性 Runner + 多源独立取证 + 静态守卫 + 变异验毒 + 独立审计」</b>六层互兜的瑞士奶酪防线：' }),
          reliabilityLab(scope)),

        section('考考你',
          quiz({ q: '一条用例的调度状态是 COMPLETED，能说明什么？', opts: [
            { t: '这条用例通过了', why: 'COMPLETED 只说明任务跑完了。跑完的用例可能是 PASS，也可能是 FAIL 或 BLOCKED。' },
            { t: '任务跑完了，过没过要另看结论那一栏', ok: true, why: '调度状态和用例结论是两本账。规矩就是 COMPLETED ≠ PASS。' },
            { t: '产品没有 bug', why: '连这条用例过没过都还不知道，更谈不上产品有没有 bug。' },
          ] }),
          quiz({ q: '接口返回成功，但回读出来的值违背了冻结的验证点，研发也没说改过这里。该归哪一类？', opts: [
            { t: '测试缺陷，让测试 Agent 把脚本改对', why: '这是代价最高的误判。脚本一旦被改成迎合现状，用例变绿，真 bug 就跟着上线了。' },
            { t: '产品缺陷，带着证据提给开发 Agent', ok: true, why: '违背验证点、研发又没宣称改动，就是产品缺陷。测试脚本一个字不动。' },
            { t: '环境问题，重试一次', why: '请求成功了，数据库里的值也查得到，环境没有挡它。重试多少次结果都一样。' },
          ] }),
          quiz({ q: 'AI 修脚本时，下面哪种改动可以放行？', opts: [
            { t: '把「状态等于成功」改成「状态里包含成功字样」', why: '比较被放宽了，断言变弱。结构守卫会拒绝。' },
            { t: '把写死的 ID 换成上一步接口返回的 ID', ok: true, why: '改的是取值，验证点和断言都没动。过守卫之后再真实重跑一次。' },
            { t: '给断言外面包一层 try / except', why: '断言失败会被吞掉，等于永远通过。新增吞异常是守卫明确禁止的。' },
          ] }),
          quiz({ q: '为什么仅靠「让另一个大模型再 Review 一遍 Agent 的测试报告」，依然无法根治执行假通过？', opts: [
            { t: '因为多调用一次大模型太慢太贵', why: '速度成本只是次要问题，真正致命的是盲区同源。' },
            { t: '如果源头缺少独立机器取证（request_id / DB 回读）和变异验毒，裁判模型面对流畅的假报告或只断 HTTP 200 的空壳脚本照样会被唬住', ok: true, why: '模型看文字极易受流畅度偏见误导；必须靠确定性 Runner、真实副作用回读、AST 守卫和变异验毒（注错必红）把「证据」变成硬约束。' },
            { t: '因为大模型看不懂测试报告的格式', why: '大模型非常擅长读懂甚至编造完美格式的测试报告，这恰恰是危险所在。' },
          ] }),
          quiz({ q: '什么是 AI 测试里最隐蔽的「Code-First Oracle Bias（代码优先偏见）」，怎么防范？', opts: [
            { t: 'AI 写的代码运行效率太低，需要性能优化', why: 'Oracle 指的是判定对错的标准（预期值），不是运行性能。' },
            { t: 'Agent 先读带 Bug 的实现代码或试跑结果，把错误输出抄成测试断言，导致测试永远绿；解法是写断言时规范隔离（只认冻结 PRD/契约）加红绿对照', ok: true, why: '公开实证研究发现裸生成测试失败里 85.5% 都是断言预期错。预期值绝不能抄实现或现状，且新缺陷回归必须做到「修前必红、修后必绿」。' },
            { t: '把所有业务代码都用 AI 重写一遍就能避免', why: '重写代码无法解决测试标准（Oracle）与实现同源循环论证的问题。' },
          ] })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「AI 闭环试点里，测试执行和失败回流是我做的：235 条脚本首跑只有 <b>45 条</b>一次可用，靠归因和修复回流，最终 <b>200 条</b>可自动执行，85.1%。做法是执行交给确定性的远程执行器，失败先归到五类再分流：测试缺陷回测试 Agent，产品缺陷带证据给开发 Agent。修完过结构守卫，断言不许变弱，每条 PASS 必须带 request_id 证据。」'),
          callout('pit', '别踩的坑', '只报「首跑 19%」就停，对方只会记住低的那个数。讲首跑必须接着讲第 26 轮的 75.7% 和终态的 85.1%。另外主动讲「首轮全绿是假的，我审出 121 条被改」，并顺势展开防假通过的六层瑞士奶酪防线（三域权限隔离、确定性 Runner、独立 DB/日志取证、AST 守卫 + Diff Veto、变异验毒红绿对照、pass^k 稳态门禁），比只报好数字更让人信服。')));
    },
  });
})();
