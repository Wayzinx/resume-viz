/* Agent 评测底座 —— 怎么知道一个 Agent 变好了还是变差了 */
(function () {
  'use strict';
  const { h, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, legend, table, stage, bars, diagram, player } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }
  const scrollX = (el) => h('div', { class: 'eb-x' }, el);
  const pre = (txt) => h('pre', { class: 'codeblock eb-pre' }, txt);
  const team = () => chip('团队口径 · 本人参与评测数据治理与评分落地', 'gray');

  /* ============ 02 被评测的是谁：一条消息的全链路 ============ */
  function chainDemo(scope) {
    const INFO = {
      in: { t: '① 入口', tag: '带测试标记', tone: 'good',
        duty: '独立页面、IDE 和运维中心里的内嵌窗口、IM、OpenAPI，都能找到这个 Agent。不同入口进来的话先被整理成同一种消息格式，后面的环节不用关心它从哪来。',
        ev: '评测题带着<b>测试标记</b>和场景 ID 进来，走 QA 专属场景，不混进真实用户的流量。' },
      gw: { t: '② Gateway（控制面）', tag: '独立会话', tone: 'good',
        duty: '相当于前台：这条消息属于哪个会话、该交给哪个沙箱、沙箱没有就新建、用完到期回收，都归它管。Agent 能用哪些 Skill 和工具，也在这里登记。',
        ev: '<b>每道题开一个独立会话</b>，测试账号和真实租户隔离。上一道题留下的上下文，影响不到下一道。' },
      rt: { t: '③ Runtime / 沙箱', tag: '同线上', tone: 'good',
        duty: '每个用户有一个自己的云沙箱，里面有文件系统和命令行。Agent 就「住」在这里干活，写的文件、跑的命令都在沙箱里。',
        ev: '和线上是<b>同一套</b>。评测要测的是用户真正会用到的那个 Agent，不是一个简化版。' },
      llm: { t: '④ Agent 循环 · 调模型', tag: '同线上', tone: 'good',
        duty: '把上下文拼好交给模型，模型决定下一步：直接回答，还是先调一个工具。调了工具就把结果接回来，再问模型。这样一圈一圈转，直到模型说「做完了」。',
        ev: 'prompt、Skill、模型都<b>和线上一致</b>，每次都是真实推理，不走缓存。这一圈的表现，就是评测的主体。' },
      tool: { t: '④ Agent 循环 · 执行工具', tag: '走快照', tone: 'orange',
        duty: '查表、建任务、看日志这些平台能力，被包成命令行工具（CLI）和 Skill。Agent 靠调它们来真正动手做事。',
        ev: '整条链路上<b>唯一被替换的地方</b>：外部工具不打真实下游，返回提前录好的快照。没命中快照就直接判调用失败并上报，不偷偷回源。' },
      back: { t: '⑤ 事件流回页面', tag: '评分原料', tone: 'blue',
        duty: '思考、工具调用、产物都变成一条条结构化事件，按顺序流回页面。所以你能看到打字机效果和「正在调用工具」。',
        ev: '这些事件就是<b>评分的原料</b>：最终回答，加上完整的执行轨迹（调了哪些工具、传了什么参数、拿到什么结果）。' },
    };
    const d = diagram({ w: 960, h: 294 });
    let mode = 'live', cur = 'llm', run = null;
    const panel = h('div', { class: 'eb-info' });
    const pick = (id) => { cur = id; paint(); };
    d.group('loop', { x: 506, y: 24, w: 444, h: 162, label: 'Agent 循环：转到模型说「做完了」为止', tone: 'violet' });
    d.node('in', { x: 76, y: 112, w: 132, h: 72, label: '入口', sub: '页面 · IDE 内嵌\nIM · OpenAPI', icon: '🖥️', tone: 'blue', onClick: pick });
    d.node('gw', { x: 242, y: 112, w: 126, h: 72, label: 'Gateway', sub: '路由 · 会话\n管沙箱的生死', icon: '🚦', tone: 'orange', onClick: pick });
    d.node('rt', { x: 406, y: 112, w: 126, h: 72, label: 'Runtime', sub: '云沙箱\n一用户一沙箱', icon: '📦', tone: 'aqua', onClick: pick });
    d.node('llm', { x: 586, y: 112, w: 124, h: 64, label: '调模型', sub: '想下一步', icon: '🧠', tone: 'violet', onClick: pick });
    d.node('tool', { x: 842, y: 112, w: 124, h: 64, label: '执行工具', sub: 'CLI · Skill', icon: '🔧', tone: 'yellow', onClick: pick });
    d.node('back', { x: 406, y: 242, w: 190, h: 52, label: '事件流回页面', sub: 'SSE · 卡片 · 增量渲染', icon: '📡', tone: 'blue', onClick: pick });
    d.edge('e1', 'in', 'gw');
    d.edge('e2', 'gw', 'rt');
    d.edge('e3', 'rt', 'llm');
    d.edge('e4', 'llm', 'tool', { fromOff: -12, toOff: -12, label: '要调工具', labelDy: -14 });
    d.edge('e5', 'tool', 'llm', { fromOff: 14, toOff: 14, label: '结果回挂', labelDy: 15 });
    d.edge('e6', 'llm', 'back', { from: 'b', to: 'r' });
    d.edge('e7', 'back', 'in', { from: 'l', to: 'b' });
    d.note('nloop', { x: 750, y: 242, text: '一轮对话里，这个圈可能转几十次', tone: 'violet', temp: false });

    function paint() {
      Object.keys(INFO).forEach((id) => {
        d.set(id, id === cur ? 'active' : '');
        d.badge(id, mode === 'eval' ? INFO[id].tag : '', INFO[id].tone);
      });
      const it = INFO[cur];
      panel.textContent = '';
      panel.append(
        h('div', { class: 'eb-info-t' }, it.t),
        h('div', { class: 'grid c2' },
          h('div', null, h('div', { class: 'eb-k' }, '平时负责什么'), h('div', { html: it.duty })),
          h('div', { class: 'eb-ev' + (mode === 'eval' ? ' on' : '') }, h('div', { class: 'eb-k' }, '评测时怎么对待它'), h('div', { html: it.ev }))));
    }
    async function send() {
      if (run) run.dispose();
      const sc = run = scope.child();
      d.clearTokens();
      const ev = mode === 'eval';
      await d.route(sc, ['e1', 'e2', 'e3'], { tone: 'blue', label: ev ? '评测题' : '新消息', dur: 520 });
      for (let i = 1; i <= 3; i++) {
        d.badge('llm', '第 ' + i + ' 次', 'violet');
        d.route(sc, ['e6', 'e7'], { tone: 'aqua', r: 5, dur: 520 });
        await d.send(sc, 'e4', { tone: 'violet', label: '调工具', dur: 520 });
        await d.send(sc, 'e5', { tone: ev ? 'orange' : 'yellow', label: ev ? '快照值' : '真实值', dur: 520 });
      }
      d.badge('llm', '做完了', 'good');
      await d.route(sc, ['e6', 'e7'], { tone: 'aqua', label: '最终回答', dur: 640 });
      paint();
    }
    const modeSeg = seg({
      options: [{ value: 'live', label: '线上真实对话' }, { value: 'eval', label: '评测的时候' }], value: 'live',
      onChange: (v) => { mode = v; if (run) { run.dispose(); run = null; } d.clearTokens(); paint(); },
    });
    const st = stage({
      bar: [modeSeg, h('span', { class: 'small muted' }, '点图上的节点看它是干什么的'), h('span', { class: 'grow' }), btn('▶ 发一条消息', { kind: 'primary', sm: true, onClick: send })],
      body: d.svg, foot: panel,
    });
    paint();
    return st.el;
  }

  /* ============ 04 核心动画：评测流水线 ============ */
  function pipeline(scope) {
    const d = diagram({ w: 960, h: 460 });
    d.group('gG', { x: 544, y: 58, w: 246, h: 222, label: '评分：先硬后软', tone: 'violet' });
    d.node('case', { x: 85, y: 170, w: 134, h: 70, label: '一道题', sub: '输入 · 初始环境\n成功标准', icon: '📋', tone: 'blue' });
    d.node('agent', { x: 270, y: 170, w: 150, h: 70, label: '被测 Agent', sub: '独立会话\n真实推理', icon: '🤖', tone: 'blue' });
    d.node('snap', { x: 270, y: 332, w: 150, h: 60, shape: 'db', label: '快照服务', sub: '录好的工具返回', tone: 'orange' });
    d.node('parse', { x: 446, y: 170, w: 122, h: 70, label: '解析', sub: 'DQA 解析\n拆成零件', tone: 'aqua' });
    d.node('rule', { x: 650, y: 114, w: 174, h: 44, label: '脚本硬规则', sub: '路由 · 工具调用 · 格式', tone: 'green' });
    d.node('ast', { x: 650, y: 170, w: 174, h: 44, label: 'AST 语义比对', sub: 'SQL · 代码', tone: 'green' });
    d.node('judge', { x: 650, y: 226, w: 174, h: 44, label: '模型裁判', sub: '只评开放语义', tone: 'violet' });
    d.node('gt', { x: 667, y: 346, w: 170, h: 56, shape: 'doc', label: '标准答案 GT', sub: '只在评分阶段接入', tone: 'yellow' });
    d.node('human', { x: 882, y: 170, w: 126, h: 70, label: '人工复核', sub: '抽样 · 校准', icon: '🧑', tone: 'magenta' });
    d.node('report', { x: 882, y: 346, w: 126, h: 60, label: '聚合报告', sub: '通过率 · 准出', tone: 'gray' });
    d.edge('eIn', 'case', 'agent');
    d.edge('eTool', 'agent', 'snap', { both: true, label: '调工具' });
    d.edge('eOut', 'agent', 'parse');
    d.edge('eR', 'parse', 'rule', { fromOff: -16 });
    d.edge('eA', 'parse', 'ast');
    d.edge('eJ', 'parse', 'judge', { fromOff: 16 });
    d.edge('eGt', 'gt', 'gG', { from: 't', to: 'b' });
    d.edge('eH', 'gG', 'human', { from: 'r', to: 'l' });
    d.edge('eRep', 'human', 'report');
    const NODES = ['case', 'agent', 'snap', 'parse', 'rule', 'ast', 'judge', 'gt', 'human', 'report'];

    /** 只点亮 on 里的元素，其余压暗 */
    function base(on) {
      d.reset();
      NODES.forEach((id) => d.badge(id, ''));
      d.setAll('dim');
      d.set(on, '');
    }
    const st = stage({
      bar: [h('b', null, '一道题的一生'), h('span', { class: 'grow' }),
        legend([{ tone: 'blue', label: '被测 Agent 的产出', shape: 'dot' }, { tone: 'orange', label: '录好的快照', shape: 'dot' }, { tone: 'yellow', label: '标准答案', shape: 'dot' }])],
      body: d.svg,
    });
    player(scope, {
      stage: st, autoMs: 6500,
      steps: [
        {
          short: '一道题', title: '输入：一道题是一个「任务包」',
          desc: '评测集里的每道题都写死三样东西：<b>输入</b>（用户会怎么问）、<b>初始环境</b>（有哪些表、哪些数据）、<b>成功标准</b>（怎样才算做对）。标准答案（简称 GT）先锁在一边，<b>不给被测的 Agent 看</b>，评分时才拿出来。这套底座一共沉淀了 <b>43 例</b>这样的自动化准出 Case。',
          enter() {
            base(['case', 'gt']);
            d.set('case', 'hot');
            d.badge('case', '43 例', 'blue');
            d.note('a', { x: 20, y: 78, anchor: 'start', tone: 'blue', text: '一道题 = 一个任务包\n输入：用户会怎么问\n初始环境：有哪些表和数据\n成功标准：怎样才算做对' });
            d.note('b', { x: 462, y: 346, tone: 'yellow', text: '标准答案先锁起来\n不给被测 Agent 看' });
          },
        },
        {
          short: '真跑一遍', title: '模型：被测 Agent 在独立会话里真实推理',
          desc: '每道题开一个<b>独立会话</b>。Agent 的 prompt、Skill、模型都和线上一致，推理是真的，不走缓存。只有一处被替换：它调用的<b>外部工具</b>不打真实下游，返回的是提前录好的<b>快照</b>。这样同一道题今天跑和明天跑，拿到的数据一模一样，分数变了就只能是 Agent 自己变了。',
          async enter(ctx) {
            base(['case', 'agent', 'snap', 'eIn', 'eTool']);
            d.note('a', { x: 270, y: 92, tone: 'blue', text: 'prompt、Skill、模型\n都和线上一致' });
            d.note('b', { x: 462, y: 346, tone: 'orange', text: '外部工具 → 录好的快照\n没命中：判调用失败并上报\n不偷偷回源' });
            await d.send(ctx.scope, 'eIn', { tone: 'blue', label: '题目', r: 13, dur: 700 });
            d.set('agent', 'hot');
            d.badge('agent', '真实推理', 'blue');
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'eTool', { tone: 'blue', label: '调 CLI', dur: 560 });
              d.set('snap', 'active');
              await d.send(ctx.scope, 'eTool', { tone: 'orange', label: '快照值', reverse: true, dur: 560 });
              d.set('snap', '');
            }, 500);
          },
        },
        {
          short: '解析', title: '解析：把一大段回答拆成能打分的零件',
          desc: 'Agent 交回来的是一大段东西：解释的话、SQL、代码、调过哪些工具，全混在一起，没法直接打分。解析这一步（简历里写的 <b>DQA 解析</b>，基于内部解析工具）把它拆开：<b>结论文本</b>、<b>SQL / 代码</b>、<b>工具调用轨迹</b>各归各，后面交给不同的评分器。',
          async enter(ctx) {
            base(['agent', 'parse', 'eOut']);
            d.note('a', { x: 256, y: 82, tone: 'gray', text: 'Agent 交回来的是一大段\n解释、SQL、调用记录混在一起' });
            await d.send(ctx.scope, 'eOut', { tone: 'blue', label: '一大段', dur: 800 });
            d.set('parse', 'hot');
            const parts = ['① 结论文本', '② SQL / 代码', '③ 工具调用轨迹'];
            for (let i = 1; i <= 3; i++) {
              const lines = ['拆成三样'].concat(parts.slice(0, i));
              d.note('p', { x: 446, y: 34 + (lines.length * 17 + 10) / 2, tone: 'aqua', text: lines.join('\n') });
              await ctx.sleep(520);
            }
            d.set('parse', 'good');
            d.badge('parse', '已拆解', 'good');
          },
        },
        {
          short: '先硬', title: '评分 ①：能用代码判的，先用代码判',
          desc: '调用轨迹交给<b>脚本硬规则</b>：路由对不对、该调的工具调没调、格式合不合法。SQL 和代码交给 <b>AST 语义比对</b>：不比字符串，而是把 Agent 写的和标准答案都解析成<b>语法树</b>再比，写法不同但意思相同也算对；能执行的，再比一次执行结果。下一节可以亲手试。',
          async enter(ctx) {
            base(['parse', 'gG', 'rule', 'ast', 'gt', 'eR', 'eA', 'eGt']);
            d.set('parse', 'good');
            d.note('a', { x: 665, y: 30, tone: 'green', text: '能用代码判的，先用代码判' });
            d.note('b', { x: 462, y: 346, tone: 'green', text: 'SQL 不比字符串\n两边都解析成语法树再比\n写法不同、意思相同也算对' });
            d.send(ctx.scope, 'eR', { tone: 'blue', label: '轨迹', r: 13, dur: 700 });
            await d.send(ctx.scope, 'eA', { tone: 'blue', label: 'SQL', dur: 700 });
            d.set(['rule', 'ast'], 'hot');
            await d.send(ctx.scope, 'eGt', { tone: 'yellow', label: 'GT', r: 11, dur: 520 });
            await ctx.sleep(500);
            d.set('rule', 'good'); d.badge('rule', '通过', 'good');
            await ctx.sleep(450);
            d.set('ast', 'good'); d.badge('ast', '语义等价', 'good');
          },
        },
        {
          short: '后软', title: '评分 ②：说不清对错的，才交给模型裁判',
          desc: '「根因分析得对不对」「建议有没有用」这类开放问题，脚本判不了，才交给另一个模型当裁判（业界叫 <b>LLM-as-Judge</b>）。裁判对着标准答案，按一份<b>冻结的评分细则</b>（rubric）分项打分。硬规则没过的题直接出结果，不再送裁判，省时间也省钱。',
          async enter(ctx) {
            base(['parse', 'gG', 'rule', 'ast', 'judge', 'gt', 'eJ', 'eGt']);
            d.set(['parse', 'rule', 'ast'], 'good');
            d.badge('rule', '通过', 'good'); d.badge('ast', '语义等价', 'good');
            d.note('a', { x: 665, y: 30, tone: 'violet', text: '开放语义，才交给模型裁判' });
            d.note('b', { x: 462, y: 346, tone: 'violet', text: '裁判手里有两样东西\n标准答案 + 冻结的评分细则\n按细则分项打分' });
            await d.send(ctx.scope, 'eJ', { tone: 'blue', label: '结论', r: 13, dur: 700 });
            d.set('judge', 'hot');
            await d.send(ctx.scope, 'eGt', { tone: 'yellow', label: 'GT', r: 11, dur: 520 });
            await ctx.sleep(900);
            d.set('judge', 'active'); d.badge('judge', '已打分', 'violet');
            d.note('c', { x: 760, y: 425, tone: 'gray', text: '硬规则没过的题，不再送裁判' });
          },
        },
        {
          short: '人工复核', title: '人工复核：抽样看一遍，顺便校准裁判',
          desc: '模型裁判自己也会看走眼。所以人工抽样复核，把机器打的分和人打的分放在一起比。开发场景的标准是<b>机评和人评相差不超过 5 个百分点</b>（团队口径）；分歧大的题拿回去改评分细则和裁判的 prompt。',
          enter(ctx) {
            base(['gG', 'rule', 'ast', 'judge', 'human', 'eH']);
            d.set(['rule', 'ast', 'judge'], 'good');
            d.set('gG', 'active');
            d.set('human', 'hot');
            d.note('a', { x: 948, y: 26, anchor: 'end', tone: 'magenta', text: '机评 vs 人评\n开发场景标准：相差 ≤ 5pp' });
            d.note('b', { x: 700, y: 425, tone: 'magenta', text: '分歧大的题 → 回去改评分细则和裁判 prompt' });
            loop(ctx.scope, async () => { await d.send(ctx.scope, 'eH', { tone: 'magenta', label: '抽', r: 10, dur: 620 }); }, 700);
          },
        },
        {
          short: '聚合', title: '聚合：跑挂的题也留在分母里',
          desc: '最后汇总成通过率，作为发版前的准出依据。有一条纪律：<b>超时、报错这类技术失败，带着空结果走完全程，照样算进分母</b>。否则把跑挂的题悄悄摘掉，通过率就虚高了。',
          dur: 8000,
          async enter(ctx) {
            base(['human', 'report', 'eRep']);
            d.set('human', 'good');
            d.note('a', { x: 600, y: 425, tone: 'gray', text: '演示数据：30 题 = 24 过 + 4 不过 + 2 技术失败\n通过率按 24 / 30 算，不能按 24 / 28 算' });
            const seq = [['通过', 'good', 24], ['没过', 'bad', 4], ['技术失败', 'gray', 2]];
            let total = 0;
            for (const [lab, tone, n] of seq) {
              await d.send(ctx.scope, 'eRep', { tone, label: lab + ' ' + n, dur: 760 });
              total += n;
              d.badge('report', '已收 ' + total, 'gray');
            }
            d.set('report', 'active');
            d.badge('report', '24 / 30', 'good');
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 05 动手试试：SQL 语义评分 ============ */
  function sqlLab() {
    const D0 = '2026-06-01';
    const STD = "SELECT user_id, COALESCE(SUM(amount), 0) AS total\nFROM orders\nWHERE dt = '2026-06-01' AND status = 'paid'\nGROUP BY user_id";
    const stdPred = (r) => r.dt === D0 && r.st === 'paid';
    const DS1 = [['u1', 30, D0, 'paid'], ['u1', 20, D0, 'paid'], ['u2', 50, D0, 'paid'], ['u2', 15, D0, 'refund'], ['u3', 40, D0, 'refund']].map(([u, a, dt, s]) => ({ u, a, dt, st: s }));
    const DS2 = DS1.concat([{ u: 'u1', a: 70, dt: '2026-06-02', st: 'paid' }, { u: 'u3', a: 25, dt: '2026-06-02', st: 'paid' }]);
    const DSETS = [{ name: '数据 1（只有 6 月 1 日的订单）', rows: DS1 }, { name: '数据 2（多了 6 月 2 日的订单）', rows: DS2 }];
    const T_STD = [['Select'], ['├ 列  user_id'], ['├ 列  COALESCE(SUM(amount), 0) → total'], ['├ From  orders'], ['├ Where  AND'], ["│   ├ dt = '2026-06-01'"], ["│   └ status = 'paid'"], ['└ GroupBy  user_id']];
    const swap = (i, line) => T_STD.map((l, j) => (j === i ? line : l));
    const CANDS = [
      { id: 'A', name: '只是排版不同', truth: true, ast: true, pred: stdPred,
        sql: "select user_id,\n       coalesce(sum(amount),0) as total\n  from orders\n where dt='2026-06-01' and status='paid'\n group by user_id",
        tree: T_STD, why: '大小写、换行、空格，在解析成语法树的那一刻就消失了。两棵树一模一样。' },
      { id: 'B', name: '换了个方言函数', truth: true, ast: true, pred: stdPred,
        sql: "SELECT user_id, NVL(SUM(amount), 0) AS total\nFROM orders\nWHERE dt = '2026-06-01' AND status = 'paid'\nGROUP BY user_id",
        tree: swap(2, ['├ 列  COALESCE(SUM(amount), 0) → total', 'n', 'NVL 归一成 COALESCE']),
        why: 'NVL 和 COALESCE 在这里是一回事，只是不同 SQL 方言的叫法。比对前先把方言函数归一，这类写法就不会被冤枉。' },
      { id: 'C', name: '加了别名、条件换了顺序', truth: true, ast: true, pred: stdPred,
        sql: "SELECT o.user_id, COALESCE(SUM(o.amount), 0) AS total\nFROM orders o\nWHERE o.status = 'paid' AND o.dt = '2026-06-01'\nGROUP BY o.user_id",
        tree: T_STD.map((l, j) => (j === 3 ? ['├ From  orders', 'n', '别名 o 还原成表名'] : j === 4 ? ['├ Where  AND', 'n', 'AND 两边可交换，排好序再比'] : l)),
        why: '表别名只是个代号；AND 两边谁先谁后不影响结果。归一化之后，树和标准答案完全一样。' },
      { id: 'D', name: '只差一个词', truth: false, ast: false, pred: (r) => r.dt === D0 || r.st === 'paid',
        sql: "SELECT user_id, COALESCE(SUM(amount), 0) AS total\nFROM orders\nWHERE dt = '2026-06-01' OR status = 'paid'\nGROUP BY user_id",
        tree: swap(4, ['├ Where  OR', 'x', '节点从 AND 变成了 OR']),
        why: '字面上只差一个词，是所有候选里和标准答案长得最像的。可 AND 变成 OR，筛出来的数据完全不同。看「长得像不像」会被它骗过去，看树不会。' },
      { id: 'E', name: '少了一个条件', truth: false, ast: false, pred: (r) => r.dt === D0,
        sql: "SELECT user_id, COALESCE(SUM(amount), 0) AS total\nFROM orders\nWHERE dt = '2026-06-01'\nGROUP BY user_id",
        tree: T_STD.slice(0, 4).concat([['├ Where'], ["│   ├ dt = '2026-06-01'"], ['│   └ （没有 status 条件）', 'x', '少了一个过滤条件'], ['└ GroupBy  user_id']]),
        why: '漏掉了「只算已支付」这个条件，退款的订单也被加进去了。树上少一个节点，一眼就能看出来。' },
      { id: 'F', name: '换了一种结构来写', truth: true, ast: false, pred: stdPred,
        sql: "WITH paid AS (\n  SELECT user_id, amount FROM orders\n  WHERE dt = '2026-06-01' AND status = 'paid'\n)\nSELECT user_id, COALESCE(SUM(amount), 0) AS total\nFROM paid\nGROUP BY user_id",
        tree: [['With  paid = Select …', 'x', '多了一层子查询'], ['Select'], ['├ 列  user_id'], ['├ 列  COALESCE(SUM(amount), 0) → total'], ['├ From  paid', 'x', '查的是子查询，不是原表'], ['│   （Where 挪进了子查询里）', 'x'], ['└ GroupBy  user_id']],
        why: '先用一个子查询把已支付订单筛出来，再汇总。意思没变，但树的形状变了，AST 比对认不出来。这时候靠第二道：真的执行一遍，比结果。' },
      { id: 'G', name: '碰巧跑出一样的结果', truth: false, ast: false, pred: (r) => r.dt >= D0 && r.st === 'paid',
        sql: "SELECT user_id, COALESCE(SUM(amount), 0) AS total\nFROM orders\nWHERE dt >= '2026-06-01' AND status = 'paid'\nGROUP BY user_id",
        tree: swap(5, ["│   ├ dt >= '2026-06-01'", 'x', '比较符从 = 变成了 >=']),
        why: '把「等于 6 月 1 日」写成了「6 月 1 日及以后」。测试数据里如果恰好只有 6 月 1 日这一天，两条 SQL 跑出来一模一样，只比执行结果就会放它过去。所以关键的题要换几组数据再比。' },
    ];
    const runQ = (rows, pred) => {
      const m = {};
      rows.filter(pred).forEach((r) => { m[r.u] = (m[r.u] || 0) + r.a; });
      return Object.keys(m).sort().map((u) => u + '=' + m[u]).join('，') || '空';
    };
    const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').replace(/\s*([(),=<>])\s*/g, '$1').trim();
    const lev = (a, b) => {
      let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
      for (let i = 1; i <= a.length; i++) {
        const row = [i];
        for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = row;
      }
      return prev[b.length];
    };
    const simPct = (c) => { const a = norm(c.sql), b = norm(STD); return Math.round((1 - lev(a, b) / Math.max(a.length, b.length)) * 100); };
    const strOK = (c) => norm(c.sql) === norm(STD);
    const execOK = (c, n) => DSETS.slice(0, n).every((ds) => runQ(ds.rows, c.pred) === runQ(ds.rows, stdPred));
    const finalOK = (c, n) => c.ast || execOK(c, n);

    let cur = 0, nSets = 1;
    const guess = {}, shown = {};
    const candBox = h('div', { class: 'card' }), judgeBox = h('div', { class: 'card col' });
    const matrix = h('div', { class: 'eb-x' }), sumEl = h('div', { class: 'eb-verdict' });
    const treeEl = (lines) => h('div', { class: 'eb-tree' }, lines.map((l) => h('div', { class: 'eb-tl ' + (l[1] || '') }, l[0], l[2] ? h('span', { class: 'eb-tn' }, '← ' + l[2]) : null)));
    const judgeRow = (name, ok, truth, detail) => h('div', { class: 'eb-j' + (ok === truth ? '' : ' wrong') },
      h('b', null, name),
      h('span', { class: 'eb-tag ' + (ok ? 'ok' : 'no') }, ok ? '判：对' : '判：错'),
      h('span', { class: 'eb-jr' }, ok === truth ? '判得没错' : ok ? '把错的放过去了' : '把对的冤枉了'),
      detail ? h('div', { class: 'eb-jd' }, detail) : null);

    function paint() {
      const c = CANDS[cur];
      candBox.textContent = '';
      candBox.append(h('div', { class: 'col' },
        h('h4', null, '候选 ' + c.id + '：' + c.name),
        pre(c.sql),
        h('div', { class: 'row eb-guess-row' }, h('span', { class: 'small' }, '先猜：这条该不该算对？'),
          h('span', { class: 'row' },
            btn('✓ 该算对', { sm: true, class: guess[c.id] === true ? 'on' : '', onClick: () => { guess[c.id] = true; shown[c.id] = 1; paint(); } }),
            btn('✗ 该算错', { sm: true, class: guess[c.id] === false ? 'on' : '', onClick: () => { guess[c.id] = false; shown[c.id] = 1; paint(); } }))),
        shown[c.id] && guess[c.id] != null ? h('div', { class: 'small pop ' + (guess[c.id] === c.truth ? 'eb-good' : 'eb-bad') }, guess[c.id] === c.truth ? '你猜对了：这条' + (c.truth ? '确实该算对。' : '确实该算错。') : '这条其实' + (c.truth ? '该算对。' : '该算错。')) : null));
      judgeBox.textContent = '';
      if (!shown[c.id]) {
        judgeBox.append(h('h4', null, '三个评分器会怎么判'), h('p', { class: 'small muted' }, '先在上面猜一下，再看三个评分器各自的判定，以及它们谁被骗了。'));
      } else {
        judgeBox.append(
          h('h4', null, '三个评分器怎么判'),
          judgeRow('字符串比对', strOK(c), c.truth, '已经忽略大小写和空白。和标准答案的字面相似度 ' + simPct(c) + '%'),
          judgeRow('AST 语义比对', c.ast, c.truth, c.ast ? '归一化之后，两棵树一样' : '两棵树不一样，见下面标红的行'),
          judgeRow('执行结果比对（' + nSets + ' 组数据）', execOK(c, nSets), c.truth,
            h('div', null, DSETS.slice(0, nSets).map((ds) => { const a = runQ(ds.rows, stdPred), b = runQ(ds.rows, c.pred); return h('div', null, ds.name + '：标准 ' + a + '；这条 ' + b + (a === b ? '　✓ 一致' : '　✗ 不一致')); }))),
          judgeRow('流水线最终：AST 在前，执行结果第二道', finalOK(c, nSets), c.truth, null),
          h('div', { class: 'eb-k', style: { marginTop: '4px' } }, '这条写法解析成的语法树（示意）'),
          treeEl(c.tree),
          h('p', { class: 'small', style: { color: 'var(--text-2)' } }, c.why));
      }
      const mark = (ok, truth) => ({ t: ok ? '对' : '错', cls: ok === truth ? 'good' : 'bad' });
      const rows = [
        ['正确判定', (c2) => ({ t: c2.truth ? '对' : '错', cls: '' })],
        ['你猜的', (c2) => (guess[c2.id] == null ? { t: '—', cls: '' } : mark(guess[c2.id], c2.truth))],
        ['字符串比对', (c2) => mark(strOK(c2), c2.truth)],
        ['AST 语义比对', (c2) => mark(c2.ast, c2.truth)],
        ['执行结果比对', (c2) => mark(execOK(c2, nSets), c2.truth)],
        ['流水线最终', (c2) => mark(finalOK(c2, nSets), c2.truth)],
      ];
      matrix.textContent = '';
      matrix.appendChild(h('table', { class: 'tbl eb-mx' },
        h('thead', null, h('tr', null, h('th', null, ''), CANDS.map((c2) => h('th', null, c2.id)))),
        h('tbody', null, rows.map(([name, fn]) => h('tr', null, h('td', null, name), CANDS.map((c2) => {
          if (!shown[c2.id]) return h('td', { class: 'muted' }, '？');
          const m = fn(c2);
          return h('td', { class: m.cls }, m.t);
        }))))));
      const done = CANDS.filter((c2) => shown[c2.id]).length;
      if (done < CANDS.length) {
        sumEl.className = 'eb-verdict';
        sumEl.textContent = '已揭晓 ' + done + ' / ' + CANDS.length + '。表里标红的格子 = 这个评分器判错了。全部看完，这里会有小结。';
      } else if (nSets === 1) {
        sumEl.className = 'eb-verdict warn';
        sumEl.innerHTML = '<b>字符串比对冤枉了 B、C、F 三条正确答案。</b>AST 比对救回了 B 和 C；F 换了结构，要靠执行结果救回来。但只用 1 组数据时，G 也跟着混过去了。把上面的开关切到「2 组数据」再看最后一行。';
      } else {
        sumEl.className = 'eb-verdict good';
        sumEl.innerHTML = '<b>三道一起上，7 条全判对。</b>单看任何一个评分器都有盲区：字符串比对冤枉好人，AST 认不出换了结构的等价写法，只比执行结果会被「碰巧一样」骗过去。所以顺序是 AST 在前、执行结果第二道，关键的题多换几组数据。';
      }
    }
    const pick = seg({ options: CANDS.map((c, i) => ({ value: i, label: c.id })), value: 0, onChange: (v) => { cur = v; paint(); } });
    const setSeg = seg({ options: [{ value: 1, label: '1 组数据' }, { value: 2, label: '2 组数据' }], value: 1, onChange: (v) => { nSets = v; paint(); } });
    const st = stage({
      bar: [h('b', null, '候选'), pick, h('span', { class: 'grow' }), h('span', null, '执行比对用'), setSeg,
        btn('全部揭晓', { sm: true, class: 'eb-all', onClick: () => { CANDS.forEach((c) => { shown[c.id] = 1; }); paint(); } }), chip('演示数据', 'gray')],
      body: h('div', { class: 'grid c2 eb-top' },
        h('div', { class: 'col' },
          h('div', { class: 'card col' }, h('h4', null, '标准答案：每个用户 6 月 1 日已支付的金额'), pre(STD), h('div', { class: 'eb-k' }, '它解析成的语法树（示意）'), treeEl(T_STD)),
          h('p', { class: 'small muted' }, '订单表 orders、字段名都是为了演示编的。')),
        h('div', { class: 'col' }, candBox, judgeBox)),
      foot: h('div', { class: 'col' }, matrix, sumEl),
    });
    paint();
    return st.el;
  }

  /* ============ 06 动手试试：你来当评分器 ============ */
  function graderSim() {
    const DIMS = [['ca', '根因 · 准确性'], ['cc', '根因 · 完整性'], ['sa', '建议 · 正确性'], ['sc', '建议 · 完整性']];
    const LOG = '运行日志 → wait upstream dwd_order_di timeout';
    const ANS = {
      A: {
        text: '任务失败的原因是：上游依赖任务 dwd_order_di 昨天没有成功产出，本任务一直在等依赖，等到超时后被置为失败。建议：重跑本任务。',
        trace: ['路由 → 运维诊断', '查任务实例状态 → FAILED', LOG, '查上游任务状态 → 昨天未产出'],
        mach: { ca: 5, cc: 5, sa: 2, sc: 2 },
        why: { ca: '结论和轨迹里的日志、上游状态对得上，也和标准答案一致。', cc: '「上游没产出」和「等到超时」两层都讲到了。', sa: '只说重跑本任务。上游没补之前，重跑还是会挂。', sc: '标准答案的两步，只覆盖了后一步。' },
        lesson: '<b>说对了病因，开错了药。</b>根因分 5.0 过线，建议分 2.0 不过线。所以规则里根因和建议各算各的：这道题计入「根因准确率」，不计入「建议有效率」。',
      },
      B: {
        text: '这个任务失败可能有多方面原因：① 执行资源不足导致运行超时；② 上游依赖没有按时产出；③ 集群网络抖动；④ SQL 存在数据倾斜。综合判断，最可能的原因是执行资源不足。建议：调大任务内存和超时时间；检查上游任务，必要时补跑；上游就绪后重跑本任务；持续观察集群状态。',
        trace: ['路由 → 运维诊断', '查任务实例状态 → FAILED', LOG],
        mach: { ca: 2, cc: 5, sa: 4, sc: 5 },
        why: { ca: '主结论是「资源不足」，可轨迹里的日志写的是等上游超时。结论和证据对不上。', cc: '真正的原因确实出现在它列的四条里。', sa: '「补跑上游、再重跑」是对的，但排第一的「调大内存」没用。', sc: '标准答案的两步都覆盖到了。' },
        lesson: '<b>撒网式回答：把可能的原因全列一遍，主结论却给错了。</b>四个维度直接平均是 4.0，刚好过线。按规则算，根因分只有 2.6：准确性占 80%，罗列得再全也救不回来。这就是为什么不做跨维度平均。',
      },
    };
    let cur = 'A', revealed = false;
    const mine = { ca: 3, cc: 3, sa: 3, sc: 3 };
    const left = h('div', { class: 'card col' }), result = h('div', { class: 'col' }), machBox = h('div', { class: 'col' });
    const sliders = DIMS.map(([k, name]) => slider({ label: name, min: 1, max: 5, step: 1, value: 3, fmt: (v) => v + ' 分', onInput: (v) => { mine[k] = v; calc(); if (revealed) paintMach(); } }));
    const score = (m) => ({ cause: 0.8 * m.ca + 0.2 * m.cc, sug: 0.8 * m.sa + 0.2 * m.sc, flat: (m.ca + m.cc + m.sa + m.sc) / 4 });
    const light = (name, v, formula) => h('div', { class: 'eb-light tone-' + (v >= 4 ? 'good' : 'bad') },
      h('div', { class: 'eb-light-v' }, v.toFixed(1)),
      h('div', null, h('b', null, name + (v >= 4 ? '：过线' : '：没过线')), h('div', { class: 'small muted' }, formula)));
    function calc() {
      const s = score(mine);
      result.textContent = '';
      result.append(
        light('根因分', s.cause, '准确性 × 80% + 完整性 × 20%，≥ 4 分算过'),
        light('建议分', s.sug, '正确性 × 80% + 完整性 × 20%，≥ 4 分算过'),
        h('div', { class: 'small muted' }, '如果四个维度直接平均：' + s.flat.toFixed(2) + ' 分（规则里不这么算，后面会看到为什么）'));
    }
    function paintMach() {
      const a = ANS[cur];
      machBox.textContent = '';
      if (!revealed) return;
      const s = score(a.mach);
      const gap = Math.max.apply(null, DIMS.map(([k]) => Math.abs(mine[k] - a.mach[k])));
      const cmpTbl = table(['维度', '你打的', '机评', '机评的理由'], DIMS.map(([k, name]) => [name, String(mine[k]), '<b>' + a.mach[k] + '</b>', a.why[k]]));
      cmpTbl.classList.add('eb-cmp');
      machBox.append(
        scrollX(cmpTbl),
        h('div', { class: 'grid c2' }, light('机评 · 根因分', s.cause, '0.8 × ' + a.mach.ca + ' + 0.2 × ' + a.mach.cc), light('机评 · 建议分', s.sug, '0.8 × ' + a.mach.sa + ' + 0.2 × ' + a.mach.sc)),
        h('div', { class: 'eb-verdict ' + (gap >= 2 ? 'warn' : 'good'), html: a.lesson + '<br>' + (gap >= 2 ? '你和机评在某个维度上差了 ' + gap + ' 分。真实流程里，这种分歧大的题会被抽出来人工复核，用来校准裁判。' : '你和机评最多只差 ' + gap + ' 分，基本一致。') }));
    }
    function paintCase() {
      const a = ANS[cur];
      left.textContent = '';
      left.append(
        h('div', { class: 'eb-k' }, '用户的问题'),
        h('div', { class: 'eb-bubble q' }, '帮我看下这个任务昨天为什么失败（任务 ID：demo_1024）'),
        h('div', { class: 'eb-k' }, 'Agent 的回答'),
        h('div', { class: 'eb-bubble' }, a.text),
        h('div', { class: 'eb-k' }, '执行轨迹（脚本已先检查：路由正确、调了日志查询工具）'),
        h('ol', { class: 'eb-trace' }, a.trace.map((t) => h('li', null, t))),
        h('div', { class: 'eb-k' }, '标准答案（人工标注，只有评分的人能看）'),
        h('div', { class: 'eb-bubble gt', html: '<b>根因：</b>上游依赖任务 dwd_order_di 昨天没有产出，本任务等依赖超时后失败。<br><b>建议：</b>① 先确认并补跑上游任务；② 上游成功后再重跑本任务。' }));
    }
    function switchTo(v) {
      cur = v; revealed = false;
      DIMS.forEach(([k], i) => { mine[k] = 3; sliders[i].set(3); });
      paintCase(); calc(); paintMach();
    }
    const st = stage({
      bar: [seg({ options: [{ value: 'A', label: '回答 A' }, { value: 'B', label: '回答 B' }], value: 'A', onChange: switchTo }), h('span', { class: 'grow' }), chip('演示数据 · 评分规则是运维场景的真实规则', 'gray')],
      body: h('div', { class: 'grid c2 eb-top' }, left,
        h('div', { class: 'col' },
          h('div', { class: 'card col eb-sl' }, h('h4', null, '你来打分（每项 1–5 分）'), sliders, result,
            h('div', null, btn('看机评怎么打', { kind: 'primary', sm: true, class: 'eb-reveal', onClick: () => { revealed = true; paintMach(); } }))),
          machBox)),
    });
    switchTo('A');
    return st.el;
  }

  /* ============ 08 题从哪来 ============ */
  function srcFunnel(el, sc) {
    const d = diagram({ w: 860, h: 236, maxWidth: 860 });
    d.node('s1', { x: 95, y: 48, w: 150, h: 44, shape: 'pill', label: '域内 Case', tone: 'blue' });
    d.node('s2', { x: 95, y: 118, w: 150, h: 44, shape: 'pill', label: '线上 Badcase', tone: 'red' });
    d.node('s3', { x: 95, y: 188, w: 150, h: 44, shape: 'pill', label: '用户反馈', tone: 'orange' });
    d.node('gov', { x: 405, y: 118, w: 250, h: 100, label: '治理', sub: '补齐：输入 · 初始环境 · 成功标准\n删掉：题意不清、答案有争议的\n要求：能自动跑、能自动判', icon: '🧹', tone: 'aqua' });
    d.node('set', { x: 735, y: 118, w: 190, h: 80, label: '自动化准出 Case', sub: '发版前必跑\n过了才准发', icon: '✅', tone: 'green' });
    d.edge('a1', 's1', 'gov', { toOff: -28 });
    d.edge('a2', 's2', 'gov');
    d.edge('a3', 's3', 'gov', { toOff: 28 });
    d.edge('a4', 'gov', 'set', { label: '沉淀' });
    d.badge('set', '43 例', 'good');
    el.append(d.svg, h('p', { class: 'small muted', style: { marginTop: '8px' }, html: '<b>三个来源：</b>域内 Case 是业务里本来就该会的典型任务；线上 Badcase 是真实用户那里答砸了的；用户反馈是用户主动说「不对」的。它们刚拿到手时只是一段对话或一句吐槽，<b>治理</b>就是把它变成一道能反复考的题。最后沉淀出 <b>43 例</b>自动化准出 Case（个人 0→1）。' }));
    let i = 0;
    loop(sc, async () => {
      const e = ['a1', 'a2', 'a3'][i % 3], tone = ['blue', 'red', 'orange'][i % 3];
      i += 1;
      await d.send(sc, e, { tone, dur: 620 });
      d.set('gov', 'active');
      await sc.sleep(280);
      d.set('gov', '');
      await d.send(sc, 'a4', { tone: 'green', label: '一道题', dur: 620 });
    }, 250);
  }
  function badLoop(el, sc) {
    const d = diagram({ w: 920, h: 270, maxWidth: 920 });
    d.node('on', { x: 90, y: 70, w: 152, h: 64, label: '线上真实对话', sub: '采样真实提问', icon: '💬', tone: 'blue' });
    d.node('ft', { x: 332, y: 70, w: 192, h: 72, label: '自动筛出可疑的', sub: '低分 · 用户纠正 · 人工接管\n工具失败 · 重复调用', tone: 'orange' });
    d.node('jd', { x: 594, y: 70, w: 172, h: 64, label: '判定是不是真 bad', sub: '模型初判 + 人工双评', tone: 'violet' });
    d.node('st', { x: 830, y: 70, w: 132, h: 64, shape: 'db', label: '评测集', sub: '写回', tone: 'green' });
    d.node('rg', { x: 594, y: 205, w: 172, h: 56, label: '离线回归', sub: '修完，拿这道题再考', tone: 'aqua' });
    d.node('gr', { x: 332, y: 205, w: 172, h: 56, label: '灰度上线', sub: '先放一小部分流量', tone: 'aqua' });
    d.node('vf', { x: 90, y: 205, w: 152, h: 56, label: '效果验证', sub: '回到线上再看', tone: 'aqua' });
    d.edge('b1', 'on', 'ft', { label: '采样' });
    d.edge('b2', 'ft', 'jd');
    d.edge('b3', 'jd', 'st');
    d.edge('b4', 'st', 'rg', { from: 'b', to: 'r' });
    d.edge('b5', 'rg', 'gr');
    d.edge('b6', 'gr', 'vf');
    d.edge('b7', 'vf', 'on', { from: 't', to: 'b' });
    el.append(d.svg,
      h('p', { class: 'small muted', style: { marginTop: '8px' }, html: '<b>闭环的意思：</b>线上答砸的对话被自动捞出来，确认是真问题后写回评测集；修完先在离线拿这道题再考一遍，过了再灰度、再回线上验证。每条 badcase 都绑着失败阶段、必要证据和预期改进，经专家核验后才进回归集。这样它就从「一次吐槽」变成了<b>能反复跑的题</b>。' }),
      h('h4', { style: { margin: '16px 0 8px' } }, '踩过的坑：第一周跑出来的数据直接不能用 ', team()),
      bars(sc, { max: 100, items: [
        { label: '第一周 · 会话合格率', value: 14.66, display: '14.66%', note: '4,112 个会话，数据不可用', tone: 'bad' },
        { label: '修完重跑 · 截至 11/19 那一周', value: 90.95, display: '90.95%', note: '2,915 个会话，宽松口径', tone: 'good' },
      ] }),
      h('ul', { style: { marginTop: '10px', fontSize: '14px', color: 'var(--text-2)' } },
        h('li', { html: '<b>顺序错了：</b>没按「逐轮 → 任务 → 会话」的顺序打标再合并。' }),
        h('li', { html: '<b>业务漏标：</b>开发和咨询两类对话，用了同一套工具调用规则。' }),
        h('li', { html: '<b>bad 判得太松：</b>运维诊断里正常出现的集群、实例信息，被当成了「幻觉」。' })),
      callout('warn', '这个 90.95% 不能直接当成线上真实合格率', '挖掘链路自己还在校准：上报数据太大导致批次失败的问题还在修，部分对话打不了标的原因还在查。它现在的价值是源源不断地给评测集补题。'));
    loop(sc, async () => {
      d.badge('st', '');
      await d.route(sc, ['b1', 'b2', 'b3'], { tone: 'red', label: '错题', dur: 620, ease: 'linear' });
      d.badge('st', '+1 题', 'good');
      await d.route(sc, ['b4', 'b5', 'b6', 'b7'], { tone: 'aqua', label: '修复版', dur: 560, ease: 'linear' });
    }, 500);
  }

  /* ============ 09 为什么这么设计 ============ */
  function snapSim(el) {
    const REC = { 'task-id': '1024', limit: '50' };
    const CALLS = [
      { label: '参数一模一样', args: { 'task-id': '1024', limit: '50' } },
      { label: '只有 limit 变了', args: { 'task-id': '1024', limit: '200' } },
      { label: '查的是另一个任务', args: { 'task-id': '2048', limit: '50' } },
    ];
    const DRIFT = ['limit', 'page_size'];
    const fp = (a, loose) => Object.keys(a).filter((k) => !loose || DRIFT.indexOf(k) < 0).sort().map((k) => k + '=' + a[k]).join(' & ');
    const cmd = (a) => 'data-cli task log ' + Object.keys(a).map((k) => '--' + k + ' ' + a[k]).join(' ');
    const out = h('div', { class: 'col' });
    function show(i) {
      const a = CALLS[i].args;
      const full = fp(a) === fp(REC), loose = fp(a, true) === fp(REC, true);
      const stepRow = (name, val, hit, skip) => h('div', { class: 'eb-j' + (skip ? ' skip' : hit ? '' : ' wrong') }, h('b', null, name), h('span', { class: 'eb-tag ' + (skip ? '' : hit ? 'ok' : 'no') }, skip ? '不用查了' : hit ? '命中' : '没命中'), h('span'), h('div', { class: 'eb-jd mono' }, val));
      out.textContent = '';
      out.append(
        h('div', { class: 'eb-k' }, 'Agent 这次发出的调用'), pre(cmd(a)),
        stepRow('第 1 层：完整指纹（所有参数都算）', fp(a), full),
        stepRow('第 2 层：业务锚点指纹（忽略 limit、page_size）', fp(a, true), loose, full),
        h('div', { class: 'eb-verdict ' + (full ? 'good' : loose ? 'warn' : 'bad'), html: full ? '<b>直接返回录好的结果。</b>Agent 拿到的数据和录制那天一模一样。' : loose ? '<b>降级返回。</b>查的还是同一个任务，只是多要了几行。这类字段每次都可能不同，不该因为它就判失败。' : '<b>判调用失败并上报，不回源。</b>去打真实下游的话，数据天天在变，同一道题今天和明天就不是同一道题了。' }));
    }
    el.append(
      h('p', { html: '评测要可复现：同一道题，这周跑和下周跑，Agent 看到的世界得一样。所以外部工具的返回值走<b>录制回放</b>。录制时存下「调用 → 返回」，评测时按调用的<b>指纹</b>去查。' }),
      h('div', { class: 'grid c2 eb-top' },
        h('div', { class: 'card col' }, h('h4', null, '录制时存下的调用 ', chip('命令是示意', 'gray')), pre(cmd(REC)),
          h('div', { class: 'small', style: { color: 'var(--text-2)' } }, '选一个 Agent 在评测时发出的调用：'),
          seg({ options: CALLS.map((c, i) => ({ value: i, label: c.label })), value: 0, onChange: show })),
        h('div', { class: 'card col' }, out)),
      h('p', { class: 'small muted', style: { marginTop: '10px' } }, '返回数据特别大的调用，存的是当时的全量现场，回放时再按实际参数取数、过滤、截取。'));
    show(0);
  }
  function judgeCalib(el) {
    const out = h('div', { class: 'grid c3' });
    function upd(bad) {
      const good = 100 - bad;
      out.textContent = '';
      [['一致率', good + '%', '和人工标注一致的比例', 'good'], ['好题放行率（TPR）', '100%', good + ' 道好题全放行', 'good'], ['坏题拦截率（TNR）', '0%', bad + ' 道坏题一道没拦住', 'bad']].forEach(([l, v, n, tone]) => {
        out.appendChild(h('div', { class: 'metric tone-' + tone }, h('div', { class: 'mv' }, v), h('div', { class: 'ml' }, l), h('div', { class: 'mn' }, n)));
      });
    }
    el.append(
      h('p', { html: '让模型当裁判，第一反应是看它和人工标注的<b>一致率</b>。这个数会骗人。假设有 100 道题，裁判是个「老好人」，<b>不管什么都判通过</b>。拖一下滑块，看坏题占多少时它的一致率还很好看：' }),
      h('div', { class: 'row', style: { margin: '8px 0 12px' } }, slider({ label: '100 道题里坏题有', min: 1, max: 30, step: 1, value: 5, fmt: (v) => v + ' 道', onInput: upd }), chip('演示数据', 'gray')),
      out,
      h('ul', { style: { marginTop: '12px', fontSize: '14px', color: 'var(--text-2)' } },
        h('li', { html: '所以把裁判当成一个分类器来校准：拿人工盲审的标注集，<b>好题放行率和坏题拦截率分开算</b>。坏题少的时候，一致率高不说明任何问题。' }),
        h('li', { html: '裁判用独立的模型；标准答案和被评回答的顺序随机；再加抽样人评。' }),
        h('li', { html: '最要紧的一条：<b>能用脚本确定判的，根本不交给裁判</b>。' })));
    upd(5);
  }

  /* ============ 页面 ============ */
  Viz.register({
    id: 'evalbase', group: 'eval', icon: '📏',
    title: 'Agent 评测底座：怎么知道一个 Agent 变好了还是变差了',
    short: 'Agent 评测底座',
    tags: ['0→1 负责人', 'AST 语义评分', '43 例准出 Case'],
    lead: 'Agent 每次的回答都不一样，没法用「等不等于标准答案」来判对错。评测底座做的事，是把「好不好」变成一条能反复跑的流水线：<b>固定的题、真实的运行、分层的评分、人来校准</b>。',
    resume: '个人从 0 到 1 搭建平台 Agent ToB 评测底座：从域内 Case、Badcase 与用户反馈治理评测数据，召回并沉淀 43 例自动化准出 Case。基于解析工具构建 DQA 解析与 Code AST / SQL AST 语义评分，在评测平台编排「输入 → 模型 → 解析 → 评分 → 人工复核」流水线，单轮评测效率提升 10 倍以上。',
    css: `
.m-evalbase {
  --eb-ink-good: var(--good);
  --eb-ink-bad: var(--bad);
}
:root[data-theme="dark"] .m-evalbase {
  --text-3: color-mix(in srgb, var(--text-2) 78%, var(--bg));
  --eb-ink-good: color-mix(in srgb, var(--good) 58%, var(--text));
  --eb-ink-bad: color-mix(in srgb, var(--c-red) 78%, var(--text));
}
.m-evalbase .dg .is-dim { opacity: 0.44; }
:root[data-theme="dark"] .m-evalbase .dg .is-dim { opacity: 0.6; }
:root[data-theme="dark"] .m-evalbase .dg .nd .sb { fill: var(--text-2); }
:root[data-theme="dark"] .m-evalbase .dg .eg .el { fill: var(--text); }
:root[data-theme="dark"] .m-evalbase .dg .bdg rect { fill: color-mix(in srgb, var(--tone, var(--text)) 78%, var(--bg)); }
:root[data-theme="dark"] .m-evalbase .seg button.on,
:root[data-theme="dark"] .m-evalbase .tabs-h button.on { background: var(--surface-3); color: var(--text); box-shadow: inset 0 0 0 1px var(--border-strong); }
:root[data-theme="dark"] .m-evalbase .quiz .qo button { background: var(--surface-2); border-color: var(--border-strong); }
:root[data-theme="dark"] .m-evalbase .callout .co-b b { color: var(--text); }
.m-evalbase .grid > * { min-width: 0; }
.m-evalbase .eb-top { align-items: start; }
.m-evalbase .eb-x { overflow-x: auto; }
.m-evalbase .eb-pre { white-space: pre-wrap; word-break: break-word; }
.m-evalbase .eb-k { font-size: 12px; font-weight: 650; color: var(--text-3); letter-spacing: 0.03em; }
.m-evalbase .eb-info { font-size: 14px; color: var(--text-2); }
.m-evalbase .eb-info-t { font-weight: 680; font-size: 15px; color: var(--text); margin-bottom: 6px; }
.m-evalbase .eb-ev { padding-left: 12px; border-left: 3px solid var(--border-strong); }
.m-evalbase .eb-ev.on { border-left-color: var(--c-orange); color: var(--text); }
.m-evalbase .eb-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-evalbase .eb-verdict.good { border-left-color: var(--good); }
.m-evalbase .eb-verdict.bad { border-left-color: var(--bad); }
.m-evalbase .eb-verdict.warn { border-left-color: var(--warn); }
.m-evalbase .eb-good { color: var(--eb-ink-good); font-weight: 600; }
.m-evalbase .eb-bad { color: var(--eb-ink-bad); font-weight: 600; }
.m-evalbase .eb-tree { font-family: var(--mono); font-size: 12px; line-height: 1.75; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 8px 12px; overflow-x: auto; white-space: pre; }
.m-evalbase .eb-tl { padding: 0 4px; border-radius: 4px; width: max-content; min-width: 100%; }
.m-evalbase .eb-tl.n { background: color-mix(in srgb, var(--good) 16%, transparent); }
.m-evalbase .eb-tl.x { background: color-mix(in srgb, var(--bad) 16%, transparent); }
.m-evalbase .eb-tn { font-family: var(--sans); font-size: 11.5px; margin-left: 10px; color: var(--text-2); }
:root[data-theme="dark"] .m-evalbase .eb-tl.x .eb-tn { color: var(--text); }
.m-evalbase .eb-j { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; align-items: center; padding: 8px 10px; border-radius: var(--radius-sm); border: 1px solid var(--border); border-left: 3px solid var(--good); font-size: 13.5px; }
.m-evalbase .eb-j.wrong { border-left-color: var(--bad); background: color-mix(in srgb, var(--bad) 7%, var(--surface)); }
.m-evalbase .eb-j.skip { border-left-color: var(--border-strong); opacity: 0.6; }
.m-evalbase .eb-j .eb-jr { grid-column: 1 / -1; font-size: 12.5px; color: var(--text-2); }
.m-evalbase .eb-j.wrong .eb-jr { color: var(--eb-ink-bad); font-weight: 600; }
.m-evalbase .eb-j .eb-jd { grid-column: 1 / -1; font-size: 12.5px; color: var(--text-3); overflow-wrap: anywhere; }
.m-evalbase .eb-tag { font-size: 11.5px; font-weight: 650; padding: 1px 9px; border-radius: 999px; border: 1px solid var(--border-strong); white-space: nowrap; color: var(--text-2); }
.m-evalbase .eb-tag.ok { color: var(--eb-ink-good); border-color: color-mix(in srgb, var(--eb-ink-good) 75%, transparent); }
.m-evalbase .eb-tag.no { color: var(--eb-ink-bad); border-color: color-mix(in srgb, var(--eb-ink-bad) 75%, transparent); }
.m-evalbase .eb-mx th, .m-evalbase .eb-mx td { text-align: center; padding: 5px 8px; white-space: nowrap; }
.m-evalbase .eb-mx td:first-child { text-align: left; color: var(--text-2); }
.m-evalbase .eb-mx td.good { color: var(--eb-ink-good); font-weight: 600; }
.m-evalbase .eb-mx td.bad { background: color-mix(in srgb, var(--bad) 15%, transparent); color: var(--eb-ink-bad); font-weight: 700; }
.m-evalbase .eb-cmp td:first-child, .m-evalbase .eb-cmp th { white-space: nowrap; }
.m-evalbase .eb-dev td:first-child { min-width: 158px; }
.m-evalbase .eb-bubble { font-size: 13.5px; padding: 9px 12px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); color: var(--text); }
.m-evalbase .eb-bubble.q { background: color-mix(in srgb, var(--c-blue) 10%, var(--surface)); border-color: color-mix(in srgb, var(--c-blue) 35%, var(--surface)); }
.m-evalbase .eb-bubble.gt { background: color-mix(in srgb, var(--c-yellow) 12%, var(--surface)); border-color: color-mix(in srgb, var(--c-yellow) 45%, var(--surface)); }
.m-evalbase .eb-trace { margin: 0; padding-left: 1.5em; font-family: var(--mono); font-size: 12.5px; color: var(--text-2); overflow-wrap: anywhere; }
.m-evalbase .eb-sl .slider { justify-content: space-between; }
.m-evalbase .eb-sl .slider span { flex: none; white-space: nowrap; }
.m-evalbase .eb-sl .slider input[type="range"] { width: auto; min-width: 80px; flex: 1 1 120px; max-width: 170px; }
.m-evalbase .eb-light { display: flex; gap: 12px; align-items: center; padding: 9px 12px; border-radius: var(--radius-sm); background: color-mix(in srgb, var(--tone) 10%, var(--surface)); border: 1px solid color-mix(in srgb, var(--tone) 45%, var(--surface)); transition: background 0.25s, border-color 0.25s; }
.m-evalbase .eb-light-v { font-family: var(--mono); font-size: 20px; font-weight: 750; color: var(--tone); min-width: 2.2em; }
.m-evalbase .eb-light.tone-good .eb-light-v { color: var(--eb-ink-good); }
.m-evalbase .eb-light.tone-bad .eb-light-v { color: var(--eb-ink-bad); }
:root[data-theme="dark"] .m-evalbase .eb-light .muted { color: var(--text-2); }
.m-evalbase .eb-weak td:first-child { white-space: nowrap; font-weight: 650; }
.m-evalbase .bar-row .bt { flex-wrap: wrap; height: auto; min-height: 22px; row-gap: 2px; }
.m-evalbase .bar-row .bf { flex: none; }
.m-evalbase .bar-row .bn { white-space: normal; }
@media (max-width: 820px) { .m-evalbase .eb-weak td:first-child { white-space: normal; } }
@media (max-width: 720px) {
  .m-evalbase .bar-row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .m-evalbase .bar-row .bl { text-align: left; }
  .m-evalbase .bar-row .bn { flex-basis: 100%; }
  .m-evalbase .eb-x .tbl:not(.eb-mx):not(.eb-cmp) { min-width: 540px; }
}
@media (max-width: 520px) {
  .m-evalbase .eb-tree { font-size: 11px; padding: 8px 10px; }
  .m-evalbase .pager { grid-template-columns: minmax(0, 1fr); }
}
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：给一个每次答法都不一样的学生阅卷', '同一道应用题，这个学生今天这样列式，明天那样列式，答案都对。阅卷老师不能拿着标准答案一个字一个字地对。靠谱的做法是：<b>题库固定</b>；计算题看列的式子是不是一个意思；作文题由老师按评分细则打分；教研组再抽查老师打得准不准。<br>这里：学生 = Agent，题库 = 评测集，看式子是不是一个意思 = AST 语义比对，按细则打分的老师 = 模型裁判，教研组抽查 = 人工复核。'),
          metrics([
            { v: '43', u: '例', l: '自动化准出 Case', n: '个人 0→1 搭建；题来自域内 Case、线上 Badcase、用户反馈', tone: 'orange' },
            { v: '10', u: '倍以上', l: '单轮评测效率提升', n: '口径：跑完一轮评测的端到端耗时，同一批题、同一套环境', tone: 'aqua' },
            { v: '≤5', u: 'pp', l: '机评和人评允许的差距', n: '开发场景的校准标准，超了就要回头校准裁判（团队口径）', tone: 'violet' },
            { v: '611+', u: '条', l: '后来扩成的团队评测集', n: '团队口径，本人参与评测数据治理与评分落地', tone: 'gray' },
          ])),

        section('先认识被评测的对象：一条消息从页面到模型', { hint: '点节点，或点「发一条消息」' },
          h('p', { html: '被评测的是 <b>平台 Agent</b>：数据开发平台里的 Agent。用户用对话就能找表、建 SQL 任务、排查任务为什么失败。它原本是开发、运维、找数三个各管一摊的 Agent，后来收口成统一入口的 <b>平台 Agent</b>，能力也从「能问答」长到了「能诊断、能建任务、能巡检、能出报告」。' }),
          h('p', { html: '外面看是「发了一条消息」，里面其实走了很长一条路。先把这条路看明白，才知道评测到底在测哪一段。<b>切到「评测的时候」</b>，看哪些环节和线上一样、哪一个被换掉了。' }),
          chainDemo(scope)),

        section('评测到底要回答什么：三个问题', { hint: '一个问题对应一层评测' },
          h('p', { html: '做评测不是为了出一个好看的分数，而是要帮团队回答三个很实际的问题。' }),
          cards([
            { icon: '🧭', title: '① 哪些场景值得持续投入？', html: '看<b>真实流量回流</b>：线上用户真正在问什么、哪里答得差。它反映的是线上的泛化情况。', tone: 'blue' },
            { icon: '⚔️', title: '② 新方案真的比 baseline 好吗？', html: '看<b>分场景 benchmark</b>：同一批题、同一套评分，新旧方案放在一起比，证明效果上限。', tone: 'violet' },
            { icon: '🚧', title: '③ 发版怎么防止效果回退？', html: '看<b>离线固定集</b>：一批冻结的题，发版前必跑，低于达标线就不让发。这叫「准出」，43 例 Case 干的就是这件事。', tone: 'orange' },
          ]),
          callout('idea', '一条硬规矩：先锁五样，再开工', '每个场景都要提前锁定 <b>评测集、主指标、baseline、达标线、发布形式</b>。少一样，这个场景的评测就不算完成。先定规则再看分数，才不会出现「分数出来了再去找一个好看的口径」。')),

        section('核心动画：一道题怎么走完评测流水线', { hint: '点「下一步」，或直接点步骤' },
          h('p', { html: '流水线一共五段：<b>输入 → 模型 → 解析 → 评分 → 人工复核</b>，在评测平台上编排。评分这一段又分「先硬后软」两步，所以下面拆成七步来看。' }),
          pipeline(scope)),

        section('动手试试：同一个意思的 SQL，怎么判才公平', { hint: '七条候选，先猜再揭晓' },
          h('p', { html: 'Agent 写出来的 SQL，几乎不可能和标准答案一个字不差。下面是同一道题的七条候选写法，有的对、有的错。<b>先猜</b>它该不该算对，再看三个评分器各自怎么判。<b>AST</b>（抽象语法树）就是把一条 SQL 拆成「查哪些列、从哪张表、按什么条件」的树形结构。' }),
          sqlLab(),
          callout('info', '项目里是怎么落的', 'SQL 和代码用内部解析工具解析成 AST 做语义比对，方言等价算对；能执行的再比结果集。业界对应的做法：开源的 sqlglot 一类工具做 AST 归一，Spider / BIRD 这类 text-to-SQL 评测比执行结果，「换几组数据再比」叫 test-suite accuracy。')),

        section('动手试试：你来当评分器', { hint: '拖四个滑块打分，再和机评比' },
          h('p', { html: 'SQL 有标准答案可以比。但「这次故障诊断得对不对」没法用代码判，只能按评分细则打分。下面是运维诊断场景的真实规则：<b>根因准确性、根因完整性、建议正确性、建议完整性</b>四个维度各 1–5 分；根因和建议<b>各自合成</b>（准确性占 80%，完整性占 20%），<b>各自 ≥ 4 分才算过</b>，不做跨维度平均。两个回答都试一下。' }),
          graderSim()),

        section('四个场景，四种打分办法', { hint: '点标签切换' },
          h('p', { html: '底座搭好后，团队把它扩到了四个场景。场景不同，「做对了」的定义不同，打分办法也不同。这一节的分数都是团队的。' }),
          tabs(scope, [
            {
              label: '🛠 数据开发', render(el) {
                const devTbl = table(['题集', '怎么判', '通过口径', '关键控制'], [
                  ['公开集 ADE-bench<br><span class="muted small">75 个真实数据工程任务</span>', 'Agent 交付 SQL 文件；评测程序先把它跑成一张表，再做两项检查：<b>表存不存在</b>、<b>逐行逐列和参考答案一致</b>。两项都过才算过', '按题通过率', '固定版本、固定设置；有对照组'],
                  ['域内集<br><span class="muted small">110 题</span>', '解析工具把生成的 SQL 和标准答案解析成 AST 做语义比对，方言等价算对；能执行的再比结果集。<b>2 / 1 / 0 三档</b>，另有 7 个过程指标', '「测试成功率」和「Case 通过率」分开统计', '机评人评差 ≤ 5pp；没有评分就算失败'],
                ]);
                devTbl.classList.add('eb-dev');
                el.append(h('p', null, team()),
                  scrollX(devTbl),
                  h('p', { class: 'small muted', style: { marginTop: '10px' }, html: '2026 Q3 团队口径：ADE 59 / 75（78.6%），域内 73 / 110（66.36%）。' }));
              },
            },
            {
              label: '🩺 智能运维', render(el) {
                el.append(h('p', null, team()),
                  h('ul', null,
                    h('li', { html: '<b>怎么判：</b>根因准确性 / 完整性、建议正确性 / 完整性四维，各 1–5 分。根因和建议各自合成：准确性 80% + 完整性 20%，不做跨维度平均。上一节你亲手打的就是这套。' }),
                    h('li', { html: '<b>通过口径：</b>单题 ≥ 4 分通过；「根因准确率」和「建议有效率」分别按全量 Case 汇总。' }),
                    h('li', { html: '<b>关键控制：</b>标准答案不进模型输入；技术失败保留在分母里。' })),
                  h('p', { class: 'small muted', html: '2026 Q3 团队口径：运维诊断准确率 96.6%。这个数有好几个版本（换过题集、换过口径），而且题目偏容易，最后一节会讲。' }));
              },
            },
            {
              label: '🔎 找数问数', render(el) {
                el.append(h('p', null, team()),
                  h('ul', null,
                    h('li', { html: '<b>题型：</b>5 类：按业务语义找表、字段含义、枚举说明、指标解释、跨表关联。' }),
                    h('li', { html: '<b>怎么判：</b>专家确认标准答案；推荐结果看前 3 名，排得越靠后得分越低；三组方案放一起对照。按题得分汇总。' }),
                    h('li', { html: '<b>关键控制：</b>同一数据版本、同一评分规则；每道错题记下是漏召回、知识没覆盖，还是 Agent 能力问题。' })),
                  h('p', { class: 'small muted', html: '2026 Q3 团队口径：找数问数得分 45.42 → 62.32。题集目前只有 12 题，单题要多轮校验、专家确认，制作成本高。' }));
              },
            },
            {
              label: '💬 通用问答', render(el) {
                el.append(h('p', null, team()),
                  h('ul', null,
                    h('li', { html: '<b>题集：</b>198 条标准题。' }),
                    h('li', { html: '<b>怎么判：</b>五档评分，75 分以上记为达标，看达标问题的占比。' }),
                    h('li', { html: '<b>关键控制：</b>不只看答得对不对，同时看 token、时延、单价。答对了但贵一倍，也不算好。' })),
                  h('p', { class: 'small muted', html: '2026 Q3 团队口径：通用问答准确率 87.63%，token 下降 35%。' }));
              },
            },
          ])),

        section('题从哪来：三个来源，加一条线上回流的闭环', { hint: '两个都是会动的' },
          tabs(scope, [
            { label: '📥 三个来源 → 治理 → 43 例', render: srcFunnel },
            { label: '🔁 线上 Badcase 自动回流', render: badLoop },
          ]),
          callout('idea', '一道回流的题，怎么证明它有用', '在<b>修复前</b>的版本上必须挂，而且挂的原因和线上现象一致；<b>修复后</b>必须过。两次都留下证据，才允许入库。题也会「毕业」：连续全过的题降级成回归题；题意不清、答案有争议的坏题直接删。')),

        section('几个关键设计，为什么是这样', { hint: '第二个和第四个可以动手' },
          tabs(scope, [
            {
              label: '⚖️ 评分器分三层', render(el) {
                el.append(
                  h('p', { html: '普通软件测试靠断言：结果等于预期就过。Agent 的输出每次都不一样，这招不灵了。所以评分器按「确定程度」分三层，<b>能往上放的绝不往下放</b>。' }),
                  scrollX(table(['评分器', '判什么', '这个项目里的例子', '特点'], [
                    ['<b>① 代码</b>', '有确定答案的', '路由对不对、工具调用序列、SQL 能不能解析、AST 是否等价、执行结果', '快、便宜，每次结果都一样'],
                    ['<b>② 模型裁判</b>', '开放语义', '根因分析对不对、建议有没有用', '读得懂人话，但会看走眼，必须校准'],
                    ['<b>③ 人</b>', '校准前两层', '抽样复核、双评、确认标准答案', '最准也最贵，只用在刀刃上'],
                  ])));
              },
            },
            { label: '📼 外部工具为什么走快照', render: snapSim },
            {
              label: '🧮 三条统计纪律', render(el) {
                el.append(cards([
                  { icon: '🙈', title: '标准答案不进模型输入', html: '标准答案只在评分阶段才接进来。被测的 Agent 全程看不到它，否则就成了开卷考试，分数没有意义。', tone: 'yellow' },
                  { icon: '🧾', title: '技术失败不摘出分母', html: '超时、报错的题带着空结果走完聚合，照样算一道题。环境问题可以单独归类、自动重跑，但不能从分母里悄悄消失。', tone: 'red' },
                  { icon: '✂️', title: '流程问题和能力问题分开记', html: '开发场景把「测试成功率」（题有没有顺利跑完）和「Case 通过率」（跑完的答得对不对）拆成两个数，免得把环境的锅算到模型头上。', tone: 'blue' },
                ]));
              },
            },
            { label: '🎯 模型裁判自己准不准', render: judgeCalib },
          ])),

        section('怎么把一轮评测提速 10 倍以上',
          beforeAfter({
            before: { title: '一轮很慢', html: '<ul><li>30 条用例跑一轮要 <b>3 到 4 个小时</b></li><li>一题一题排队跑</li><li>每次工具调用都真实打到下游</li><li>能用脚本判的检查，也在等模型裁判</li><li>沙箱起不来、反复重试，时间耗在环境上</li></ul>' },
            after: { title: '单轮效率提升 10 倍以上', html: '<ul><li><b>评分分层：</b>路由、工具调用、AST 等价全改脚本判；硬规则没过的题不再送裁判</li><li><b>录制回放：</b>外部调用按指纹返回快照，不打下游</li><li><b>并发执行：</b>每题独立会话、独立沙箱，互不依赖；并发数按模型限流和沙箱配额定，被限流就退避重试</li><li><b>去掉无效耗时：</b>修掉反复重试、沙箱启动失败；环境失败单独归类</li></ul>' },
          }),
          callout('warn', '关于「10 倍」这个数', '优化前的绝对值有记录：30 条用例一轮 3 到 4 小时。优化后一轮具体是多少分钟，手头资料里还是待填项，所以这一页只写「10 倍以上」，不替它编一个数。要把话说实，得拆成<b>环境准备、Agent 执行、评分</b>三段各报前后耗时，同一批题跑几轮取中位数。'),
          callout('pit', '一个容易说错的地方', '提速不是靠「把模型的回答缓存起来」。被测 Agent 每次都是真实推理，回放的只是<b>外部工具的返回值</b>。如果连推理都缓存了，回归就没有意义了：你测到的永远是上一次的答案。')),

        section('评测自己的缺点：如实讲', { hint: '这一节的数都是团队口径' },
          h('p', { html: '一套评测最危险的状态，是分数很高、大家很放心，但其实题太简单。下面这些是团队复盘里自己列出来的短板。 ' }, team()),
          bars(scope, { max: 291, items: [
            { label: '运维题集（旧版）总题数', value: 291, display: '291 条', tone: 'gray' },
            { label: '其中答案就在报错原文里', value: 241, display: '241 条（82.82%）', note: '更像「找答案」，不像「推理」', tone: 'warn' },
          ] }),
          h('div', { style: { marginTop: '14px' } }, scrollX(h('div', { class: 'eb-weak' }, table(['短板', '具体表现', '打算怎么补'], [
            ['题太容易，区分度不够', '大部分题能从报错原文或工具结果里直接找到答案，证明不了复杂的因果推理。题集从 291 条换到 206 条后，分数反而升到 96.12%：水位高不等于能力强', '全过的题降级成回归题；能力集另补难题'],
            ['好 case 多，坏 case 少', '题集大量来自人工打标的好 case，很多坏 case 已经找不到真实原因；个别引擎的打标样本少', '靠线上 Badcase 自动挖掘持续补'],
            ['覆盖有硬缺口', '有些前端页面类的资源暂时没法做快照，性能诊断的评测接不进来；找数题集只有十几道，每类约 3 道', '题的制作成本高，还没有好办法'],
            ['口径多，容易误读', '同一个场景有好几个版本的分数（题集换过、分母不同）。不同版本的分数不能直接比', '先把口径表定死，再谈涨跌'],
            ['流程失败和能力问题没完全分开', '开发场景已经拆成两个数，其他场景仍容易把环境失败算进模型能力', '把拆分推广到其他场景'],
            ['Badcase 挖掘还不稳', '上报、打标、规则误判都出过问题，第一周数据直接不可用；召回和准确率还没有稳定基线', '继续校准'],
            ['缺少对题集本身的评估', '丰富度、多样性、区分度没有成体系的标准', '还在调研业界方案'],
          ])))),
          callout('info', '除了评测本身，还有稳定性的长尾', '评测要在真实链路上跑，链路不稳，评测也跟着抖。团队复盘里反复出现的是四类：Gateway 太重、沙箱冷启动与容量、并发交接、模型依赖。所以前面才强调「流程失败」和「能力问题」要分开记。')),

        section('考考你',
          quiz({ q: 'Agent 写的 SQL 和标准答案字面上不一样。评测该怎么判？', opts: [
            { t: '字面不一样就判错，这样最严格', why: '这样会把大量正确答案冤枉成错的。换个方言函数、加个别名、条件换个顺序，意思都没变。' },
            { t: '两边都解析成 AST 比语义；认不出来的，能执行就再比执行结果', ok: true, why: 'AST 归一化能认出「写法不同、意思相同」。换了结构认不出来的，靠执行结果兜底，关键的题多换几组数据。' },
            { t: '交给模型裁判，看着差不多就算对', why: '能用代码确定判的，不交给模型。模型裁判更慢、更贵，还可能把只差一个 OR 的错误 SQL 看成「差不多」。' },
          ] }),
          quiz({ q: '一轮评测 30 道题，其中 2 道因为沙箱超时没跑出结果。通过率的分母是多少？（演示数据）', opts: [
            { t: '28。没跑出结果的不算', why: '把跑挂的题摘掉，通过率就虚高了。而且「哪些题该摘」很容易变成挑着摘。' },
            { t: '30。技术失败带着空结果走完全程，留在分母里', ok: true, why: '这是流水线的纪律。环境问题可以单独归类、自动重跑，但不能从分母里消失。' },
            { t: '30，并且这 2 道直接记成「Agent 答错了」', why: '分母对了，归类不对。环境失败要和能力问题分开记，否则会把环境的锅算到模型头上。' },
          ] }),
          quiz({ q: '运维场景的诊断准确率是 96.6%（团队口径）。这能说明 Agent 的诊断能力很强吗？', opts: [
            { t: '能，96.6% 已经非常高了', why: '分数高不高，要先看题难不难。' },
            { t: '不能直接说明。得先看题的区分度', ok: true, why: '旧题集 291 条里有 241 条，答案能从报错原文里直接找到。这种题全过，只说明「简单题上很稳」。所以全过的题要降级成回归题，另补难题。' },
            { t: '不能，因为模型裁判打的分不可信', why: '问题不在裁判，在题。裁判有人工复核校准，但题太容易的话，裁判再准也分不出好坏。' },
          ] })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「平台 Agent 的评测底座是我从 0 到 1 搭的，沉淀了 <b>43 例</b>自动化准出 Case。题来自域内 Case、线上 Badcase 和用户反馈。评分先硬后软：SQL 和代码解析成 AST 比语义，开放问题才交给模型裁判，人工复核做校准。整条流水线是输入、模型、解析、评分、人工复核，单轮评测效率提升 <b>10 倍以上</b>。」'),
          callout('pit', '别踩的三个坑', '<b>① 把团队的数说成自己的。</b>611 条评测集、96.6% 这些要先说「这是团队口径，我参与的是评测数据治理和评分落地」。<br><b>② 10 倍只报倍数。</b>面试官会当场心算，必须能说出优化前后两个绝对耗时。<br><b>③ 说「用了缓存，模型不用再推理」。</b>回放的只有外部工具的返回值，Agent 的推理每次都是真的。')));
    },
  });
})();
