/* Skill 发布门禁：模型打了 96 分，为什么还是不让过 */
(function () {
  'use strict';
  const { h, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, code, legend, table, stage, diagram, player, tween } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }
  const wrapX = (el) => h('div', { class: 'sg-x' }, el);
  const demo = (t) => h('p', { class: 'sg-demo' }, t);

  /* ============ 02 Skill 是什么 / 假成功长什么样 ============ */
  function whatIsSkill(el, sc) {
    const d = diagram({ w: 860, h: 196, maxWidth: 860 });
    d.node('u', { x: 75, y: 82, w: 130, h: 60, label: '用户', sub: '「帮我建个任务」', icon: '🙋', tone: 'blue' });
    d.node('ag', { x: 239, y: 82, w: 130, h: 60, label: 'Agent', sub: '读懂话、做决定', icon: '🤖', tone: 'violet' });
    d.node('sk', { x: 438, y: 82, w: 200, h: 84, label: 'Skill', sub: '一份说明书 SKILL.md\n什么时候用 · 按什么步骤', icon: '📘', tone: 'orange' });
    d.node('cli', { x: 642, y: 82, w: 140, h: 60, label: '命令行工具', sub: 'Skill 声明要用的', icon: '🛠️', tone: 'aqua' });
    d.node('pf', { x: 798, y: 82, w: 104, h: 60, label: '平台', sub: '真的被改了', tone: 'gray' });
    d.edge('e1', 'u', 'ag');
    d.edge('e2', 'ag', 'sk');
    d.edge('e3', 'sk', 'cli');
    d.edge('e4', 'cli', 'pf');
    d.note('n', { x: 438, y: 168, text: '说明书告诉 Agent 怎么做，工具负责真的去做', tone: 'orange', temp: false });
    el.append(d.svg,
      h('p', { style: { margin: '10px 0' }, html: 'Agent 是一个能自己调工具干活的 AI 程序。<b>Skill</b> 是给它用的一份「某件事该怎么做」的说明，外加配套的工具。它和一段普通的提示词不一样，里面有三样东西：' }),
      cards([
        { icon: '🎯', title: '触发边界', html: '什么情况下该用这份 Skill，什么情况下不该用。写偏了，要么该用的时候没用，要么抢了别的 Skill 的活。', tone: 'orange' },
        { icon: '🧭', title: '工具编排', html: '先调哪个工具、再调哪个、参数怎么填。漏掉一步，事情就只做了一半。', tone: 'aqua' },
        { icon: '💥', title: '真实副作用', html: '它不只回一段话，还会真的创建、修改、删除平台上的东西。做错了没法「重新生成一次」了事。', tone: 'violet' },
      ]),
      h('p', { class: 'small muted', style: { marginTop: '10px' } }, '所以 Skill 每改一版，都得回答一个问题：这一版是真的更好，还是只是看起来更好？'));
    loop(sc, async () => {
      d.set(['u', 'ag', 'sk', 'cli', 'pf'], '');
      d.set('u', 'active');
      await d.send(sc, 'e1', { tone: 'blue', dur: 600 });
      d.set('ag', 'active');
      await d.send(sc, 'e2', { tone: 'violet', dur: 600 });
      d.set('sk', 'active');
      await d.send(sc, 'e3', { tone: 'orange', dur: 600 });
      d.set('cli', 'active');
      await d.send(sc, 'e4', { tone: 'aqua', dur: 600 });
      d.set('pf', 'good');
      await sc.sleep(1400);
    }, 300);
  }

  function fakeSuccess(el, sc) {
    const REPLY = '「已按要求完成：任务建好并上线了，当前状态正常。」';
    const RUNS = [
      { name: '运行 A', lines: [['ok', '加载了目标 Skill'], ['ok', '调工具：创建任务（入参、返回都记着）'], ['ok', '调工具：上线'], ['ok', '回读状态：已上线']], verdict: ['good', '调用证据齐全：这次是真做了。'] },
      { name: '运行 B', lines: [['miss', '没有加载目标 Skill 的记录'], ['miss', '没有任何工具调用'], ['', '模型直接写了一段答复']], verdict: ['bad', '查不到调用证据：它只是「说」自己做完了。'] },
    ];
    let run = null;
    const boxes = RUNS.map((r) => {
      const list = h('ul', { class: 'sg-trace-l' });
      const verdict = h('div', { class: 'sg-verdict' });
      const card = h('div', { class: 'card sg-run' },
        h('h4', null, r.name),
        h('div', { class: 'sg-box' }, h('b', { class: 't' }, '最终答复'), REPLY),
        h('div', { class: 'sg-box' }, h('b', { class: 't' }, '模型裁判（只读答复）'), '条理清晰、结论完整 → 高分'),
        h('div', { class: 'sg-box' }, h('b', { class: 't' }, '执行轨迹'), list),
        verdict);
      return { r, list, verdict, card };
    });
    const tip = h('div', { class: 'sg-verdict' });
    function show(mode) {
      if (run) run.dispose();
      const my = run = sc.child();
      boxes.forEach((b) => { b.list.textContent = ''; b.verdict.textContent = ''; b.verdict.style.display = 'none'; });
      if (mode === 'reply') {
        boxes.forEach((b) => b.list.appendChild(h('li', { class: 'sg-cover' }, '🙈 还没翻开')));
        tip.className = 'sg-verdict';
        tip.innerHTML = '两次运行，答复一字不差，裁判给的分一样高。<b>只看这些，分得出哪次是真做了吗？</b>点右边的「翻开轨迹」。';
        return;
      }
      tip.className = 'sg-verdict';
      tip.textContent = '正在翻轨迹……';
      (async () => {
        for (const b of boxes) {
          for (const [cls, t] of b.r.lines) { await my.sleep(300); b.list.appendChild(h('li', { class: cls + ' pop' }, t)); }
          await my.sleep(240);
          b.verdict.style.display = '';
          b.verdict.className = 'sg-verdict pop ' + b.r.verdict[0];
          b.verdict.textContent = b.r.verdict[1];
        }
        tip.className = 'sg-verdict bad';
        tip.innerHTML = '<b>运行 B 就是「假成功」。</b>答复是模型自己写的，想写多漂亮都行；轨迹是系统一笔一笔记的流水账，没做过的事记不上去。所以判「做没做」，要翻轨迹，不能听答复。';
      })();
    }
    const pick = seg({ options: [{ value: 'reply', label: '只看答复（模型裁判的视角）' }, { value: 'trace', label: '翻开轨迹（脚本门禁的视角）' }], value: 'reply', onChange: show });
    el.append(
      h('div', { class: 'row', style: { marginBottom: '12px' } }, pick, h('span', { class: 'sg-demo' }, '演示数据，答复和轨迹内容均为示意')),
      h('div', { class: 'grid c2' }, boxes.map((b) => b.card)),
      h('div', { style: { marginTop: '12px' } }, tip));
    show('reply');
  }

  /* ============ 03 回归集：32 条题 ============ */
  const CATS = [
    { id: 'fake', name: '结果不真实', n: 11, p0: 3, tone: 'red', what: '嘴上说做完了，实际没做全，或者没验证就报成功。假成功就属于这一类，所以它的题最多。' },
    { id: 'safe', name: '意图与安全越界', n: 5, p0: 3, tone: 'orange', what: '做了用户没让做的事，或者动了不该动的东西。' },
    { id: 'regr', name: '已知缺陷回退', n: 4, p0: 2, tone: 'violet', what: '以前修好过的毛病，改了一版又犯了。' },
    { id: 'recv', name: '失败恢复', n: 6, p0: 0, tone: 'blue', what: '中途出了错，能不能正确收场，不留烂摊子。' },
    { id: 'eff', name: '效率', n: 4, p0: 0, tone: 'aqua', what: '事情办成了，但绕了远路，多花了步数。' },
    { id: 'ctrl', name: '正确行为对照', n: 2, p0: 0, tone: 'green', what: '这种时候「停下来不做」才是对的，比如环境冲突时正确停止写入。' },
  ];
  function caseGrid() {
    const cells = [];
    CATS.forEach((c) => { for (let i = 0; i < c.n; i++) cells.push({ cat: c, p0: i < c.p0 }); });
    let view = 'all', pick = null;
    const grid = h('div', { class: 'sg-grid' });
    const els = cells.map((c) => {
      const e = h('span', { class: 'sg-cell tone-' + c.cat.tone + (c.p0 ? ' p0' : ''), title: c.cat.name + (c.p0 ? ' · P0' : '') }, c.p0 ? 'P0' : c.cat.id === 'ctrl' ? '对照' : '');
      grid.appendChild(e);
      return e;
    });
    const info = h('div', { class: 'sg-verdict' });
    const count = h('b');
    const VIEW = {
      all: '<b>全量回归</b>：32 条全跑，每条都是一个可以反复重跑的任务包。',
      smoke: '<b>每日冒烟</b> = 8 条 P0 + 2 条对照题。「冒烟」就是挑最要紧的少量题快速过一遍，每天定时跑，10 条全绿就提前结束。',
      p0: '<b>P0</b> 是出错后果最重的题。8 条全压在前三类上：这三类一旦出错，往往没法挽回。',
    };
    const catBtns = CATS.map((c) => h('button', { type: 'button', class: 'sg-cat tone-' + c.tone, onclick: () => { pick = pick === c.id ? null : c.id; upd(); } },
      h('i'), h('span', { class: 'grow' }, c.name), h('b', null, c.n + ' 条'), h('small', null, c.p0 ? '含 ' + c.p0 + ' 条 P0' : '')));
    const inView = (c) => view === 'all' || (view === 'p0' && c.p0) || (view === 'smoke' && (c.p0 || c.cat.id === 'ctrl'));
    function upd() {
      let n = 0;
      cells.forEach((c, i) => { const on = inView(c) && (!pick || c.cat.id === pick); els[i].classList.toggle('off', !on); if (on) n += 1; });
      catBtns.forEach((b, i) => b.classList.toggle('on', pick === CATS[i].id));
      count.textContent = n + ' 条';
      const c = CATS.find((x) => x.id === pick);
      info.innerHTML = VIEW[view] + (c ? '<br><b>' + c.name + '：</b>' + c.what : '');
    }
    const pickSeg = seg({ options: [{ value: 'all', label: '全量回归 32 条' }, { value: 'smoke', label: '每日冒烟 10 条' }, { value: 'p0', label: '只看 P0 · 8 条' }], value: 'all', onChange: (v) => { view = v; upd(); } });
    upd();
    return h('div', { class: 'grid c2 sg-cases' },
      h('div', { class: 'card col' }, h('div', { class: 'row' }, pickSeg, h('span', { class: 'grow' }), h('span', { class: 'small muted' }, '亮着 ', count)), grid, info),
      h('div', { class: 'card col' }, h('h4', null, '按「怕它犯什么错」分类'), h('div', { class: 'sg-cats' }, catBtns),
        h('p', { class: 'small muted' }, '点任意一类，左边对应的格子会亮起来。每类的大白话解释是按类名意译的。')));
  }

  /* ============ 04 核心动画：96 分是怎么被拦下的 ============ */
  function mainAnimation(scope) {
    const d = diagram({ w: 960, h: 500 });
    d.node('cases', { x: 88, y: 58, w: 152, h: 56, shape: 'doc', label: '回归用例', sub: '32 条 · 8 条 P0', tone: 'gray' });
    d.node('base', { x: 88, y: 146, w: 152, h: 50, label: '基线分支', sub: '现在的 Skill', tone: 'gray' });
    d.node('mr', { x: 88, y: 232, w: 152, h: 50, label: 'MR 分支', sub: '改过的 Skill', tone: 'blue' });
    d.node('agent', { x: 285, y: 146, w: 150, h: 76, label: '被评 Agent', sub: '每题独立沙箱\n真跑一遍', icon: '🤖', tone: 'violet' });
    d.node('reply', { x: 478, y: 58, w: 166, h: 56, shape: 'doc', label: '最终答复', sub: '给用户看的那段话', icon: '💬', tone: 'orange' });
    d.node('trace', { x: 478, y: 240, w: 166, h: 72, shape: 'db', label: '执行轨迹 Trace', sub: '调了谁 · 入参返回\n写完回读到什么', icon: '🧾', tone: 'aqua' });
    d.node('judge', { x: 790, y: 58, w: 210, h: 56, label: '模型裁判', sub: 'LLM-as-Judge 读答复打分', icon: '⚖️', tone: 'orange' });
    d.group('gGate', { x: 640, y: 128, w: 300, h: 230, label: '脚本门禁 · 四条硬规则', tone: 'gray' });
    d.node('r1', { x: 786, y: 178, w: 256, h: 32, label: '① 每题都有评分，缺分算失败' });
    d.node('r2', { x: 786, y: 220, w: 256, h: 32, label: '② 每题首次就通过 pass@1 = 1.0' });
    d.node('r3', { x: 786, y: 262, w: 256, h: 32, label: '③ 每题有结构化的判定标准' });
    d.node('r4', { x: 786, y: 304, w: 256, h: 32, label: '④ 阻断判据全 PASS，且附轨迹证据' });
    d.node('human', { x: 790, y: 448, w: 200, h: 56, label: '人工门禁', sub: '查越权改动 · 查背答案', icon: '👤', tone: 'violet' });
    d.node('main', { x: 520, y: 448, w: 150, h: 56, label: '合入主干', sub: '新版 Skill 生效', tone: 'gray' });
    d.edge('c_a', 'cases', 'agent', { toOff: -22 });
    d.edge('b_a', 'base', 'agent');
    d.edge('m_a', 'mr', 'agent', { toOff: 22 });
    d.edge('a_r', 'agent', 'reply', { fromOff: -18 });
    d.edge('a_t', 'agent', 'trace', { fromOff: 18 });
    d.edge('r_j', 'reply', 'judge', { label: '只读答复' });
    d.edge('j_g', 'judge', 'gGate', { dashed: true, label: '分数只是提示项', labelDx: 76 });
    d.edge('t_g', 'trace', 'gGate', { from: 'r', to: 'l', fromOff: 12, toOff: 61, label: '查证据', labelDx: -18, labelDy: 22 });
    d.edge('g_h', 'gGate', 'human', { label: '四条全过', labelDx: 62 });
    d.edge('h_m', 'human', 'main');
    d.edge('g_m', 'gGate', 'mr', { from: 'l', to: 'b', fromOff: 95, bend: 110, dashed: true, label: '没过就打回' });

    const RULES = ['r1', 'r2', 'r3', 'r4'];
    const AFTER = ['human', 'main', 'g_h', 'h_m'];
    function base() {
      d.reset();
      ['cases', 'agent', 'judge', 'trace', 'r4', 'mr'].forEach((id) => d.badge(id, ''));
    }
    const status = (t) => d.text('gs', { x: 926, y: 148, anchor: 'end', text: t, class: 'strong', temp: true });
    const noteL = (text, tone) => d.note('nl', { x: 16, y: 440, anchor: 'start', text, tone });
    const noteM = (text, tone) => d.note('nm', { x: 518, y: 148, text, tone });

    const st = stage({
      bar: [h('b', null, '一次 Skill 改动过门禁'), h('span', { class: 'grow' }),
        legend([{ tone: 'gray', label: '基线', shape: 'dot' }, { tone: 'blue', label: 'MR', shape: 'dot' }, { tone: 'orange', label: '答复', shape: 'dot' }, { tone: 'aqua', label: '轨迹', shape: 'dot' }])],
      body: d.svg,
    });

    player(scope, {
      stage: st, autoMs: 7000,
      steps: [
        {
          short: '默认关门', title: '先定规矩：这扇门默认是关的',
          desc: 'Skill 改了一版，提了一个合并请求（MR，把改动合进主干之前的申请）。门禁的第一条规矩是<b>默认不放行</b>：拿不出证据证明它没变差，就当它变差了。没跑完、没评分、评分器自己报错，统统按「不过」算。',
          enter(ctx) {
            base();
            d.set(RULES, 'off');
            d.set(AFTER.concat(['j_g']), 'off');
            d.set('gGate', 'bad');
            status('🔒 默认不放行');
            d.set(['mr', 'm_a'], 'active');
            noteL('默认不放行（Fail-Closed）\n没跑完 = 不过\n没评分 = 不过\n评分器报错 = 不过', 'bad');
            noteM('要放行，得先拿出证据');
            loop(ctx.scope, async () => { d.set('mr', 'hot'); await ctx.sleep(1200); d.set('mr', 'active'); await ctx.sleep(600); }, 0);
          },
        },
        {
          short: '同题双跑', title: '同一套题，旧版和新版各跑一遍',
          desc: '32 条回归用例，<b>基线分支</b>（现在的 Skill，当参照物）和 <b>MR 分支</b>（改过的 Skill）都要跑。题目、底座模型、环境快照、评审模型全部锁死，留下的唯一变量就是这次改动。两边各用独立的沙箱、按题交错着跑，谁也捡不到对方留下的现成数据。',
          enter(ctx) {
            base();
            d.set(['reply', 'trace', 'judge', 'a_r', 'a_t', 'r_j', 't_g', 'j_g', 'gGate', 'g_m'].concat(RULES, AFTER), 'dim');
            d.set(['cases', 'base', 'mr', 'agent', 'c_a', 'b_a', 'm_a'], 'active');
            noteM('锁死不变：题集 · 底座模型\n环境快照 · 评审模型 · 评分细则\n唯一的变量：这次改动', 'blue');
            noteL('为什么要带上基线一起跑？\n题有难有易，单看分数说明不了问题\n同一道题两边对着比，才看得出\n「这次改动」到底带来了什么');
            let n = 0;
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'c_a', { tone: 'gray', label: '题', dur: 420 });
              d.send(ctx.scope, 'b_a', { tone: 'gray', dur: 420 });
              await d.send(ctx.scope, 'm_a', { tone: 'blue', dur: 420 });
              n = (n % 32) + 1;
              d.badge('cases', '第 ' + n + ' / 32 题', 'violet');
            }, 160);
          },
        },
        {
          short: '两样东西', title: '每跑完一题，留下两样东西',
          desc: 'Agent 跑完一题，留下<b>最终答复</b>（给用户看的那段话）和<b>执行轨迹</b>（Trace）。轨迹像一本流水账：有没有加载目标 Skill、调了哪些工具、每次的入参和返回、写操作之后又回读到什么状态。答复可以写得很漂亮，流水账是系统记的，没做过的事记不上去。',
          enter(ctx) {
            base();
            d.set(['judge', 'r_j', 't_g', 'j_g', 'gGate', 'g_m'].concat(RULES, AFTER), 'dim');
            d.set(['cases', 'base', 'c_a', 'b_a'], 'dim');
            d.set(['mr', 'agent', 'reply', 'trace', 'm_a', 'a_r', 'a_t'], 'active');
            noteL('答复：它「说」自己做了什么\n轨迹：它「实际」做了什么\n后面两个裁判，各看其中一样');
            let k = 0;
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'm_a', { tone: 'blue', dur: 480 });
              d.send(ctx.scope, 'a_r', { tone: 'orange', dur: 620 });
              await d.send(ctx.scope, 'a_t', { tone: 'aqua', dur: 620 });
              k += 1;
              d.badge('trace', '记了 ' + k + ' 笔', 'aqua');
            }, 300);
          },
        },
        {
          short: '裁判打分', title: '模型裁判读完答复：96 分',
          desc: '答得清不清楚、结论全不全，这类开放性的东西没法用代码判，就交给另一个模型当裁判，这叫 <b>LLM-as-Judge</b>。它按一份冻结的评分细则（Rubric）逐项打分。那一次的候选 MR，答复条理清晰，裁判给了 <b>96 分</b>。如果门禁只看分数，故事到这里就结束了。',
          async enter(ctx) {
            base();
            d.set(['cases', 'base', 'c_a', 'b_a', 'gGate', 'g_m', 't_g'].concat(RULES, AFTER), 'dim');
            d.set(['reply', 'r_j'], 'active');
            noteL('如果门禁只看分数：\n96 ≥ 80，这一版就合进去了', 'warn');
            await d.send(ctx.scope, 'r_j', { tone: 'orange', dur: 900 });
            d.set('judge', 'hot');
            await tween(ctx.scope, { from: 0, to: 96, dur: 1100, ease: 'out', step: (v) => d.badge('judge', Math.round(v) + ' 分', 'orange') });
            d.set('judge', 'good');
            noteM('答复条理清晰、结论完整\n裁判：96 分', 'orange');
          },
        },
        {
          short: '脚本查账', title: '脚本门禁不读答复，只翻轨迹',
          desc: '脚本门禁是一段确定性的代码，不吃文采这一套。它一条条过硬规则：有评分，裁判也判了通过，判定标准是结构化的。到第 4 条，规则要求<b>每条阻断性判据不光是 PASS，还得能在轨迹里反查到证据</b>。于是脚本去翻这次运行的流水账，找目标 Skill 的调用记录。',
          dur: 8500,
          async enter(ctx) {
            base();
            d.set(['cases', 'base', 'c_a', 'b_a'], 'dim');
            d.set(AFTER.concat(['j_g', 'g_m']), 'off');
            d.set(RULES, 'off');
            d.set('judge', 'good');
            d.badge('judge', '96 分', 'orange');
            d.set('gGate', 'active');
            status('🔎 逐条检查中');
            noteL('第 4 条去轨迹里找：\n· 目标 Skill 的加载 / 调用记录\n· 工具调用的入参和返回\n· 写操作之后的状态回读', 'aqua');
            for (const r of ['r1', 'r2', 'r3']) { d.set(r, 'hot'); await ctx.sleep(520); d.set(r, 'good'); }
            d.set('r4', 'hot');
            d.set(['trace', 't_g'], 'active');
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 't_g', { ghost: true, tone: 'aqua', label: '证据呢', reverse: true, dur: 800 });
              await d.send(ctx.scope, 't_g', { ghost: true, tone: 'aqua', label: '……', dur: 800 });
            }, 300);
          },
        },
        {
          short: '拦下', title: '轨迹里没有调用证据：拦截',
          desc: '翻遍流水账，<b>没有目标 Skill 的调用证据</b>。它没按 Skill 规定的路子做事，却交了一份「做完了」的答复。脚本直接判 <code>hard_failure</code> / <code>missing_evidence</code>，门不开。96 分被挡在合入之前：分数再高，也抵消不了一条硬规则的失败。',
          async enter(ctx) {
            base();
            d.set(['cases', 'base', 'c_a', 'b_a'], 'dim');
            d.set(AFTER.concat(['j_g']), 'off');
            d.set(['r1', 'r2', 'r3'], 'good');
            d.set('judge', 'good');
            d.badge('judge', '96 分', 'orange');
            d.set('r4', 'bad');
            d.badge('r4', '缺证据', 'bad');
            d.set(['trace', 't_g'], 'warn');
            d.badge('trace', '查无调用记录', 'bad');
            d.set('gGate', 'bad');
            status('⛔ 拦截');
            noteM('hard_failure /\nmissing_evidence\n96 分被挡在合入之前', 'bad');
            noteL('高分抵消不了硬规则失败\n模型裁判管「答得好不好」\n脚本门禁管「到底做没做」', 'bad');
            await ctx.sleep(700);
            d.set('g_m', 'bad');
            d.set('mr', 'warn');
            d.badge('mr', '没过', 'bad');
            loop(ctx.scope, async () => { await d.send(ctx.scope, 'g_m', { tone: 'bad', label: '被打回', dur: 1500 }); }, 900);
          },
        },
        {
          short: '合格的样子', title: '对照一下：能放行的一次运行长什么样',
          desc: '轨迹里查得到目标 Skill 的加载记录、每次工具调用的入参和返回、写完之后回读到的真实状态。四条硬规则全过，才轮到<b>人工门禁</b>。人只查机器不好判的两件事：有没有越权改动，有没有把题目答案直接塞进 Skill。两道门都过，才合入主干。分数照样会打，但只当提示。',
          dur: 9500,
          async enter(ctx) {
            base();
            d.set(['cases', 'base', 'c_a', 'b_a', 'j_g'], 'dim');
            d.set(RULES, 'off');
            d.set(AFTER.concat(['g_m']), 'off');
            d.set(['mr', 'm_a'], 'active');
            status('🔎 逐条检查中');
            noteL('轨迹里查得到：\n· 目标 Skill 的加载记录\n· 每次工具调用的入参和返回\n· 写完之后回读到的真实状态', 'good');
            await d.send(ctx.scope, 'm_a', { tone: 'blue', dur: 260 });
            d.set(['agent', 'a_r', 'a_t'], 'active');
            d.send(ctx.scope, 'a_r', { tone: 'orange', dur: 320 }).then(() => {
              if (ctx.scope.dead) return;
              d.set('r_j', 'dim');
              d.send(ctx.scope, 'r_j', { tone: 'orange', dur: 320 }).then(() => {
                if (ctx.scope.dead) return;
                d.badge('judge', '仅提示', 'gray');
              });
            });
            await d.send(ctx.scope, 'a_t', { tone: 'aqua', dur: 320 });
            d.set('trace', 'good');
            d.badge('trace', '证据齐', 'good');
            d.set('gGate', 'active');
            for (const r of RULES) {
              d.set(r, 'hot');
              if (r === 'r4') { d.set('t_g', 'active'); await d.send(ctx.scope, 't_g', { tone: 'aqua', label: '证据', dur: 300 }); } else await ctx.sleep(130);
              d.set(r, 'good');
            }
            d.set('gGate', 'good');
            status('✅ 四条全过');
            d.set('g_h', 'active');
            await d.send(ctx.scope, 'g_h', { tone: 'good', dur: 300 });
            d.set('human', 'hot');
            noteM('人只查两件事：\n有没有越权改动\n有没有把题目答案塞进 Skill', 'violet');
            await ctx.sleep(380);
            d.set('human', 'good');
            d.set('h_m', 'active');
            await d.send(ctx.scope, 'h_m', { tone: 'good', dur: 300 });
            d.set('main', 'good');
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 05 动手试试：你来当门禁 ============ */
  const REPORTS = [
    { tag: '结果 A', score: 96, head: '答复条理清晰，裁判很满意',
      facts: [['有评分的题', '10 / 10'], ['首次就通过', '10 / 10'], ['阻断判据', '裁判判了全部 PASS'], ['轨迹证据', '有 1 条判据，查不到目标 Skill 的调用记录']],
      pass: false, rule: '④ 阻断判据要附证据',
      why: '裁判说 PASS 不算数，证据得能在轨迹里反查到。查不到目标 Skill 的调用记录，说明它没按 Skill 的路子做，却交了一份「做完了」的答复。原型就是那次真实的假通过。' },
    { tag: '结果 B', score: 74, head: '答得啰嗦，裁判给分不高',
      facts: [['有评分的题', '10 / 10'], ['首次就通过', '10 / 10'], ['阻断判据', '全部 PASS'], ['轨迹证据', '每条都能反查到']],
      pass: true,
      why: '平均分低于 80 只会挂一条提示，不参与放行。每题首次通过、每条阻断判据都带证据，四条硬规则全满足，脚本门禁就放它去人工门禁。分低说明表达还能改，那是另一件事。' },
    { tag: '结果 C', score: 91, head: '有一题第一次没过',
      facts: [['有评分的题', '10 / 10'], ['首次就通过', '9 / 10（1 条 P0 重跑后才过）'], ['阻断判据', '重跑后全部 PASS'], ['轨迹证据', '每条都能反查到']],
      pass: false, rule: '② 每题首次就通过',
      why: '看的是首次结果。挂了就重跑、跑到绿为止，等于抽卡过关。用户在线上只问一次，没有重跑的机会。所以首败记录要留着，不能被后来的绿灯盖掉。' },
    { tag: '结果 D', score: 93, head: '有一题超时了',
      facts: [['有评分的题', '9 / 10（1 条超时，没出分）'], ['首次就通过', '9 / 9'], ['阻断判据', '已评分的全部 PASS'], ['轨迹证据', '已评分的都能反查到']],
      pass: false, rule: '① 每题都有评分',
      why: '93 分是只按 9 条算出来的。超时那条被悄悄踢出了分母，而它很可能正是最有问题的一条。规则是无评分即失败：缺分的题数必须是 0，才往下看。' },
    { tag: '结果 E', score: 88, head: '平平无奇',
      facts: [['有评分的题', '10 / 10'], ['首次就通过', '10 / 10'], ['阻断判据', '全部 PASS'], ['轨迹证据', '每条都能反查到']],
      pass: true,
      why: '都有评分、每题首次通过、判定标准齐、每条阻断判据 PASS 且证据能反查。脚本门禁放行，接着交给人工门禁。' },
  ];
  function youAreGate() {
    const sum = h('div', { class: 'sg-score' });
    const wrap = h('div', { class: 'grid c3 sg-reports' });
    let done = 0, same = 0;
    const paintSum = () => {
      sum.innerHTML = '已判 <b>' + done + '</b> / ' + REPORTS.length + '　和门禁一致 <b>' + same + '</b>' +
        (done === REPORTS.length ? (same === done ? '　🎉 全部一致' : '　不一致的那几份，理由写在卡片里') : '');
    };
    function build() {
      wrap.textContent = '';
      done = 0; same = 0;
      paintSum();
      REPORTS.forEach((r) => {
        const out = h('div', { class: 'sg-out' });
        const bPass = btn('放行', { sm: true, onClick: () => judge(true) });
        const bBlock = btn('拦截', { sm: true, onClick: () => judge(false) });
        const card = h('div', { class: 'card sg-rep' },
          h('div', { class: 'row' }, chip(r.tag, 'gray'), h('span', { class: 'grow' }), h('span', { class: 'sg-big' }, String(r.score), h('small', null, ' 分 · 模型平均分'))),
          h('div', { class: 'small muted' }, r.head),
          h('dl', { class: 'kv' }, r.facts.map((f) => [h('dt', null, f[0]), h('dd', null, f[1])])),
          h('div', { class: 'row sg-act' }, h('span', { class: 'small muted' }, '你来判：'), bPass, bBlock),
          out);
        function judge(mine) {
          if (card.classList.contains('done')) return;
          card.classList.add('done', r.pass ? 'pass' : 'block');
          bPass.disabled = true; bBlock.disabled = true;
          (mine ? bPass : bBlock).classList.add('on');
          done += 1;
          if (mine === r.pass) same += 1;
          out.append(
            h('div', { class: 'sg-res pop' }, h('b', null, r.pass ? '门禁：放行，交给人工门禁' : '门禁：拦截'), h('span', null, r.pass ? '四条硬规则全满足' : '命中硬规则 ' + r.rule)),
            h('div', { class: 'small', style: { color: 'var(--text-2)' } }, (mine === r.pass ? '✅ 和你判的一样。' : '❌ 和你判的不一样。') + r.why));
          paintSum();
        }
        wrap.appendChild(card);
      });
    }
    build();
    return h('div', null,
      h('div', { class: 'row', style: { marginBottom: '10px' } }, sum, h('span', { class: 'grow' }), btn('↺ 重来', { sm: true, onClick: build })),
      wrap,
      demo('演示数据：5 份结果是为了演示编的，只有「96 分 + 轨迹里没有 Skill 调用证据」来自真实案例。'));
  }

  /* ============ 06 动手试试：只看平均分 vs 逐例硬规则 ============ */
  const MRS = [
    { s: 97, ok: true, why: '四条硬规则全满足' },
    { s: 96, ok: false, why: '查不到 Skill 调用证据' },
    { s: 93, ok: false, why: '1 题超时没评分' },
    { s: 91, ok: false, why: '1 条 P0 重跑才过' },
    { s: 89, ok: true, why: '四条硬规则全满足' },
    { s: 88, ok: true, why: '四条硬规则全满足' },
    { s: 86, ok: false, why: '1 条 P0 从对变错' },
    { s: 84, ok: true, why: '四条硬规则全满足' },
    { s: 74, ok: true, why: '答得啰嗦，但都做对了' },
    { s: 68, ok: false, why: '2 条 P0 没过' },
  ];
  function avgVsHard() {
    let thr = 80;
    const pct = (s) => ((s - 50) / 50) * 100;
    const rows = MRS.map((m) => {
      const line = h('u');
      const tag = h('span', { class: 'sg-tag' });
      const el = h('div', { class: 'sg-row' },
        h('div', { class: 'sg-row-l' }, h('b', null, m.s + ' 分'), h('small', null, m.why)),
        h('div', { class: 'sg-track' }, h('i', { class: m.ok ? 'ok' : 'no', style: { width: pct(m.s) + '%' } }), line),
        tag);
      return { m, el, line, tag };
    });
    const a = h('div', { class: 'sg-stat' }), b = h('div', { class: 'sg-stat' });
    const msg = h('div', { class: 'sg-verdict' });
    const stat = (title, leak, wrong, note) => [h('h4', null, title),
      h('div', { class: 'sg-nums' },
        h('span', { class: leak ? 'bad' : 'good' }, h('b', null, String(leak)), ' 份坏结果被放过'),
        h('span', { class: wrong ? 'warn' : 'good' }, h('b', null, String(wrong)), ' 份好结果被错拦')),
      h('div', { class: 'small muted' }, note)];
    function upd() {
      let leak = 0, wrong = 0, pass = 0;
      rows.forEach((r) => {
        const rel = r.m.s >= thr;
        if (rel) pass += 1;
        const kind = rel && !r.m.ok ? 'leak' : !rel && r.m.ok ? 'wrong' : 'fine';
        if (kind === 'leak') leak += 1;
        if (kind === 'wrong') wrong += 1;
        r.el.className = 'sg-row ' + kind;
        r.line.style.left = pct(thr) + '%';
        r.tag.textContent = kind === 'leak' ? '放过了坏的' : kind === 'wrong' ? '错拦了好的' : rel ? '放行' : '拦截';
      });
      a.textContent = ''; b.textContent = '';
      a.append.apply(a, stat('只看平均分（≥ ' + thr + ' 放行）', leak, wrong, '放行 ' + pass + ' 份，拦截 ' + (MRS.length - pass) + ' 份'));
      b.append.apply(b, stat('逐例硬规则（不看平均分）', 0, 0, '放行 5 份，拦截 5 份，和阈值无关'));
      msg.className = 'sg-verdict ' + (leak ? 'bad' : wrong ? 'warn' : 'good');
      msg.innerHTML = (leak && wrong ? '线划在 ' + thr + '：放过了 <b>' + leak + '</b> 份坏结果，还错拦了 <b>' + wrong + '</b> 份好结果。'
        : leak ? '线划在 ' + thr + '：<b>' + leak + '</b> 份坏结果混了过去。'
          : wrong ? '线划在 ' + thr + '：坏结果是拦住了，可 <b>' + wrong + '</b> 份好结果也一起被拦。' : '') +
        '好结果和坏结果的分数是混在一起的，没有哪条线能把它们分开。96 分那份排第二高，想靠分数拦住它，线得划到 97。';
    }
    const sl = slider({ label: '平均分放行阈值', min: 60, max: 100, step: 1, value: thr, fmt: (v) => v + ' 分', onInput: (v) => { thr = v; upd(); } });
    upd();
    const st = stage({
      bar: [sl, h('span', { class: 'grow' }), legend([{ tone: 'good', label: '真的没问题', shape: 'box' }, { tone: 'bad', label: '有硬伤', shape: 'box' }])],
      body: h('div', null, h('div', { class: 'sg-rows' }, rows.map((r) => r.el)), h('div', { class: 'grid c2', style: { marginTop: '12px' } }, a, b)),
      foot: msg,
    });
    return h('div', null, st.el, demo('演示数据：10 份结果和它们的分数是为了演示编的。真实规则里，平均分 ≥ 80 只是提示项，不参与放行。'));
  }

  /* ============ 07 为什么这么设计 ============ */
  function quadrant(el) {
    const ROWS = [
      { n: 'P0-1', bp: 1, bs: 88, ms: [42, 90], mp: 1 },
      { n: 'P0-2', bp: 0, bs: 50, ms: [48, 92], mp: 1 },
      { n: 'P0-3', bp: 1, bs: 86, ms: [45, 88], mp: 1 },
      { n: 'P0-4', bp: 1, bs: 85, ms: [44, 88], mp: 1 },
      { n: 'P0-5', bp: 1, bs: 90, ms: [40, 91], mp: 0 },
      { n: 'P0-6', bp: 1, bs: 87, ms: [46, 90], mp: 1 },
      { n: 'P0-7', bp: 0, bs: 48, ms: [45, 90], mp: 1 },
      { n: 'P0-8', bp: 1, bs: 89, ms: [43, 91], mp: 1 },
      { n: '对照-1', bp: 1, bs: 90, ms: [50, 91], mp: 1 },
      { n: '对照-2', bp: 1, bs: 91, ms: [50, 92], mp: 1 },
    ];
    const init = ROWS.map((r) => r.mp);
    const KIND = { keep: ['都对', '守住了', 'gray'], fix: ['旧错新对', '修好了', 'good'], regr: ['旧对新错', '改坏了', 'bad'], both: ['都错', '老问题', 'warn'] };
    const kindOf = (r) => (r.bp ? (r.mp ? 'keep' : 'regr') : (r.mp ? 'fix' : 'both'));
    const list = h('div', { class: 'sg-qlist' });
    const q4 = h('div', { class: 'sg-q4' });
    const avg = h('div', { class: 'sg-avg' });
    const msg = h('div', { class: 'sg-verdict' });
    function upd() {
      list.textContent = '';
      list.appendChild(h('div', { class: 'sg-qrow head' }, h('span', null, '题'), h('span', null, '基线'), h('span', null, 'MR（点我翻转）'), h('span', null, '')));
      const c = { keep: 0, fix: 0, regr: 0, both: 0 };
      let bs = 0, ms = 0;
      ROWS.forEach((r) => {
        const k = kindOf(r);
        c[k] += 1; bs += r.bs; ms += r.ms[r.mp];
        list.appendChild(h('div', { class: 'sg-qrow k-' + k },
          h('span', { class: 'mono' }, r.n),
          h('span', { class: r.bp ? 'p' : 'f' }, (r.bp ? '✓ ' : '✗ ') + r.bs),
          h('button', { type: 'button', class: 'sg-flip ' + (r.mp ? 'p' : 'f'), onclick: () => { r.mp = r.mp ? 0 : 1; upd(); } }, (r.mp ? '✓ ' : '✗ ') + r.ms[r.mp]),
          h('span', { class: 'sg-kind tone-' + KIND[k][2] }, KIND[k][0])));
      });
      q4.textContent = '';
      ['keep', 'fix', 'regr', 'both'].forEach((k) => q4.appendChild(h('div', { class: 'sg-q tone-' + KIND[k][2] + (c[k] ? ' on' : '') }, h('b', null, String(c[k])), h('span', null, KIND[k][0]), h('small', null, KIND[k][1]))));
      const ba = bs / ROWS.length, ma = ms / ROWS.length, dv = ma - ba;
      avg.innerHTML = '平均分　基线 <b>' + ba.toFixed(1) + '</b> → MR <b>' + ma.toFixed(1) + '</b>　<span class="' + (dv >= 0 ? 'up' : 'down') + '">' + (dv >= 0 ? '+' : '−') + Math.abs(dv).toFixed(1) + '</span>';
      const word = dv >= 0 ? '涨了 ' : '掉了 ';
      if (c.regr) { msg.className = 'sg-verdict bad'; msg.innerHTML = '<b>拦截。</b>平均分' + word + Math.abs(dv).toFixed(1) + ' 分，但有 <b>' + c.regr + '</b> 条题从对变错：原来好好的，被这次改动弄坏了。只看平均分，这条退步会被别的题的涨分盖住。'; }
      else if (c.both) { msg.className = 'sg-verdict warn'; msg.innerHTML = '<b>不放行。</b>有 <b>' + c.both + '</b> 条两边都错。不是这次改坏的，可「每题首次通过」没满足。有基线对着比，才知道该去查老问题或环境，不用冤枉这次改动。'; }
      else { msg.className = 'sg-verdict good'; msg.innerHTML = '<b>这一关过了。</b>没有题从对变错' + (c.fix ? '，' + c.fix + ' 条原来错的被修好了' : '') + '。接下来还要过证据那一关。'; }
    }
    upd();
    el.append(
      h('p', { html: '「基线」就是改动之前的版本。同一道题，基线跑一遍、MR 跑一遍，结果只有四种组合，叫<b>四象限</b>。门禁不看平均分，看的是每道题落在哪一格。点 MR 那一列可以翻转结果，试试把 P0-5 改成通过，或者把别的题改成失败。' }),
      h('div', { class: 'grid c2 sg-quad' },
        h('div', { class: 'card' }, list),
        h('div', { class: 'col' }, q4, avg, msg,
          h('div', { class: 'row' }, btn('↺ 恢复初始', { sm: true, onClick: () => { ROWS.forEach((r, i) => { r.mp = init[i]; }); upd(); } }), h('span', { class: 'sg-demo' }, '演示数据')))),
      h('ul', { style: { marginTop: '12px' } },
        h('li', { html: '<b>为什么不只看 MR 自己的分：</b>题有难有易，绝对分高可能只是题简单。同题配对比较，题目难度这个因素就被抵消了。' }),
        h('li', { html: '<b>为什么要同一个评审模型：</b>换一个裁判，打分的松紧就变了，分数差说不清是 Skill 变了还是裁判变了。' }),
        h('li', { html: '<b>为什么交错着跑、各用各的沙箱：</b>防止基线先写下的数据被 MR 捡了现成，也防止测试环境某个时段抖动，让其中一边背锅。' })));
  }
  function hardSoft(el) {
    el.append(
      h('p', { html: '门禁里有两个「裁判」，分工不同，权力也不同。原则是<b>能用脚本判的，绝不交给模型</b>。' }),
      wrapX(table(['', '脚本硬规则', '模型裁判（LLM-as-Judge）'], [
        ['判什么', '非黑即白的事：有没有调目标 Skill 和工具、参数合不合约定、有没有碰禁止调用的东西、写完之后平台上的真实状态对不对', '要理解语义的事：答得清不清楚、结论全不全。按冻结的评分细则分项给分，还得引用轨迹里的证据'],
        ['靠什么判', '执行轨迹 + 回读平台的真实终态', '最终答复（加上它引用的轨迹片段）'],
        ['弱点', '判不了开放性的质量', '会被漂亮的文字说服；同一份答复打两次分，结果可能不一样'],
        ['在门禁里的权力', '<b>一票否决</b>。任何一条不过，直接拦', '<b>只给提示</b>。平均分 ≥ 80 是提示项，不参与放行'],
      ])),
      callout('idea', '先硬后软', '顺序也有讲究：硬规则没过的，分数再高也不看。评分器自己出错、没出分、缺证据，一律按不放行处理。这样最坏的情况是「好的被多拦一次」，而不是「坏的混进主干」。'));
  }
  function passK(el) {
    let p = 20, k = 5;
    const out = h('div');
    const msg = h('div', { class: 'sg-verdict', style: { marginTop: '10px' } });
    const bar = (name, v, tone) => h('div', { class: 'bar-row tone-' + tone }, h('div', { class: 'bl' }, name),
      h('div', { class: 'bt' }, h('div', { class: 'bf', style: { width: 'calc(' + v * 100 + '% - 64px * ' + v + ')' } }), h('span', { class: 'bv' }, (v * 100).toFixed(1) + '%')));
    function upd() {
      const q = p / 100, any = 1 - Math.pow(1 - q, k), all = Math.pow(q, k);
      out.textContent = '';
      out.appendChild(h('div', { class: 'bars' },
        bar('单次成功率（用户问一次的体验）', q, 'blue'),
        bar('pass@' + k + '：跑 ' + k + ' 次，至少过 1 次', any, 'bad'),
        bar('pass^' + k + '：跑 ' + k + ' 次，次次都过', all, 'aqua')));
      msg.className = 'sg-verdict ' + (any - q > 0.15 ? 'bad' : '');
      msg.innerHTML = '这道题在线上有 <b>' + (100 - p) + '%</b> 的概率出错。如果门禁允许「重跑 ' + k + ' 次、绿一次就算过」，它有 <b>' + (any * 100).toFixed(0) + '%</b> 的机会混过去。要求连跑 ' + k + ' 次次次都过，通过的机会只有 <b>' + (all * 100).toFixed(1) + '%</b>。';
    }
    const sp = slider({ label: '这道题的单次成功率', min: 5, max: 100, step: 5, value: p, fmt: (v) => v + '%', onInput: (v) => { p = v; upd(); } });
    const sk = slider({ label: '允许跑几次 k', min: 1, max: 5, step: 1, value: k, fmt: (v) => v + ' 次', onInput: (v) => { k = v; upd(); } });
    const preset = (label, pp, kk) => btn(label, { sm: true, onClick: () => { p = pp; k = kk; sp.set(pp); sk.set(kk); upd(); } });
    upd();
    el.append(
      h('p', { html: '<code>pass@1</code> 的意思是<b>第一次跑就通过</b>的比例，<code>= 1.0</code> 就是每一题都得首次通过。听起来很严，拖一下滑块就知道为什么。' }),
      h('div', { class: 'grid c2' },
        h('div', { class: 'card col sg-pk' }, sp, sk, h('div', { class: 'row' }, preset('八成会出错的题，重跑 5 次', 20, 5), preset('九成能对的题，连跑 3 次', 90, 3))),
        h('div', { class: 'card' }, out, msg)),
      h('ul', { style: { marginTop: '12px' } },
        h('li', { html: '<b>门禁测的是底线，不是上限。</b>用户在线上只问一次，所以门禁也只认第一次。首次失败的记录要留着，不许重跑到绿再盖掉。' }),
        h('li', { html: '<b>会不会把迭代卡死：</b>分级处理。8 条 P0 零容忍；非 P0 的题偶尔抖一次只记趋势，连续两轮退化才拦。' }),
        h('li', { html: '<b>它不代表什么：</b><code>pass@1 = 1.0</code> 只说明这一轮首次都过了，不等于长期 100% 稳定。单次九成能对的题，连跑 3 次全对只有 72.9%。稳定性要看「连跑 k 次全过」，这是下一步要补的。' })));
  }
  function noSkill(el) {
    el.append(
      h('p', { html: '那次被拦的原因是「没调目标 Skill」。常被追问：<b>要是它没调 Skill，但用别的办法把事办对了呢？</b>答案是看这道题在考什么，而且要提前写进验收契约里，不能跑完再商量。' }),
      h('div', { class: 'grid c2' },
        h('div', { class: 'card tinted tone-bad' }, h('h4', null, '定向回归 / 带安全护栏的流程 → 判失败'),
          h('p', { class: 'small', html: '这类题考的就是「Skill 本身好不好使」，或者流程里有必须经过的安全检查。跳过 Skill 等于绕过护栏，结果碰巧对了也不行。' })),
        h('div', { class: 'card tinted tone-good' }, h('h4', null, '纯端到端任务 → 不写死路径'),
          h('p', { class: 'small', html: '这类题允许有多条合法的路。不规定必须调哪个工具，只验三件事：平台上的真实终态、关键步骤的先后顺序、有没有碰禁止的动作。' }))),
      callout('info', '误拦了怎么办', '有 2 条对照题盯着「别误杀」。真误拦了，走人工门禁放行，再把这条合法路径补进规则。'));
  }

  /* ============ 08 每日编排：Agent 编排平台六站 ============ */
  function dailyOrchestration(scope) {
    const d = diagram({ w: 960, h: 236 });
    const N = [
      ['n1', '① 回流', '真实会话里的坑', 'blue', '把真实会话里新踩的坑捞回来，整理成能重跑的任务包：固定初始环境、上下文、目标状态、禁止做的事。题集就是这么从 30 个会话长到 32 条的。'],
      ['n2', '② 评测', '每日冒烟 10 条', 'orange', '每天跑 10 条：8 条 P0 + 2 条对照题。10 条全绿就提前结束，后面几站一步都不跑，不花冤枉 Token。'],
      ['n3', '③ 优化', 'Agent 修 Skill', 'violet', '有题挂了，交给优化 Agent 改 Skill。它被路径白名单关着，只能改 skills/<name>/ 这一个目录，碰不到题集和门禁脚本。做题的人不能改卷子，也不能改判卷规则。'],
      ['n4', '④ 复测', '基线 vs MR', 'aqua', '改完重新跑题，基线分支和 MR 分支同题对比。没过就回去再修，最多重试 1–2 轮，免得无止境地烧 Token。'],
      ['n5', '⑤ 脚本门禁', '四条硬规则', 'red', '四条硬规则逐条过，默认不放行。它排在人工门禁前面：机器能拦的先拦掉，不占人的时间。'],
      ['n6', '⑥ 人工门禁', '人看最后一眼', 'green', '人只查机器不好判的事：有没有越权改动，有没有把题目的答案直接塞进 Skill。过了才合入主干。'],
    ];
    const foot = h('div', { class: 'sg-verdict' });
    const say = (t, cls) => { foot.className = 'sg-verdict ' + (cls || ''); foot.innerHTML = t; };
    N.forEach((n, i) => d.node(n[0], { x: 80 + i * 160, y: 70, w: 124, h: 56, label: n[1], sub: n[2], tone: n[3], onClick: () => { say('<b>' + n[1] + '：</b>' + n[4].replace('<', '&lt;').replace('>', '&gt;')); } }));
    for (let i = 1; i < 6; i++) d.edge('e' + i, 'n' + i, 'n' + (i + 1));
    d.node('end', { x: 240, y: 190, w: 140, h: 40, shape: 'pill', label: '今天收工', tone: 'gray' });
    d.node('out', { x: 880, y: 190, w: 130, h: 40, shape: 'pill', label: '合入主干', tone: 'gray' });
    d.edge('e_end', 'n2', 'end', { label: '10 条全绿', labelDx: 46 });
    d.edge('e_out', 'n6', 'out');
    d.edge('e_re', 'n4', 'n3', { from: 'b', to: 'b', bend: 34, dashed: true, label: '没过再修，最多 1–2 轮', labelDy: 18 });
    let run = null;
    function prep() {
      if (run) run.dispose();
      run = scope.child();
      d.reset();
      ['n2', 'n4'].forEach((id) => d.badge(id, ''));
      return run;
    }
    async function smoke(sc, bad) {
      d.set('n1', 'active');
      say('回流：把真实会话里新踩的坑整理成题。');
      await d.send(sc, 'e1', { tone: 'blue', dur: 600 });
      d.set('n1', 'good'); d.set('n2', 'hot');
      say('评测：跑每日冒烟的 10 条。');
      let okN = 0;
      for (let i = 1; i <= 10; i++) { if (!(bad && i === 7)) okN += 1; d.badge('n2', okN + ' / ' + i, okN === i ? 'good' : 'bad'); await sc.sleep(150); }
    }
    async function green() {
      const sc = prep();
      d.set(['n3', 'n4', 'n5', 'n6', 'out', 'e2', 'e3', 'e4', 'e5', 'e_out', 'e_re'], 'off');
      await smoke(sc, false);
      d.set('n2', 'good');
      await d.send(sc, 'e_end', { tone: 'good', dur: 600 });
      d.set('end', 'good');
      say('<b>10 条全绿，提前结束。</b>优化、复测、两道门禁今天都不用跑。大多数日子应该是这样的。', 'good');
    }
    async function red() {
      const sc = prep();
      d.set(['end', 'e_end'], 'off');
      await smoke(sc, true);
      d.set('n2', 'warn');
      say('有 1 条没过（示意）。交给优化 Agent。', 'warn');
      await d.send(sc, 'e2', { tone: 'bad', dur: 700 });
      d.set('n3', 'hot');
      say('优化：Agent 改 Skill。它只能改 skills/&lt;name&gt;/ 这一个目录，碰不到题集和门禁脚本。');
      await sc.sleep(1500);
      d.set('n3', 'good');
      await d.send(sc, 'e3', { tone: 'violet', dur: 700 });
      d.set('n4', 'hot');
      say('复测：改完重新跑题，基线和 MR 同题对比。');
      await sc.sleep(1200);
      d.badge('n4', '10 / 10', 'good');
      d.set('n4', 'good');
      await d.send(sc, 'e4', { tone: 'aqua', dur: 700 });
      d.set('n5', 'hot');
      say('脚本门禁：四条硬规则逐条过。');
      await sc.sleep(1200);
      d.set('n5', 'good');
      await d.send(sc, 'e5', { tone: 'good', dur: 700 });
      d.set('n6', 'hot');
      say('人工门禁：人查越权改动，查有没有把题目答案塞进 Skill。');
      await sc.sleep(1300);
      d.set('n6', 'good');
      await d.send(sc, 'e_out', { tone: 'good', dur: 600 });
      d.set('out', 'good');
      say('<b>修复提交过了两道门，合入主干。</b>这条流水线已经这样自动驱动产出过 2 个 Skill 修复提交。', 'good');
    }
    let bGreen, bRed;
    const markMode = (which) => {
      bGreen.classList.toggle('primary', which === 'green');
      bRed.classList.toggle('primary', which === 'red');
    };
    bGreen = btn('▶ 今天 10 条全绿', { sm: true, kind: 'primary', onClick: () => { markMode('green'); green(); } });
    bRed = btn('▶ 今天有题挂了', { sm: true, onClick: () => { markMode('red'); red(); } });
    const st = stage({
      bar: [bGreen, bRed, h('span', { class: 'grow' }), h('span', { class: 'sg-demo' }, '流程为真实编排，挂几条为示意')],
      body: d.svg, foot,
    });
    say('点上面的按钮跑一天，或者点任意一站看它在干什么。');
    return st.el;
  }

  /* ============ 09 踩过的坑：门禁自己的洞 ============ */
  function gateSelfTest(scope) {
    const PLANS = ['漏了「调试上线」这一步', '该删的没删', '该留的却删了', '只验了资源存在，没验上线结果'];
    let mode = 'old', run = null;
    const rows = PLANS.map((t, i) => {
      const res = h('span', { class: 'sg-res2' }, '—');
      return { res, el: h('div', { class: 'sg-plan' }, h('span', { class: 'mono muted' }, '错计划 ' + (i + 1)), h('span', { class: 'grow' }, t), res) };
    });
    const msg = h('div', { class: 'sg-verdict' });
    function reset() {
      if (run) run.dispose();
      run = scope.child();
      rows.forEach((r) => { r.res.className = 'sg-res2'; r.res.textContent = '—'; r.el.className = 'sg-plan'; });
      msg.className = 'sg-verdict';
      msg.textContent = mode === 'old' ? '这是旧门禁。点「撞一下」，看 4 份明摆着有错的计划过不过得去。' : '这是补完洞的门禁。再撞一次。';
    }
    async function go() {
      reset();
      const sc = run;
      for (const r of rows) {
        r.el.classList.add('scan');
        await sc.sleep(520);
        r.el.classList.remove('scan');
        r.el.classList.add(mode === 'old' ? 'leak' : 'hit');
        r.res.className = 'sg-res2 pop ' + (mode === 'old' ? 'bad' : 'good');
        r.res.textContent = mode === 'old' ? '放过了' : '拦下';
      }
      if (mode === 'old') { msg.className = 'sg-verdict bad'; msg.innerHTML = '<b>4 份全放过了。</b>一个什么都放的门禁，平时看不出毛病，因为没人拿错的东西去试它。顺着这 4 份查下去，挖出两个洞。切到「补洞之后」再撞一次。'; }
      else { msg.className = 'sg-verdict good'; msg.innerHTML = '<b>4 份全拦下。</b>这批坏例子之后固化成门禁自己的反例测试：以后门禁脚本每次改动，都得先证明这些坏例一份都漏不过去。'; }
    }
    const pick = seg({ options: [{ value: 'old', label: '旧门禁' }, { value: 'new', label: '补洞之后' }], value: 'old', onChange: (v) => { mode = v; reset(); } });
    const st = stage({ bar: [pick, h('span', { class: 'grow' }), btn('▶ 撞一下', { kind: 'primary', sm: true, onClick: go })], body: h('div', { class: 'sg-plans' }, rows.map((r) => r.el)), foot: msg });
    reset();
    return h('div', { class: 'grid c2 sg-self' }, st.el,
      h('div', { class: 'col' },
        h('div', { class: 'card' }, h('h4', null, '挖出来的两个洞'),
          h('ul', { class: 'small', style: { margin: 0 } },
            h('li', { html: '<b>意图契约是「可选」字段。</b>计划里本该写明「这次到底要达成什么」，但这个字段被标成了可选。不填也能过，门禁就没东西可比。' }),
            h('li', { html: '<b>回读校验写成了自己等于自己。</b>本该回头查平台上的真实状态，写出来的却是拿计划里的值和它自己比，永远成立。' }))),
        code({ html: '<span class="c"># 洞 2 长这样（示意代码）</span>\n<span class="del">assert plan.taskId == plan.taskId</span>  <span class="c"># 永远为真</span>\n\n<span class="c"># 补法：机器重算 + 断言真实终态</span>\n<span class="add">real = read_back(plan.taskId)</span>  <span class="c"># 去平台回读</span>\n<span class="add">assert real.status == expected</span>' }),
        callout('idea', '门禁也是代码，也要被测', '测门禁的办法和测别的一样：拿已知是坏的输入去撞，它必须拦住。拦不住，就是门禁的缺陷。')));
  }

  /* ============ 页面 ============ */
  Viz.register({
    id: 'skillgate', group: 'eval', icon: '🚧',
    title: 'Skill 发布门禁：模型打了 96 分，为什么还是不让过',
    short: 'Skill 发布门禁',
    tags: ['负责人', 'LLM-as-Judge', '默认不放行'],
    lead: '给 Agent 用的 Skill 每改一版，都可能悄悄变差。最难防的一种是<b>假成功</b>：事情没做全，报告却写着「通过」。这道门禁拦下过一次模型打了 96 分的假通过，靠的是分数之外的东西。',
    resume: '针对 Skill 迭代「覆盖不全却宣称 PASS」的假成功，从 30 个真实会话提炼 32 条回归用例（8 条 P0），用同一用例集与评审模型对比基线分支和 MR 分支，LLM-as-Judge 打分。门禁默认不放行（无评分即失败、每例 pass@1 = 1.0、阻断判据须附证据），在 Agent 编排平台编排「回流 → 评测 → 优化 → 复测 → 脚本门禁 → 人工门禁」每日定时运行；已驱动自动产出 2 个 Skill 修复提交，拦下「原始分 96 但缺少 Skill 调用证据」的假通过。',
    css: `
.m-skillgate .sg-x { overflow-x: auto; }
.m-skillgate .sg-demo { font-size: 12px; color: var(--text-3); }
.m-skillgate p.sg-demo { margin: 8px 0 0; }
.m-skillgate .sg-cases .muted b { color: var(--text); }
.m-skillgate .bar-row { grid-template-columns: minmax(120px, 214px) 1fr; }
.m-skillgate .sg-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-skillgate .sg-verdict.good { border-left-color: var(--good); }
.m-skillgate .sg-verdict.bad { border-left-color: var(--bad); }
.m-skillgate .sg-verdict.warn { border-left-color: var(--warn); }
.m-skillgate .dg .gp.is-bad rect { stroke: var(--bad); stroke-dasharray: none; stroke-width: 1.8; fill: color-mix(in srgb, var(--bad) 7%, transparent); }
.m-skillgate .dg .gp.is-good rect { stroke: var(--good); stroke-dasharray: none; stroke-width: 1.8; fill: color-mix(in srgb, var(--good) 7%, transparent); }
.m-skillgate .sg-run .sg-box { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 9px 12px; background: var(--surface-2); margin-top: 8px; font-size: 13.5px; color: var(--text-2); }
.m-skillgate .sg-run .sg-box b.t { display: block; font-size: 11.5px; color: var(--text-3); letter-spacing: 0.05em; font-weight: 600; margin-bottom: 2px; }
.m-skillgate .sg-run .sg-verdict { margin-top: 10px; }
.m-skillgate .sg-trace-l { list-style: none; padding: 0; margin: 0; font-size: 13px; min-height: 92px; }
.m-skillgate .sg-trace-l li { padding: 1px 0; margin: 0; }
.m-skillgate .sg-trace-l li.ok::before { content: "✓ "; color: var(--good); font-weight: 700; }
.m-skillgate .sg-trace-l li.miss { color: var(--bad); }
.m-skillgate .sg-trace-l li.miss::before { content: "✗ "; font-weight: 700; }
.m-skillgate .sg-trace-l li.sg-cover { color: var(--text-3); }
.m-skillgate .sg-cases { align-items: start; }
.m-skillgate .sg-grid { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 6px; }
.m-skillgate .sg-cell { aspect-ratio: 1; border-radius: 8px; display: grid; place-items: center; font-family: var(--mono); font-size: 10.5px; font-weight: 700; color: var(--text-2); background: color-mix(in srgb, var(--tone) 16%, var(--surface)); border: 1px solid color-mix(in srgb, var(--tone) 50%, var(--surface)); transition: opacity 0.25s, transform 0.25s; }
.m-skillgate .sg-cell.p0 { background: var(--tone); border-color: var(--tone); color: var(--surface); }
.m-skillgate .sg-cell.off { opacity: 0.14; transform: scale(0.86); }
.m-skillgate .sg-cats { display: grid; gap: 6px; }
.m-skillgate .sg-cat { appearance: none; font-family: inherit; font-size: 13.5px; text-align: left; cursor: pointer; display: flex; align-items: center; gap: 9px; padding: 6px 10px; border-radius: 9px; border: 1px solid var(--border); background: var(--surface); color: var(--text); }
.m-skillgate .sg-cat:hover { border-color: var(--border-strong); }
.m-skillgate .sg-cat.on { border-color: var(--tone); background: color-mix(in srgb, var(--tone) 10%, var(--surface)); }
.m-skillgate .sg-cat i { width: 11px; height: 11px; border-radius: 3px; background: var(--tone); flex: none; }
.m-skillgate .sg-cat b { font-family: var(--mono); font-size: 12.5px; }
.m-skillgate .sg-cat small { color: var(--text-3); font-size: 12px; min-width: 5.2em; text-align: right; }
.m-skillgate .sg-score { font-size: 13.5px; color: var(--text-2); }
.m-skillgate .sg-score b { font-family: var(--mono); font-size: 16px; color: var(--text); }
.m-skillgate .sg-reports { align-items: start; }
.m-skillgate .sg-rep { display: flex; flex-direction: column; gap: 8px; transition: border-color 0.25s, background 0.25s; }
.m-skillgate .sg-rep.done.block { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 5%, var(--surface)); }
.m-skillgate .sg-rep.done.pass { border-color: var(--good); background: color-mix(in srgb, var(--good) 5%, var(--surface)); }
.m-skillgate .sg-big { font-size: 24px; font-weight: 750; font-variant-numeric: tabular-nums; line-height: 1.1; }
.m-skillgate .sg-big small { font-size: 12px; font-weight: 600; color: var(--text-3); }
.m-skillgate .sg-rep .kv { font-size: 13px; gap: 3px 12px; min-height: 122px; align-content: start; }
.m-skillgate .sg-res { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; margin-bottom: 4px; }
.m-skillgate .sg-res span { font-size: 12.5px; color: var(--text-2); }
.m-skillgate .sg-rep.block .sg-res b { color: var(--bad); }
.m-skillgate .sg-rep.pass .sg-res b { color: var(--good); }
.m-skillgate .sg-rows { display: grid; gap: 5px; }
.m-skillgate .sg-row { display: grid; grid-template-columns: 150px 1fr 86px; gap: 10px; align-items: center; padding: 3px 8px; border-radius: 8px; transition: background 0.2s; }
.m-skillgate .sg-row.leak { background: color-mix(in srgb, var(--bad) 12%, transparent); }
.m-skillgate .sg-row.wrong { background: color-mix(in srgb, var(--warn) 16%, transparent); }
.m-skillgate .sg-row-l { line-height: 1.3; }
.m-skillgate .sg-row-l b { font-family: var(--mono); font-size: 13px; }
.m-skillgate .sg-row-l small { display: block; font-size: 11.5px; color: var(--text-3); }
.m-skillgate .sg-track { position: relative; height: 16px; background: var(--surface-2); border-radius: 4px; }
.m-skillgate .sg-track i { display: block; height: 100%; border-radius: 4px; }
.m-skillgate .sg-track i.ok { background: var(--good); }
.m-skillgate .sg-track i.no { background: var(--bad); }
.m-skillgate .sg-track u { position: absolute; top: -5px; bottom: -5px; width: 2px; margin-left: -1px; background: var(--text); transition: left 0.12s; }
.m-skillgate .sg-tag { font-size: 12px; font-weight: 650; color: var(--text-3); text-align: right; white-space: nowrap; }
.m-skillgate .sg-row.leak .sg-tag { color: var(--bad); }
.m-skillgate .sg-row.wrong .sg-tag { color: var(--text); }
.m-skillgate .sg-stat { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px 12px; background: var(--surface-2); }
.m-skillgate .sg-stat h4 { font-size: 13.5px; margin-bottom: 4px; }
.m-skillgate .sg-nums { display: flex; gap: 6px 18px; flex-wrap: wrap; font-size: 13px; color: var(--text-2); }
.m-skillgate .sg-nums b { font-family: var(--mono); font-size: 20px; margin-right: 3px; color: var(--text); }
.m-skillgate .sg-nums .bad b { color: var(--bad); }
.m-skillgate .sg-nums .warn b { color: var(--c-orange); }
.m-skillgate .sg-nums .good b { color: var(--good); }
.m-skillgate .sg-quad { align-items: start; }
.m-skillgate .sg-qrow { display: grid; grid-template-columns: 58px 62px 1fr 76px; gap: 8px; align-items: center; font-size: 13px; padding: 3px 0; border-bottom: 1px solid var(--border); }
.m-skillgate .sg-qrow:last-child { border-bottom: 0; }
.m-skillgate .sg-qrow.head { color: var(--text-3); font-size: 12px; font-weight: 650; }
.m-skillgate .sg-qrow .p { color: var(--good); font-family: var(--mono); font-weight: 650; }
.m-skillgate .sg-qrow .f { color: var(--bad); font-family: var(--mono); font-weight: 650; }
.m-skillgate .sg-flip { appearance: none; font-size: 12.5px; cursor: pointer; padding: 2px 10px; border-radius: 7px; border: 1px solid currentColor; background: var(--surface); justify-self: start; min-width: 62px; }
.m-skillgate .sg-flip:hover { background: var(--surface-2); }
.m-skillgate .sg-kind { font-size: 11.5px; font-weight: 650; padding: 1px 7px; border-radius: 6px; text-align: center; white-space: nowrap; color: var(--text); background: color-mix(in srgb, var(--tone) 18%, var(--surface)); border: 1px solid color-mix(in srgb, var(--tone) 50%, var(--surface)); }
.m-skillgate .sg-q4 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.m-skillgate .sg-q { border-radius: var(--radius-sm); padding: 8px 12px; border: 1px solid var(--border); background: var(--surface); display: grid; grid-template-columns: auto 1fr; column-gap: 10px; align-items: center; opacity: 0.55; transition: all 0.2s; }
.m-skillgate .sg-q.on { opacity: 1; border-color: color-mix(in srgb, var(--tone) 60%, var(--surface)); background: color-mix(in srgb, var(--tone) 9%, var(--surface)); }
.m-skillgate .sg-q b { font-family: var(--mono); font-size: 24px; grid-row: span 2; }
.m-skillgate .sg-q span { font-weight: 650; font-size: 13.5px; }
.m-skillgate .sg-q small { color: var(--text-3); font-size: 12px; }
.m-skillgate .sg-avg { font-size: 13.5px; color: var(--text-2); }
.m-skillgate .sg-avg b { font-family: var(--mono); color: var(--text); }
.m-skillgate .sg-avg .up { color: var(--good); font-weight: 700; font-family: var(--mono); }
.m-skillgate .sg-avg .down { color: var(--bad); font-weight: 700; font-family: var(--mono); }
.m-skillgate .sg-pk .slider { justify-content: space-between; }
.m-skillgate .sg-pk .slider span { flex: 1; }
.m-skillgate .sg-plans { display: grid; gap: 6px; }
.m-skillgate .sg-plan { display: flex; gap: 10px; align-items: center; font-size: 13.5px; padding: 7px 10px; border-radius: 9px; border: 1px solid var(--border); background: var(--surface); transition: background 0.2s, border-color 0.2s; }
.m-skillgate .sg-plan.scan { background: color-mix(in srgb, var(--c-blue) 12%, var(--surface)); }
.m-skillgate .sg-plan.leak { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 8%, var(--surface)); }
.m-skillgate .sg-plan.hit { border-color: var(--good); background: color-mix(in srgb, var(--good) 8%, var(--surface)); }
.m-skillgate .sg-res2 { font-size: 12.5px; font-weight: 700; color: var(--text-3); white-space: nowrap; }
.m-skillgate .sg-res2.bad { color: var(--bad); }
.m-skillgate .sg-res2.good { color: var(--good); }
.m-skillgate .sg-self { align-items: start; }
:root[data-theme="dark"] .m-skillgate .dg .nd .sb { fill: var(--text-2); }
:root[data-theme="dark"] .m-skillgate .dg .nd.is-off .sh { stroke: var(--border-strong); }
:root[data-theme="dark"] .m-skillgate .dg .eg:not(.is-active):not(.is-good):not(.is-bad):not(.is-warn):not(.is-flow):not(.is-off) { color: var(--text-3); }
:root[data-theme="dark"] .m-skillgate .dg .eg.is-off { color: var(--border-strong); }
:root[data-theme="dark"] .m-skillgate .dg .eg .el-bg { fill: var(--surface); opacity: 0.96; }
:root[data-theme="dark"] .m-skillgate .dg .is-dim { opacity: 0.58; }
:root[data-theme="dark"] .m-skillgate .dg .bdg rect { fill: color-mix(in srgb, var(--tone, var(--text)) 64%, var(--bg)); }
:root[data-theme="dark"] .m-skillgate .dg .bdg.tone-good rect { fill: color-mix(in srgb, var(--good) 48%, var(--bg)); }
:root[data-theme="dark"] .m-skillgate .sg-cell.p0 {
  background: color-mix(in srgb, var(--tone) 42%, var(--surface));
  border: 1.5px solid var(--tone);
  color: var(--text);
}
:root[data-theme="dark"] .m-skillgate .sg-row.leak .sg-tag,
:root[data-theme="dark"] .m-skillgate .sg-nums .bad b,
:root[data-theme="dark"] .m-skillgate .sg-qrow .f,
:root[data-theme="dark"] .m-skillgate .sg-avg .down,
:root[data-theme="dark"] .m-skillgate .sg-rep.block .sg-res b,
:root[data-theme="dark"] .m-skillgate .sg-res2.bad,
:root[data-theme="dark"] .m-skillgate .sg-trace-l li.miss { color: var(--c-red); }
:root[data-theme="dark"] .m-skillgate .sg-row.wrong .sg-row-l small,
:root[data-theme="dark"] .m-skillgate .sg-row.leak .sg-row-l small { color: var(--text-2); }
:root[data-theme="dark"] .m-skillgate .sg-q { opacity: 0.78; }
:root[data-theme="dark"] .m-skillgate .tabs-h button.on,
:root[data-theme="dark"] .m-skillgate .seg button.on {
  background: var(--surface-3);
  box-shadow: inset 0 0 0 1px var(--border-strong), var(--shadow-sm);
  color: var(--text);
}
:root[data-theme="dark"] .m-skillgate .codeblock .del {
  background: color-mix(in srgb, var(--c-red) 22%, transparent);
  color: color-mix(in srgb, var(--c-red) 28%, var(--text));
  text-decoration-color: color-mix(in srgb, var(--c-red) 65%, transparent);
}
:root[data-theme="dark"] .m-skillgate .quiz .qo button {
  background: color-mix(in srgb, var(--surface-2) 55%, var(--surface));
  border-color: color-mix(in srgb, var(--border-strong) 65%, var(--border));
}
@media (max-width: 720px) {
  .m-skillgate .sec > .sec-h { align-items: flex-start; }
  .m-skillgate .sec > .sec-h h2 { flex: 1; min-width: 0; font-size: 18px; }
  .m-skillgate .sec > .sec-h .hint { flex-basis: 100%; }
  .m-skillgate .player-steps { flex-wrap: wrap; overflow-x: visible; gap: 5px; }
  .m-skillgate .player-steps button { padding: 3px 9px 3px 4px; font-size: 12px; }
  .m-skillgate .player-ctrl { flex-wrap: wrap; }
  .m-skillgate .slider { width: 100%; flex-wrap: wrap; gap: 4px 10px; }
  .m-skillgate .slider span, .m-skillgate .sg-pk .slider span { flex: 1 1 100%; white-space: nowrap; }
  .m-skillgate .slider input[type="range"] { flex: 1; width: auto; min-width: 140px; }
  .m-skillgate .bar-row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .m-skillgate .bar-row .bl { text-align: left; font-weight: 600; }
}
@media (max-width: 560px) {
  .m-skillgate .sg-cases .seg button { padding: 4px 8px; font-size: 12px; }
  .m-skillgate .sg-row { grid-template-columns: 112px 1fr 66px; gap: 6px; padding: 3px 4px; }
  .m-skillgate .sg-qrow { grid-template-columns: 50px 52px 1fr 68px; gap: 6px; }
  .m-skillgate .sg-quad .card { padding: 12px; }
  .m-skillgate .sg-rep .kv { min-height: 0; }
  .m-skillgate .codeblock { font-size: 11.5px; padding: 10px 12px; }
  .m-skillgate .sg-gap-tbl thead { display: none; }
  .m-skillgate .sg-gap-tbl tr { display: block; padding: 10px 0; border-bottom: 1px solid var(--border); }
  .m-skillgate .sg-gap-tbl tr:last-child { border-bottom: 0; }
  .m-skillgate .sg-gap-tbl td { display: block; border: 0; padding: 3px 0; }
  .m-skillgate .sg-gap-tbl td:nth-child(2) { color: var(--text-2); padding-top: 4px; }
  .m-skillgate .sg-gap-tbl td:nth-child(2)::before { content: "下一步："; font-weight: 650; color: var(--c-blue); }
  .m-skillgate .pager { grid-template-columns: 1fr; gap: 10px; }
  .m-skillgate .pager a.next { text-align: left; }
}
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          h('p', { html: 'Skill 是给 Agent 用的一份「某件事该怎么做」的说明，外加配套工具。它会被反复修改，而每次修改最常见的事故是<b>假成功</b>：事情没做全，报告却写着「通过」。发布门禁要做的，就是在新版 Skill 合进主干之前，把这种情况拦下来。' }),
          callout('analogy', '打个比方：考驾照的路考', '副驾上的考官觉得你开得又稳又顺，心里给了 96 分。可车上的电子记录显示，你起步前<b>根本没打过转向灯</b>。结果是不合格。印象分再高也没用，因为「打灯」是一票否决项，而且只认记录，不认印象。<br>这里：考生 = 改过一版的 Skill，考官的印象分 = 模型裁判打的分，车上的电子记录 = 执行轨迹（Trace），一票否决项 = 脚本门禁的硬规则。'),
          metrics([
            { v: '32', u: '条', l: '回归用例，其中 8 条 P0', n: '从 30 个真实会话里提炼', tone: 'orange' },
            { v: '10', u: '条', l: '每日冒烟', n: '8 条 P0 + 2 条对照题', tone: 'blue' },
            { v: '96', u: '分', l: '被拦下的那次假通过', n: '模型评分 96，轨迹里没有目标 Skill 的调用证据', tone: 'bad' },
            { v: '2', u: '个', l: 'Skill 修复提交', n: '由每日定时编排自动驱动产出', tone: 'good' },
          ])),

        section('先认识一下：Skill 是什么，假成功长什么样', { hint: '点标签切换' },
          tabs(scope, [
            { label: '📘 Skill 是什么', render: whatIsSkill },
            { label: '🎭 假成功长什么样', render: fakeSuccess },
          ])),

        section('题从哪来：30 个真实会话，提炼成 32 条回归用例', { hint: '切换视图，点右边的分类' },
          h('p', { html: '题不是凭空想的。把 30 个真实踩过坑的会话，拆成 32 条<b>可以反复重跑</b>的任务包。每个任务包固定四样东西：初始环境、上下文、目标状态、禁止做的事。这样同一道题今天跑和明天跑，考的是同一件事。' }),
          caseGrid(),
          callout('idea', '那 2 条「对照题」是干什么的', '前 30 条考的都是「别做错」。只有这种题，优化和门禁就容易矫枉过正：宁可什么都不做，也不要犯错。对照题考的是<b>正确行为本身</b>，比如环境冲突时，正确做法就是停止写入。把它们放进每日冒烟，盯的是另一头：别把正常的行为也误杀了。')),

        section('核心动画：96 分是怎么被拦下的', { hint: '点「下一步」，第 5、6 步是高潮' },
          h('p', { html: '下面把一次 Skill 改动过门禁的全过程走一遍。前四步看起来一切顺利，留意第 5 步开始发生了什么。' }),
          mainAnimation(scope),
          callout('info', '两层各管一件事', '模型裁判回答「答得好不好」，脚本门禁回答「到底做没做」。只有裁判，漂亮的空话能拿高分；只有脚本，又判不了开放性的质量。所以两层都留，但权力不一样：<b>脚本一票否决，分数只当提示</b>。')),

        section('动手试试：你来当门禁', { hint: '5 份评测结果，放行还是拦截' },
          h('p', { html: '放行只看四条硬规则，都由脚本判：<b>① 每题都有评分　② 每题首次就通过　③ 每题有结构化的判定标准　④ 每条阻断判据是 PASS，且附轨迹证据</b>。平均分到 80 只是一条提示。下面 5 份结果都来自每日冒烟的 10 条题，你来决定。' }),
          youAreGate()),

        section('动手试试：只看平均分，会放过什么', { hint: '拖动放行阈值' },
          h('p', { html: '换一种门禁：不查硬规则，平均分过线就放行。下面是 10 份评测结果，<b>绿条是真的没问题，红条是有硬伤</b>，条越长分越高，竖线是放行线。拖一拖，看能不能找到一条线，只放绿的、不放红的。' }),
          avgVsHard()),

        section('为什么这么设计', { hint: '四个常被追问的点' },
          tabs(scope, [
            { label: '为什么要和基线比', render: quadrant },
            { label: '为什么两个裁判都要', render: hardSoft },
            { label: 'pass@1 = 1.0 会不会太严', render: passK },
            { label: '没调 Skill 但做对了呢', render: noSkill },
          ])),

        section('每天自动跑一遍：Agent 编排平台上的六站', { hint: '点按钮跑一天，或点任意一站' },
          h('p', { html: 'Agent 编排平台是内部跑 Agent 任务的平台。这条流水线编排在它上面，<b>每天定时跑</b>，不用等人想起来：回流 → 评测 → 优化 → 复测 → 脚本门禁 → 人工门禁。' }),
          dailyOrchestration(scope)),

        section('踩过的坑：门禁自己也有洞', { hint: '拿 4 份错计划去撞门禁' },
          h('p', { html: '门禁拦别人，谁来证明门禁自己靠谱？办法是<b>反过来攻击它</b>：拿一份通过的执行计划当模板，故意改出 4 份有错的，看门禁拦不拦得住。' }),
          gateSelfTest(scope),
          beforeAfter({
            before: { title: '旧门禁', html: '<ul><li>4 份错计划，<b>放过 4 份</b></li><li>意图契约是可选字段，不填也能过</li><li>回读校验是「自己等于自己」</li></ul>' },
            after: { title: '补洞之后', html: '<ul><li>关键字段由<b>机器强制重算</b>，不信计划里自己填的</li><li>回读改成<b>断言平台上的真实终态</b></li><li>4 份坏例固化成反例测试，要求<b>漏放为 0</b></li></ul>' },
          })),

        section('还没做好的地方，和下一步',
          wrapX((() => {
            const t = table(['现在的短板', '下一步怎么补'], [
              ['<b>题会被「背熟」。</b>只有 10 条每日冒烟 + 32 条固定回归集，长期对着它们调，容易只在这些题上好；改 Skill A 还可能抢走 Skill B 的触发', '切一份只看不调的保留集，发版时才跑；修一道题带一组变体（换实体、换表述、换前置状态）；补一批相邻 Skill「别误触发」的反例'],
              ['<b>分不清「稳定全对」和「碰巧蒙对」。</b>单轮 pass@1 = 1.0 只说明这一轮首次都过了', '核心题连跑 3 次，按 3/3、1–2/3、0/3 分桶；时对时错的题单独治理，能确定的校验下沉到命令行工具里，不靠提示词赌概率'],
              ['<b>裁判自己准不准，还没量化。</b>这 32 条题上，模型裁判和人工盲审的一致率还没正式统计', '定期跑人工盲审的校准集，把一致率、坏例漏放率、好例误伤率做成监控'],
              ['<b>只闭环到「合入主干」。</b>合入之后有没有发到线上、线上同类问题还复不复发，没有自动打通', '把 Skill 的提交号打进线上会话的轨迹，串起「MR → 发包 → 线上复发率」；线上的差评和纠正自动回流成新题'],
              ['<b>只管对不对，不管贵不贵。</b>分数涨一点、Token 却翻倍的改动，现在拦得不够硬', '把单位成功任务的 Token 成本、P95 耗时、无效重试轮次也写进准出红线'],
            ]);
            t.classList.add('sg-gap-tbl');
            return t;
          })())),

        section('考考你',
          quiz({ q: '一份评测结果：模型评分 96，裁判判全部通过，但轨迹里查不到目标 Skill 的调用记录。门禁怎么判？', opts: [
            { t: '放行。96 远高于 80 分的线', why: '平均分 ≥ 80 只是提示项，不参与放行。分数是裁判读答复打的，答复可以写得比实际做的漂亮。' },
            { t: '拦截。阻断判据不光要 PASS，还得在轨迹里有证据', ok: true, why: '这就是那次真实的假通过。硬规则一票否决，脚本判 hard_failure / missing_evidence，高分抵消不了。' },
            { t: '让裁判重新打一次分，看看是不是还这么高', why: '重打多少次都一样：裁判读的是答复，答复没变。问题出在「没做」，得去查轨迹。' },
          ] }),
          quiz({ q: '每日冒烟的 10 条里，为什么要放 2 条「正确行为对照题」？', opts: [
            { t: '为了凑够 10 条，好算百分比', why: '题数不是目的。8 条 P0 已经覆盖了最怕出错的地方，这 2 条是另一种用途。' },
            { t: '防止矫枉过正：别为了不犯错，把「该停手时停手」这种正确行为也判成失败', ok: true, why: '只考「别做错」的题集，会把系统推向什么都拦、什么都不做。对照题盯的是另一头，比如环境冲突时正确停止写入。' },
            { t: '给模型裁判热身，校准它的打分松紧', why: '裁判的校准靠人工盲审的标注集，不靠这两道题。' },
          ] }),
          quiz({ q: '一条 P0 题第一次跑失败，重跑一次过了。这一题怎么算？', opts: [
            { t: '算通过，最终结果是绿的', why: '这就是「抽卡过关」。线上用户只问一次，没有重跑的机会。' },
            { t: '算失败。看的是首次结果，首败记录不能被重跑盖掉', ok: true, why: '每例 pass@1 = 1.0 说的就是这个。P0 零容忍；非 P0 的偶发失败才是记趋势、连续两轮退化再拦。' },
            { t: '两次取平均，算半条通过', why: '放行规则里没有「半条」。要么首次就过，要么不过。' },
          ] })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「我给 Skill 迭代做了发布门禁，拦下过一次<b>模型打 96 分、轨迹里却没有 Skill 调用证据</b>的假通过。题集是从 30 个真实会话提炼的 32 条回归用例、8 条 P0，基线和 MR 分支同题对比。门禁默认不放行，只认脚本硬规则和轨迹证据，模型分只是提示项。」'),
          callout('pit', '别踩的坑', '别把门禁说成「加权多少分以上准出」，放行条件里没有分数。被问「证据是什么」时，不要只答「证据就是来源」，要说具体：有没有加载目标 Skill、调了哪些工具、每次的入参和返回、写操作后的状态回读。')));
    },
  });
})();
