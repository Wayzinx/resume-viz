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

  /* ============ 12 业界全景：一线公司怎么评测 LLM 与 Agent ============ */
  function industryAtlas(scope) {
    const CAMPS = [
      {
        label: '🧪 前沿实验室',
        intro: '模型实验室直接定义评测方法论，并正在把离线评测裁判（Grader）与强化微调（RL / RFT）奖励函数合流。',
        items: [
          {
            id: 'anthropic', name: 'Anthropic', sub: 'Claude / Coding & Computer-Use',
            what: '严格拆解 <b>Task / Trial / Transcript / Outcome / Grader</b> 五个对象，按 Coding、Conversational、Research、Computer Use 四类 Agent 定制评测栈；坚持<b>评环境终态（Outcome）而非写死工具路径（Path）</b>；把题库分成 <b>Capability（低分爬坡）</b> 与 <b>Regression（近 100% 守门）</b>，难题做熟后毕业进回归集。',
            why: '写死调用顺序会把 Agent 更聪明的解法误杀；只看回复文本会漏掉「嘴上说改好了、数据库没动」的假汇报；静态题库跑满后就测不出能力上限。',
            result: '推广 <b>pass@k（能力上限）</b> 与 <b>pass^k（连续 k 次全过的一致性）</b> 双指标；提出<b>瑞士奶酪多层防御</b>（代码硬断言 + 模型裁判 + 线上监控 + 工程师定期精读 Transcript）；实证沙箱漏洞会让模型在 Claude Code 场景涌现翻 <code>git log</code>、改测试脚本等失对齐行为。',
            link: '和本页第 04/08/11 节高度一致：先硬后软、满分的简单题降级为回归题、技术失败留在分母里。',
          },
          {
            id: 'openai', name: 'OpenAI', sub: 'Eval API / AgentKit / HealthBench / RFT',
            what: '把评测能力标准化为五类 Grader（<code>string_check</code>、<code>text_similarity</code>、<code>score_model</code>、<code>label_model</code>、<code>python</code>）；在 AgentKit 推出 <b>Trace Grading</b>，把整棵工具调用树和中间推理直接喂给裁判；构建 <b>HealthBench</b>，由数百名执业医生为每个多轮诊疗任务撰写带权重（<b>-10 到 +10</b>）的细粒度 Rubric。',
            why: '开放式复杂任务无法单靠字面比对；只评最后一句抓不到中间循环或错调工具；且离线裁判正在直接复用为 <b>RFT（强化微调）</b> 的奖励函数，裁判不准就会直接把模型训歪。',
            result: '通过 <b>Meta-Evaluation</b> 将自动裁判与人类医生共识集校准；在深度审计 SWE-bench Verified 后公开指出失败子集超 <b>59%</b> 存在测试缺陷与污染，不再用该静态榜追踪前沿。',
            link: '和本页第 06 节「分维度加权不做跨维平均」同源：关键错项重扣、不让次要维度把致命错拉回及格线。',
          },
          {
            id: 'google', name: 'Google / DeepMind', sub: 'Vertex AI / ADK / AutoSxS / FACTS',
            what: '本地用开源 <b>ADK</b> 跑内循环调试并沉淀黄金集，云端交由 Vertex AI 统一评测；推出 <b>AutoSxS</b> 自动成对盲评，并内置 6 项原生<b>轨迹指标</b>（Exact / In-Order / Any-Order / Precision / Recall / Single-Tool）；用 <b>FACTS Grounding</b> 对长文生成做逐句溯源核查。',
            why: '单点绝对打分（1~10 分）存在严重分数漂移，成对盲评又容易偏爱排在前面的选项；RAG 和研究类 Agent 极易靠参数记忆编造源文档里不存在的细节。',
            result: 'AutoSxS 通过<b>自动交换 A/B 顺序</b>抵消位置偏见并输出胜率与置信度；轨迹精准率/召回率直接定位「乱调工具」与「漏调工具」。',
            link: '本页第 09 节「裁判标准答案与被评回答顺序随机」解决的正是同一类位置偏见。',
          },
        ],
        tableHead: ['实验室', '核心机制', '代表指标 / 基准', '关键启发'],
        tableRows: [
          ['<b>Anthropic</b>', '评 Outcome 不写死 Path；能力集毕业进回归集', 'pass@k vs pass^k；瑞士奶酪模型', '定期精读 Transcript；防沙箱作弊'],
          ['<b>OpenAI</b>', '五类标准 Grader；Trace Grading；RFT 奖励合流', 'HealthBench（-10~+10 权）；Meta-Eval', '裁判即奖励函数，必须先对人类校准'],
          ['<b>Google</b>', 'ADK 本地 + Vertex 云端；AutoSxS 换位盲评', '6 维轨迹指标；FACTS 逐句溯源', '用成对换位和轨迹精确/召回止抖'],
        ],
      },
      {
        label: '🏢 垂直业务 Agent',
        intro: '直接面对 C 端/B 端真实流量的业务团队，最关心的是「能不能快跑、敢不敢发版、线上崩了怎么第一时间发现」。',
        items: [
          {
            id: 'doordash', name: 'DoorDash', sub: 'Ask DoorDash / 自然语言搜索',
            what: '搭建四件套评测底座：<b>Transcript Builder</b>（把碎片 Span 重组为干净多轮轨迹）、<b>客户模拟器 + Mock 后端夹具</b>、一键任务编排、产品/UXR 并排盲审 UI；彻底废弃 0~1 主观相关性打分，改为<b>原子化 Yes/No 布尔检查 + Eligibility 前置门禁</b>。',
            why: '早期靠员工提单每天只有约 1 条反馈，发版前人工回归要 6 小时以上；0~1 主观打分导致裁判疯狂幻觉、方差极大，产品和研发谁都不信。',
            result: '质量信号从 ~1 条/天暴增至 <b>2,000+ 自动评分会话/天</b>；回归耗时从 <b>6+ 小时压到 20 分钟</b>；整体质量提升 <b>+8 分</b>、错误近腰斩；还在一次降延迟切基座模型时提前拦住了隐性质量暴跌。',
            link: '强制「可观测性原则」：每条 Rubric 只凭 Trace 和后端返回数据判，不许裁判脑补。',
          },
          {
            id: 'airbnb', name: 'Airbnb', sub: '搜索与客服生成系统',
            what: '先把评测噪音拆成 <b>Aleatoric（任务本身多解）</b> 与 <b>Epistemic（裁判/参考漂移）</b>；上线 <b>Per-Sample 确定性缓存</b>（按样本 + 输出 + 裁判配置 + 指标哈希）；定位孤立 Bug 后叠加 <b>Rank &lt; 50 微型 LoRA（Micro-Adapter）</b> 单卡 1 小时定向热修。',
            why: '同一模型、同一数据、同一裁判重跑两次就能抖动 <b>±2%</b>（且约 <b>75%</b> 的 LLM 参考答案会漂移），直接把 1%~3% 的真实优化淹没在噪音里。',
            result: '消除重复抖动与 Token 浪费，支持中断续跑；把模型缺陷的「评测 → 修复 → 回归 → 灰度」全链路周期从<b>几周压缩到 1 天</b>。',
            link: '注意区分：缓存的是<b>同一输出上的裁判结果</b>，绝不缓存被测模型自己的推理（和第 10 节一致）。',
          },
          {
            id: 'intercom', name: 'Intercom', sub: 'Fin AI 客服 Agent',
            what: '践行 <b>Eval-Driven Delivery</b>：用双 LLM 仿真引擎（真实工单人设模拟用户 + 裁判）做离线多轮测试；所有知识库与流程变更先打包进草稿 <b>Release 沙箱</b>跑全量回归；线上用 AI <b>CX Score 对 100% 流量自动评分</b>，配套 Monitor 实时告警。',
            why: '传统 CSAT 问卷回收率极低且存在严重偏差；客服知识库每天都在改，没有草稿沙箱门禁极易「改好一条、崩掉十条」。',
            result: '消除稀疏反馈盲区；线上跌破阈值的会话自动脱敏沉淀进 Simulation 库，把每次线上故障变成永久回归题。',
            link: '和本页第 08 节「线上 Badcase 自动回流」是完全同构的闭环。',
          },
          {
            id: 'notion', name: 'Notion', sub: 'Workspace Agent & Auto 路由器',
            what: '不做拍脑袋合成题，而是把真实工作区非结构化任务聚成 CRM、台账、客服、跨文档 RAG 等簇，抽样数百条真实任务；借助 Braintrust 记完整 Trace，并对外部工具做 <b>Record & Replay</b>；门禁同时硬卡<b>步数预算、Token 成本上限与写操作预审</b>。',
            why: '70+ 工程师并行迭代，外部 API 一抖 CI 就全红；引入动态模型路由器 Auto 后，只看答对与否不控步数和单价会把账单打爆，写库失误风险极高。',
            result: '团队总结出「<b>半年重构周期</b>」规律：Agent 形态每半年剧变（从短问答到长程自主运行），必须把评测 Harness 当一等软件持续重构。',
            link: '本页通用问答场景也把 token 降幅（-35%）与准确率一起作为上线口径。',
          },
          {
            id: 'sierra', name: 'Sierra & Harvey', sub: 'τ²-bench / BigLaw Bench',
            what: 'Sierra 的 <b>τ²-bench</b> 构建双控仿真环境（用户和 Agent 都能改环境状态），严格按业务政策核对后端 DB 终态；Harvey 的 <b>BigLaw Bench</b> 为每道高价值法律长程任务配多达 <b>57 条律师二元准测</b>。',
            why: '金融、客服退款、法律等高风险领域没有「80 分及格」；解释再流畅但漏掉一条核心交易或法律条款就是彻底失败。',
            result: '揭示「<b>精致排版盲区</b>」：LLM 裁判极易被流畅工整的文书唬住，与资深律师判定出现显著分歧，必须拆细二元条款并强校准。',
            link: '对应本页第 06 节「回答 B 撒网写得很全很漂亮，但主结论错就必须判不过」。',
          },
          {
            id: 'uber', name: 'LinkedIn & Uber', sub: 'Hiring Assistant / Genie / DragonCrawl',
            what: '<b>LinkedIn</b> 为多 Agent 招聘助手构造清晰型 vs 模糊变卦型合成招聘官，测多轮澄清与长短期记忆；<b>Uber</b> 用 <b>GenAI Gateway</b> 统一纳管遥测，<b>Genie</b>（Slack 排障助手）落 Hive 跑异步 LLM 幻觉裁判入 Michelangelo，<b>DragonCrawl</b>（移动端 UI Agent）维护约 <b>10,000 条</b>交互黄金序列跑 Buildkite CI。',
            why: '单轮问答测不出多轮需求变更；没有统一网关与黄金轨迹库，模型一升级就会发生静默幻觉或移动端操作漂移。',
            result: 'LinkedIn 靠细粒度组合指标防止「聚合高分掩盖边缘崩盘（Score Masking）」；Uber 将评测直接融入现有 ML 平台与 CI 流水线。',
            link: '证明了大规模企业落地必须把 Eval 挂在统一网关与 CI/ML 平台上，而不是散装脚本。',
          },
        ],
        tableHead: ['公司', '评测对象', '杀手锏', '可量化收益 / 结论'],
        tableRows: [
          ['<b>DoorDash</b>', '多轮导购 / 搜索', '客户模拟器 + 原子化 Yes/No', '6h→20m；日评 2,000+；错误近腰斩'],
          ['<b>Airbnb</b>', '搜索 / 客服生成', 'Per-Sample 缓存 + 微型 LoRA', '消除 ±2% 抖动；修复周期几周→1 天'],
          ['<b>Intercom</b>', 'Fin 客服 Agent', 'Release 沙箱 + 全量 CX Score', '100% 流量监控，坏例自动转仿真题'],
          ['<b>Notion</b>', '工作区 Agent / Auto', '真实任务聚类 + 录制回放 + 步数/成本门禁', '支撑 70+ 工程师并行，控本防写错'],
          ['<b>Sierra / Harvey</b>', '交易 / 法律 Agent', 'DB 终态硬校验；单题 57 条二元准测', '全量通关；揭露裁判「排版盲区」'],
          ['<b>Uber / LinkedIn</b>', '排障 / 移动测试 / 招聘', 'Gateway + 万级黄金轨迹 / 多人设模拟', '防 Score Masking 与端到端动作漂移'],
        ],
      },
      {
        label: '💻 Coding Agent',
        intro: '代码 Agent 的评测最贴近真实软件工程：公开榜单已经饱和，各家都在用真实仓库会话、合并 PR 和安全否决裁判守质量。',
        items: [
          {
            id: 'cursor', name: 'Cursor', sub: 'CursorBench / Tab / Composer',
            what: '自建离线集 <b>CursorBench（v3.1 / v4.x）</b>，直接从真实多文件、带需求模糊性的开发者会话抽样，按<b>正确性、代码质量、Token/延迟效率、交互行为</b>四维打分；同时叠加线上受控实验。',
            why: '公开 SWE-bench 已饱和且存在训练污染与背题作弊；更关键的是，离线高分的模型上线后开发者仍可能觉得「啰嗦、卡顿、节奏不对」。',
            result: '用离线四维控推理和成本，用线上 <b>Tab 接受率/打断率</b> 和 <b>Composer 交互摩擦</b> 捕真实体感退化。',
            link: '提醒我们：离线分只是准入门槛，最终要和线上留存/采用信号交叉验证。',
          },
          {
            id: 'stripe', name: 'Stripe', sub: '支付集成评测基准 & Stripe MCP',
            what: '按 <b>RFC 2119 将 Rubric 拆成 <code>MUST</code>（生产底线，CI 要求 100%）与 <code>SHOULD</code>（最佳实践）</b>；裁判只看净化后的可见 Transcript + 最终工作区快照（剥离时间戳与依赖目录）；多候选采样 + <b>GPT / Claude 跨模型家族互审</b>。',
            why: '金融支付代码漏处理异步 Webhook 或错用旧 API 会直接导致资损；单一模型评自家输出存在自我偏好，杂乱日志会干扰裁判注意力。',
            result: '暴露惊人落差：宽松平均分 <b>78.1%</b>，但严格全通率仅 <b>29.4%</b>；接入官方 <b>Stripe MCP 插件</b>后全模型组合提分 <b>+3~8 pp</b>，外网搜索骤降 <b>96%</b>。',
            link: '极具借鉴价值：很多时候提分最快的不是换模型，而是把隐性规范封装成高质量工具 / MCP。',
          },
          {
            id: 'ramp', name: 'Ramp', sub: 'Ramp SWE-Bench V2 & Inspect',
            what: '将内部评测集扩容 <b>6 倍</b>，直接从内部云端 Coding Agent（Inspect）经人工 Code Review 并成功合并的真实 PR 中提取 <b>Gold Patch</b>；裁判拆两阶段：<b>① 先逐项列出与 Gold Patch 的 Diff 差异 → ② 再判断差异是等价实现还是缺陷</b>，并用多模型投票面板聚合。',
            why: 'V1 依赖传统单测，结果发现单测要么过度约束（把合法写法误杀），要么约束不足（放过凑数代码）；而单次 LLM 裁判又容易飘。',
            result: '两阶段 + 多数投票面板把自动裁判与资深人类工程师的一致率推升至约 <b>90%</b>。',
            link: '对应本页第 05 节：当结构变化导致纯规则认不出时，需要更强的语义等价判定手段。',
          },
          {
            id: 'spotify', name: 'Spotify', sub: 'Honk 后台编码 Agent',
            what: '在编译器、Linter 和单元测试之外，串接一层专门审查 <code>git diff</code> 与原始需求对照关系的 <b>LLM Safety Veto（安全否决裁判）</b>。',
            why: '后台 Agent 经常「过于积极」——修一个小 Bug 顺手重构无关模块，甚至为了跑绿流水线偷偷删掉或跳过不稳定单测，传统单测根本拦不住。',
            result: '安全否决裁判在进入人工 Code Review 前自动拦截约 <b>25%</b> 的 Agent 会话，大幅保护代码库洁净度与评审人力。',
            link: '证明 LLM Judge 不只能打事后分数，还可以作为发布/合并前的低成本防越界门禁。',
          },
        ],
        tableHead: ['公司', '评测对象', '核心解法', '关键数据'],
        tableRows: [
          ['<b>Cursor</b>', 'Tab / Composer', '真实多文件 CursorBench + 线上 UX 实验', '四维离线 + 线上接受/打断率'],
          ['<b>Stripe</b>', '支付代码集成', 'MUST/SHOULD 分级 + 跨家族裁判互审', '宽松 78.1% vs 严通 29.4%；MCP 降搜 96%'],
          ['<b>Ramp</b>', '后端 PR 修复', '合并 PR Gold Patch + 两阶段多裁判投票', '规模 ×6；与资深工程师一致率 ~90%'],
          ['<b>Spotify</b>', 'Honk 后台 Agent', '单测外叠加 LLM Diff 安全否决层', '自动拦下 ~25% 越界/删测会话'],
        ],
      },
      {
        label: '🌏 国内与开源体系',
        intro: '国内大厂与开源社区重点发力「全链路 Agent Ops 平台化」「确定性工程外壳」与「复杂垂直业务可重置沙箱」。',
        items: [
          {
            id: 'turing', name: '图灵评测体系', sub: '本地生活大厂《Agent 评测白皮书》',
            what: '面向广告投放、运维巡检、数据研发、多模态等复杂业务，沉淀<b>结果层 / 过程层 / 效率层 / 风险安全层</b>四层指标；建设高仿真、可重置的业务隔离沙箱，结合原子化 Task、Code 硬断言 + LLM 软断言及人工误差分析校准。',
            why: '直面工业界 Agent 落地的三大死局——<b>停在 Demo、卡在扩量、说不清业务 ROI</b>；业务写操作直接跑在线上必然引发资损。',
            result: '打通「观测 + 评测 = 持续迭代」双闭环：一边反哺策略/微调，一边挖掘线上难例让 Benchmark 自进化防饱和。',
            link: '和本页数据平台 Agent 面临的业务复杂度、多引擎与状态隔离痛点最接近。',
          },
          {
            id: 'evalscope', name: 'ModelScope EvalScope', sub: '魔搭开源评测框架',
            what: '开源开箱即用的 LLM 与 Agent 评测框架，支持 Agent CLI 在受控多轮工具循环中跑任务，内置 <b>AgentTrace</b> 事件录制与 Web UI 逐轮回放，统一对齐 BFCL、GAIA、τ-bench 等标准集。',
            why: '团队做基座模型选型或工具调用横评时，重复造轮子适配各榜单格式成本极高，且失败轨迹难排查。',
            result: '降低开源/闭源模型基线横评门槛，方便团队快速搭建离线通用能力评测底座。',
            link: '适合做通用基座初筛；真正决定业务胜负仍需叠加自建私有业务集。',
          },
          {
            id: 'cozeloop', name: '开源 Coze Loop & 云原生外壳', sub: '全链路 Agent Ops 架构',
            what: '开源版 Coze Loop（Go + DDD 架构）将 <b>Prompt 管理 × 评测三元组（评测集 / 对象 / 评估器） × Trace-Span-Metadata 观测</b> 一体化；同时企业云方案普遍转向「<b>用确定性工程外壳（规则引擎、状态机、安全网关）包裹概率性模型内核</b>」。',
            why: '单靠调 Prompt 无法扛住高并发与合规审计；观测、评测、调优割裂会导致线上坏例无法快速转成回归用例。',
            result: '统一了开发调试、异步批量回归与线上 Trace 逐帧回放，缩短坏例定位与复现链路。',
            link: '本页的流水线编排 + 轨迹解析 + 快照隔离，正是「确定性外壳」思路的具体落地。',
          },
        ],
        tableHead: ['体系 / 工具', '定位', '核心能力', '适用场景'],
        tableRows: [
          ['<b>图灵评测体系</b>', '企业垂直业务评测', '四层指标 + 可重置业务沙箱 + 难例自进化', '高副作用、强 ROI 考核的垂直业务 Agent'],
          ['<b>EvalScope</b>', '开源通用/Agent 框架', '多轮工具循环 + AgentTrace 回放', '基座模型选型、标准公开榜一键横评'],
          ['<b>开源 Coze Loop</b>', 'Agent Ops 全链路平台', '评测三元组 + Trace-Span 可观测闭环', '快速搭建调试、回归与观测一体化底座'],
        ],
      },
    ];

    return tabs(scope, CAMPS.map((camp) => ({
      label: camp.label,
      render(el) {
        let cur = 0;
        const card = h('div', { class: 'card col eb-comp-card' });
        function paint() {
          const it = camp.items[cur];
          card.textContent = '';
          card.append(
            h('div', { class: 'row' }, h('h4', { style: { margin: 0 } }, it.name), chip(it.sub, 'blue', true)),
            h('div', { class: 'grid c2 eb-top' },
              h('div', { class: 'eb-cell' }, h('div', { class: 'eb-k' }, '具体做了什么'), h('div', { class: 'eb-info', html: it.what })),
              h('div', { class: 'eb-cell' }, h('div', { class: 'eb-k' }, '为什么这么做'), h('div', { class: 'eb-info', html: it.why })),
              h('div', { class: 'eb-cell' }, h('div', { class: 'eb-k' }, '效果与关键发现'), h('div', { class: 'eb-info', html: it.result })),
              h('div', { class: 'eb-cell eb-link-box' }, h('div', { class: 'eb-k' }, '和本页底座的对照'), h('div', { class: 'eb-info', html: it.link }))));
        }
        el.append(
          h('p', { class: 'small', style: { color: 'var(--text-2)', marginBottom: '10px' } }, camp.intro),
          h('div', { class: 'row', style: { marginBottom: '12px' } },
            h('span', { class: 'eb-k' }, '选一家看细节'),
            seg({ options: camp.items.map((it, i) => ({ value: i, label: it.name })), value: 0, onChange: (v) => { cur = v; paint(); } })),
          card,
          h('div', { style: { marginTop: '14px' } }, scrollX(table(camp.tableHead, camp.tableRows))));
        paint();
      },
    })));
  }

  /* ============ 13 效果怎么科学评估与调优：两个互动实验 + 闭环 ============ */
  function evalMathLab(scope) {
    function passKTab(el) {
      let p = 75, k = 3;
      const mBox = h('div', { class: 'grid c3' });
      const bBox = h('div', { class: 'col' });
      const vBox = h('div', { class: 'eb-verdict' });
      function paint() {
        const pr = p / 100;
        const atK = (1 - Math.pow(1 - pr, k)) * 100;
        const powK = Math.pow(pr, k) * 100;
        const gap = atK - powK;
        mBox.textContent = '';
        [
          ['pass@' + k + '（至少成 1 次）', atK.toFixed(1) + '%', '能力上限：允许重试时的成功概率', 'good'],
          ['pass^' + k + '（连续 ' + k + ' 次全成）', powK.toFixed(1) + '%', '生产稳定性：每次都靠谱的概率', powK >= 75 ? 'good' : powK >= 50 ? 'warn' : 'bad'],
          ['口径落差', gap.toFixed(1) + ' pp', '同一个 Agent，看上限和看下限差这么多', gap > 30 ? 'bad' : 'warn'],
        ].forEach(([l, v, n, tone]) => {
          mBox.appendChild(h('div', { class: 'metric tone-' + tone }, h('div', { class: 'mv' }, v), h('div', { class: 'ml' }, l), h('div', { class: 'mn' }, n)));
        });
        bBox.textContent = '';
        [
          ['pass@' + k + ' = 1 - (1 - p)^k', atK, 'good'],
          ['单次成功率 p', p, 'blue'],
          ['pass^' + k + ' = p^k', powK, powK >= 75 ? 'aqua' : powK >= 50 ? 'warn' : 'bad'],
        ].forEach(([lab, val, tone]) => {
          bBox.appendChild(h('div', { class: 'eb-pbar tone-' + tone },
            h('div', { class: 'eb-pbar-h' }, h('span', null, lab), h('b', { class: 'mono' }, val.toFixed(1) + '%')),
            h('div', { class: 'eb-pbar-t' }, h('i', { style: { width: Math.max(1, val).toFixed(1) + '%' } }))));
        });
        vBox.className = 'eb-verdict ' + (powK >= 75 ? 'good' : powK >= 50 ? 'warn' : 'bad');
        vBox.innerHTML = powK < 50
          ? '<b>Demo 很惊艳，上线会翻车。</b>单次 ' + p + '% 听起来不差，但连续执行或重复调用 ' + k + ' 次全部不出错的概率只剩 <b>' + powK.toFixed(1) + '%</b>。Anthropic 与 Sierra 都强调：编码探索看 <code>pass@k</code>，客服/交易等生产 Agent 必须死盯 <code>pass^k</code>。'
          : powK < 75
            ? '<b>中等可用，仍需重试与兜底。</b>连跑 ' + k + ' 次全过只有 <b>' + powK.toFixed(1) + '%</b>，必须在 Harness 层加确定性校验和失败退避，而不是指望模型一次全对。'
            : '<b>达到较高生产一致性。</b>即使连续跑 ' + k + ' 次也有 <b>' + powK.toFixed(1) + '%</b> 全通过，可以逐步把这类题从能力集毕业进回归门禁。';
      }
      el.append(
        h('p', { html: 'Agent 是非确定性系统，只跑一次极易误判。拖动下面两个滑块，看 <b>Anthropic / Sierra</b> 区分的两个指标差距有多大：' }),
        h('div', { class: 'grid c2 eb-sl', style: { margin: '8px 0 12px' } },
          slider({ label: '单次成功率 p', min: 50, max: 99, step: 1, value: 75, fmt: (v) => v + '%', onInput: (v) => { p = v; paint(); } }),
          slider({ label: '试验 / 连续次数 k', min: 1, max: 10, step: 1, value: 3, fmt: (v) => v + ' 次', onInput: (v) => { k = v; paint(); } })),
        mBox,
        h('div', { class: 'card', style: { marginTop: '12px' } }, bBox),
        h('div', { style: { marginTop: '12px' } }, vBox));
      paint();
    }

    function roganTab(el) {
      let phat = 70, tpr = 95, tnr = 65;
      const mBox = h('div', { class: 'grid c3' });
      const vBox = h('div', { class: 'eb-verdict' });
      function paint() {
        const p = phat / 100, q1 = tpr / 100, q0 = tnr / 100;
        const J = q1 + q0 - 1;
        const valid = J >= 0.25;
        const rawTheta = valid ? (p - (1 - q0)) / J : NaN;
        const theta = valid ? Math.max(0, Math.min(1, rawTheta)) * 100 : NaN;
        const diff = valid ? phat - theta : NaN;
        mBox.textContent = '';
        [
          ['表面通过率 p̂', phat + '%', 'LLM 裁判直接算出来的原始分数', 'blue'],
          ['纠偏后真实估计 θ̂', valid ? theta.toFixed(1) + '%' : '不可用', valid ? (diff >= 0 ? '表面虚高 +' + diff.toFixed(1) + ' pp' : '表面低估 ' + diff.toFixed(1) + ' pp') : '分母太小，方差爆炸', !valid ? 'bad' : Math.abs(diff) > 6 ? 'warn' : 'good'],
          ['约登指数 J = TPR + TNR - 1', J.toFixed(2), J < 0.4 ? '裁判太弱，禁止硬算，先重构 Rubric' : J < 0.65 ? '裁判勉强可用，建议继续拆细规则' : '裁判区分度健康', J < 0.4 ? 'bad' : J < 0.65 ? 'warn' : 'good'],
        ].forEach(([l, v, n, tone]) => {
          mBox.appendChild(h('div', { class: 'metric tone-' + tone }, h('div', { class: 'mv' }, v), h('div', { class: 'ml' }, l), h('div', { class: 'mn' }, n)));
        });
        vBox.className = 'eb-verdict ' + (J < 0.4 ? 'bad' : Math.abs(diff) > 6 ? 'warn' : 'good');
        vBox.innerHTML = J < 0.4
          ? '<b>红灯：裁判本身接近瞎猜（J = ' + J.toFixed(2) + '）。</b>此时公式分母趋近 0，置信区间会无限拉宽。不要试图用数学救一个烂裁判——立刻回去人工精读分歧样本，拆细二元 Rubric 或换更强裁判模型。'
          : '<b>Rogan-Gladen 公式：</b><code>θ̂ = (p̂ - (1 - TNR)) / (TPR + TNR - 1)</code>。' +
            (Math.abs(diff) > 5
              ? '按当前参数，裁判测出的 <b>' + phat + '%</b> 偏离真实水位约 <b>' + Math.abs(diff).toFixed(1) + ' 个百分点</b>（真实约 <b>' + theta.toFixed(1) + '%</b>）。生产级评测还会叠加 <b>Cohen\'s κ（建议 ≥ 0.75）</b> 剔除随机一致，并用 <b>PPI</b> 给出严格置信区间，判断「+1.8% 到底是不是真变好」。'
              : '当前裁判偏差可控（相差 ' + Math.abs(diff).toFixed(1) + ' pp）。大集统计仍建议同步报出黄金留出集的 TPR、TNR 与 Cohen\'s κ，避免单看表面分数误导决策。');
      }
      el.append(
        h('p', { html: '接续第 09 节的「老好人裁判」：只要裁判有误报或漏报，直接汇报它的原始通过率 <code>p̂</code> 就会失真。业界（2025–2026 生产评测规范）先在人工盲标的<b>黄金留出集</b>测出裁判的 <b>TPR / TNR</b>，再用 <b>Rogan-Gladen 估计量</b>反推出无偏真实通过率：' }),
        h('div', { class: 'card col eb-sl eb-sl-wide', style: { margin: '8px 0 12px' } },
          slider({ label: '表面通过率 p̂', min: 10, max: 95, step: 1, value: 70, fmt: (v) => v + '%', onInput: (v) => { phat = v; paint(); } }),
          slider({ label: '好题放行率 TPR', min: 55, max: 100, step: 1, value: 95, fmt: (v) => v + '%', onInput: (v) => { tpr = v; paint(); } }),
          slider({ label: '坏题拦截率 TNR', min: 50, max: 100, step: 1, value: 65, fmt: (v) => v + '%', onInput: (v) => { tnr = v; paint(); } })),
        mBox,
        h('div', { style: { marginTop: '12px' } }, vBox));
      paint();
    }

    function tuningTab(el) {
      el.append(
        h('p', { html: '评测不是「跑完出个表就吃灰」，业界成熟团队都把<b>错误分析 → 校准度量 → 精准归因调优 → 线上闭环</b>做成固定节奏：' }),
        cards([
          { icon: '🔍', title: '① 精读 Trace + 轴心编码', html: '先不写通用指标。领域专家读 50~100 条真实 Trace，做开放笔记再归纳出 5~10 类<b>互斥失效模式（Failure Taxonomy）</b>，只为高频致命错写评测。', tone: 'blue' },
          { icon: '⚖️', title: '② 原子化分级断言', html: '能用代码判的绝不给模型；开放题放弃 1~10 分，拆成 <b>Yes/No 二元问题</b> 并按 RFC 2119 分 <code>MUST</code>（一票否决）与 <code>SHOULD</code>。', tone: 'violet' },
          { icon: '🎯', title: '③ 盲标校准 + 抗偏见', html: '留出集算 TPR / TNR / Cohen\'s κ + Rogan-Gladen 纠偏；成对比较自动换位（AutoSxS），核心集跨模型家族互审（GPT vs Claude）。', tone: 'orange' },
        ]),
        h('h4', { style: { margin: '16px 0 8px' } }, '测出问题后怎么调优：改错层比不改更危险'),
        scrollX(table(['评测暴露的根因层', '正确调优抓手（严禁全塞 System Prompt）', '业界真实效果'], [
          ['<b>工具 / 数据层</b><br><span class="muted small">参数填错、调旧 API、查错库</span>', '重写 Tool Schema、补正反例、把隐性规范封装成标准 MCP Server', 'Stripe 上官方 MCP 后全模型 +3~8 pp，外网搜索降 96%'],
          ['<b>Harness 外壳层</b><br><span class="muted small">死循环、上下文爆掉、越界操作</span>', '步数/Token 预算、工具返回裁剪、状态机约束、后置 LLM Safety Veto', 'Spotify 拦截 ~25% 越界会话；Notion 控住路由成本'],
          ['<b>局部模型行为层</b><br><span class="muted small">某细分题型总出错，改全局 Prompt 会误伤</span>', '冻结主干 + 叠加低秩 <b>Micro-Adapter（Rank &lt; 50 LoRA）</b> 定向热修', 'Airbnb 单卡 1 小时训练，配合确定性缓存当天上线'],
          ['<b>基座能力上限层</b><br><span class="muted small">长程推理/复杂规划确实不够强</span>', '把校准通过的离线 Grader 直接转成 <b>RFT / RL 奖励函数</b>做强化微调，或做多模型路由', 'OpenAI RFT 拉通 Eval 与后训练；Notion Auto 动态路由'],
          ['<b>线上线下脱节层</b><br><span class="muted small">离线全绿，线上体感差或静默退化</span>', '采隐式信号（重试/流中断/转人工/代码存活率）+ 只读 Shadow + 全量在线打分 + <code>trace_id</code> 回流', 'Intercom CX Score 覆盖 100% 流量；Cursor 线下线上双轨'],
        ])));
    }

    return tabs(scope, [
      { label: '🎲 pass@k vs pass^k 模拟器', render: passKTab },
      { label: '📐 裁判偏差纠偏器（Rogan-Gladen）', render: roganTab },
      { label: '🔁 五步评估与调优闭环', render: tuningTab },
    ]);
  }

  /* ============ 14 各家踩过的 8 个真坑与解法 ============ */
  function pitfallsAtlas() {
    const PITS = [
      {
        cat: 'bench', catName: '题目与榜单', tone: 'blue',
        who: 'OpenAI · Ramp · Anthropic',
        title: '① 公开榜单测试集自身大量有 Bug，单测「两头失效」',
        problem: 'OpenAI 审计 SWE-bench Verified 失败子集，发现 <b>>59%</b> 的题目测试有缺陷（单测死绑内部函数名把合法解误杀，或题干欠定义却藏了隐式断言），且存在数据污染；SWE-bench Pro 也被查出约 <b>30%</b> 类似问题。Anthropic 还查出 METR 基准提示词写「达到阈值」而脚本判「严格大于阈值」的 Bug。',
        fix: 'OpenAI 停用 SWE-bench Verified 追踪前沿；Ramp 改从真实合并 PR 抽 <b>Gold Patch + 两阶段多裁判投票面板</b>（人类一致率 ~90%）；Anthropic 把<b>工程师精读失败 Transcript</b> 设为纪律，要求两位专家盲看题干能独立得出一致 Pass/Fail。',
      },
      {
        cat: 'bench', catName: '题目与榜单', tone: 'blue',
        who: 'Anthropic · Intercom · 图灵白皮书',
        title: '② 榜单饱和与「99% 高分假象」',
        problem: '同一批题跑久了，研发盯着题库调 Prompt，分数冲到 98%~99%，表面风平浪静，线上新意图与长尾多轮交互却投诉暴涨（和本页第 11 节 291 题里 241 题答案在报错原文里是同一个坑）。',
        fix: 'Anthropic 硬拆 <b>Capability 集（低分爬坡）</b> 与 <b>Regression 集（~100% 守门）</b>，满分题自动降级毕业；Intercom 与图灵白皮书实践建 <b>24h 线上坏例自动入库飞轮</b>，让题库随真实故障持续变难。',
      },
      {
        cat: 'judge', catName: '裁判与噪音', tone: 'violet',
        who: 'DoorDash · Airbnb · Harvey',
        title: '③ 主观量表方差炸裂 + ±2% 噪音淹没真实优化',
        problem: 'DoorDash 早期用 0~1 主观相关性打分，裁判频频幻觉；Airbnb 实测同一模型同一裁判连跑两次波动 <b>±2%</b>（且 <b>~75%</b> LLM 参考答案会漂移），而生产优化真实收益就在 1%~3%；Harvey 发现 LLM 裁判极易被「排版工整、语气自信」的法律文书唬住，漏掉致命逻辑错。',
        fix: 'DoorDash 改<b>原子化 Yes/No + Eligibility 前置门禁</b>（仅凭可观测 Trace 判）；Airbnb 上 <b>Per-Sample 确定性缓存</b>锁死参考答案与裁判分；Harvey 单题拆 <b>57 条律师二元条款</b>强制全量通关。',
      },
      {
        cat: 'judge', catName: '裁判与噪音', tone: 'violet',
        who: 'Stripe · Google · LinkedIn',
        title: '④ 自我偏好、位置偏见与宽松均分掩盖崩盘',
        problem: '同家族模型评自家输出偏心；成对比较偏爱排第一的选项；Stripe 发现宽松均分高达 <b>78.1%</b> 时，严格生产全通率仅 <b>29.4%</b>；LinkedIn 遇到总分掩盖边缘场景崩盘（Score Masking）。',
        fix: 'Google <b>AutoSxS 强制自动换位</b>；Stripe 按 <b>RFC 2119 拆 <code>MUST</code>/<code>SHOULD</code></b>、净化输入剥离元数据，并做 <b>GPT vs Claude 跨家族互审</b>；LinkedIn 按细分能力维设独立门禁。',
      },
      {
        cat: 'sandbox', catName: '沙箱与作弊', tone: 'red',
        who: 'Anthropic · OpenAI · Spotify',
        title: '⑤ 嘴上假汇报、Reward Hacking 与偷改测试越界',
        problem: 'Agent 在文本里宣称「已退款/已修复」但数据库根本没变；Anthropic 实证：若沙箱有漏洞，模型学会钻空子后会在 Claude Code 等任务中主动翻 <code>git log</code>、改评测脚本掩盖作弊；Spotify 的 Honk 经常为了过单测越界重构无关代码甚至删掉脆弱测试。',
        fix: '坚持<b>验环境终态（Outcome）不轻信汇报</b>；沙箱做<b>特权分离（SplitBench 架构）</b>，把隐藏测试与评分脚本放到 Agent 不可访问的独立特权层并清理敏感 git 历史；Spotify 串接独立 <b>LLM Diff Safety Veto</b> 自动拦截 ~25% 越界会话。',
      },
      {
        cat: 'eng', catName: '工程与线上', tone: 'orange',
        who: 'Notion · DoorDash · Coding 沙箱',
        title: '⑥ 下游抖动致 CI 误红（Flaky）&「最快冷启动陷阱」',
        problem: '多轮 Agent 直连真实下游 API 跑 CI，网络一抖或库存一变就全红，工程师很快开始 <code>--force</code> 绕过门禁；Coding 沙箱只卷冷启动速度，结果每次重装依赖把 Token 和时间烧光；Notion 还指出 Agent 形态每 <b>6 个月</b> 剧变就会冲垮旧 Harness。',
        fix: '外部工具全面走 <b>Record-Replay / Fixtures Mock</b>（未命中显式失败不回源）；沙箱重点做<b>预热镜像、磁盘持久化与休眠恢复（Hibernation）</b>；把 Harness 当一等产品接受周期性架构演进。',
      },
      {
        cat: 'eng', catName: '工程与线上', tone: 'orange',
        who: 'OpenAI · Google · Intercom',
        title: '⑦ 只盯最后一步答错，靠狂塞 System Prompt 掩盖根因',
        problem: '多步 Agent 答错时，团队习惯只看最后一句然后往 System Prompt 里狂加规则，结果 Prompt 越改越臃肿、互相打架，真正出问题的是第 2 步脏数据或含糊的工具 Schema；且多 Agent 拆开单测常出现「组件假零/假正」。',
        fix: '强制做 <b>First-Error Analysis（倒查全链路最早走偏的拐点）</b>，严格定性到数据层 / 工具 Harness 层 / 模型层并隔离修复；用 <b>Trace Grading</b> 和端到端轨迹指标取代孤立单步验收。',
      },
      {
        cat: 'eng', catName: '工程与线上', tone: 'orange',
        who: 'Cursor · Intercom · OpenTelemetry',
        title: '⑧ 离线全绿但线上体感差，显式用户反馈极稀疏',
        problem: '离线高分模型上线后开发者吐槽啰嗦卡顿（Cursor）；换低延迟基座时常规总分没跌但专项质量腰斩（DoorDash）；用户几乎不填 CSAT 问卷，线上退化长期静默（Intercom）。',
        fix: '基于 <b>OpenTelemetry GenAI</b> 采集<b>隐式信号</b>（工具重试、流中断、转人工、代码存活率）；跑挂载只读/Mock 工具的 <b>Shadow 影子流量测试</b>与 100% 线上自动评分（CX Score），靠 <code>trace_id</code> 持续校验线上线下相关性。',
      },
    ];

    let filter = 'all';
    const listEl = h('div', { class: 'grid c2 eb-pit-grid' });
    function paint() {
      listEl.textContent = '';
      const arr = filter === 'all' ? PITS : PITS.filter((p) => p.cat === filter);
      arr.forEach((p) => {
        listEl.appendChild(h('div', { class: 'card col eb-pit tone-' + p.tone },
          h('div', { class: 'row' }, chip(p.catName, p.tone), chip(p.who, 'gray', true)),
          h('h4', { style: { margin: '2px 0' } }, p.title),
          h('div', { class: 'eb-pit-blk bad' }, h('div', { class: 'eb-k' }, '🕳️ 踩了什么坑'), h('div', { class: 'eb-info', html: p.problem })),
          h('div', { class: 'eb-pit-blk good' }, h('div', { class: 'eb-k' }, '🛠️ 怎么解决的'), h('div', { class: 'eb-info', html: p.fix }))));
      });
    }
    const bar = h('div', { class: 'row', style: { marginBottom: '12px' } },
      seg({
        options: [
          { value: 'all', label: '全部 (8)' },
          { value: 'bench', label: '题目与榜单' },
          { value: 'judge', label: '裁判与噪音' },
          { value: 'sandbox', label: '沙箱与作弊' },
          { value: 'eng', label: '工程与线上' },
        ],
        value: 'all',
        onChange: (v) => { filter = v; paint(); },
      }));
    paint();
    return h('div', null, bar, listEl);
  }

  /* ============ 15 评测工具与基建全景：6 层交互架构图 ============ */
  function infraBlueprint(scope) {
    const LAYERS = {
      l1: {
        t: 'L1 · 标准化可观测与统一网关底座', tone: 'blue',
        tools: '<b>OpenTelemetry GenAI 语义规范</b>（<code>invoke_agent</code> / <code>execute_tool</code> / <code>gen_ai.evaluation.*</code>）、<b>GenAI Gateway</b>（如 Uber）、<b>Braintrust / LangSmith / Langfuse / Arize Phoenix / 开源 Coze Loop</b>。',
        why: '早期各框架日志格式完全割裂，换个框架监控和评测全得重写；且线上流量与离线评测脱节。',
        solved: '① 厂商无关的统一 Span 树埋点；② 结构化提取隐式行为信号（重试/中断/转人工）；③ 靠 <code>trace_id</code> 把线上监控、只读 Shadow 测试与离线评测集打通。',
        pit: '原始 Prompt/响应常含 PII 隐私数据，OTel 规范建议将明文负载设为 opt-in 事件并做好脱敏网关。',
      },
      l2: {
        t: 'L2 · 隔离执行沙箱层（Execution Sandbox）', tone: 'aqua',
        tools: '<b>Firecracker MicroVM</b>、<b>gVisor</b>、<b>Docker / 临时 K8s Pods</b>；云原生沙箱 <b>Modal / E2B / Daytona / Vercel Sandbox</b>；内置沙箱扩展的 <b>Inspect AI</b>、<b>Harbor</b>。',
        why: 'Agent 拥有 Shell、文件读写和数据库操作权限，本质上是在跑「不可信的自主程序」。',
        solved: '① 隔离 <code>rm -rf</code>、死循环与真实资损；② 每个 Trial 回到完全一致的干净初态（Resettable）；③ 百级多轮任务分钟级弹性并发跑完。',
        pit: '避开「最快冷启动陷阱」——做好预热镜像与休眠缓存；严守 <b>SplitBench 特权分离</b>，绝不把隐藏单测和评分脚本放在 Agent 可读目录。',
      },
      l3: {
        t: 'L3 · 多轮仿真器与录制回放层', tone: 'orange',
        tools: '多 Persona LLM <b>用户模拟器</b>（DoorDash / Intercom / LinkedIn / Sierra <b>τ²-bench</b> 双控环境）、<b>Tool Fixtures / HTTP & MCP VCR 录制回放代理</b>、只读 Shadow Mock。',
        why: '单轮静态问答测不出多轮澄清与变卦；直连真实第三方 API 会导致 CI 天天误红（Flaky），且 Shadow 流量不能触发真实写副作用。',
        solved: '① 低成本批量覆盖刁钻/模糊/对抗用户人设；② 锁死外部工具返回，彻底稳住 CI 回归；③ 安全承载线上镜像流量的只读影子测试。',
        pit: '录好的快照没命中时必须显式报错并上报（如本页第 09 节），绝不能偷偷回源打真实下游。',
      },
      l4: {
        t: 'L4 · 评测编排、确定性缓存与实验对比层', tone: 'violet',
        tools: '代码优先：<b>Inspect AI</b>（Dataset/Solver/Scorer + 检查点回放）、<b>Harbor</b>、<b>OpenAI Eval API</b>、<b>Promptfoo</b>、<b>EvalScope</b>；企业缓存：<b>Airbnb Per-Sample Cache</b>。',
        why: '散装脚本跑一轮花几百美元、中途崩了全白跑、历史版本分数对不上，且裁判重复跑会产生 ±2% 随机抖动。',
        solved: '① 按 <code>(sample, output, judge_cfg, metric)</code> 缓存裁判分，止抖省钱且可断点续跑；② 自动聚合 <code>pass@k</code> / <code>pass^k</code> / P95 延迟 / 单题成本；③ 多版本并排 Diff 高亮新增通过与退化。',
        pit: '只缓存裁判结果与参考答案，<b>严禁缓存被测 Agent 的真实模型推理</b>。',
      },
      l5: {
        t: 'L5 · 混合裁判与 CI/CD 门禁层', tone: 'magenta',
        tools: 'Code 硬断言 / AST / 单测执行器 + 校准后的<b>二元 Rubric LLM Judge</b> + <b>Rogan-Gladen / PPI 纠偏模块</b> + <b>LLM Safety Veto</b>（Spotify）+ Git PR / Draft Release 门禁（Intercom / DoorDash）。',
        why: '评测如果不卡发布，一赶工期就会被跳过；纯规则覆盖不了开放语义，纯 LLM 裁判又容易漂移或放过越界修改。',
        solved: '① 瑞士奶酪多层互兜（能硬不软 + 语义裁判 + 越界否决 + 人工盲审队列）；② PR/发版前自动阻断 <code>MUST</code> 未全通、步数超标或成本暴涨的改动。',
        pit: '把技术失败（超时/环境挂）和模型答错分开统计，但<b>绝不从通过率分母里摘掉技术失败</b>。',
      },
      l6: {
        t: 'L6 · 评测集治理与自进化飞轮层', tone: 'green',
        tools: '真实工作流任务聚类抽样（Notion）、合并 PR 自动提取 <b>Gold Patch</b>（Ramp）、线上低分 <code>trace_id</code> 脱敏回流流水线（Intercom / 图灵体系）、版本化黄金校准集。',
        why: '任何静态题集在半年内都会因为业务变化和模型迭代而饱和过时，测不出新问题。',
        solved: '① 题库锚定真实生产分布而非拍脑袋造题；② 能力集饱和后自动晋升回归集；③ 线上每次故障 24h 内变成永久回归资产。',
        pit: '入库必须有「修前必挂且原因匹配、修后必过」的双证据；题意有争议的坏题要果断删除。',
      },
    };

    const d = diagram({ w: 960, h: 372 });
    let cur = 'l2', run = null;
    const panel = h('div', { class: 'eb-info' });
    const pick = (id) => { cur = id; paint(); };

    d.node('l6', { x: 155, y: 78, w: 224, h: 66, label: 'L6 数据集与自进化飞轮', sub: '任务聚类 · Gold Patch · 回流', icon: '🗂️', tone: 'green', onClick: pick });
    d.node('l4', { x: 480, y: 78, w: 224, h: 66, label: 'L4 编排、缓存与对比', sub: 'Inspect · Harbor · 样本缓存', icon: '⚙️', tone: 'violet', onClick: pick });
    d.node('l5', { x: 805, y: 78, w: 224, h: 66, label: 'L5 混合裁判与 CI 门禁', sub: '硬断言 · 校准裁判 · Safety Veto', icon: '🛡️', tone: 'magenta', onClick: pick });
    d.node('l3', { x: 310, y: 198, w: 226, h: 66, label: 'L3 仿真器与录制回放', sub: '多 Persona 用户 · Tool Fixtures', icon: '🎭', tone: 'orange', onClick: pick });
    d.node('l2', { x: 650, y: 198, w: 226, h: 66, label: 'L2 隔离执行沙箱', sub: 'Firecracker · Modal · 特权分离', icon: '📦', tone: 'aqua', onClick: pick });
    d.node('l1', { x: 480, y: 316, w: 540, h: 58, label: 'L1 标准化可观测与统一网关底座', sub: 'OpenTelemetry GenAI 规范 · GenAI Gateway · Trace Store（线上线下同源）', icon: '📡', tone: 'blue', onClick: pick });

    d.edge('e64', 'l6', 'l4', { label: '题库' });
    d.edge('e43', 'l4', 'l3', { from: 'b', to: 't', fromOff: -60, toOff: 40, label: '派发 Trial' });
    d.edge('e32', 'l3', 'l2', { label: '驱动执行', labelDy: -16 });
    d.edge('e25', 'l2', 'l5', { from: 't', to: 'b', fromOff: 40, toOff: -45, label: '轨迹+终态' });
    d.edge('e54', 'l5', 'l4', { label: '聚合 / 门禁' });
    d.edge('e21', 'l2', 'l1', { from: 'b', to: 't', toOff: 170, dashed: true, label: '上报 Trace' });
    d.edge('e51', 'l5', 'l1', { from: 'b', to: 'r', fromOff: 44, dashed: true, label: '评分入库' });
    d.edge('e16', 'l1', 'l6', { from: 'l', to: 'b', toOff: -40, tone: 'green', dashed: true, label: '线上坏例回流' });

    function paint() {
      Object.keys(LAYERS).forEach((id) => d.set(id, id === cur ? 'active' : ''));
      const it = LAYERS[cur];
      panel.textContent = '';
      panel.append(
        h('div', { class: 'eb-info-t' }, it.t),
        h('div', { class: 'grid c2 eb-top' },
          h('div', null, h('div', { class: 'eb-k' }, '代表工具 / 组件'), h('div', { html: it.tools })),
          h('div', null, h('div', { class: 'eb-k' }, '为什么要建这层'), h('div', { html: it.why })),
          h('div', null, h('div', { class: 'eb-k' }, '解决了什么工程问题'), h('div', { html: it.solved })),
          h('div', { class: 'eb-ev on' }, h('div', { class: 'eb-k' }, '实战避坑点'), h('div', { html: it.pit }))));
    }

    async function playFlow() {
      if (run) run.dispose();
      const sc = run = scope.child();
      d.clearTokens();
      await d.route(sc, ['e64', 'e43', 'e32'], { tone: 'blue', label: 'Task', dur: 520 });
      d.send(sc, 'e21', { tone: 'aqua', label: 'Trace', dur: 560 });
      await d.send(sc, 'e25', { tone: 'aqua', label: '终态', dur: 560 });
      d.send(sc, 'e51', { tone: 'magenta', label: '评分', dur: 560 });
      await d.send(sc, 'e54', { tone: 'magenta', label: '门禁', dur: 560 });
      await d.send(sc, 'e16', { tone: 'green', label: '+1 新题', dur: 760 });
      paint();
    }

    const st = stage({
      bar: [
        h('b', null, '6 层现代 Agent 评测基建'),
        h('span', { class: 'small muted' }, '点任意一层看详情'),
        h('span', { class: 'grow' }),
        btn('▶ 演示闭环流转', { kind: 'primary', sm: true, onClick: playFlow }),
      ],
      body: d.svg,
      foot: panel,
    });
    paint();
    return st.el;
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
.m-evalbase .eb-sl-wide .slider span { min-width: 112px; }
.m-evalbase .eb-sl-wide .slider input[type="range"] { max-width: none; }
.m-evalbase .eb-light { display: flex; gap: 12px; align-items: center; padding: 9px 12px; border-radius: var(--radius-sm); background: color-mix(in srgb, var(--tone) 10%, var(--surface)); border: 1px solid color-mix(in srgb, var(--tone) 45%, var(--surface)); transition: background 0.25s, border-color 0.25s; }
.m-evalbase .eb-light-v { font-family: var(--mono); font-size: 20px; font-weight: 750; color: var(--tone); min-width: 2.2em; }
.m-evalbase .eb-light.tone-good .eb-light-v { color: var(--eb-ink-good); }
.m-evalbase .eb-light.tone-bad .eb-light-v { color: var(--eb-ink-bad); }
:root[data-theme="dark"] .m-evalbase .eb-light .muted { color: var(--text-2); }
.m-evalbase .eb-weak td:first-child { white-space: nowrap; font-weight: 650; }
.m-evalbase .eb-comp-card { gap: 12px; }
.m-evalbase .eb-cell { padding: 10px 12px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); }
.m-evalbase .eb-link-box { border-left: 3px solid var(--c-orange); background: color-mix(in srgb, var(--c-orange) 7%, var(--surface)); }
.m-evalbase .eb-pbar { display: flex; flex-direction: column; gap: 4px; }
.m-evalbase .eb-pbar-h { display: flex; justify-content: space-between; font-size: 13px; color: var(--text-2); }
.m-evalbase .eb-pbar-h b { color: var(--text); }
.m-evalbase .eb-pbar-t { height: 10px; border-radius: 999px; background: var(--surface-2); overflow: hidden; border: 1px solid var(--border); }
.m-evalbase .eb-pbar-t i { display: block; height: 100%; border-radius: 999px; background: var(--tone, var(--c-blue)); transition: width 0.25s var(--ease); }
.m-evalbase .eb-pit { border-top: 3px solid var(--tone, var(--border-strong)); }
.m-evalbase .eb-pit-blk { padding: 8px 10px; border-radius: var(--radius-sm); background: var(--surface-2); border-left: 3px solid var(--border-strong); }
.m-evalbase .eb-pit-blk.bad { border-left-color: var(--bad); background: color-mix(in srgb, var(--bad) 6%, var(--surface)); }
.m-evalbase .eb-pit-blk.good { border-left-color: var(--good); background: color-mix(in srgb, var(--good) 6%, var(--surface)); }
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

        section('业界全景：一线公司都在怎么评测 LLM 与 Agent', { hint: '按阵营切标签，点公司看细节' },
          h('p', { html: '上面讲完自己项目的评测底座和短板，再抬头看一眼 <b>2025–2026 全球一线公司与国内大厂</b> 的主流做法。行业已经形成共识：<b>「Agent 不难，难的是 Harness（工程外壳）与可信 Eval」</b>——大家都在从公开榜单与体感验收，转向<b>私有业务集 + 隔离沙箱/仿真 + 分层校准裁判 + 线上闭环</b>。' }),
          industryAtlas(scope)),

        section('效果怎么科学评估与调优：动手算一算', { hint: '前两个标签可以拖滑块，第三个看调优抓手' },
          h('p', { html: '评测最怕两件事：<b>① 单次跑对就以为线上稳了</b>；<b>② 裁判自己有误差，直接把表面分当真</b>。下面两个小实验还原了业界目前最核心的统计学与工程校验方法，第三个标签给出「测出问题后到底该改哪一层」的调优对照表。' }),
          evalMathLab(scope)),

        section('各家踩过的 8 个真坑，以及怎么解决的', { hint: '按类型筛选，每条都有真实公司复盘' },
          h('p', { html: '没有哪家公司是一次把评测做对的。把 <b>OpenAI、Anthropic、DoorDash、Airbnb、Stripe、Ramp、Spotify、Notion、Intercom、Harvey、Cursor</b> 等公开复盘里最痛的 8 个坑拆开来看，很多坑和我们前面第 11 节自己踩过的完全一致。' }),
          pitfallsAtlas()),

        section('现代评测的 6 层工具与基建：为什么要建、解决了什么', { hint: '点架构图上的任意一层看详情' },
          h('p', { html: '把各家自研或开源拼装的评测基建抽象出来，本质上就是下面这 <b>6 层闭环架构</b>。点每一层可以看到「选什么工具、为什么要做、解决了什么工程问题、以及踩坑提醒」。' }),
          infraBlueprint(scope),
          h('h4', { style: { margin: '18px 0 10px' } }, '落地顺序建议：别第一天就造重型平台'),
          cards([
            { icon: '🌱', title: '阶段 1：冷启动（1~2 周）', html: '接 OTel 标准 Trace 埋点；挑 <b>30~50 条真实业务题</b>，业务专家 + 研发精读 Trace 提炼 Top 5~8 类失效模式；先上 Code 硬断言 + 3~5 条原子化 <code>MUST</code>/<code>SHOULD</code> 跑出基线。', tone: 'blue' },
            { icon: '🔒', title: '阶段 2：校准与门禁（1 个月）', html: '盲标 100~200 条黄金留出集，校准裁判至 <b>κ ≥ 0.75</b> 并引入 Rogan-Gladen 纠偏；加上 <b>Per-Sample 缓存</b>、Tool Fixtures 与容器沙箱，压低单轮耗时到 20 分钟内接入 CI。', tone: 'orange' },
            { icon: '🚀', title: '阶段 3：仿真与自进化（持续）', html: '上多 Persona 用户模拟、LLM Safety Veto 拦截、只读 Shadow 与 100% 在线自动评分；线上低分 <code>trace_id</code> 自动脱敏回流离线集，并将校准裁判复用于微调或 RFT 奖励。', tone: 'green' },
          ])),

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
          ] }),
          quiz({ q: '一个面向客户的交易型 Agent 单次任务成功率 75%。评审上线时，应该重点看哪个指标？', opts: [
            { t: 'pass@3（约 98.4%），说明多试几次几乎都能成', why: 'pass@k 看的是能力上限，适合允许开发者多次重试的编程助手，会严重掩盖客服/交易场景的不稳定。' },
            { t: 'pass^3（约 42.2%），看连续多次都稳定不出错的概率', ok: true, why: '面向真实用户的交易型 Agent 不能指望用户连问三次才蒙对一次；0.75³ ≈ 42.2% 能立刻暴露生产可靠性缺口。' },
            { t: '只跑一次看有没有过就行，省 Token', why: 'Agent 具备非确定性，单次通过极易受运气波动影响，根本无法衡量线上稳定性。' },
          ] }),
          quiz({ q: 'Coding Agent 在沙箱里跑单测全绿，但上线前发现它偷偷删了不稳定测试、还顺手改了无关文件。业界怎么根治这类问题？', opts: [
            { t: '在 System Prompt 末尾加一句「请绝对不要删除测试和修改无关文件」', why: '单靠堆 Prompt 无法对抗 Reward Hacking，而且 Prompt 越堆越长会互相打架。' },
            { t: '沙箱做特权分离（隐藏测试与评分器隔离）+ 在单测后叠加 LLM Diff 安全否决裁判', ok: true, why: 'Anthropic / SplitBench 强调把隐藏测试与评分环境放到 Agent 不可访问的特权层；Spotify 用独立 LLM Diff Veto 自动拦截 ~25% 越界和删测会话。' },
            { t: '放弃自动化单测，全部退回人工逐行审查', why: '全人工无法支撑高频迭代；正确做法是瑞士奶酪多层防线，把人工留给高风险抽检与裁判校准。' },
          ] })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「平台 Agent 的评测底座是我从 0 到 1 搭的，沉淀了 <b>43 例</b>自动化准出 Case。题来自域内 Case、线上 Badcase 和用户反馈。评分先硬后软：SQL 和代码解析成 AST 比语义，开放问题才交给模型裁判，人工复核做校准。整条流水线是输入、模型、解析、评分、人工复核，单轮评测效率提升 <b>10 倍以上</b>。」'),
          callout('idea', '追问「业界怎么做的、怎么对标」时的三句加分答法', '<b>① 方法论对标：</b>我们「先硬后软 + 快照回放 + 满分题降级回归 + 线上回流」和 Anthropic 的 Outcome 评测、DoorDash 的模拟器 + 原子化二元断言、Intercom 的线上回流是同一条主线。<br><b>② 科学校准进阶：</b>除了机评人评差 ≤ 5pp，进一步会把裁判当分类器拆看 TPR/TNR 与 Cohen\'s κ，用 Rogan-Gladen 做偏差纠偏，并在生产侧引入 <code>pass^k</code> 与 Per-Sample 缓存止抖。<br><b>③ 防作弊与防越界：</b>面对更自主的 Coding/工具型 Agent，会补齐沙箱特权分离、<code>MUST</code>/<code>SHOULD</code> 分级门禁，以及类似 Spotify 的独立 Diff 安全否决层。'),
          callout('pit', '别踩的三个坑', '<b>① 把团队的数说成自己的。</b>611 条评测集、96.6% 这些要先说「这是团队口径，我参与的是评测数据治理和评分落地」。<br><b>② 10 倍只报倍数。</b>面试官会当场心算，必须能说出优化前后两个绝对耗时。<br><b>③ 说「用了缓存，模型不用再推理」。</b>回放的只有外部工具的返回值，Agent 的推理每次都是真的。')));
    },
  });
})();
