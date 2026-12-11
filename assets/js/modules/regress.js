/* 接口回归与失败归因 —— 把回归做成不依赖模型的确定性链路 */
(function () {
  'use strict';
  const { h, section, callout, chip, btn, seg, metrics, cards, tabs, quiz, beforeAfter, code, legend, table, stage, bars, diagram, player } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }
  const scrollX = (el) => h('div', { class: 'rg-x' }, el);

  /* ============ 02 核心动画：确定性主干 + 失败归因支路 ============ */
  function mainPipeline(scope) {
    const d = diagram({ w: 960, h: 528 });
    d.group('gDet', { x: 20, y: 22, w: 920, h: 264, label: '确定性主干：启动、轮询、结果投递全程不经过模型', tone: 'blue' });
    d.group('gAttr', { x: 262, y: 332, w: 678, h: 180, label: '失败归因支路：只有归因 Agent 用模型，输出必须过契约校验', tone: 'violet' });

    d.node('card', { x: 110, y: 102, w: 156, h: 64, label: 'IM 固定卡片', sub: '选死参数 · 统一入口', icon: '🪪', tone: 'blue' });
    d.node('worker', { x: 416, y: 102, w: 184, h: 64, label: '独立 Worker', sub: '加锁去重 · 每分轮询', icon: '⚙️', tone: 'aqua' });
    d.node('resCard', { x: 786, y: 102, w: 168, h: 64, label: '终态结果卡', sub: '统一口径推 IM', icon: '📋', tone: 'green' });
    d.node('bits', { x: 416, y: 236, w: 184, h: 60, label: 'CI 流水线', sub: '执行接口回归用例', icon: '🧪', tone: 'blue' });

    d.node('cb', { x: 112, y: 406, w: 154, h: 62, label: '失败归因回调', sub: 'CI 新增节点', icon: '🔔', tone: 'orange' });
    d.node('agent', { x: 358, y: 406, w: 158, h: 64, label: '归因 Agent', sub: '唯一用模型的环节', icon: '🧠', tone: 'violet' });
    d.node('check', { x: 598, y: 406, w: 154, h: 62, label: '契约校验', sub: '格式 · 字段 · 证据', icon: '🛡️', tone: 'aqua' });
    d.node('attrCard', { x: 840, y: 406, w: 146, h: 62, label: '归因卡片', sub: '合格才推 IM', icon: '📨', tone: 'green' });

    d.edge('eSub', 'card', 'worker', { gap: 8, label: '固定参数', labelDy: -16 });
    d.edge('eTrig', 'worker', 'bits', { from: 'b', to: 't', fromOff: -38, toOff: -38, label: '触发', labelDx: -28 });
    d.edge('ePoll', 'bits', 'worker', { from: 't', to: 'b', fromOff: 38, toOff: 38, label: '每分轮询', labelDx: 42, labelDy: -6 });
    d.edge('eRes', 'worker', 'resCard', { gap: 8, label: '终态投递', labelDy: -16 });
    d.edge('eFail', 'bits', 'cb', { from: 'b', to: 't', bend: 30, label: '仅失败回调', labelDx: -52, labelDy: -8 });
    d.edge('eA2A', 'cb', 'agent', { label: 'A2A', labelDy: -16 });
    d.edge('eProd', 'agent', 'check', { label: '归因产物', labelDy: -16 });
    d.edge('ePush', 'check', 'attrCard', { label: '合格推送', labelDy: -16 });

    const NODES = ['card', 'worker', 'bits', 'resCard', 'cb', 'agent', 'check', 'attrCard'];
    function base(on) {
      d.reset();
      NODES.forEach((id) => d.badge(id, ''));
      d.setAll('dim');
      d.set(on, '');
    }

    const st = stage({
      bar: [h('b', null, '一次接口回归的完整链路'), h('span', { class: 'grow' }),
        legend([
          { tone: 'blue', label: '确定性控制流（无模型）', shape: 'dot' },
          { tone: 'orange', label: '失败事件', shape: 'dot' },
          { tone: 'violet', label: '模型推理（仅归因）', shape: 'dot' },
        ])],
      body: d.svg,
    });

    player(scope, {
      stage: st, autoMs: 6500,
      steps: [
        {
          short: '固定参数卡', title: '第一步：IM 固定参数卡片，不再让模型猜参数',
          desc: '以前靠对话让模型挑参数、拼请求，同一套回归每次传进去的东西都可能变样，IM 和 Web 端两个入口口径也对不上。现在改成<b>固定参数卡片</b>：环境、分支、用例范围全在表单里选死，点提交就发出结构化参数。',
          async enter(ctx) {
            base(['gDet', 'card', 'worker', 'eSub']);
            d.set('gDet', 'active');
            d.set('card', 'hot');
            d.badge('card', '0 模型', 'blue');
            d.note('n1', { x: 150, y: 222, tone: 'blue', text: '表单写死参数\n不靠模型听话猜参数\nIM / Web 端口径统一' });
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'eSub', { tone: 'blue', label: '参数', dur: 820, ease: 'linear' });
              d.set('worker', 'active');
              await ctx.sleep(450);
              d.set('worker', '');
            }, 400);
          },
        },
        {
          short: 'Worker 触发', title: '第二步：独立 Worker 加锁去重，只触发一次 CI',
          desc: '卡片提交后由<b>独立 Worker</b>（常驻后台的程序，不是大模型）接手。它在锁内重查一次契约确认没重复提交，然后调用 CI 触发一次流水线并绑定唯一的 <code>run_seq</code>（运行编号）。重复点按钮也不会跑出两份。',
          async enter(ctx) {
            base(['gDet', 'card', 'worker', 'bits', 'eSub', 'eTrig']);
            d.set('gDet', 'active');
            d.set('card', 'good');
            await d.send(ctx.scope, 'eSub', { tone: 'blue', label: '已提交', dur: 650, ease: 'linear' });
            d.set('worker', 'hot');
            d.badge('worker', '锁内去重', 'aqua');
            d.note('n1', { x: 745, y: 222, tone: 'aqua', text: '① 锁内重查契约（防重复触发）\n② 触发一次 CI 流水线\n③ 绑定唯一 run_seq' });
            await ctx.sleep(500);
            await d.send(ctx.scope, 'eTrig', { tone: 'aqua', label: 'run_seq', dur: 760 });
            d.set('bits', 'active');
            d.badge('bits', '运行中', 'blue');
          },
        },
        {
          short: '按分钟轮询', title: '第三步：Worker 每 60 秒轮询，盯到真正结束',
          desc: '<b>轮询</b>就是每隔固定时间去问一次「跑完了没有」。Worker 每 <b>60 秒</b>查一次 CI 状态，最长守 <b>7200 秒（2 小时）</b>，绝不会像模型那样聊着聊着忘了问。如果遇到身份不一致或 <code>403</code> 权限报错，直接转人工，不瞎重试。',
          dur: 8000,
          async enter(ctx) {
            base(['gDet', 'worker', 'bits', 'ePoll']);
            d.set('gDet', 'active');
            d.set('bits', 'hot');
            d.set('worker', 'active');
            d.note('n1', { x: 154, y: 222, tone: 'aqua', text: '每 60 秒问一次状态\n最长等待 7200 秒窗口\n写死在代码里，不会忘' });
            d.note('n2', { x: 754, y: 222, tone: 'warn', text: '遇到身份不一致或 403\n直接转人工，绝不瞎重试' });
            const polls = ['1分·运行中', '2分·运行中', '3分·已结束'];
            for (let i = 0; i < polls.length; i++) {
              d.badge('bits', '轮询 #' + (i + 1), 'blue');
              await d.send(ctx.scope, 'ePoll', { tone: i === 2 ? 'green' : 'blue', label: polls[i], dur: 680 });
              d.badge('worker', i === 2 ? '拿到终态' : '继续等', i === 2 ? 'good' : 'aqua');
              if (i < polls.length - 1) await ctx.sleep(300);
            }
            d.set('bits', 'good');
            d.badge('bits', '已终态', 'good');
          },
        },
        {
          short: '投递结果卡', title: '第四步：拿到终态，直接投递统一格式的结果卡',
          desc: '只有 CI 真正走到<b>终态</b>（全部通过，或明确失败），Worker 才按固定模板把结果卡发回 IM。到此为止，<b>启动、轮询、结果投递三步完全没经过模型</b>，所以不漏、不忘、不提前汇报、也不编结果。',
          async enter(ctx) {
            base(['gDet', 'card', 'worker', 'bits', 'resCard', 'eSub', 'eTrig', 'ePoll', 'eRes']);
            d.set('gDet', 'active');
            d.set(['card', 'worker', 'bits'], 'good');
            d.badge('worker', '终态确认', 'good');
            d.note('n1', { x: 756, y: 222, tone: 'good', text: '启动 · 轮询 · 投递\n三步 0 模型参与\n格式与超时判定完全统一' });
            await d.send(ctx.scope, 'eRes', { tone: 'good', label: '结果卡', dur: 820, ease: 'linear' });
            d.set('resCard', 'good');
            d.badge('resCard', '已送达', 'good');
          },
        },
        {
          short: '失败走 A2A', title: '第五步：跑失败了，流水线回调经 A2A 交给归因 Agent',
          desc: '如果这次回归跑挂了，CI 线上流水线里新增的<b>「失败归因回调」节点</b>会自动触发，通过 <b>A2A</b>（Agent-to-Agent，系统与 Agent 之间传任务的标准协议）把失败现场交给<b>归因 Agent</b>。这是整条链路<b>唯一用模型</b>的环节。',
          async enter(ctx) {
            base(['bits', 'cb', 'gAttr', 'agent', 'eFail', 'eA2A']);
            d.set('bits', 'bad');
            d.badge('bits', '回归失败', 'bad');
            d.set('gAttr', 'active');
            d.note('n1', { x: 600, y: 476, tone: 'violet', text: '只有失败时才走支路，跑过就不花模型成本\n归因 Agent 是整条链路唯一用模型的环节' });
            await d.send(ctx.scope, 'eFail', { tone: 'orange', label: '失败事件', dur: 760 });
            d.set('cb', 'active');
            d.badge('cb', '已回调', 'orange');
            await ctx.sleep(280);
            await d.send(ctx.scope, 'eA2A', { tone: 'violet', label: 'A2A', dur: 680 });
            d.set('agent', 'hot');
            d.badge('agent', '分析中', 'violet');
          },
        },
        {
          short: '契约校验', title: '第六步：归因产物必须先过契约校验，不合格的不推',
          desc: '归因 Agent 写完结论不能直接发群里，必须先过一道确定性的<b>契约校验</b>：检查结构化格式对不对、必填字段齐不齐、有没有附带报错日志等证据。全部过关才推送成<b>归因卡片</b>；不合格直接拦下，不把瞎猜发给研发。',
          dur: 8500,
          async enter(ctx) {
            base(['gAttr', 'agent', 'check', 'attrCard', 'eProd', 'ePush']);
            d.set('gAttr', 'active');
            d.set('agent', 'active');
            d.note('n1', { x: 432, y: 476, tone: 'bad', text: '缺证据 / 格式错 / 缺字段\n→ 直接拦截，不推送卡片' });
            await d.send(ctx.scope, 'eProd', { tone: 'red', label: '缺证据', dur: 600 });
            d.set('check', 'bad');
            d.badge('check', '拦截', 'bad');
            await ctx.sleep(780);
            d.set('check', '');
            d.badge('check', '');
            d.note('n2', { x: 762, y: 476, tone: 'good', text: '格式对 + 必填齐 + 有证据\n→ 校验通过，推送归因卡片' });
            await d.send(ctx.scope, 'eProd', { tone: 'violet', label: '合格产物', dur: 600 });
            d.set('check', 'good');
            d.badge('check', '通过', 'good');
            await ctx.sleep(260);
            await d.send(ctx.scope, 'ePush', { tone: 'good', label: '归因卡', dur: 600 });
            d.set('attrCard', 'good');
            d.badge('attrCard', '已推送', 'good');
          },
        },
        {
          short: '真实战绩', title: '第七步：9 月中旬起的真实运行结果',
          desc: '这套链路从 <b>9 月中旬</b>起上线真实跑了 <b>52 次</b>，其中 <b>38 次失败</b>，有 <b>22 次</b>自动产出并推送了归因卡片（另外 16 次未自动产出）。结论格式和超时判定回到了统一口径，大部分失败不用再靠人肉翻日志。',
          async enter(ctx) {
            base(['gDet', 'gAttr', 'card', 'worker', 'bits', 'resCard', 'cb', 'agent', 'check', 'attrCard', 'eSub', 'eTrig', 'ePoll', 'eRes', 'eFail', 'eA2A', 'eProd', 'ePush']);
            d.set(['gDet', 'gAttr'], 'active');
            d.set(['card', 'worker', 'resCard', 'check', 'attrCard'], 'good');
            d.set('bits', 'active');
            d.badge('worker', '52 次', 'blue');
            d.badge('bits', '38 次失败', 'orange');
            d.badge('attrCard', '22 张卡', 'good');
            d.note('n1', { x: 754, y: 222, tone: 'good', text: '9 月中旬起真实数据：\n52 次运行 → 38 次失败\n22 次自动产出归因卡片\n（另外 16 次未自动产出）' });
            loop(ctx.scope, async () => {
              d.route(ctx.scope, ['eSub', 'eTrig', 'ePoll', 'eRes'], { tone: 'blue', dur: 520, ease: 'linear' });
              await ctx.sleep(650);
              await d.route(ctx.scope, ['eFail', 'eA2A', 'eProd', 'ePush'], { tone: 'violet', dur: 520, ease: 'linear' });
            }, 900);
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 03 动手试试：模型驱动 vs Worker 驱动（10 次模拟） ============ */
  function modeSim(scope) {
    const N = 10;
    const LLM_FLAWS = [
      { tag: '忘了轮询', tone: 'bad', detail: '触发完流水线后对话切去答别的事，没继续查状态，这次回归彻底没下文。' },
      { tag: '提前汇报', tone: 'bad', detail: '流水线才跑到一半，模型看到前几条用例通过就提前回了「回归通过」，漏掉后面挂掉的用例。' },
      { tag: '编造结果', tone: 'bad', detail: '轮询接口超时没拿到返回，模型没报错，反而顺着上下文自己编了一份「全部成功」的汇总。' },
      { tag: '参数选偏', tone: 'warn', detail: '自然语言里少说了一句环境名，模型猜错了测试环境，跑完的结果不能用。' },
      { tag: '格式走样', tone: 'warn', detail: '这次回复换成了长段落文字，和 Web 端入口的结论字段对不上，下游没法汇总。' },
    ];

    let runScope = null;
    let inject403 = false;
    let llmRes = [], wkrRes = [];
    let picked = null;

    const llmGrid = h('div', { class: 'rg-tiles' });
    const wkrGrid = h('div', { class: 'rg-tiles' });
    const llmSum = h('div', { class: 'rg-sum' });
    const wkrSum = h('div', { class: 'rg-sum' });
    const inspect = h('div', { class: 'rg-verdict' }, '点「同时跑 10 次回归」，看两边各会出什么结果。跑完后可以点任意一个格子看详情。');

    function renderGrid(gridEl, list, side) {
      gridEl.textContent = '';
      for (let i = 0; i < N; i++) {
        const it = list[i];
        const cls = 'rg-tile' + (it ? ' st-' + it.tone : '') + (picked && picked.side === side && picked.idx === i ? ' sel' : '');
        const b = h('button', {
          type: 'button', class: cls,
          onclick: () => {
            if (!it || it.pending) return;
            picked = { side, idx: i };
            renderAll();
            inspect.className = 'rg-verdict ' + (it.tone === 'good' ? 'good' : it.tone === 'warn' ? 'warn' : 'bad');
            inspect.innerHTML = '<b>' + (side === 'llm' ? '模型驱动' : 'Worker 驱动') + ' · 第 ' + (i + 1) + ' 次（' + it.tag + '）：</b>' + it.detail;
          },
        },
          h('span', { class: 'rg-tno' }, '#' + (i + 1)),
          h('span', { class: 'rg-tst' }, it ? it.tag : '待跑'));
        gridEl.appendChild(b);
      }
    }

    function renderSum() {
      const lDone = llmRes.filter((x) => x && !x.pending);
      const lOk = lDone.filter((x) => x.tone === 'good').length;
      const lBad = lDone.length - lOk;
      llmSum.textContent = '';
      llmSum.append(
        h('span', null, '正常走完 ', h('b', null, lOk + '/' + N)),
        h('span', { class: lBad ? 'bad' : '' }, '出岔子 ', h('b', null, String(lBad))),
        h('span', null, '结论口径 ', h('b', { class: lBad ? 'bad' : '' }, lBad ? '不统一' : (lDone.length ? '待观察' : '—'))));

      const wDone = wkrRes.filter((x) => x && !x.pending);
      const wFail = wDone.filter((x) => x.bizFail).length;
      const w403 = wDone.filter((x) => x.is403).length;
      wkrSum.textContent = '';
      wkrSum.append(
        h('span', { class: wDone.length === N ? 'good' : '' }, '走完链路 ', h('b', null, wDone.length + '/' + N)),
        h('span', { class: 'good' }, '漏忘 / 编造 ', h('b', null, '0')),
        h('span', null, '真实失败 / 转人工 ', h('b', null, wFail + ' / ' + w403)));
    }

    function renderAll() {
      renderGrid(llmGrid, llmRes, 'llm');
      renderGrid(wkrGrid, wkrRes, 'wkr');
      renderSum();
    }

    function reset() {
      if (runScope) runScope.dispose();
      runScope = scope.child();
      llmRes = []; wkrRes = []; picked = null;
      renderAll();
      inspect.className = 'rg-verdict';
      inspect.textContent = '点「同时跑 10 次回归」，看模型自己盯 vs 独立 Worker 盯，10 轮下来差多少（演示数据，每次点击都会重新随机）。';
    }

    function buildLlmPlan() {
      // 演示数据：每次固定出现 4-6 个典型随机失误，保证读者每次都能亲眼看到模型驱动的不可控性
      const flawCount = 4 + Math.floor(Math.random() * 3);
      const idxPool = Array.from({ length: N }, (_, i) => i).sort(() => Math.random() - 0.5);
      const flawIdx = new Set(idxPool.slice(0, flawCount));
      const shuffledFlaws = LLM_FLAWS.slice().sort(() => Math.random() - 0.5);
      let fi = 0;
      const plan = [];
      for (let i = 0; i < N; i++) {
        if (flawIdx.has(i)) {
          const f = shuffledFlaws[fi % shuffledFlaws.length];
          fi += 1;
          plan.push({ tag: f.tag, tone: f.tone, detail: f.detail });
        } else {
          plan.push({ tag: '正常完成', tone: 'good', detail: '这次模型正好没忘轮询，参数也选对了，把结果发了回来——但下次不能保证。' });
        }
      }
      return plan;
    }

    function buildWkrPlan() {
      const plan = [];
      const failSet = new Set([2, 6]);
      const p403 = inject403 ? 4 : -1;
      for (let i = 0; i < N; i++) {
        const seq = 'run_seq=' + (901 + i);
        if (i === p403) {
          plan.push({ tag: '403 转人工', tone: 'warn', is403: true, detail: '锁内校验发现身份不一致 / 接口返回 403。按确定性规则直接转人工处理，不盲目重试，也不编结果（' + seq + '）。' });
        } else if (failSet.has(i)) {
          plan.push({ tag: '失败→归因', tone: 'blue', bizFail: true, detail: '接口用例真的挂了。Worker 按分钟轮询拿到失败终态，投递统一格式结果卡，并触发失败归因回调走 A2A（' + seq + '）。确定性不等于用例不挂，而是绝不漏报、不瞒报。' });
        } else {
          plan.push({ tag: '终态投递', tone: 'good', detail: '固定卡片入参 → 锁内去重绑定 ' + seq + ' → 每 60 秒轮询到终态 → 推送统一格式结果卡。全程 0 模型参与。' });
        }
      }
      return plan;
    }

    async function run10() {
      reset();
      const sc = runScope;
      const lp = buildLlmPlan();
      const wp = buildWkrPlan();
      inspect.className = 'rg-verdict';
      inspect.textContent = '正在并排跑 10 次回归… 观察左边模型驱动何时出现漏轮询、提前汇报或编造结果。';
      for (let i = 0; i < N; i++) {
        llmRes[i] = { tag: '运行中…', tone: 'gray', pending: true };
        wkrRes[i] = { tag: '轮询中…', tone: 'gray', pending: true };
        renderAll();
        await sc.sleep(210);
        llmRes[i] = lp[i];
        wkrRes[i] = wp[i];
        renderAll();
        await sc.sleep(110);
      }
      const badCnt = llmRes.filter((x) => x.tone !== 'good').length;
      inspect.className = 'rg-verdict good';
      inspect.innerHTML = '<b>10 轮跑完（演示数据）：</b>模型驱动出岔子 <b>' + badCnt + ' 次</b>（忘了轮询 / 提前汇报 / 编造结果 / 选错参数等）；Worker 驱动 <b>10 / 10 全部走完</b>，遇到真实失败如实推卡并转归因' + (inject403 ? '，遇到 403 直接转人工不瞎重试' : '') + '。点上方任意格子可看当次细节。';
    }

    const b403 = btn('⚡ 注入 1 次 403 权限错：关', {
      sm: true,
      onClick: () => {
        inject403 = !inject403;
        b403.textContent = '⚡ 注入 1 次 403 权限错：' + (inject403 ? '开' : '关');
        b403.classList.toggle('on', inject403);
      },
    });
    const st = stage({
      bar: [
        btn('▶ 同时跑 10 次回归', { kind: 'primary', sm: true, class: 'rg-sim-go', onClick: run10 }),
        b403,
        btn('↺ 重置', { sm: true, onClick: reset }),
        h('span', { class: 'grow' }),
        chip('演示数据 · 随机模拟', 'gray'),
      ],
      body: h('div', { class: 'grid c2' },
        h('div', { class: 'card col rg-side-bad' },
          h('div', { class: 'row' }, h('h4', null, '🎲 老做法：模型自己触发和轮询'), chip('概率不可控', 'bad')),
          h('div', { class: 'small muted' }, '模型自己选参 → 对话里轮询 → 自己总结汇报'),
          llmGrid, llmSum),
        h('div', { class: 'card col rg-side-good' },
          h('div', { class: 'row' }, h('h4', null, '⚙️ 新做法：独立 Worker 确定性跑完'), chip('0 模型参与', 'good')),
          h('div', { class: 'small muted' }, '固定参数卡 → 加锁绑 run_seq → 每分轮询 → 终态卡'),
          wkrGrid, wkrSum)),
      foot: inspect,
    });
    reset();
    return st.el;
  }

  /* ============ 04 动手试试：契约校验小实验 ============ */
  function contractLab() {
    const SAMPLES = [
      {
        id: 'A', name: '字段齐全、附可核验日志',
        truth: true,
        payload: `{
  "run_seq": "bits-20260918-041",
  "failed_case": "test_create_sql_task",
  "category": "SANDBOX_START_TIMEOUT",
  "hop": "第 ②③ 跳（Gateway / 云沙箱）",
  "root_cause": "新会话拉起沙箱握手超 10 秒，返回启动超时",
  "evidence": [
    "error_code: PI_RPC_EXECUTION_PROTOCOL_UNSUPPORTED",
    "log: sandbox_boot_ms=14230 > timeout_ms=10000"
  ],
  "suggestion": "先查第 ②③ 跳沙箱启动与挂载耗时，确认是否冷启动抖动"
}`,
        checks: [
          { name: '① JSON 格式合法', ok: true, msg: '标准 JSON，能被下游解析器无损读取。' },
          { name: '② 必填字段完整', ok: true, msg: 'run_seq、failed_case、category、root_cause、suggestion 全部齐全。' },
          { name: '③ 证据非空且可核验', ok: true, msg: '附带了错误码和实测耗时日志，能回溯到本次运行现场。' },
        ],
        why: '三关全过，允许推送成 IM 归因卡片。值班或研发点开就能直接定位到具体跳点和报错。',
        cardPreview: { title: '🔍 失败归因卡片 · bits-20260918-041', lines: ['用例：test_create_sql_task', '定位：第 ②③ 跳（Gateway / 云沙箱）', '根因：新会话拉起沙箱握手超时（14230ms > 10000ms）', '证据：PI_RPC_EXECUTION_PROTOCOL_UNSUPPORTED'] },
      },
      {
        id: 'B', name: '结论很自信，但缺证据',
        truth: false,
        payload: `{
  "run_seq": "bits-20260919-012",
  "failed_case": "test_query_table_meta",
  "category": "MODEL_RATE_LIMIT",
  "hop": "第 ⑤ 跳（模型网关）",
  "root_cause": "大概率是上游模型渠道触发了 429 限流，导致接口重试失败",
  "evidence": [],
  "suggestion": "联系平台扩容模型配额或切换备用渠道"
}`,
        checks: [
          { name: '① JSON 格式合法', ok: true, msg: 'JSON 语法没问题。' },
          { name: '② 必填字段完整', ok: true, msg: '字段名都在，没有缺键。' },
          { name: '③ 证据非空且可核验', ok: false, msg: 'evidence 是空数组！没有贴任何 429 状态码或日志原文，属于「空口下结论」。' },
        ],
        why: '缺证据的不推。没有日志原文或错误码支撑，把「大概率」推成正式归因卡片，只会误导研发去查错方向。',
      },
      {
        id: 'C', name: '模型自由发挥，格式坏了',
        truth: false,
        payload: `我帮你看了一下这次失败日志，主要是轮询超时了，整理成 JSON 如下：
\`\`\`json
{
  "run_seq": "bits-20260921-007",
  "root_cause": "Harness 工具执行卡死，触发轮询超时",
  "evidence": ["poll_elapsed=7200s, last_step=tool_call"]
  // 下面补一句建议...`,
        checks: [
          { name: '① JSON 格式合法', ok: false, msg: '夹杂了自然语言前缀、注释，且末尾被截断，JSON.parse 直接失败。' },
          { name: '② 必填字段完整', ok: false, msg: '无法解析成对象，后续字段校验直接跳过。' },
          { name: '③ 证据非空且可核验', ok: false, msg: '未通过结构化解析，无法提取证据。' },
        ],
        why: '格式错的不推。如果不做契约校验直接交给卡片模板渲染，要么程序抛异常，要么把半截乱码发到群里。',
      },
      {
        id: 'D', name: '有日志，但缺关键必填字段',
        truth: false,
        payload: `{
  "failed_case": "test_feishu_card_render",
  "root_cause": "Channel Adapter 返回字段名变更，卡片标题为空",
  "evidence": [
    "adapter_err: missing field card.header.title at hop#6"
  ]
}`,
        checks: [
          { name: '① JSON 格式合法', ok: true, msg: 'JSON 语法合法。' },
          { name: '② 必填字段完整', ok: false, msg: '缺少 run_seq（哪次运行）、category（失败分类）和 suggestion（处理建议）。' },
          { name: '③ 证据非空且可核验', ok: true, msg: '报错证据本身有效，但没绑到具体运行编号上。' },
        ],
        why: '缺必填字段的不推。连对应哪一次 run_seq 都没有，群里收到一张无头卡片，研发没法反查是哪个分支、哪一轮跑挂的。',
      },
      {
        id: 'E', name: '证据其实拉空了，却硬编根因',
        truth: false,
        payload: `{
  "run_seq": "bits-20260924-033",
  "failed_case": "test_agent_diagnose_job",
  "category": "DB_DEADLOCK",
  "hop": "第 ④ 跳（Harness 工具执行）",
  "root_cause": "下游数据库发生行锁死锁，导致工具调用返回失败",
  "evidence": [
    "日志服务返回空，未拉取到具体错误堆栈"
  ],
  "suggestion": "排查数据库慢查询并调整事务隔离级别"
}`,
        checks: [
          { name: '① JSON 格式合法', ok: true, msg: 'JSON 语法合法。' },
          { name: '② 必填字段完整', ok: true, msg: '必填键都存在。' },
          { name: '③ 证据非空且可核验', ok: false, msg: 'evidence 里只有一句「未拉取到具体错误堆栈」，不含任何可核验错误码/日志引用，却硬下了「数据库死锁」的结论。' },
        ],
        why: '证据不足就不推。归因最怕「宁可猜一个也要交差」：证据没拿全时拦下或标记未闭环交给人，比乱发错误诊断省事得多。',
      },
    ];

    let cur = 0;
    const guess = {}, shown = {};
    const leftBox = h('div', { class: 'card col' });
    const rightBox = h('div', { class: 'card col' });
    const matrixWrap = h('div', { class: 'rg-x' });
    const footVerdict = h('div', { class: 'rg-verdict' });

    function paint() {
      const sp = SAMPLES[cur];
      leftBox.textContent = '';
      leftBox.append(
        h('div', { class: 'row' }, h('h4', null, '样本 ' + sp.id + '：' + sp.name), chip('归因 Agent 原始输出 · 演示', 'gray')),
        h('pre', { class: 'codeblock rg-pre' }, sp.payload),
        h('div', { class: 'row' },
          h('span', { class: 'small' }, '换你当门卫：这份产物能推成归因卡片吗？'),
          btn('✅ 允许推送', { sm: true, class: guess[sp.id] === true ? 'on' : '', onClick: () => { guess[sp.id] = true; shown[sp.id] = 1; paint(); } }),
          btn('⛔ 拦下不推', { sm: true, class: guess[sp.id] === false ? 'on' : '', onClick: () => { guess[sp.id] = false; shown[sp.id] = 1; paint(); } })));
      if (shown[sp.id] && guess[sp.id] != null) {
        leftBox.appendChild(h('div', { class: 'small pop ' + (guess[sp.id] === sp.truth ? 'rg-good' : 'rg-bad') },
          guess[sp.id] === sp.truth
            ? '你判断对了：这份产物' + (sp.truth ? '可以推送。' : '必须拦下，不能推。')
            : '再看一眼右边的校验结果：这份产物其实' + (sp.truth ? '应该推送。' : '应该拦下，不能推。')));
      }

      rightBox.textContent = '';
      if (!shown[sp.id]) {
        rightBox.append(
          h('h4', null, '确定性契约校验器'),
          h('p', { class: 'small muted' }, '先点「允许推送」或「拦下不推」，校验器会按顺序检查三道硬规则：JSON 格式 → 必填字段 → 可核验证据。'),
          h('div', { class: 'rg-chk-idle' },
            h('div', null, '① 格式合法吗？'),
            h('div', null, '② 必填字段齐吗？'),
            h('div', null, '③ 证据非空且可核验吗？')));
      } else {
        rightBox.append(
          h('div', { class: 'row' },
            h('h4', null, '确定性契约校验结果'),
            chip(sp.truth ? '通过 · 允许推送' : '拦截 · 不推送', sp.truth ? 'good' : 'bad')),
          ...sp.checks.map((ck) => h('div', { class: 'rg-chk pop ' + (ck.ok ? 'ok' : 'no') },
            h('b', null, ck.name),
            h('span', { class: 'rg-tag ' + (ck.ok ? 'ok' : 'no') }, ck.ok ? '通过' : '不通过'),
            h('div', { class: 'rg-chk-d' }, ck.msg))),
          sp.truth
            ? h('div', { class: 'rg-card-prev pop' },
                h('div', { class: 'rg-cp-h' }, sp.cardPreview.title),
                sp.cardPreview.lines.map((ln) => h('div', { class: 'rg-cp-l' }, ln)))
            : h('div', { class: 'rg-blocked pop' }, '⛔ 已拦截：不发 IM 归因卡片，保留原始记录交人工排查'),
          h('p', { class: 'small', style: { color: 'var(--text-2)', marginTop: '4px' } }, sp.why));
      }

      matrixWrap.textContent = '';
      matrixWrap.appendChild(h('table', { class: 'tbl rg-mx' },
        h('thead', null, h('tr', null, h('th', null, ''), SAMPLES.map((x) => h('th', null, '样本 ' + x.id)))),
        h('tbody', null, [
          h('tr', null, h('td', null, '你判的'), SAMPLES.map((x) => {
            if (!shown[x.id] || guess[x.id] == null) return h('td', { class: 'muted' }, '—');
            const hit = guess[x.id] === x.truth;
            return h('td', { class: hit ? 'good' : 'bad' }, (guess[x.id] ? '推' : '拦') + (hit ? ' ✓' : ' ✗'));
          })),
          h('tr', null, h('td', null, '契约校验'), SAMPLES.map((x) => {
            if (!shown[x.id]) return h('td', { class: 'muted' }, '？');
            return h('td', { class: x.truth ? 'good' : 'bad' }, x.truth ? '允许推送' : '拦下不推');
          })),
        ])));

      const done = SAMPLES.filter((x) => shown[x.id]).length;
      if (done < SAMPLES.length) {
        footVerdict.className = 'rg-verdict';
        footVerdict.textContent = '已检验 ' + done + ' / ' + SAMPLES.length + ' 份归因产物。全部看完，这里会总结契约校验守住了哪三条底线。';
      } else {
        footVerdict.className = 'rg-verdict good';
        footVerdict.innerHTML = '<b>5 份产物里只有样本 A 能推送。</b>模型很擅长读日志找线索，但也可能漏字段、输出坏格式、或者在没拉到日志时硬猜一个原因。契约校验本身是确定性代码：<b>不问模型写得顺不顺，只验格式、必填字段和证据</b>，守住归因卡片的可信度。';
      }
    }

    const pick = seg({
      options: SAMPLES.map((x, i) => ({ value: i, label: '样本 ' + x.id })), value: 0,
      onChange: (v) => { cur = v; paint(); },
    });
    const st = stage({
      bar: [h('b', null, '归因产物'), pick, h('span', { class: 'grow' }),
        btn('全部揭晓', { sm: true, class: 'rg-all', onClick: () => { SAMPLES.forEach((x) => { shown[x.id] = 1; }); paint(); } }),
        chip('演示数据', 'gray')],
      body: h('div', { class: 'grid c2' }, leftBox, rightBox),
      foot: h('div', { class: 'col' }, matrixWrap, footVerdict),
    });
    paint();
    return st.el;
  }

  /* ============ 05 通用原则：哪些写死，哪些给模型（互动分诊台） ============ */
  function boundaryLab() {
    const TASKS = [
      {
        name: '触发 CI 流水线并绑定 run_seq',
        go: 'code', badge: '⚙️ 写死成代码', tone: 'blue',
        q: ['有唯一正确结果：是（成功触发一次并拿到编号）', '输入结构稳定：是（固定参数卡片 JSON）', '出错代价：高（漏跑或重复触发浪费资源）', '执行频次：高（每次回归都跑）'],
        why: '结果唯一、输入稳定、出错代价高又高频，完全不需要推理。交给独立 Worker 锁内去重执行，又快又稳。',
      },
      {
        name: '每 60 秒轮询状态并判超时',
        go: 'code', badge: '⚙️ 写死成代码', tone: 'blue',
        q: ['有唯一正确结果：是（运行中 / 终态 / 超 7200 秒）', '输入结构稳定：是（CI 状态接口返回码）', '出错代价：高（漏轮询或提前汇报直接失真）', '执行频次：极高（每分钟一次）'],
        why: '机械重复且必须不漏的活，代码永远比模型可靠，而且零 token 成本。',
      },
      {
        name: '读杂乱报错日志推断失败原因',
        go: 'llm', badge: '🧠 给模型 + 契约校验', tone: 'violet',
        q: ['有唯一正确结果：否（报错千奇百怪，要综合上下文判断）', '输入结构稳定：否（非结构化堆栈、日志、跳点信息）', '出错代价：中（判错会误导排查，所以要校验证据）', '执行频次：仅失败时才跑（38 / 52 次）'],
        why: '这是模型真正的强项：读懂杂乱的错误信息并归纳根因。但输出必须做成结构化产物，过确定性契约校验才推送。',
      },
      {
        name: '检查归因产物格式、必填字段与证据',
        go: 'code', badge: '⚙️ 写死成代码', tone: 'blue',
        q: ['有唯一正确结果：是（字段齐不齐、证据空不空）', '输入结构稳定：是（约定好的产物契约）', '出错代价：高（把瞎编归因推到群里会毁掉信任）', '执行频次：高（每次归因必跑）'],
        why: '不能让模型自己批自己的作业。契约校验写成硬规则代码，缺一项就拦下不推。',
      },
      {
        name: '遇到 403 / 身份不一致决定是否重试',
        go: 'code', badge: '⚙️ 写死成代码', tone: 'blue',
        q: ['有唯一正确结果：是（权限错重试也没用，应立刻转人工）', '输入结构稳定：是（HTTP 403 / 身份校验字段）', '出错代价：高（死循环重试或越权风险）', '执行频次：中（异常分支兜底）'],
        why: '高代价的异常分支必须写死状态机，不能交给模型临场发挥「要不要再试几次」。',
      },
      {
        name: '同一个参数 / 报错，模型连续栽跟头',
        go: 'sink', badge: '⬇️ 边界下沉成代码', tone: 'good',
        q: ['关键规律：确定性与模型的边界不是静止的', '如果同一个环节模型反复出错，说明它不该靠改 prompt 赌概率', '做法：把稳定部分抽成代码或工具，收窄模型自由度', '模型只留着处理真正有不确定性的部分'],
        why: '边界会随实战移动。接口回归最初也是让模型选参、轮询，踩过「漏、忘、编」的坑之后，把这三步全部下沉成了固定卡片和独立 Worker。',
      },
    ];

    let cur = 0;
    const listEl = h('div', { class: 'rg-tlist' });
    const detailEl = h('div', { class: 'card col' });

    function paint() {
      listEl.textContent = '';
      TASKS.forEach((t, i) => {
        listEl.appendChild(h('button', {
          type: 'button',
          class: 'rg-tbtn' + (i === cur ? ' on' : ''),
          onclick: () => { cur = i; paint(); },
        }, h('span', null, t.name), chip(t.badge, t.tone, true)));
      });
      const t = TASKS[cur];
      detailEl.textContent = '';
      detailEl.append(
        h('div', { class: 'row' }, h('h4', null, t.name), chip(t.badge, t.tone, true)),
        h('ul', { class: 'rg-qlist' }, t.q.map((line) => h('li', null, line))),
        h('div', { class: 'rg-verdict ' + (t.go === 'llm' ? 'warn' : 'good'), html: '<b>结论：</b>' + t.why }));
    }

    paint();
    return h('div', { class: 'grid c2 rg-top' }, listEl, detailEl);
  }

  /* ============ 06 工程拆解 Tabs：按跳定位 / Worker 细节 / A2A ============ */
  function hopLocator(el, sc) {
    const HOPS = [
      { id: 'h1', x: 76, label: '① 入口', sub: 'IM / 页面', tone: 'blue' },
      { id: 'h2', x: 222, label: '② Gateway', sub: '路由 · 鉴权', tone: 'orange' },
      { id: 'h3', x: 368, label: '③ 云沙箱', sub: '工作空间拉起', tone: 'aqua' },
      { id: 'h4', x: 514, label: '④ Harness', sub: '模型循环 · 工具', tone: 'violet' },
      { id: 'h5', x: 660, label: '⑤ 模型网关', sub: 'Provider · 路由', tone: 'yellow' },
      { id: 'h6', x: 806, label: '⑥ 渠道回传', sub: 'Adapter · 卡片', tone: 'green' },
    ];
    const SYMPTOMS = {
      start: {
        label: 'start 启动失败', note: '先查第 ②③ 跳：启动与沙箱拉起', hits: ['h2', 'h3'], path: ['e1', 'e2'], tone: 'orange',
        text: '<b>先看第 ②③ 跳（Gateway 与云沙箱拉起）。</b>比如沙箱创建失败、冷启动排队超时、能力握手超时，都是启动阶段没起来，和模型答得好不好没关系。',
      },
      timeout: {
        label: '轮询超时', note: '先查第 ④ 跳：循环与工具执行', hits: ['h4'], path: ['e1', 'e2', 'e3'], tone: 'violet',
        text: '<b>先看第 ④ 跳（Harness 循环与工具执行）。</b>回归已经启动了，但迟迟没到终态，多半卡在 Agent 多轮循环、工具调用阻塞或死循环里。',
      },
      format: {
        label: '结论格式不一致', note: '先查第 ⑥ 跳：渠道与卡片渲染', hits: ['h6'], path: ['e1', 'e2', 'e3', 'e4', 'e5'], tone: 'green',
        text: '<b>先看第 ⑥ 跳（Channel Adapter 与卡片渲染）。</b>执行本身结束了，但 IM、Web 端看到的字段或排版对不上，问题出在渠道适配和结果卡片输出层。',
      },
    };
    const d = diagram({ w: 880, h: 196, maxWidth: 880 });
    HOPS.forEach((hp) => {
      d.node(hp.id, { x: hp.x, y: 84, w: 118, h: 62, label: hp.label, sub: hp.sub, tone: hp.tone });
    });
    for (let i = 0; i < HOPS.length - 1; i++) {
      d.edge('e' + (i + 1), HOPS[i].id, HOPS[i + 1].id);
    }

    let sub = null;
    const desc = h('div', { class: 'rg-verdict' });
    async function show(key) {
      if (sub) sub.dispose();
      sub = sc.child();
      const sy = SYMPTOMS[key];
      d.reset();
      HOPS.forEach((hp) => d.badge(hp.id, ''));
      d.setAll('dim');
      d.set(sy.hits.concat(sy.path), '');
      sy.hits.forEach((id) => { d.set(id, 'hot'); d.badge(id, '查这里', sy.tone); });
      const midX = sy.hits.length === 2 ? 295 : (HOPS.find((x) => x.id === sy.hits[0]).x);
      d.note('tip', { x: Math.min(730, Math.max(150, midX)), y: 162, tone: sy.tone, text: sy.note });
      desc.className = 'rg-verdict ' + (sy.tone === 'green' ? 'good' : 'warn');
      desc.innerHTML = sy.text;
      await d.route(sub, sy.path, { tone: sy.tone, r: 5, dur: 400 });
    }
    const pick = seg({
      options: Object.keys(SYMPTOMS).map((k) => ({ value: k, label: SYMPTOMS[k].label })), value: 'start',
      onChange: show,
    });
    el.append(
      h('p', { html: '这条回归链路和平台 Agent 从页面到模型的六跳主链路直接对应。把失败按现象落到具体跳点，比笼统说一句「Agent 挂了」好查得多。点下面三种典型失败现象看该先查哪一跳：' }),
      h('div', { class: 'row', style: { marginBottom: '10px' } }, h('b', null, '常见失败现象'), pick),
      h('div', null, d.svg),
      h('div', { style: { marginTop: '10px' } }, desc));
    show('start');
  }

  /* ============ 页面 ============ */
  Viz.register({
    id: 'regress', group: 'eval', icon: '🔁',
    title: '接口回归与失败归因：把回归做成不依赖模型的确定性链路',
    short: '接口回归与失败归因',
    tags: ['核心开发', '确定性编排', 'A2A 失败归因'],
    lead: '让大模型自己去触发回归、盯进度、发报告，迟早会漏、会忘、甚至编出假结果。解法很干脆：<b>把启动、轮询、结果投递从模型手里拿走，做成确定性代码；只在跑失败之后，才让归因 Agent 出场，而且产物过契约校验才推送。</b>',
    resume: '实现 IM 固定参数卡片 → 独立 worker 触发 CI 并按分钟轮询 → 终态结果卡，启动、轮询与结果投递不再依赖模型；在线上流水线新增「失败归因回调」节点，经 A2A 交给归因 Agent，归因产物通过契约校验后再推送。9 月中旬起真实运行 52 次，38 次失败中 22 次自动产出归因卡片。',
    css: `
.m-regress {
  --rg-ink-good: color-mix(in srgb, var(--good) 68%, var(--text));
  --rg-ink-bad: color-mix(in srgb, var(--bad) 72%, var(--text));
  --rg-ink-warn: color-mix(in srgb, var(--c-orange) 68%, var(--text));
  --rg-ink-blue: color-mix(in srgb, var(--c-blue) 74%, var(--text));
}
:root[data-theme="dark"] .m-regress {
  --text-3: color-mix(in srgb, var(--text-2) 78%, var(--bg));
  --rg-ink-good: color-mix(in srgb, var(--good) 58%, var(--text));
  --rg-ink-bad: color-mix(in srgb, var(--c-red) 78%, var(--text));
  --rg-ink-warn: color-mix(in srgb, var(--warn) 78%, var(--text));
  --rg-ink-blue: color-mix(in srgb, var(--c-blue) 72%, var(--text));
}
.m-regress .dg .is-dim { opacity: 0.44; }
:root[data-theme="dark"] .m-regress .dg .is-dim { opacity: 0.6; }
:root[data-theme="dark"] .m-regress .dg .nd .sb { fill: var(--text-2); }
:root[data-theme="dark"] .m-regress .dg .eg .el { fill: var(--text); }
:root[data-theme="dark"] .m-regress .dg .eg .el-bg { fill: color-mix(in srgb, var(--surface) 88%, transparent); }
:root[data-theme="dark"] .m-regress .dg .bdg rect { fill: color-mix(in srgb, var(--tone, var(--text)) 78%, var(--bg)); }
:root[data-theme="dark"] .m-regress .seg button.on,
:root[data-theme="dark"] .m-regress .tabs-h button.on { background: var(--surface-3); color: var(--text); box-shadow: inset 0 0 0 1px var(--border-strong); }
:root[data-theme="dark"] .m-regress .quiz .qo button { background: var(--surface-2); border-color: var(--border-strong); }
:root[data-theme="dark"] .m-regress .callout .co-b b { color: var(--text); }
:root[data-theme="dark"] .m-regress .callout.tone-serious .co-ico { filter: drop-shadow(0 0 4px color-mix(in srgb, var(--text) 45%, transparent)); }
:root[data-theme="dark"] .m-regress .rg-sum { border-top-color: var(--border-strong); }
:root[data-theme="dark"] .m-regress .stage-foot .tbl td { border-bottom-color: var(--border-strong); }
.m-regress .rg-x { overflow-x: auto; }
.m-regress .rg-top { align-items: start; }
.m-regress .rg-pre { white-space: pre-wrap; overflow-wrap: break-word; font-size: 12px; }
.m-regress .tabs-b .codeblock { margin-top: 14px; }
.m-regress .rg-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-regress .rg-verdict.good { border-left-color: var(--good); }
.m-regress .rg-verdict.bad { border-left-color: var(--bad); }
.m-regress .rg-verdict.warn { border-left-color: var(--warn); }
.m-regress .rg-good { color: var(--rg-ink-good); font-weight: 600; }
.m-regress .rg-bad { color: var(--rg-ink-bad); font-weight: 600; }
.m-regress .rg-side-bad { border-top: 3px solid var(--bad); }
.m-regress .rg-side-good { border-top: 3px solid var(--good); }
.m-regress .rg-tiles { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 7px; }
@media (max-width: 520px) { .m-regress .rg-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.m-regress .rg-tile {
  appearance: none; font-family: inherit; cursor: pointer; text-align: left; min-width: 0;
  padding: 7px 8px; border-radius: 9px; border: 1px solid var(--border); background: var(--surface-2);
  display: flex; flex-direction: column; gap: 2px; color: var(--text); transition: transform 0.12s, border-color 0.15s, background 0.15s;
}
.m-regress .rg-tile:hover { border-color: var(--border-strong); }
.m-regress .rg-tile.sel { outline: 2px solid var(--accent); outline-offset: 1px; }
.m-regress .rg-tno { font-family: var(--mono); font-size: 11px; color: var(--text-3); }
.m-regress .rg-tst { font-size: 12px; font-weight: 650; line-height: 1.3; overflow-wrap: anywhere; }
.m-regress .rg-tile.st-good { background: color-mix(in srgb, var(--good) 11%, var(--surface)); border-color: color-mix(in srgb, var(--good) 45%, var(--border)); }
.m-regress .rg-tile.st-good .rg-tst { color: var(--rg-ink-good); }
.m-regress .rg-tile.st-bad { background: color-mix(in srgb, var(--bad) 12%, var(--surface)); border-color: color-mix(in srgb, var(--bad) 48%, var(--border)); }
.m-regress .rg-tile.st-bad .rg-tst { color: var(--rg-ink-bad); }
.m-regress .rg-tile.st-warn { background: color-mix(in srgb, var(--warn) 14%, var(--surface)); border-color: color-mix(in srgb, var(--warn) 50%, var(--border)); }
.m-regress .rg-tile.st-warn .rg-tst { color: var(--rg-ink-warn); }
.m-regress .rg-tile.st-blue { background: color-mix(in srgb, var(--c-blue) 12%, var(--surface)); border-color: color-mix(in srgb, var(--c-blue) 45%, var(--border)); }
.m-regress .rg-tile.st-blue .rg-tst { color: var(--rg-ink-blue); }
.m-regress .rg-sum { display: flex; gap: 14px; flex-wrap: wrap; font-size: 13px; color: var(--text-2); padding-top: 4px; border-top: 1px dashed var(--border); }
.m-regress .rg-sum b { font-family: var(--mono); font-size: 14.5px; color: var(--text); }
.m-regress .rg-sum .bad, .m-regress .rg-sum .bad b { color: var(--rg-ink-bad); }
.m-regress .rg-sum .good, .m-regress .rg-sum .good b { color: var(--rg-ink-good); }
.m-regress .rg-chk-idle { display: grid; gap: 6px; padding: 10px 12px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px dashed var(--border-strong); font-size: 13px; color: var(--text-3); }
.m-regress .rg-chk { display: grid; grid-template-columns: 1fr auto; gap: 3px 10px; align-items: center; padding: 8px 10px; border-radius: var(--radius-sm); border: 1px solid var(--border); font-size: 13.5px; }
.m-regress .rg-chk.ok { border-left: 3px solid var(--good); }
.m-regress .rg-chk.no { border-left: 3px solid var(--bad); background: color-mix(in srgb, var(--bad) 7%, var(--surface)); }
.m-regress .rg-chk-d { grid-column: 1 / -1; font-size: 12.5px; color: var(--text-2); }
.m-regress .rg-tag { font-size: 11.5px; font-weight: 650; padding: 1px 9px; border-radius: 999px; border: 1px solid var(--border-strong); white-space: nowrap; }
.m-regress .rg-tag.ok { color: var(--rg-ink-good); border-color: color-mix(in srgb, var(--rg-ink-good) 75%, transparent); }
.m-regress .rg-tag.no { color: var(--rg-ink-bad); border-color: color-mix(in srgb, var(--rg-ink-bad) 75%, transparent); }
.m-regress .rg-card-prev { padding: 10px 12px; border-radius: var(--radius-sm); background: color-mix(in srgb, var(--good) 9%, var(--surface)); border: 1px solid color-mix(in srgb, var(--good) 40%, var(--border)); font-size: 12.5px; }
.m-regress .rg-cp-h { font-weight: 700; color: var(--text); margin-bottom: 4px; }
.m-regress .rg-cp-l { color: var(--text-2); line-height: 1.55; overflow-wrap: anywhere; }
.m-regress .rg-blocked { padding: 9px 12px; border-radius: var(--radius-sm); background: color-mix(in srgb, var(--bad) 10%, var(--surface)); border: 1px solid color-mix(in srgb, var(--bad) 45%, var(--border)); color: var(--rg-ink-bad); font-size: 13px; font-weight: 650; }
.m-regress .rg-mx th, .m-regress .rg-mx td { text-align: center; padding: 5px 8px; white-space: nowrap; }
.m-regress .rg-mx td:first-child { text-align: left; color: var(--text-2); }
.m-regress .rg-mx td.good { color: var(--rg-ink-good); font-weight: 650; }
.m-regress .rg-mx td.bad { color: var(--rg-ink-bad); font-weight: 650; }
.m-regress .rg-tlist { display: flex; flex-direction: column; gap: 8px; }
.m-regress .rg-tbtn {
  appearance: none; font-family: inherit; cursor: pointer; text-align: left; width: 100%;
  padding: 10px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface);
  color: var(--text); font-size: 13.5px; font-weight: 600; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
  transition: border-color 0.15s, background 0.15s;
}
.m-regress .rg-tbtn:hover { border-color: var(--border-strong); background: var(--surface-2); }
.m-regress .rg-tbtn.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 9%, var(--surface)); }
.m-regress .rg-qlist { margin: 2px 0; padding-left: 1.25em; font-size: 13.5px; color: var(--text-2); }
.m-regress .rg-qlist li { margin: 4px 0; }
.m-regress .ba .card h4 { flex-wrap: wrap; }
@media (max-width: 720px) {
  .m-regress .bar-row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .m-regress .bar-row .bl { text-align: left; }
  .m-regress .bar-row .bt { flex-wrap: wrap; height: auto; min-height: 22px; }
  .m-regress .bar-row .bf { max-width: calc(100% - 70px); }
  .m-regress .bar-row .bn { white-space: normal; flex-basis: 100%; }
}
@media (max-width: 520px) {
  .m-regress .pager { grid-template-columns: minmax(0, 1fr); }
  .m-regress .seg button { padding: 5px 9px; font-size: 12.5px; }
}
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：医院抽血化验 + 专科医生看异常单', '以前你让一位医生顺手帮你填化验单、去窗口排队、每隔几分钟跑去化验室问「结果出来没」、拿了单子再发消息给你。医生很聪明，但一忙起来会忘问、会填错项，甚至没等到结果就先凭印象回你「看着没事」。<br>靠谱的做法是拆开：<b>挂号单写死检查项</b>，<b>自动追踪系统</b>盯到化验出结果并把化验单推送到手机；只有单子标红异常时，才把异常单转给<b>专科医生</b>写诊断，而且诊断书必须经过<b>病历质控台</b>检查「写清异常项、附化验依据」才发给患者。<br>这里：挂号单 = IM 固定参数卡片，自动追踪系统 = 独立 Worker（触发 CI + 按分钟轮询 + 投递结果卡），异常转诊 = 失败归因回调 + A2A，专科医生 = 归因 Agent，病历质控台 = 契约校验。'),
          metrics([
            { v: '52', u: '次', l: '线上真实回归运行', n: '9 月中旬起真实运行，由固定卡片 + Worker 驱动', tone: 'blue' },
            { v: '38', u: '次', l: '其中运行失败', n: '失败后触发流水线「失败归因回调」', tone: 'orange' },
            { v: '22 / 38', u: '次', l: '自动产出归因卡片', n: '归因产物通过契约校验后推送；另外 16 次未自动产出', tone: 'good' },
            { v: '0', u: '次', l: '触发 / 轮询 / 投递经过模型', n: '只有失败后的归因环节用模型，其余全是确定性代码', tone: 'aqua' },
          ])),

        section('核心动画：确定性主干 + 失败归因支路', { hint: '点「下一步」或直接点步骤，走完 7 步' },
          h('p', { html: '<b>接口回归</b>是发版前反复跑一遍核心接口用例，确认新改动没把旧功能改坏；<b>CI</b> 是公司内部跑自动化流水线的平台。看清下面上下两层的分工：上面一整条主干完全不经模型，下面支路只在失败时才把模型请出来。' }),
          mainPipeline(scope)),

        section('动手试试：模型自己跑 vs Worker 跑，连跑 10 次差多少', { hint: '点击运行，再点任意格子看回放' },
          h('p', { html: '原来平台 Agent 的接口回归靠模型选参、靠对话轮询：让模型去调接口、自己隔一会儿问进度、再总结发结果。单次看起来能跑通，可一到高频回归，模型概率推理的毛病全会冒出来。两边同时跑 10 次试试看：' }),
          modeSim(scope)),

        section('动手试试：当一次「契约校验」门卫', { hint: '5 份归因产物，先判能不能推，再看校验结果' },
          h('p', { html: '失败归因是整条链路里唯一交给模型的环节。模型读日志很在行，但它也会犯老毛病：漏字段、输出半截坏格式、或者没拉到日志却硬编一个结论。所以在发 IM 卡片前，必须加一道确定性的<b>契约校验</b>（按事先约定的数据结构硬检查）。下面 5 份产物，你来判断哪份能推：' }),
          contractLab()),

        section('一条通用原则：哪些该写死，哪些该交给模型', { hint: '点任意环节，看四个问题怎么判' },
          h('p', { html: '大模型是概率推理，不是强约束。做 Agent 工程时最怕走两个极端：要么什么都交给模型赌运气，要么什么都不敢用模型。实际切边界时，对着每个环节问四个问题：' }),
          cards([
            { icon: '🎯', title: '① 有没有唯一正确结果？', html: '结果唯一确定的（触发流水线、判超时、查字段），写死成代码。', tone: 'blue' },
            { icon: '📦', title: '② 输入结构稳不稳定？', html: '表单、接口状态码这类结构化输入交给代码；杂乱报错日志交给模型。', tone: 'aqua' },
            { icon: '⚠️', title: '③ 错了代价有多大？', html: '漏报、重复触发、乱推假诊断代价高，决定权必须留在确定性规则里。', tone: 'orange' },
            { icon: '⏱️', title: '④ 跑得有多频繁？', html: '每分钟轮询、每次发版必跑的高频活，代码又稳又零 token 成本。', tone: 'violet' },
          ], 4),
          h('p', { style: { margin: '14px 0 10px' }, html: '偏向「结果唯一、输入稳定、出错代价高、高频执行」的写成代码；需要理解非结构化信息、做开放推理的才交给模型，但<b>模型的输出必须先过确定性校验才能进下一步</b>。点下面六个真实环节试试怎么分：' }),
          boundaryLab(),
          callout('info', '业界也是同一个思路', 'Anthropic 在《Building effective agents》里给的核心建议就是：能用预定义代码路径解决的，就不上自主 Agent，优先用最简单的确定性方案；模型只留在真正需要理解与推断的那一环。而且边界不是一成不变的：同一个地方模型反复出错，就下沉成代码或工具，不靠改 prompt 赌概率。')),

        section('把工程细节拆开看', { hint: '点标签切换：按跳定位 · Worker 机制 · A2A 协作' },
          tabs(scope, [
            { label: '🧭 失败怎么按跳定位', render: hopLocator },
            {
              label: '⚙️ 独立 Worker 怎么做到不重不漏', render(el) {
                el.append(
                  h('p', { html: '「独立 Worker」就是跑在后台、不依赖大模型对话窗口的常驻程序。把回归做成确定性链路，靠的是它在代码里写死的五条硬机制：' }),
                  scrollX(table(['机制', '具体怎么做', '防住什么问题'], [
                    ['固定参数卡片', 'IM 侧用固定表单收集环境、分支、用例集', '告别对话里让模型猜参；IM 与 Web 端入口口径统一'],
                    ['锁内重查契约', '拿锁后再查一次任务状态，只触发一次 CI 并绑定 <code>run_seq</code>', '防止用户连点或回调重放触发多次重复流水线'],
                    ['每 60 秒轮询', '按固定节奏查 CI 状态，不靠人催、不靠模型记得', '彻底消灭「触发完就忘问结果」的半截任务'],
                    ['7200 秒窗口', '最长等待 2 小时，超时按统一规则落终态并回报', '避免流水线卡死时任务永远悬在半空'],
                    ['403 / 身份异常直转人工', '遇到权限拒绝或身份不一致，直接转人工，绝不自动重试', '防止明知无权限还死循环重试，把问题越拖越晚'],
                  ])),
                  callout('idea', '调度态和业务结论分开', '「流水线跑完了（终态）」不等于「用例全通过」。Worker 只保证如实把终态取回来并投递结果卡；至于失败后为什么挂，交给下游的失败归因回调。'));
              },
            },
            {
              label: '🤝 什么是 A2A，为什么回调走它', render(el) {
                el.append(
                  h('p', { html: '<b>A2A（Agent-to-Agent）</b>可以理解成「不同系统或不同 Agent 之间交接工作的标准快递单」：谁发起、要处理什么任务、附带哪些上下文、产物按什么格式交回，都按协议约定好。' }),
                  cards([
                    { icon: '🔌', title: '流水线和归因解耦', html: 'CI 流水线只负责跑用例和在失败时发一次回调，不用把大模型调用和 Prompt 塞进 CI 脚本里。', tone: 'blue' },
                    { icon: '📦', title: '上下文一次带齐', html: '回调把运行编号、失败用例、日志入口按结构打包送给归因 Agent，不用人手动复制粘贴日志去问聊天框。', tone: 'violet' },
                    { icon: '🛡️', title: '归因产物可校验', html: '归因 Agent 交回结构化产物，先走契约校验再发卡片；就算以后换了更强的归因 Agent，只要守同一份契约，上游一行都不用改。', tone: 'aqua' },
                  ]),
                  code({ html: '<span class="c">// 失败归因回调 → A2A 交接示意（演示数据）</span>\n{\n  <span class="k">"event"</span>: <span class="s">"regression.failed"</span>,\n  <span class="k">"run_seq"</span>: <span class="s">"bits-20260918-041"</span>,\n  <span class="k">"source"</span>: <span class="s">"bits_pipeline"</span>,\n  <span class="k">"target_agent"</span>: <span class="s">"attribution-agent"</span>,\n  <span class="k">"contract_schema"</span>: <span class="s">"attribution_card_v1"</span>  <span class="c">// 返回必须过契约校验</span>\n}' }));
              },
            },
          ])),

        section('改之前 vs 改之后：真实效果带数看',
          beforeAfter({
            beforeTag: '改之前 · 模型驱动', afterTag: '改之后 · 确定性主干 + A2A 归因',
            before: {
              title: '不稳定、口径乱、失败靠人翻',
              html: '<ul><li>模型自己选参、自己对话轮询，会漏步骤、忘轮询、甚至编造结果</li><li>IM 与 Web 端两个入口的结论格式、超时判定与去重规则不一致</li><li>同一个用例每次跑出来可能不一样</li><li>回归挂了只能人肉翻日志排查，耗时费力</li></ul>',
            },
            after: {
              title: '主干确定、口径统一、失败自动归因',
              html: '<ul><li>IM 固定参数卡片 + 独立 Worker 触发 CI、每 60 秒轮询、投递终态结果卡，<b>三步 0 模型参与</b></li><li>结论格式、超时窗口（7200 秒）与锁内去重回到统一口径</li><li>失败走「失败归因回调 → A2A → 归因 Agent → 契约校验 → 归因卡片」</li><li><b>9 月中旬起真实运行 52 次，38 次失败中 22 次自动产出归因卡片</b></li></ul>',
            },
          }),
          h('div', { class: 'card', style: { marginTop: '14px' } },
            h('h4', { style: { marginBottom: '10px' } }, '9 月中旬起真实运行拆解（真实口径）'),
            bars(scope, {
              max: 58, items: [
                { label: '真实运行总次数', value: 52, display: '52 次', note: '固定卡片 + Worker', tone: 'blue' },
                { label: '其中运行失败', value: 38, display: '38 次', note: '触发流水线失败归因回调', tone: 'orange' },
                { label: '自动产出归因卡片', value: 22, display: '22 次', note: '占失败运行的 57.9%（过契约校验后推送）', tone: 'good' },
                { label: '未自动产出归因卡片', value: 16, display: '16 次', note: '另外 16 次未自动产出', tone: 'gray' },
              ],
            }),
            h('p', { class: 'small muted', style: { marginTop: '10px' } }, '口径说明：9 月中旬起真实运行 52 次，其中 38 次失败，22 次自动产出归因卡片，另外 16 次未自动产出。现有记录未细分那 16 次各自的原因，这里如实列出，不替数据编理由。'))),

        section('考考你',
          quiz({ q: '把接口回归改造成确定性链路后，整条链路里哪一环还在用大模型？', opts: [
            { t: '从选参触发、按分钟轮询到推结果卡，全程都在用大模型', why: '正好相反。这三步全部从模型手里拿走了，交给固定参数卡片和独立 Worker，避免漏、忘、编结果。' },
            { t: '只有回归失败后，经 A2A 交给归因 Agent 做失败归因这一环用模型', ok: true, why: '启动、轮询、终态投递三步 0 模型参与；只有面对非结构化失败日志需要推理根因时，才请模型出场，而且产出还要过契约校验。' },
            { t: '全程彻底不用大模型，失败归因也全用正则写死', why: '失败日志千变万化，正则兜不住复杂根因推断。该写死的写死，该给模型判断的才给模型。' },
          ] }),
          quiz({ q: '归因 Agent 给出一份 JSON 格式正确、根因写得很流畅的产物，但 evidence（证据）字段是空的。系统该怎么处理？', opts: [
            { t: '直接推成 IM 归因卡片，先给研发参考一下', why: '没证据的结论很容易误导排查。一旦推错几次，团队就会彻底不再看归因卡片。' },
            { t: '契约校验拦下，不推送成归因卡片', ok: true, why: '契约校验是硬门槛：格式、必填字段、可核验证据缺一不可，不合格的不推。' },
            { t: '让模型自己重新润色一遍文字再推', why: '缺的是可核验的日志/跳点证据，润色文字只会让瞎猜听起来更像真的，问题更严重。' },
          ] }),
          quiz({ q: '独立 Worker 在轮询 CI 流水线时，接口返回 403 权限拒绝或身份不一致，应该怎么做？', opts: [
            { t: '每隔 60 秒继续重试，直到满 7200 秒窗口', why: '权限或身份错误不会靠空等自动恢复，死循环重试只会白占 2 小时窗口并掩盖真问题。' },
            { t: '直接转人工处理，不盲目重试', ok: true, why: '高代价且确定重试无效的异常分支，在 Worker 里写死直接转人工，快速暴露问题。' },
            { t: '交给大模型自己想办法绕过 403', why: '鉴权异常属于确定性安全边界，绝不能交给模型自由发挥。' },
          ] })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「平台 Agent 的接口回归和失败归因是我核心开发的，9 月中旬起真实跑了 <b>52 次</b>，<b>38 次失败里 22 次自动产出归因卡片</b>。核心是把<b>触发、按分钟轮询、结果投递</b>全从模型手里拿走，做成 IM 固定卡片加独立 Worker 的确定性链路；只有失败后才走回调经 <b>A2A</b> 交给归因 Agent，而且产物过<b>契约校验</b>才推送。」'),
          callout('pit', '别踩的三个坑', '<b>① 把它和端到端效果评测混着讲。</b>这是确定性接口回归与失败归因流水线，不是评测底座（43 例准出 Case / 611+ 团队口径评测集），也不是 Skill 发布门禁，面试时边界要分清。<br><b>② 替另外 16 次编原因。</b>只如实说「38 次失败中 22 次自动产出归因卡片，另外 16 次未自动产出」，没统计过细项就承认没统计，再讲契约校验会拦哪些典型不合格产物。<br><b>③ 只讲流程不讲设计原则。</b>顺手点出「四个判断问题（结果是否唯一、输入是否稳定、出错代价、频次）+ 该写死的写死、该给模型的给模型」，立刻把工程深度拉出来。')));
    },
  });
})();
