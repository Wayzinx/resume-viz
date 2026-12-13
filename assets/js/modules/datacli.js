/* 造数与任务构造 —— 测试第 ② 阶段与测试助手 */
(function () {
  'use strict';
  const { h, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, code, legend, table, stage, bars, diagram, player } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }

  /* ============ 02 三类入参：每种字段怎么造 ============ */
  function paramRefTab(el, sc) {
    const d = diagram({ w: 940, h: 208, maxWidth: 940 });
    d.node('p', { x: 100, y: 82, w: 134, h: 58, label: '建项目 CLI', sub: 'datacli project', icon: '📁', tone: 'blue' });
    d.node('ds', { x: 338, y: 82, w: 146, h: 58, label: '建数据源 CLI', sub: '传入真实 proj_id', icon: '🔌', tone: 'aqua' });
    d.node('up', { x: 588, y: 82, w: 152, h: 58, label: '建上游任务 CLI', sub: '传入真实 ds_id', icon: '⚙️', tone: 'violet' });
    d.node('tc', { x: 838, y: 82, w: 128, h: 58, label: '目标用例', sub: '拿到全套真 ID', icon: '✅', tone: 'good' });
    d.edge('e1', 'p', 'ds', { label: 'proj_892', labelDy: -16 });
    d.edge('e2', 'ds', 'up', { label: 'ds_304', labelDy: -16 });
    d.edge('e3', 'up', 'tc', { label: 'task_77', labelDy: -16 });
    d.note('n', { x: 470, y: 172, text: '示意 ID：每一步真实落库，把返回的 ID 交给下一步，绝不让模型凭空编造', tone: 'blue', temp: false });
    el.append(
      h('div', null, d.svg),
      h('p', { class: 'small dc-tab-desc', style: { marginTop: '8px' }, html: '<b>引用型字段</b>（项目 ID、数据源 ID、上游任务 ID）：它们指向平台上必须真实存在的对象。模型自己编一串数字，接口直接报 404 或无权限。做法是全部走<b>造数 CLI 真实创建</b>，从 schema 推出谁产出、谁消费，把上一步的返回值自动塞进下一步（业界对照：微软 RESTler 的有状态依赖推断）。' }));
    loop(sc, async () => {
      d.set(['p', 'ds', 'up', 'tc'], '');
      ['p', 'ds', 'up'].forEach((id) => d.badge(id, ''));
      d.set('p', 'active');
      await sc.sleep(240);
      d.set('p', 'good'); d.badge('p', '真 ID', 'good');
      await d.send(sc, 'e1', { tone: 'blue', dur: 650 });
      d.set('ds', 'good'); d.badge('ds', '真 ID', 'good');
      await d.send(sc, 'e2', { tone: 'aqua', dur: 650 });
      d.set('up', 'good'); d.badge('up', '真 ID', 'good');
      await d.send(sc, 'e3', { tone: 'violet', dur: 650 });
      d.set('tc', 'good');
      await sc.sleep(1100);
    }, 300);
  }

  function paramConstraintTab(el, sc) {
    const d = diagram({ w: 860, h: 215, maxWidth: 860 });
    d.node('oa', { x: 120, y: 105, w: 196, h: 112, shape: 'doc', label: 'OpenAPI Schema', sub: 'retry: int [0..5] 必填\nengine: Spark | Hive\ntimeout: > 0', tone: 'blue' });
    d.node('gen', { x: 410, y: 105, w: 168, h: 72, label: '规则生成器', sub: '机器按约束展开\n不靠模型碰运气', icon: '📐', tone: 'violet' });
    d.node('c1', { x: 710, y: 42, w: 230, h: 42, shape: 'pill', label: '合法边界：retry = 0 / 5', tone: 'good' });
    d.node('c2', { x: 710, y: 105, w: 230, h: 42, shape: 'pill', label: '越界 / 错类型：-1 / "abc"', tone: 'orange' });
    d.node('c3', { x: 710, y: 168, w: 230, h: 42, shape: 'pill', label: '缺必填项：省略 retry', tone: 'red' });
    d.edge('e0', 'oa', 'gen', { label: '读契约', labelDy: -16 });
    d.edge('e1', 'gen', 'c1', { fromOff: -18 });
    d.edge('e2', 'gen', 'c2');
    d.edge('e3', 'gen', 'c3', { fromOff: 18 });
    el.append(
      h('div', null, d.svg),
      h('p', { class: 'small dc-tab-desc', style: { marginTop: '8px' }, html: '<b>约束型字段</b>（枚举、数值范围、长度、必填项，上图为示意契约）：值域已经写在 OpenAPI 契约里了，直接按 schema 机器展开边界值、非法类型和缺必填，再校验服务端合法返回成功、非法返回契约里的错误码而非 5xx（业界对照：Schemathesis 读契约做属性覆盖）。' }));
    loop(sc, async () => {
      d.set(['oa', 'gen', 'c1', 'c2', 'c3'], '');
      d.set('oa', 'active');
      await d.send(sc, 'e0', { tone: 'blue', dur: 600 });
      d.set('gen', 'hot');
      await sc.sleep(300);
      d.send(sc, 'e1', { tone: 'good', dur: 550 }).then(() => d.set('c1', 'good'));
      d.send(sc, 'e2', { tone: 'orange', dur: 620, delay: 140 }).then(() => d.set('c2', 'warn'));
      await d.send(sc, 'e3', { tone: 'red', dur: 680, delay: 280 });
      d.set('c3', 'bad');
      d.set('gen', 'active');
      await sc.sleep(1200);
    }, 300);
  }

  function paramSemanticTab(el, sc) {
    const d = diagram({ w: 860, h: 215, maxWidth: 860 });
    d.node('seed', { x: 118, y: 105, w: 190, h: 96, shape: 'doc', label: '契约 Example 种子', sub: 'cron: "0 0 2 * * ?"\n说明：每日凌晨 2 点\n（示意数据）', tone: 'aqua' });
    d.node('ai', { x: 410, y: 105, w: 168, h: 72, label: 'AI 语义变体', sub: '结合字段描述改写\n再过语法校验', icon: '🤖', tone: 'violet' });
    d.node('v1', { x: 710, y: 42, w: 230, h: 42, shape: 'pill', label: '合法变体：每小时整点', tone: 'good' });
    d.node('v2', { x: 710, y: 105, w: 230, h: 42, shape: 'pill', label: '边界变体：跨零点 / 月末', tone: 'orange' });
    d.node('v3', { x: 710, y: 168, w: 230, h: 42, shape: 'pill', label: '异常变体：非法 cron 语法', tone: 'red' });
    d.edge('e0', 'seed', 'ai', { label: '种子 + 描述', labelDy: -16 });
    d.edge('e1', 'ai', 'v1', { fromOff: -18 });
    d.edge('e2', 'ai', 'v2');
    d.edge('e3', 'ai', 'v3', { fromOff: 18 });
    el.append(
      h('div', null, d.svg),
      h('p', { class: 'small dc-tab-desc', style: { marginTop: '8px' }, html: '<b>自由语义型字段</b>（表达式、cron、JSON 配置）：光靠类型规则拼不出有意义的值。先要求提测前契约至少给一组合法 <code>example</code> 当种子（没定的字段打 <code>CONTRACT_PLACEHOLDER</code> 不盲跑），AI 结合描述做合法与异常变体，首个成功请求回灌知识库，400 报错回填约束，第二轮起就不再是零样本（业界对照：RESTGPT）。' }));
    loop(sc, async () => {
      d.set(['seed', 'ai', 'v1', 'v2', 'v3'], '');
      d.set('seed', 'active');
      await d.send(sc, 'e0', { tone: 'aqua', dur: 620 });
      d.set('ai', 'hot');
      await sc.sleep(320);
      d.send(sc, 'e1', { tone: 'good', dur: 550 }).then(() => d.set('v1', 'good'));
      d.send(sc, 'e2', { tone: 'orange', dur: 620, delay: 150 }).then(() => d.set('v2', 'warn'));
      await d.send(sc, 'e3', { tone: 'red', dur: 680, delay: 300 });
      d.set('v3', 'bad');
      d.set('ai', 'active');
      await sc.sleep(1200);
    }, 300);
  }

  /* ============ 03 核心动画：一句话 → 依赖图 → 拓扑造数 → 交给用例 ============ */
  function mainAnimation(scope) {
    const d = diagram({ w: 1000, h: 476 });
    d.group('gDag', { x: 218, y: 26, w: 534, h: 368, label: '数据平台测试环境 · 按拓扑顺序真实创建的资源（演示链路）', tone: 'orange' });

    d.node('req', { x: 92, y: 74, w: 162, h: 56, label: '一句话测试需求', sub: '带上游依赖的调度任务', icon: '💬', tone: 'blue' });
    d.node('agent', { x: 92, y: 204, w: 162, h: 68, label: '测试助手 Agent', sub: '拆依赖图 · 排顺序', icon: '🤖', tone: 'violet' });
    d.node('cli', { x: 92, y: 344, w: 162, h: 64, label: 'Schema 造数 CLI', sub: 'Swagger 封装 · 幂等键', icon: '⌨️', tone: 'aqua' });

    d.node('proj', { x: 284, y: 120, w: 106, h: 56, label: '1. 项目', sub: 'proj_demo_01', tone: 'blue' });
    d.node('ds', { x: 478, y: 120, w: 106, h: 56, label: '2. 数据源', sub: 'ds_mysql_02', tone: 'aqua' });
    d.node('tbl', { x: 674, y: 120, w: 114, h: 66, shape: 'db', label: '3. 表与测试数', sub: 'ods_orders', tone: 'aqua' });
    d.node('up', { x: 364, y: 298, w: 152, h: 58, label: '4. 上游任务', sub: 'task_up_01 · 产出表', tone: 'violet' });
    d.node('down', { x: 604, y: 298, w: 162, h: 58, label: '5. 目标调度任务', sub: 'task_down_02 · 绑上游', tone: 'orange' });

    d.node('run', { x: 904, y: 148, w: 160, h: 64, label: '用例执行', sub: '拿真实 ID 开跑', icon: '▶️', tone: 'green' });
    d.node('aud', { x: 904, y: 298, w: 160, h: 64, label: '验真与清理', sub: 'request_id 回读', icon: '🧹', tone: 'violet' });

    d.edge('e_ra', 'req', 'agent', { from: 'b', to: 't', label: '测试意图', labelDx: 38 });
    d.edge('e_ac', 'agent', 'cli', { from: 'b', to: 't', label: '按序调用', labelDx: 38 });
    d.edge('e_cp', 'cli', 'proj', { from: 'r', to: 'l', fromOff: 8, bend: 64 });
    d.edge('e_cu', 'cli', 'up', { from: 'r', to: 'l', fromOff: 20, bend: 46 });
    d.edge('e_pd', 'proj', 'ds', { label: 'proj_id', labelDy: -15 });
    d.edge('e_dt', 'ds', 'tbl', { label: 'ds_id', labelDy: -15 });
    d.edge('e_tu', 'tbl', 'up', { from: 'b', to: 't', label: 'table_id', labelDy: -16 });
    d.edge('e_ud', 'up', 'down', { label: '上游 ID', labelDy: -15 });
    d.edge('e_dr', 'down', 'run', { from: 'r', to: 'l', fromOff: 0, label: '链路就绪', labelDx: 22, labelDy: -14 });
    d.edge('e_raud', 'run', 'aud', { from: 'b', to: 't', label: '跑完回读', labelDx: 38 });
    d.edge('e_clean', 'aud', 'down', { from: 'l', to: 'r', fromOff: 8, toOff: 12, dashed: true, label: '清理', labelDx: 28, labelDy: 14 });

    const RES = ['proj', 'ds', 'tbl', 'up', 'down'];
    const ALL_BADGE = ['proj', 'ds', 'tbl', 'up', 'down', 'cli', 'run', 'aud'];
    function clearAll() {
      d.reset();
      ALL_BADGE.forEach((id) => d.badge(id, ''));
    }

    const st = stage({
      bar: [
        h('b', null, '造数与任务构造全流程'),
        chip('示例 ID 为演示数据', 'gray'),
        h('span', { class: 'grow' }),
        legend([
          { tone: 'violet', label: 'Agent 规划', shape: 'dot' },
          { tone: 'blue', label: '真实返回 ID', shape: 'dot' },
          { tone: 'good', label: '已落库就绪', shape: 'dot' },
        ]),
      ],
      body: d.svg,
    });

    player(scope, {
      stage: st, autoMs: 6500,
      steps: [
        {
          short: '收到需求', title: '输入一句测试意图：先不盲调，也不编假 ID',
          desc: '研发或测试在 IM 对话里说「帮我搭一条带上游依赖的日调度任务链路」，或者需求单流转到提测节点自动触发。此时测试环境里<b>什么资源都还没有</b>，直接跑用例一定会因缺少前置条件而阻塞。',
          enter(ctx) {
            clearAll();
            d.set(['req', 'e_ra'], 'active');
            d.set(RES.concat(['cli', 'run', 'aud', 'e_ac', 'e_cp', 'e_cu', 'e_pd', 'e_dt', 'e_tu', 'e_ud', 'e_dr', 'e_raud', 'e_clean']), 'off');
            d.note('n', { x: 500, y: 440, tone: 'gray', text: '环境还是空的：缺项目、数据源、表和上游任务，用例跑不起来' });
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'e_ra', { tone: 'blue', dur: 750 });
              d.set('agent', 'hot');
              await ctx.sleep(600);
              d.set('agent', 'active');
            }, 500);
          },
        },
        {
          short: '拆依赖图', title: 'Agent 读契约反推依赖图，排出拓扑顺序',
          desc: 'Agent 对照 OpenAPI 契约和业务规则，梳理出「谁依赖谁」：没有项目就建不了数据源，没有表就跑不了上游任务，没有上游任务就绑不了目标调度任务。它把 5 个资源排成一条<b>从上游到下游的拓扑序列</b>。',
          enter(ctx) {
            clearAll();
            d.set(['agent', 'gDag'], 'active');
            d.set(['run', 'aud', 'e_dr', 'e_raud', 'e_clean', 'cli', 'e_ac', 'e_cp', 'e_cu'], 'off');
            d.set(['e_pd', 'e_dt', 'e_tu', 'e_ud'], 'flow');
            d.note('n', { x: 500, y: 440, tone: 'violet', text: '拓扑顺序定稿：① 项目 → ② 数据源 → ③ 建表灌数 → ④ 上游任务 → ⑤ 目标调度任务' });
            (async () => {
              const marks = ['①', '②', '③', '④', '⑤'];
              for (let i = 0; i < RES.length; i++) {
                d.set(RES[i], 'warn');
                d.badge(RES[i], '待建 ' + marks[i], 'orange');
                await ctx.sleep(280);
              }
            })();
            loop(ctx.scope, async () => {
              await d.route(ctx.scope, ['e_pd', 'e_dt', 'e_tu', 'e_ud'], { tone: 'violet', dur: 520 });
            }, 400);
          },
        },
        {
          short: '搭数据底座', title: '按顺序调造数 CLI：真实建项目、数据源、表与数据',
          desc: 'Agent 依次调用带 <b>Schema 约束</b>的造数 CLI，每次写入都带独立命名空间与幂等键。上一步在测试环境真实落库拿回的 <code>proj_demo_01</code> 和 <code>ds_mysql_02</code>，直接喂给下一步当引用型入参，最后建表并灌入演示数据。',
          dur: 7200,
          enter(ctx) {
            clearAll();
            d.set(['agent', 'cli', 'e_ac', 'e_cp', 'gDag'], 'active');
            d.set(['up', 'down', 'run', 'aud', 'e_cu', 'e_tu', 'e_ud', 'e_dr', 'e_raud', 'e_clean'], 'off');
            d.set(['proj', 'ds', 'tbl'], 'warn');
            d.note('n', { x: 500, y: 440, tone: 'aqua', text: '引用型入参全靠 CLI 真实创建：proj_demo_01 → ds_mysql_02 → ods_orders' });
            (async () => {
              d.set('cli', 'hot'); d.badge('cli', '已校验', 'aqua');
              await d.route(ctx.scope, ['e_ac', 'e_cp'], { tone: 'aqua', label: '建项目', dur: 600 });
              d.set('proj', 'good'); d.badge('proj', '已落库', 'good');
              await d.send(ctx.scope, 'e_pd', { tone: 'blue', label: 'proj_id', dur: 650 });
              d.set(['ds', 'e_pd'], 'good'); d.badge('ds', '已落库', 'good');
              await d.send(ctx.scope, 'e_dt', { tone: 'blue', label: 'ds_id', dur: 650 });
              d.set(['tbl', 'e_dt'], 'good'); d.badge('tbl', '已灌数', 'good');
              d.set('cli', 'active');
              loop(ctx.scope, async () => {
                await d.route(ctx.scope, ['e_pd', 'e_dt'], { tone: 'blue', dur: 620 });
              }, 600);
            })();
          },
        },
        {
          short: '造任务链路', title: '底座就绪，再建上游任务与目标调度任务',
          desc: '数据底座全绿后，Agent 再通过任务构造 Skill 调 CLI：先建上游产出任务，把真实表 ID 绑进去；再建目标调度任务，把刚拿到的<b>上游任务 ID</b> 和合法的 cron 调度配置填好。约束型与自由语义型参数先过 Schema 校验，避免 400 参数错。',
          dur: 7200,
          enter(ctx) {
            clearAll();
            d.set(['proj', 'ds', 'tbl', 'e_pd', 'e_dt'], 'good');
            d.badge('proj', '已落库', 'good'); d.badge('ds', '已落库', 'good'); d.badge('tbl', '已灌数', 'good');
            d.set(['agent', 'cli', 'e_ac', 'e_cu', 'gDag'], 'active');
            d.set('e_cp', 'dim');
            d.set(['run', 'aud', 'e_dr', 'e_raud', 'e_clean'], 'off');
            d.set(['up', 'down'], 'warn');
            d.note('n', { x: 500, y: 440, tone: 'violet', text: '把真实 table_id 与 upstream_task_id 串起来，完整 DAG 链路成型' });
            (async () => {
              d.set('cli', 'hot'); d.badge('cli', '建任务', 'violet');
              d.send(ctx.scope, 'e_tu', { tone: 'aqua', label: 'table_id', dur: 700 });
              await d.route(ctx.scope, ['e_ac', 'e_cu'], { tone: 'violet', label: '建上游', dur: 650 });
              d.set(['up', 'e_tu'], 'good'); d.badge('up', '已就绪', 'good');
              await d.send(ctx.scope, 'e_ud', { tone: 'orange', label: '上游 ID', dur: 720 });
              d.set(['down', 'e_ud'], 'good'); d.badge('down', '已绑定', 'good');
              d.set('cli', 'active');
              loop(ctx.scope, async () => {
                await d.route(ctx.scope, ['e_tu', 'e_ud'], { tone: 'orange', dur: 650 });
              }, 550);
            })();
          },
        },
        {
          short: '交给用例跑', title: '前置链路全部真实可用，直接交给用例执行',
          desc: '5 个资源全部真实创建且依赖打通，Agent 把资源 ID 清单交给下游执行阶段。用例不用再和「找不到表 / 缺上游」纠缠，直接验证调度逻辑本身。类似结构的客户 POC 链路，过去 <b>5 人共 10 人日</b>手工搭，现在单人对话 1:1 复刻、Agent 执行只要约 <b>5 分 30 秒</b>。',
          enter(ctx) {
            clearAll();
            d.set(['req', 'agent', 'cli', 'e_ra', 'e_ac', 'e_cp', 'e_cu'], 'dim');
            d.set(['gDag', 'e_dr', 'run'], 'active');
            d.set(RES.concat(['e_pd', 'e_dt', 'e_tu', 'e_ud']), 'good');
            RES.forEach((id) => d.badge(id, '✓', 'good'));
            d.set(['aud', 'e_raud', 'e_clean'], 'off');
            d.note('n', { x: 500, y: 440, tone: 'good', text: '前置条件全部就绪 → 用例带着真实资源 ID 直接开跑' });
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'e_dr', { tone: 'good', dur: 720 });
              d.set('run', 'good'); d.badge('run', '执行中', 'good');
              await ctx.sleep(600);
            }, 450);
          },
        },
        {
          short: '验真与清理', title: '跑完还要两件事：凭 request_id 回读验真 + 按命名空间清理',
          desc: '写操作成功不靠口头回报：先拿 <code>request_id</code> 查库和日志确认状态真实落盘，再按这次测试专属的<b>独立命名空间和唯一 ID</b> 做用完清理或定期清理，保证用例可以反复重跑、不留脏数据。',
          enter(ctx) {
            clearAll();
            d.set(['req', 'agent', 'cli', 'e_ra', 'e_ac', 'e_cp', 'e_cu', 'e_dr'], 'dim');
            d.set(RES.concat(['e_pd', 'e_dt', 'e_tu', 'e_ud']), 'good');
            d.set(['run', 'aud', 'e_raud', 'e_clean'], 'active');
            d.badge('run', 'PASS', 'good');
            d.note('n', { x: 500, y: 440, tone: 'violet', text: '写操作闭环：request_id 查库验真 → 按独立命名空间清理，下次重跑干净如初' });
            (async () => {
              await d.send(ctx.scope, 'e_raud', { tone: 'violet', label: '去回读', dur: 700 });
              d.set('aud', 'good'); d.badge('aud', '已验真', 'good');
              await d.send(ctx.scope, 'e_clean', { tone: 'gray', label: '清环境', dur: 720 });
              d.set(RES.concat(['e_pd', 'e_dt', 'e_tu', 'e_ud']), 'dim');
              RES.forEach((id) => d.badge(id, '已清理', 'gray'));
            })();
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 04 动手试试 ①：依赖拼图 ============ */
  function depPuzzle(scope) {
    const MISSIONS = {
      sched: {
        label: '场景 A · 带上游依赖的调度任务（严格顺序）',
        goal: '目标：搭好一条能跑通的「带上游依赖日调度任务」链路（演示数据）。点上面的积木决定先造谁、后造谁。',
        order: ['down', 'tbl', 'proj', 'up', 'ds'],
        nodes: {
          proj: { name: '建测试项目', short: '项目', cli: 'datacli project create --ns tc_042 --idem k1', ret: 'proj_9f2a', deps: [], err: '' },
          ds: { name: '配数据源', short: '数据源', cli: 'datacli ds create --proj proj_9f2a --type mysql --idem k2', ret: 'ds_41c0', deps: ['proj'], err: '400 MISSING_REF：参数 project_id 不存在。没有项目容器，数据源无处挂载，请先建「测试项目」。' },
          tbl: { name: '建源表并灌数', short: '源表', cli: 'datacli table seed --ds ds_41c0 --rows 100 --idem k3', ret: 'ods_orders', deps: ['ds'], err: '400 MISSING_REF：参数 datasource_id 不存在。连数据源还没配好，无法建表和灌入测试数据。' },
          up: { name: '建上游任务', short: '上游任务', cli: 'datacli task create --in ods_orders --out dwd_orders --idem k4', ret: 'task_up_01', deps: ['tbl'], err: '400 TABLE_NOT_FOUND：找不到输入表 ods_orders。上游计算任务必须绑定已经建好的源表。' },
          down: { name: '建目标调度任务', short: '目标任务', cli: 'datacli sched create --upstream task_up_01 --cron "0 0 2 * * ?" --idem k5', ret: 'task_dn_02', deps: ['up'], err: '400 UPSTREAM_INVALID：upstream_task_id 查无此任务！直接编假 ID 会被平台拦截，必须先建好「上游任务」。' },
        },
        slots: ['第 1 步', '第 2 步', '第 3 步', '第 4 步', '第 5 步'],
        topo: ['proj', 'ds', 'tbl', 'up', 'down'],
      },
      sync: {
        label: '场景 B · 跨表同步链路（含并行分支 DAG）',
        goal: '目标：搭一条「源表 → 目标表」跨库同步任务并触发冒烟（演示数据）。注意源表和目标表没有先后限制，可以任意顺序造！',
        order: ['smoke', 'syncTask', 'dstTbl', 'proj', 'srcTbl'],
        nodes: {
          proj: { name: '建测试项目', short: '项目', cli: 'datacli project create --ns tc_088 --idem s1', ret: 'proj_3c7e', deps: [], err: '' },
          srcTbl: { name: '建源库源表', short: '源表', cli: 'datacli table seed --proj proj_3c7e --role src --idem s2a', ret: 'src_user_log', deps: ['proj'], err: '400 MISSING_REF：project_id 为空。请先创建测试项目，才能在项目下建源表。' },
          dstTbl: { name: '建目标库空表', short: '目标表', cli: 'datacli table create --proj proj_3c7e --role dst --idem s2b', ret: 'dst_user_log', deps: ['proj'], err: '400 MISSING_REF：project_id 为空。请先创建测试项目，才能在项目下建目标表。' },
          syncTask: { name: '建跨表同步任务', short: '同步任务', cli: 'datacli sync create --src src_user_log --dst dst_user_log --idem s3', ret: 'sync_job_19', deps: ['srcTbl', 'dstTbl'], err: '400 MISSING_DEP：同步任务同时依赖「源表」和「目标表」两个真实表 ID，缺一个都会建失败！' },
          smoke: { name: '触发冒烟并回读', short: '冒烟验真', cli: 'datacli run verify --job sync_job_19 --check-req-id', ret: 'PASS · 100行', deps: ['syncTask'], err: '400 JOB_NOT_FOUND：同步任务还没建出来，执行器没东西可跑。' },
        },
        slots: ['第 1 步', '并行槽 A', '并行槽 B', '第 4 步', '第 5 步'],
        topo: ['proj', 'srcTbl', 'dstTbl', 'syncTask', 'smoke'],
      },
    };

    let mode = 'sched', done = new Set(), errs = 0, runSc = null;
    const gridEl = h('div', { class: 'dc-pgrid' });
    const chainEl = h('div', { class: 'dc-chain' });
    const termEl = h('div', { class: 'dc-term' });
    const verdict = h('div', { class: 'dc-verdict' });
    const statEl = h('span', { class: 'small muted mono' });

    function addLog(kind, text) {
      termEl.appendChild(h('div', { class: 'dc-log-line ' + kind }, text));
      termEl.scrollTop = termEl.scrollHeight;
    }

    function renderBoard() {
      const m = MISSIONS[mode];
      gridEl.textContent = '';
      chainEl.textContent = '';
      statEl.textContent = '已完成 ' + done.size + ' / ' + m.topo.length + (errs ? ' · 报错 ' + errs + ' 次' : '');

      m.topo.forEach((id, idx) => {
        const nd = m.nodes[id], ok = done.has(id);
        if (idx) chainEl.appendChild(h('span', { class: 'dc-arr' }, mode === 'sync' && idx === 2 ? '∥' : '→'));
        chainEl.appendChild(h('span', { class: 'dc-slot' + (ok ? ' ok pop' : '') },
          ok ? '✓ ' + nd.short + ' (' + nd.ret + ')' : m.slots[idx]));
      });

      m.order.forEach((id) => {
        const nd = m.nodes[id], ok = done.has(id);
        const btnCard = h('button', {
          type: 'button',
          class: 'dc-pcard' + (ok ? ' ok' : ''),
          disabled: ok,
          onclick: () => tryPick(id, btnCard),
        },
        h('div', { class: 'dc-pcard-t' }, ok ? '✅ ' + nd.name : '🧱 ' + nd.name),
        h('div', { class: 'dc-pcard-s mono' }, ok ? '返回 ID: ' + nd.ret : (nd.deps.length ? '需要前置：' + nd.deps.length + ' 项' : '无前置依赖')));
        gridEl.appendChild(btnCard);
      });
    }

    function tryPick(id, cardEl) {
      const m = MISSIONS[mode], nd = m.nodes[id];
      if (done.has(id)) return;
      const missing = nd.deps.filter((dep) => !done.has(dep));
      if (missing.length) {
        errs += 1;
        if (cardEl) { cardEl.classList.remove('shake', 'err'); void cardEl.offsetWidth; cardEl.classList.add('shake', 'err'); }
        addLog('cmd', '$ ' + nd.cli);
        addLog('bad', '✗ ' + nd.err);
        verdict.className = 'dc-verdict bad';
        verdict.innerHTML = '<b>顺序错了，CLI 直接拦下报错。</b>' + nd.err + '缺少的前置：<b>' + missing.map((k) => m.nodes[k].name).join('、') + '</b>。';
        statEl.textContent = '已完成 ' + done.size + ' / ' + m.topo.length + ' · 报错 ' + errs + ' 次';
        return;
      }
      done.add(id);
      addLog('cmd', '$ ' + nd.cli);
      addLog('ok', '✓ 200 OK  { "id": "' + nd.ret + '", "request_id": "req_' + (1000 + done.size * 137) + '" }');
      renderBoard();
      if (done.size === m.topo.length) {
        verdict.className = 'dc-verdict good';
        verdict.innerHTML = '<b>整条链路搭好了！</b>' + (errs === 0
          ? '一次没报错，和 Agent 按拓扑顺序调 CLI 的过程完全一致。'
          : '虽然前面撞了 ' + errs + ' 次依赖报错，但每次 CLI 都返回了明确的可操作错误提示——Agent 也是靠这类报错和依赖图自动纠偏的。');
      } else {
        verdict.className = 'dc-verdict good';
        verdict.innerHTML = '<b>创建成功：</b>拿到真实 ID <code>' + nd.ret + '</code>，现在可以继续往下游搭了。';
      }
    }

    function reset(clearTerm) {
      if (runSc) runSc.dispose();
      runSc = scope.child();
      done = new Set();
      errs = 0;
      if (clearTerm !== false) {
        termEl.textContent = '';
        addLog('muted', '# 造数 CLI 实时日志（演示数据）—— 点选资源积木尝试创建资源');
      }
      verdict.className = 'dc-verdict';
      verdict.textContent = MISSIONS[mode].goal;
      renderBoard();
    }

    async function autoSolve() {
      reset();
      const sc = runSc;
      const m = MISSIONS[mode];
      addLog('muted', '# Agent 已解析依赖 DAG，开始按拓扑顺序调用造数 CLI…');
      for (const id of m.topo) {
        await sc.sleep(520);
        if (sc.dead) return;
        tryPick(id, null);
      }
    }

    const pick = seg({
      options: Object.keys(MISSIONS).map((k) => ({ value: k, label: MISSIONS[k].label })),
      value: 'sched',
      onChange: (v) => { mode = v; reset(); },
    });

    const st = stage({
      bar: [
        pick,
        h('span', { class: 'grow' }),
        h('div', { class: 'dc-bar-actions' },
          statEl,
          btn('🤖 Agent 自动排', { kind: 'tone', tone: 'violet', sm: true, onClick: autoSolve }),
          btn('↺ 重来', { sm: true, onClick: () => reset() })),
      ],
      body: h('div', { class: 'col' },
        h('div', { class: 'dc-chain-wrap' }, h('span', { class: 'small muted' }, '拓扑链路状态：'), chainEl),
        h('div', { class: 'grid c2 dc-pbody' },
          h('div', { class: 'col' }, h('div', { class: 'small muted' }, '点选下面打乱顺序的资源积木（顺序错了看报错）：'), gridEl),
          h('div', { class: 'col' }, h('div', { class: 'small muted' }, 'CLI 执行输出（示意）：'), termEl))),
      foot: verdict,
    });
    reset();
    return st.el;
  }

  /* ============ 05 动手试试 ②：人工 vs Agent 时间线对比 ============ */
  function timelineSim(scope) {
    // 总耗时为真实口径（5人共10人日 vs 单人对话约5分30秒）；各小阶段占比为过程示意
    const MANUAL_STAGES = [
      { no: '①', label: '拉群对齐表结构与权限', pct: 22, tone: 'gray', note: '跨人沟通等待' },
      { no: '②', label: '控制台逐个建项目/数据源/表', pct: 24, tone: 'orange', note: '手工点页面填字段' },
      { no: '③', label: '手工拼任务与上下游依赖', pct: 28, tone: 'yellow', note: '易漏参数或绑错依赖' },
      { no: '④', label: '联调排错、补数、重跑', pct: 26, tone: 'bad', note: '排查报错再改配置' },
    ];
    const AGENT_STAGES = [
      { no: '①', label: '人发一句需求描述', pct: 14, tone: 'blue', note: '单人对话' },
      { no: '②', label: '拆依赖图 + 拓扑排序', pct: 16, tone: 'violet', note: '读契约自动规划' },
      { no: '③', label: '按序调 CLI 建资源与任务', pct: 52, tone: 'aqua', note: '真实落库 + 幂等键' },
      { no: '④', label: 'request_id 回读验真', pct: 18, tone: 'good', note: '确认生效交出 ID' },
    ];

    let viewMode = 'phase', runSc = null;
    const mBar = h('div', { class: 'dc-ttrack' });
    const aBar = h('div', { class: 'dc-ttrack' });
    const mLegend = h('div', { class: 'dc-mlegend' });
    const aLegend = h('div', { class: 'dc-mlegend' });
    const mTime = h('b', { class: 'mono' }, '5 人共 10 人日（真实口径）');
    const aTime = h('b', { class: 'mono' }, 'Agent 约 5 分 30 秒（真实口径）');
    const mStatus = h('span', { class: 'small muted' });
    const aStatus = h('span', { class: 'small muted' });
    const verdict = h('div', { class: 'dc-verdict' });

    function fillLegend(el, items, show) {
      el.textContent = '';
      el.classList.toggle('is-hidden-m', !show);
      if (!show) return;
      items.forEach((it) => {
        el.appendChild(h('div', { class: 'dc-mleg-item tone-' + it.tone },
          h('i', null, it.no),
          h('span', null, it.label)));
      });
    }

    function buildSegs(container, items, totalWidthPct) {
      container.textContent = '';
      const compact = totalWidthPct >= 50;
      return items.map((it) => {
        const w = (it.pct / 100) * totalWidthPct;
        const segEl = h('div', {
          class: 'dc-tseg tone-' + it.tone + (compact ? ' has-no' : ''),
          data: compact ? { no: it.no } : {},
          style: { width: '0%' },
          title: it.label + '（' + it.note + '）',
        }, compact ? h('span', null, it.label) : null);
        container.appendChild(segEl);
        return { el: segEl, targetW: w, item: it };
      });
    }

    function paintStatic() {
      if (runSc) runSc.dispose();
      const isReal = viewMode === 'real';
      const mSegs = buildSegs(mBar, MANUAL_STAGES, 100);
      // 真实比例：10 人日 = 80 小时 = 4800 分钟，5.5 分钟约占 0.11%，视觉上给最小可见宽度 1.4% 并标注
      const aSegs = buildSegs(aBar, AGENT_STAGES, isReal ? 1.4 : 100);
      mSegs.forEach((s) => { s.el.style.width = s.targetW + '%'; });
      aSegs.forEach((s) => { s.el.style.width = s.targetW + '%'; });
      fillLegend(mLegend, MANUAL_STAGES, !isReal);
      fillLegend(aLegend, AGENT_STAGES, !isReal);
      if (isReal) {
        aBar.appendChild(h('span', { class: 'dc-tiny-tag mono' }, '← 约 5 分 30 秒（占 0.11%，放大示意）'));
      }
      mStatus.textContent = isReal ? '真实比例：整条时间轴 = 10 人日（按 8 小时/人日折算约 4800 分钟）' : '阶段拆解（中间各阶段占比为过程示意，总耗时为真实口径）';
      aStatus.textContent = isReal ? '真实比例：几乎缩成最左侧的一条细线' : '阶段拆解（把等待和手点页面全部压缩成连续的 CLI 调用）';
      verdict.className = 'dc-verdict';
      verdict.innerHTML = isReal
        ? '<b>放到同一把尺子上看：</b>5 人共 10 人日 vs Agent 执行约 5 分 30 秒，差距不是快了一点，而是从「跨天排期」变成「泡杯咖啡就搭好」。'
        : '<b>点右上角「▶ 对比回放」</b>看两边一步步怎么推进，或切到「按真实比例缩放对比」看同一把时间尺下的悬殊差距。';
    }

    async function replay() {
      if (runSc) runSc.dispose();
      const sc = runSc = scope.child();
      const isReal = viewMode === 'real';
      const mSegs = buildSegs(mBar, MANUAL_STAGES, 100);
      const aSegs = buildSegs(aBar, AGENT_STAGES, isReal ? 1.4 : 100);
      fillLegend(mLegend, MANUAL_STAGES, !isReal);
      fillLegend(aLegend, AGENT_STAGES, !isReal);
      mStatus.textContent = '人工团队正在拉群对齐…';
      aStatus.textContent = '测试助手 Agent 正在解析需求…';
      verdict.className = 'dc-verdict';
      verdict.textContent = '回放中：两边同时出发（回放速度已压缩，过程占比为示意）…';

      const runAgent = (async () => {
        for (const s of aSegs) {
          aStatus.textContent = 'Agent：' + s.item.label + '（' + s.item.note + '）';
          await sc.sleep(160);
          s.el.style.width = s.targetW + '%';
          await sc.sleep(240);
        }
        if (isReal) {
          aBar.appendChild(h('span', { class: 'dc-tiny-tag mono pop' }, '✓ 5 分 30 秒完成！'));
        }
        aStatus.textContent = '✅ Agent 已 1:1 复刻完成（约 5 分 30 秒），此时人工还在第一阶段';
      })();

      const runManual = (async () => {
        for (const s of mSegs) {
          mStatus.textContent = '人工：' + s.item.label + '（' + s.item.note + '）';
          await sc.sleep(450);
          s.el.style.width = s.targetW + '%';
          await sc.sleep(520);
        }
        mStatus.textContent = '✅ 人工 5 人共 10 人日完成搭建与联调';
      })();

      await Promise.all([runAgent, runManual]);
      if (sc.dead) return;
      aStatus.textContent = '✅ Agent 约 5 分 30 秒完成 1:1 复刻（当时人工才刚进第一阶段）';
      verdict.className = 'dc-verdict good';
      verdict.innerHTML = '<b>差距在哪？</b>不光是手速快慢：人工要把大量时间花在跨人沟通、页面点选和配错参数返工；造数 CLI 把前置动作标准化后，Agent 一次性连续调完并回读验真。';
    }

    const modeSeg = seg({
      options: [
        { value: 'phase', label: '看各阶段干了啥（占比示意）' },
        { value: 'real', label: '按真实比例缩放对比' },
      ],
      value: 'phase',
      onChange: (v) => { viewMode = v; paintStatic(); },
    });

    const st = stage({
      class: 'dc-tl-stage',
      bar: [
        h('b', { class: 'dc-tl-title' }, '客户 POC 数据链路搭建'),
        modeSeg,
        h('span', { class: 'grow' }),
        btn('▶ 对比回放', { kind: 'primary', sm: true, class: 'dc-tl-play', onClick: replay }),
      ],
      body: h('div', { class: 'col dc-tl' },
        h('div', { class: 'dc-lane' },
          h('div', { class: 'dc-lane-h' }, h('span', null, '👩‍💻 去年 · 人工搭建'), mTime),
          mBar,
          mLegend,
          mStatus),
        h('div', { class: 'dc-lane' },
          h('div', { class: 'dc-lane-h' }, h('span', null, '🤖 现在 · 测试助手单人对话'), aTime),
          aBar,
          aLegend,
          aStatus),
        h('div', { class: 'small muted' }, '口径说明：总耗时（5 人共 10 人日 vs 单人对话、Agent 执行约 5 分 30 秒）为真实项目口径；各子阶段切分占比为过程示意。')),
      foot: verdict,
    });
    paintStatic();
    return st.el;
  }

  /* ============ 06 测试助手：5 个核心 Skill ============ */
  function skillTabs(scope) {
    const SKILLS = [
      {
        label: '🧱 数据构造',
        role: '负责：建项目、配数据源、建表与灌入测试数据',
        how: '把大数据平台前置的底层数据准备动作封成带 Schema 约束的 CLI / Skill，引用型 ID 真实落库返回，不让模型编造假数据。',
        where: '日常需求测新、1:1 复刻客户 POC 链路、AI 闭环第 ② 阶段。',
        note: '写操作带独立命名空间和幂等键，执行完回读校验。',
      },
      {
        label: '🔗 任务构造',
        role: '负责：建计算 / 调度任务并绑定上下游依赖',
        how: '在数据底座就绪后，按依赖关系依次创建上游任务、下游任务和调度配置；把实时、离线等引擎差异封装在参数里，一次调出完整依赖链路。',
        where: '带上下游 DAG 依赖的调度回归、长链路端到端验证。',
        note: '新用例只需复用前置原子 Skill，再补针对本次改动点的步骤和断言。',
      },
      {
        label: '📝 用例生成',
        role: '负责：从需求与技术文档生成可评审的测试用例',
        how: '结合业务 Wiki、CodeGraph 代码关系和接口契约，自动展开功能点与边界用例，再经校验器与人工评审冻结。',
        where: '需求进入测试设计阶段自动起稿（对应四阶段里的第 ① 阶段）。',
        note: 'QA 承接的需求里走 AI 用例生成的需求渗透率是 100%，与测试助手研发渗透率 60%（24/40）分开统计。',
      },
      {
        label: '⚙️ 用例转自动化',
        role: '负责：把冻结文本用例转成可执行的自动化脚本',
        how: '把文本步骤映射成真实接口调用或页面动作，直接复用数据构造与任务构造 Skill，AI 只补本次改动点的参数和断言，再经真环境执行校验。',
        where: '日常迭代测新与 AI 闭环试点需求闭环（对应第 ③ 阶段）。',
        note: '避免每条用例从头重写登录、鉴权、造数、清理这些公共逻辑。',
      },
      {
        label: '♻️ 线上问题自动回流',
        role: '负责：把线上暴露的问题自动沉淀成回归自动化用例',
        how: '把线上缺陷和排查现场整理成可复现的回归用例并补入自动化回归集，防止修完一次以后同类问题再漏测。',
        where: '日常 oncall 缺陷治理与回归资产持续积累。',
        note: '和「修复前红、修复后绿」的红绿对照思路配套，确保回流用例真能抓错。',
      },
    ];
    return tabs(scope, SKILLS.map((sk) => ({
      label: sk.label,
      render(el) {
        el.append(
          h('div', { class: 'grid c2' },
            h('div', { class: 'card tinted tone-violet' },
              h('h4', null, sk.role),
              h('p', { class: 'small', style: { color: 'var(--text-2)' } }, sk.how)),
            h('div', { class: 'card' },
              h('dl', { class: 'kv' },
                h('dt', null, '用在哪'), h('dd', null, sk.where),
                h('dt', null, '关键规矩'), h('dd', null, sk.note)))));
      },
    })));
  }

  /* ============ 07 动手试试 ③：写操作并发隔离模拟 ============ */
  function writeIsoSim(scope) {
    let isolated = false, runSc = null;
    const laneA = h('div', { class: 'dc-wlog' });
    const laneB = h('div', { class: 'dc-wlog' });
    const dbBox = h('div', { class: 'dc-dbbox' });
    const verdict = h('div', { class: 'dc-verdict' });

    function setDb(rows) {
      dbBox.textContent = '';
      rows.forEach((r) => {
        dbBox.appendChild(h('div', { class: 'dc-dbrow ' + (r.cls || '') },
          h('span', { class: 'mono' }, r.key),
          h('span', { class: 'dc-tag ' + (r.tagCls || '') }, r.val)));
      });
    }

    function reset() {
      if (runSc) runSc.dispose();
      runSc = scope.child();
      laneA.textContent = '';
      laneB.textContent = '';
      laneA.appendChild(h('div', { class: 'small muted' }, '准备就绪：用例 A 会把任务状态改成 PAUSED（演示数据）'));
      laneB.appendChild(h('div', { class: 'small muted' }, '准备就绪：用例 B 要断言任务状态为 RUNNING（演示数据）'));
      if (isolated) {
        setDb([{ key: '（隔离模式：两条用例各自按独立命名空间 + 唯一 ID 造数）', val: '待创建', tagCls: '' }]);
        verdict.className = 'dc-verdict';
        verdict.textContent = '隔离模式已开启。点「▶ 并发跑两条写用例」，看各自造数、互不干扰、用完即清。';
      } else {
        setDb([{ key: 'shared_proj / task_01', val: 'RUNNING', tagCls: 'ok' }]);
        verdict.className = 'dc-verdict';
        verdict.textContent = '无隔离模式：两条用例共用同一条 shared_proj / task_01。点「▶ 并发跑两条写用例」看会发生什么。';
      }
    }

    async function run() {
      reset();
      const sc = runSc;
      laneA.textContent = ''; laneB.textContent = '';
      const push = (el, txt, cls) => el.appendChild(h('div', { class: 'dc-wstep pop ' + (cls || '') }, txt));

      if (!isolated) {
        push(laneA, '① 写入 shared_proj/task_01 → 改为 PAUSED', 'warn');
        push(laneB, '① 触发 shared_proj/task_01 运行…');
        await sc.sleep(520);
        setDb([{ key: 'shared_proj / task_01', val: 'PAUSED（被用例 A 改写）', tagCls: 'bad' }]);
        push(laneA, '② 回读确认 PAUSED → 用例 A PASS（留脏数据没清）', 'ok');
        await sc.sleep(550);
        push(laneB, '② 回读状态：期望 RUNNING，实际 PAUSED → 误报 FAIL！', 'bad');
        verdict.className = 'dc-verdict bad';
        verdict.innerHTML = '<b>串数据了！</b>用例 B 的代码本来没问题，却因为用例 A 改了共享任务的状态而误报失败；跑完留下的脏状态还会把下一轮回归也拖红。';
      } else {
        push(laneA, '① 造数 CLI 创建 ns_a91 / task_a91（幂等键 kA）');
        push(laneB, '① 造数 CLI 创建 ns_b47 / task_b47（幂等键 kB）');
        await sc.sleep(500);
        setDb([
          { key: 'ns_a91 / task_a91', val: 'RUNNING', tagCls: 'ok' },
          { key: 'ns_b47 / task_b47', val: 'RUNNING', tagCls: 'ok' },
        ]);
        await sc.sleep(520);
        push(laneA, '② 改 ns_a91/task_a91 → PAUSED，凭 req_101 回读 ✓', 'ok');
        push(laneB, '② 查 ns_b47/task_b47 → RUNNING，凭 req_102 回读 ✓', 'ok');
        setDb([
          { key: 'ns_a91 / task_a91', val: 'PAUSED ✓', tagCls: 'ok' },
          { key: 'ns_b47 / task_b47', val: 'RUNNING ✓', tagCls: 'ok' },
        ]);
        await sc.sleep(600);
        push(laneA, '③ 清理命名空间 ns_a91 ✓', 'clean');
        push(laneB, '③ 清理命名空间 ns_b47 ✓', 'clean');
        setDb([
          { key: 'ns_a91 / task_a91', val: '已清理', tagCls: '' },
          { key: 'ns_b47 / task_b47', val: '已清理', tagCls: '' },
        ]);
        verdict.className = 'dc-verdict good';
        verdict.innerHTML = '<b>两条并发写用例全部稳定通过，环境恢复干净。</b>独立命名空间 + 唯一 ID 解决并发冲突，执行后回读校验 + 用完清理保证可重复执行。';
      }
    }

    const modeSeg = seg({
      options: [
        { value: false, label: '❌ 共享同一份测试数据' },
        { value: true, label: '✅ 独立命名空间 + 唯一 ID + 用完清理' },
      ],
      value: false,
      onChange: (v) => { isolated = v; reset(); },
    });

    const st = stage({
      bar: [modeSeg, chip('演示数据', 'gray'), h('span', { class: 'grow' }), btn('▶ 并发跑两条写用例', { kind: 'primary', sm: true, onClick: run })],
      body: h('div', { class: 'col' },
        h('div', { class: 'grid c2' },
          h('div', { class: 'card' }, h('h4', null, '用例 A：测试「暂停任务」'), laneA),
          h('div', { class: 'card' }, h('h4', null, '用例 B：测试「任务正常调度」'), laneB)),
        h('div', { class: 'dc-dbwrap' }, h('div', { class: 'small muted', style: { marginBottom: '6px' } }, '测试环境数据库当前状态（示意）：'), dbBox)),
      foot: verdict,
    });
    reset();
    return st.el;
  }

  /* ============ 09 业界全景：大厂与开源怎么解「造数与任务构造」 ============ */
  function industryDataAtlas(scope) {
    const ITEMS = [
      {
        name: '契约依赖推断派', sub: 'Microsoft RESTler · Schemathesis · RESTGPT',
        nodes: [
          { label: 'OpenAPI / Proto', sub: '提取 schema 与约束', icon: '📄', tone: 'blue' },
          { label: '依赖图推断', sub: '谁产出 ID → 谁消费 ID', icon: '🕸️', tone: 'violet' },
          { label: '语义参数生成', sub: 'LLM 填合法/边界组合', icon: '🧠', tone: 'aqua' },
          { label: '4xx 报错反哺', sub: '动态修正进入下一轮', icon: '🔁', tone: 'good' },
        ],
        edges: ['解析契约', '拓扑排序', '真调验证'],
        loopBack: '首次 400 报错自动回填字段约束，次轮零猜参', loopTone: 'aqua', loopTok: '自纠偏',
        badges: [[1, 'Producer→Consumer', 'violet'], [3, '闭环纠偏', 'good']],
        kpis: [
          ['核心武器', '有状态序列', '自动推演 Create→Get→Update→Delete 依赖', 'violet'],
          ['数据合法性', '契约硬边界', '枚举/范围/必填走机器展开，语义字段走 LLM', 'blue'],
          ['适用场景', 'API / 全新接口', '线上无流量时也能稳定造出合法前置资源', 'aqua'],
        ],
        why: '随机 Fuzzing 90% 死在 400 前置缺失；把接口契约做成依赖图 + 4xx 报错反哺，才能打穿深层业务链路。',
        link: '和本页「三类入参拆分 + Swagger 自动生成造数 CLI」同源。',
      },
      {
        name: '流量录制回放派', sub: '开源 jvm-sandbox-repeater · AREX',
        nodes: [
          { label: '生产/预发流量', sub: '无侵入 JVM 探针采集', icon: '🌊', tone: 'blue' },
          { label: '降噪与脱敏', sub: '剥离时间戳/UUID/隐私', icon: '🧹', tone: 'aqua' },
          { label: '子调用精准 Mock', sub: '冻结 DB / RPC / Cache', icon: '📼', tone: 'orange' },
          { label: '泛化回放免造数', sub: '真实长尾场景直接复跑', icon: '✅', tone: 'good' },
        ],
        edges: ['无侵入录制', '挂载子 Mock', 'Diff 比对'],
        loopBack: '把线上真实复杂状态直接沉淀成回归数据资产', loopTone: 'green', loopTok: '流量复用',
        badges: [[2, '免手搓数据', 'orange'], [3, '千级应用落地', 'good']],
        kpis: [
          ['最大优势', '免造复杂态', '直接复用真实业务长尾数据，跳过手写 SQL', 'good'],
          ['核心难题', '流量降噪', '必须精准剥离时间、随机流水号与签名字段', 'orange'],
          ['典型局限', '写链路 & 新功能', '全新接口无流量；强依赖真实落库的仍要真造数', 'warn'],
        ],
        why: '老系统接口繁多、手工造数极慢，流量回放用「录制真实状态 + 子调用 Mock」换来极高覆盖与低成本回归。',
        link: '和本页互补：老接口回归可用流量回放，全新接口与端到端写链路走 Schema CLI 真实造数。',
      },
      {
        name: '原子数据工厂 + Agent', sub: '大型电商 / 本地生活智能造数中台',
        nodes: [
          { label: '自然语言需求', sub: '如「跨境补贴待评订单」', icon: '💬', tone: 'blue' },
          { label: 'RAG 匹配原子', sub: '检索各域标准造数 Skill', icon: '🔍', tone: 'violet' },
          { label: 'DAG 链式编排', sub: '账号→商品→下单→履约', icon: '⚙️', tone: 'aqua' },
          { label: '多域状态就绪', sub: '小时级压到分钟级', icon: '🚀', tone: 'good' },
        ],
        edges: ['拆解意图', '按序调用', '回读验真'],
        loopBack: '调用轨迹统计工具误选率，反向优化原子描述与元数据', loopTone: 'violet', loopTok: '优化原子',
        badges: [[1, '统一原子库', 'violet'], [3, '小时→分钟', 'good']],
        kpis: [
          ['解决痛点', '跨域长链路', '打通交易/支付/营销/物流等跨团队数据准备', 'blue'],
          ['工程纪律', '原子标准化', '把散落脚本收编成统一元数据的 Skill，拉高复用率', 'violet'],
          ['提效水位', '小时 → 分钟级', '消除 70% 重复造轮子与跨人拉群沟通等待', 'good'],
        ],
        why: '让每个测试各自写脚本只会导致千人千面、改一个字段全线崩盘；把造数能力原子化、平台化后交给 Agent 编排才能规模复用。',
        link: '和本页「测试助手 5 核心 Skill + 渐进式 YAML 规则加载」高度一致。',
      },
      {
        name: '容器沙箱与影子隔离', sub: 'Testcontainers · 影子库 / 动态租户',
        nodes: [
          { label: '用例启动声明', sub: '申领独立环境与命名空间', icon: '📦', tone: 'blue' },
          { label: '用完即焚容器', sub: 'Docker 拉起干净 DB/MQ', icon: '🐳', tone: 'aqua' },
          { label: '影子路由隔离', sub: '按 TraceID/租户写影子表', icon: '🧱', tone: 'violet' },
          { label: '并发零污染销毁', sub: '跑完自动回收零残留', icon: '🧹', tone: 'good' },
        ],
        edges: ['起净环境', '写操作隔离', '用完销毁'],
        loopBack: '把「共享测试环境数据互踩」从架构根部消灭', loopTone: 'aqua', loopTok: '干净重跑',
        badges: [[1, '用完即焚', 'aqua'], [3, '0 脏数据', 'good']],
        kpis: [
          ['隔离粒度', '用例 / 命名空间', '杜绝并发写操作主键撞车与状态互改', 'aqua'],
          ['可移植性', '本地 = CI', 'Testcontainers 让研发本地与 CI 共享同一份数据初始化', 'blue'],
          ['成本权衡', '冷启动优化', '大数据重型集群难以全容器化，需结合逻辑命名空间+TTL GC', 'warn'],
        ],
        why: '微服务能用 Testcontainers 秒起干净库；重型大数据平台起不了整套集群，就必须靠独立命名空间、幂等键与定期清理守住隔离底线。',
        link: '对应本页第 07 节「独立命名空间 + 唯一 ID + 读写分离 + 用完即清」。',
      },
      {
        name: '合规合成数据工厂', sub: 'LLM + 约束求解器 · 大数据仿真造数',
        nodes: [
          { label: '脱敏画像 / DDL', sub: '表结构 + 分布统计 + 规则', icon: '📊', tone: 'blue' },
          { label: '合成数据引擎', sub: 'LLM 语义 + 分布/外键求解', icon: '🧬', tone: 'violet' },
          { label: '极端长尾注入', sub: '0.01% 异常分布/倾斜键', icon: '⚡', tone: 'orange' },
          { label: '高仿真合规表', sub: '零 PII 泄露 · 压测高命中', icon: '✅', tone: 'good' },
        ],
        edges: ['学分布约束', '定向注边界', '写入源表'],
        loopBack: 'SQL 执行计划命中率反哺合成器，修正数据倾斜与空值比例', loopTone: 'orange', loopTok: '提命中率',
        badges: [[2, '长尾覆盖 +40%', 'orange'], [3, '隐私合规', 'good']],
        kpis: [
          ['破解痛点', '数据饥荒 & 合规', '禁止拷线上 PII 时，照样造出高拟真关联表数据', 'violet'],
          ['长尾价值', '极端分支命中', '专门合成数据倾斜、空值、跨零点等低频故障样本', 'orange'],
          ['验真标准', '外键与约束一致', '不光格式像，主子表关联与业务守恒关系必须成立', 'good'],
        ],
        why: '大数据引擎与金融风控不能拷线上敏感数据，纯随机脏数据又测不出真实 SQL Join 与倾斜性能，必须靠「分布统计 + 约束求解 + LLM 语义」定向合成。',
        link: '是大平台下一步补齐海量仿真表与复杂 SQL 负载造数的演进方向。',
      },
    ];

    let cur = 0, animSc = null;
    const svgBox = h('div', { class: 'dc-svg-box' });
    const kpiBox = h('div', { class: 'grid c3' });
    const noteBox = h('div', { class: 'grid c2' });

    function draw() {
      if (animSc) animSc.dispose();
      const sc = animSc = scope.child();
      const it = ITEMS[cur];
      svgBox.textContent = '';
      const d = diagram({ w: 920, h: 248 });
      const P = [
        { x: 100, y: 96, w: 158, h: 64 },
        { x: 340, y: 96, w: 158, h: 64 },
        { x: 580, y: 96, w: 158, h: 64 },
        { x: 820, y: 96, w: 158, h: 64 },
      ];
      it.nodes.forEach((n, i) => d.node('n' + i, Object.assign({}, P[i], n)));
      d.edge('e0', 'n0', 'n1', { label: it.edges[0], labelDy: 16 });
      d.edge('e1', 'n1', 'n2', { label: it.edges[1], labelDy: 16 });
      d.edge('e2', 'n2', 'n3', { label: it.edges[2], labelDy: 16 });
      d.edge('efb', 'n3', 'n0', { from: 'b', to: 'b', bend: 60, dashed: true, tone: it.loopTone || 'aqua', label: it.loopBack, labelDy: 14 });
      svgBox.appendChild(d.svg);

      loop(sc, async () => {
        d.set(['n0', 'n1', 'n2', 'n3'], '');
        it.badges.forEach(([idx, txt, tone]) => d.badge('n' + idx, txt, tone));
        for (let i = 0; i < 3; i++) {
          d.set('n' + i, 'active');
          await d.send(sc, 'e' + i, { tone: it.nodes[i].tone || 'blue', dur: 500 });
        }
        d.set('n3', 'good');
        await sc.sleep(460);
        await d.send(sc, 'efb', { tone: it.loopTone || 'aqua', label: it.loopTok, dur: 740 });
        d.set('n0', 'good');
        await sc.sleep(880);
      }, 250);

      kpiBox.textContent = '';
      it.kpis.forEach(([l, v, n, tone]) => {
        kpiBox.appendChild(h('div', { class: 'dc-kpi tone-' + tone },
          h('div', { class: 'dc-kpi-v' }, v),
          h('div', { class: 'dc-kpi-l' }, l),
          h('div', { class: 'dc-kpi-n' }, n)));
      });
      noteBox.textContent = '';
      noteBox.append(
        h('div', { class: 'dc-mini-note on' }, h('b', null, '💡 核心价值：'), it.why),
        h('div', { class: 'dc-mini-note' }, h('b', null, '🔗 与本项目对照：'), it.link));
    }

    const pick = seg({ options: ITEMS.map((it, i) => ({ value: i, label: it.name })), value: 0, onChange: (i) => { cur = i; draw(); } });
    const st = stage({
      bar: [pick, h('span', { class: 'grow' }), chip('业界主流范式', 'gray')],
      body: h('div', { class: 'col' }, svgBox, kpiBox, noteBox),
    });
    draw();
    return st.el;
  }

  /* ============ 10 造数与任务构造：指标体系、策略路由与成功率调优 ============ */
  function dataMetricsLab(scope) {
    /* Tab 1: 五维核心指标与口径 */
    function kpiTab(el) {
      let totalReq = 200, toolErr = 12, paramErr = 18, envErr = 10, orphan = 8;
      const mBox = h('div', { class: 'grid c4' });
      const verdict = h('div', { class: 'dc-verdict' });

      function paint() {
        const failTotal = Math.min(totalReq, toolErr + paramErr + envErr);
        const ok = totalReq - failTotal;
        const succRate = (ok / totalReq) * 100;
        const cleanRate = ok ? Math.max(0, ((ok - Math.min(ok, orphan)) / ok) * 100) : 0;
        const toolRate = (toolErr / totalReq) * 100;
        const paramRate = (paramErr / totalReq) * 100;

        mBox.textContent = '';
        [
          ['首调造数成功率', succRate.toFixed(1) + '%', ok + ' / ' + totalReq + '（目标 ≥95%）', succRate >= 95 ? 'good' : succRate >= 80 ? 'warn' : 'bad'],
          ['工具误选率', toolRate.toFixed(1) + '%', toolErr + ' 次选错 CLI / 传错子命令', toolRate <= 2 ? 'good' : toolRate <= 6 ? 'warn' : 'bad'],
          ['4xx 参数契约错率', paramRate.toFixed(1) + '%', paramErr + ' 次字段名/枚举/依赖错', paramRate <= 3 ? 'good' : paramRate <= 8 ? 'warn' : 'bad'],
          ['环境自洁率', cleanRate.toFixed(1) + '%', '孤儿脏资源残留 ' + Math.min(ok, orphan) + ' 个', cleanRate >= 98 ? 'good' : cleanRate >= 90 ? 'warn' : 'bad'],
        ].forEach(([l, v, n, tone]) => {
          mBox.appendChild(h('div', { class: 'metric tone-' + tone }, h('div', { class: 'mv' }, v), h('div', { class: 'ml' }, l), h('div', { class: 'mn' }, n)));
        });

        verdict.className = 'dc-verdict ' + (succRate >= 95 && cleanRate >= 98 ? 'good' : succRate >= 80 ? 'warn' : 'bad');
        verdict.innerHTML = succRate >= 95 && cleanRate >= 98
          ? '<b>✅ 生产级造数底座达标：</b>高首调成功率 + 极低工具误选率 + 零孤儿残留，下游用例执行才能稳定摆脱前置阻塞。'
          : '<b>定位主要短板：</b>' + (paramErr >= toolErr && paramErr >= envErr
            ? '当前最大损耗是 <b>4xx 契约参数错（' + paramErr + ' 次）</b> → 优先把 CLI 改为 Swagger 单源生成，报错输出合法枚举与改法。'
            : toolErr >= envErr
              ? '当前最大损耗是 <b>Agent 工具误选（' + toolErr + ' 次）</b> → 优先按资源收拢命名空间、精简返回 JSON、按轨迹定向重写 <code>--help</code>。'
              : '当前最大损耗是 <b>环境与鉴权抖动（' + envErr + ' 次）</b> → 鉴权切 token 定时刷新，加租户限流与幂等键自动重试。') + (orphan > 2 ? ' 同时残留 <b>' + orphan + ' 个孤儿资源</b>，需强制 <code>try/finally</code> + TTL 定时 GC。' : '');
      }

      el.append(
        h('p', { class: 'small', style: { color: 'var(--text-2)', marginBottom: '10px' }, html: '拖动模拟 200 次 Agent 造数调用的故障分布（演示数据），看怎么把模糊的「造数老失败」拆成四个可定向优化的工程指标：' }),
        h('div', { class: 'grid c2 dc-sl', style: { marginBottom: '12px' } },
          slider({ label: 'Agent 工具误选次数', min: 0, max: 40, step: 1, value: toolErr, fmt: (v) => v + ' 次', onInput: (v) => { toolErr = v; paint(); } }),
          slider({ label: '4xx 契约参数错次数', min: 0, max: 40, step: 1, value: paramErr, fmt: (v) => v + ' 次', onInput: (v) => { paramErr = v; paint(); } }),
          slider({ label: '鉴权/配额/环境报错', min: 0, max: 30, step: 1, value: envErr, fmt: (v) => v + ' 次', onInput: (v) => { envErr = v; paint(); } }),
          slider({ label: '跑完未清理的孤儿资源', min: 0, max: 30, step: 1, value: orphan, fmt: (v) => v + ' 个', onInput: (v) => { orphan = v; paint(); } })),
        mBox,
        h('div', { style: { marginTop: '10px' } }, verdict),
        h('h4', { style: { margin: '18px 0 8px' } }, '造数与任务构造完整五维指标表'),
        h('div', { class: 'dc-tbl-wrap' }, table(['指标维度', '定义与公式', '健康水位参考', '核心提升动作'], [
          ['<b>① 首调造数成功率</b>', '一次调用真实落库且回读一致数 / 总造数请求数', '≥ 95%', 'Swagger 单源生成 CLI + 可操作报错自纠偏 + 每日拨测'],
          ['<b>② 原子复用率</b>', '调用统一原子 CLI/Skill 完成的场景 / 总造数需求', '≥ 75%', '原子元数据注册 + RAG 检索，消灭团队散装脚本'],
          ['<b>③ 工具误选与重试比</b>', 'Agent 选错命令或冗余重试次数 / 总工具调用步数', '≤ 3%', '按轨迹统计误选 Top 5，重写描述与精简 JSON 输出'],
          ['<b>④ 隔离与环境自洁率</b>', '并发零串数占比；跑后 100% 清理（孤儿资源 = 0）', '≥ 99%', '独立命名空间 + 幂等键 + <code>finally</code> 清理 + TTL 定期 GC'],
          ['<b>⑤ 契约保鲜同步率</b>', '上游接口变更后自动随 schema diff 同步的造数原子占比', '100%（CI 卡点）', '监听 OpenAPI diff 自动触发造数单测与回归提醒'],
        ])));
      paint();
    }

    /* Tab 2: 场景策略路由器 */
    function routerTab(el, sc) {
      const SCENS = [
        { label: '🆕 全新接口/新链路', target: 'cli', tone: 'violet', why: '线上零流量，没法录制回放。必须走 OpenAPI 契约 + Schema CLI 按依赖拓扑真实创建资源，缺字段打占位符不猜参。', anti: '禁直接编假 ID 或抄隔壁老接口字段。' },
        { label: '🔁 存量老接口回归', target: 'replay', tone: 'blue', why: '线上已有海量真实复杂状态，优先用流量回放（如 AREX / repeater）录下真实流量 + 子调用 Mock + 降噪字段，零造数成本复跑。', anti: '注意剥离时间戳/随机 ID/签名，防止假 diff 噪声。' },
        { label: '⚡ 微服务并发集成', target: 'container', tone: 'aqua', why: '组件轻量、强依赖 DB/MQ 隔离，直接用 Testcontainers 拉起用完即焚的干净容器 + 模板初始化数据，彻底消灭共享库冲突。', anti: '做好基础镜像预热，避免每次冷启动拖慢 CI。' },
        { label: '📊 大数据海量压数', target: 'synth', tone: 'orange', why: '严禁拷线上敏感 PII，纯随机脏数又测不出真实 Join 和数据倾斜。用「分布统计 + 外键约束求解 + LLM 语义」定向合成高仿真表数据。', anti: '必须校验主子表外键守恒，否则 SQL 关联全是空结果。' },
        { label: '🧩 跨系统复杂业务态', target: 'factory', tone: 'good', why: '横跨账号、数据源、源表、上下游调度等多域，靠自然语言触发原子数据工厂 + Agent DAG 编排，小时级压到分钟级。', anti: '写操作必带幂等键和 <code>request_id</code> 回读验真。' },
      ];
      const STRATS = [
        ['cli', 'Schema 造数 CLI', '真实落库 · 拓扑依赖', 'violet'],
        ['replay', '流量录制回放', '免造数 · 子调用 Mock', 'blue'],
        ['container', '容器化隔离沙箱', 'Testcontainers 用完即焚', 'aqua'],
        ['synth', '合规合成数据引擎', '保分布 · 零 PII · 注长尾', 'orange'],
        ['factory', '原子数据工厂 + Agent', '多域 Skill · 自然语言编排', 'good'],
      ];
      const d = diagram({ w: 900, h: 288 });
      d.node('in', { x: 120, y: 144, w: 184, h: 68, label: '当前测试场景', sub: '点上方按钮切换', icon: '🎯', tone: 'blue' });
      d.node('rt', { x: 382, y: 144, w: 162, h: 68, label: '造数策略路由', sub: '不拿一把锤子\n敲所有钉子', icon: '🧭', tone: 'violet' });
      d.edge('e_in', 'in', 'rt', { label: '特征识别', labelDy: -16 });
      STRATS.forEach(([id, lb, sub, tone], idx) => {
        d.node(id, { x: 726, y: 34 + idx * 55, w: 284, h: 42, label: lb, sub, tone });
        d.edge('e_' + id, 'rt', id, { from: 'r', to: 'l', fromOff: (idx - 2) * 8 });
      });

      let cur = 0, anim = null;
      const foot = h('div', { class: 'grid c2' });
      function show(i) {
        cur = i;
        if (anim) anim.dispose();
        const my = anim = sc.child();
        const s = SCENS[i];
        d.reset();
        d.label('in', s.label.slice(3), '测试前置需求');
        STRATS.forEach(([id, , , tone]) => {
          d.set(id, id === s.target ? 'active' : 'dim');
          d.set('e_' + id, id === s.target ? 'active flow' : 'dim');
          d.badge(id, id === s.target ? '最优解' : '', tone);
        });
        foot.textContent = '';
        foot.append(
          h('div', { class: 'dc-mini-note on' }, h('b', null, '✅ 推荐打法：'), s.why),
          h('div', { class: 'dc-mini-note' }, h('b', null, '⚠️ 避坑红线：'), s.anti));
        (async () => {
          d.set('in', 'hot');
          await d.send(my, 'e_in', { tone: 'blue', dur: 460 });
          d.set('rt', 'active');
          await d.send(my, 'e_' + s.target, { tone: s.tone, label: '命中', dur: 520 });
          d.set(s.target, 'good');
        })();
      }
      const pick = seg({ options: SCENS.map((s, i) => ({ value: i, label: s.label })), value: 0, onChange: show });
      el.append(stage({ bar: [pick], body: d.svg, foot }).el);
      show(0);
    }

    /* Tab 3: 从 60% 拉到 95%+ 的工程调优动作 */
    function tuneTab(el) {
      el.append(
        cards([
          { icon: '📜', title: '1. Swagger 单源生成 + 每日拨测', tone: 'blue', html: '造数 CLI 不靠人手写维护，由 OpenAPI / Swagger 自动生成代码与校验规则；每天定时拨测核心造数链路，接口一改立刻报警，把「用例跑挂才发现造数过期」提前到提测前。' },
          { icon: '💬', title: '2. 面向 Agent 重写「可操作报错」', tone: 'violet', html: '传统报错只吐 <code>500 Internal Error</code>，Agent 只能原地瞎猜。改造报错契约：明确返回<b>哪个字段错 + 合法枚举/格式是什么 + 推荐调用哪条前置命令</b>，让 Agent 1 轮自愈而非死循环。' },
          { icon: '🗜️', title: '3. 精简返回 JSON + 轨迹治误选', tone: 'aqua', html: '接口原始响应动辄几百字段会把 Agent 上下文撑爆。CLI 默认只返回关键 ID、状态与摘要；每周统计 Agent 轨迹里的「工具误选 Top 5」，针对性改写命令命名与 <code>--help</code> 示例。' },
          { icon: '🔐', title: '4. 幂等键 + 命名空间 + TTL 自动 GC', tone: 'orange', html: 'Agent 网络重试极易造出重复脏资源。所有写操作强制带幂等键、绑定独立命名空间与过期 TTL；即便脚本崩溃没走到 <code>finally</code>，后台定时 GC 也能兜底清场，保住 99%+ 环境自洁率。' },
        ], 2));
    }

    return tabs(scope, [
      { label: '📊 五维指标与故障诊断', render: kpiTab },
      { label: '🧭 五大场景策略路由', render: routerTab },
      { label: '🚀 成功率 60%→95% 调优清单', render: tuneTab },
    ]);
  }

  /* ============ 页面注册 ============ */
  Viz.register({
    id: 'datacli', group: 'ai', icon: '🧱',
    title: '造数与任务构造：让 Agent 把测试前置条件自己搭好',
    short: '造数与任务构造',
    tags: ['测试助手', '阶段 ②', 'Schema CLI'],
    lead: '测试流程被拆成四个阶段，这一页讲最耗人的<b>第 ② 阶段</b>：大数据平台上跑一条用例前，要先搭好项目、数据源、表、上游任务和调度配置。把造数能力做成带 Schema 约束的 CLI 和 Skill，让 Agent 按依赖顺序真实创建，不再靠人手点，也不让模型编假 ID。',
    resume: '主导测试助手能力落地，建设 5 个核心 Skill，覆盖数据构造，任务构造，用例生成，用例转自动化，线上问题自动回流自动化等。测试助手接入整个需求迭代流程，节点流转无感测新，研发渗透率 60%（24/40）、每个版本平均调用 100+ 次。POC 数据链路场景：去年人工 5 人共 10 人日搭建，现单人对话 1:1 复刻，Agent 执行约 5 分 30 秒。',
    css: `
.m-datacli .dc-stages { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 14px; }
@media (max-width: 820px) { .m-datacli .dc-stages { grid-template-columns: repeat(2, minmax(0, 1fr)); } .m-datacli .dc-here { display: block; margin-left: 0; margin-top: 2px; } }
.m-datacli .dc-st-item { padding: 10px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface); font-size: 13px; color: var(--text-2); }
.m-datacli .dc-st-item b { display: block; color: var(--text); font-size: 13.5px; margin-bottom: 2px; }
.m-datacli .dc-st-item.on { border-color: var(--c-violet); background: color-mix(in srgb, var(--c-violet) 10%, var(--surface)); }
.m-datacli .dc-here { display: inline-block; font-size: 11px; font-weight: 600; color: var(--c-violet); margin-left: 4px; white-space: nowrap; }
.m-datacli .dc-tab-desc { color: var(--text-2); }
.m-datacli .kv { margin: 0; }
.m-datacli .dg .nd:not(.is-off) .sb { fill: var(--text-2); }
.m-datacli .dg .eg.is-off .el { fill: var(--text-3); opacity: 0.72; }
.m-datacli .dc-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-datacli .dc-verdict.good { border-left-color: var(--good); }
.m-datacli .dc-verdict.bad { border-left-color: var(--bad); }
.m-datacli .dc-verdict.warn { border-left-color: var(--warn); }
.m-datacli .dc-bar-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.m-datacli .dc-chain-wrap { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 10px 12px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); }
.m-datacli .dc-chain { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.m-datacli .dc-slot { font-size: 12px; font-weight: 600; padding: 3px 9px; border-radius: 999px; border: 1px dashed var(--border-strong); color: var(--text-3); background: var(--surface); }
.m-datacli .dc-slot.ok { border-style: solid; border-color: var(--good); color: var(--good); background: color-mix(in srgb, var(--good) 10%, var(--surface)); font-family: var(--mono); }
.m-datacli .dc-arr { color: var(--text-3); font-size: 12px; }
.m-datacli .dc-pgrid { display: grid; gap: 8px; }
.m-datacli .dc-pcard { appearance: none; text-align: left; width: 100%; font-family: inherit; cursor: pointer; padding: 10px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-strong); background: var(--surface); color: var(--text); transition: all 0.15s; }
.m-datacli .dc-pcard:hover:not([disabled]):not(.err) { border-color: var(--c-violet); background: color-mix(in srgb, var(--c-violet) 6%, var(--surface)); }
.m-datacli .dc-pcard.ok { border-color: var(--good); background: color-mix(in srgb, var(--good) 10%, var(--surface)); cursor: default; }
.m-datacli .dc-pcard.err, .m-datacli .dc-pcard.err:hover { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 10%, var(--surface)); }
.m-datacli .dc-pcard-t { font-weight: 650; font-size: 13.5px; }
.m-datacli .dc-pcard-s { font-size: 12px; color: var(--text-3); margin-top: 2px; }
.m-datacli .dc-pcard.ok .dc-pcard-s { color: var(--good); }
.m-datacli .dc-pbody { align-items: stretch; }
.m-datacli .dc-term { flex: 1; font-family: var(--mono); font-size: 12px; line-height: 1.55; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px 12px; min-height: 290px; max-height: 360px; overflow-y: auto; overflow-x: auto; }
.m-datacli .dc-log-line { margin-bottom: 5px; word-break: break-word; }
.m-datacli .dc-log-line.cmd { color: var(--c-blue); font-weight: 600; }
.m-datacli .dc-log-line.ok { color: var(--good); }
.m-datacli .dc-log-line.bad { color: var(--bad); }
.m-datacli .dc-log-line.muted { color: var(--text-3); }
.m-datacli .dc-tl { gap: 16px; }
.m-datacli .dc-lane { display: flex; flex-direction: column; gap: 6px; }
.m-datacli .dc-lane-h { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 6px; font-size: 14px; font-weight: 650; }
.m-datacli .dc-ttrack { display: flex; align-items: center; gap: 2px; height: 34px; width: 100%; background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px; padding: 3px; overflow: hidden; }
.m-datacli .dc-tseg { height: 100%; border-radius: 5px; background: color-mix(in srgb, var(--tone, var(--c-blue)) 22%, var(--surface)); border: 1px solid color-mix(in srgb, var(--tone, var(--c-blue)) 55%, var(--surface)); color: var(--text); font-size: 11.5px; font-weight: 650; display: flex; align-items: center; justify-content: center; overflow: hidden; white-space: nowrap; padding: 0 4px; transition: width 0.45s var(--ease); }
.m-datacli .dc-tseg span { overflow: hidden; text-overflow: ellipsis; }
.m-datacli .dc-mlegend { display: none; }
.m-datacli .dc-tiny-tag { font-size: 11.5px; color: var(--good); font-weight: 650; margin-left: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.m-datacli .dc-wlog { display: flex; flex-direction: column; gap: 6px; min-height: 110px; }
.m-datacli .dc-wstep { font-size: 13px; padding: 5px 9px; border-radius: 7px; background: var(--surface-2); border-left: 3px solid var(--border-strong); color: var(--text-2); }
.m-datacli .dc-wstep.ok { border-left-color: var(--good); color: var(--text); }
.m-datacli .dc-wstep.bad { border-left-color: var(--bad); color: var(--bad); font-weight: 600; }
.m-datacli .dc-wstep.warn { border-left-color: var(--warn); color: var(--text); }
.m-datacli .dc-wstep.clean { border-left-color: var(--c-aqua); color: var(--text-2); }
.m-datacli .dc-dbwrap { padding: 10px 12px; border-radius: var(--radius-sm); background: var(--surface-2); border: 1px solid var(--border); }
.m-datacli .dc-dbbox { display: grid; gap: 6px; }
.m-datacli .dc-dbrow { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding: 6px 10px; border-radius: 7px; background: var(--surface); border: 1px solid var(--border); font-size: 13px; }
.m-datacli .dc-tag { font-family: var(--mono); font-size: 11.5px; font-weight: 650; padding: 1px 8px; border-radius: 6px; border: 1px solid var(--border-strong); color: var(--text-2); }
.m-datacli .dc-tag.ok { border-color: var(--good); color: var(--good); }
.m-datacli .dc-tag.bad { border-color: var(--bad); color: var(--bad); }
.m-datacli .dc-tbl-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
.m-datacli .dc-tbl-wrap .tbl { min-width: 560px; }
.m-datacli .dc-tbl-wrap .tbl td:first-child { white-space: nowrap; font-weight: 600; }
.m-datacli .dc-tbl-wrap .tbl th:nth-child(2),
.m-datacli .dc-tbl-wrap .tbl td:nth-child(2) { min-width: 296px; }
.m-datacli .bar-row { grid-template-columns: 76px 1fr; }
.m-datacli .bar-row .bt { min-width: 0; }
:root[data-theme="dark"] .m-datacli .muted,
:root[data-theme="dark"] .m-datacli .sec > .sec-h .no,
:root[data-theme="dark"] .m-datacli .sec > .sec-h .hint,
:root[data-theme="dark"] .m-datacli .metric .mn,
:root[data-theme="dark"] .m-datacli .bar-row .bn,
:root[data-theme="dark"] .m-datacli .tbl th,
:root[data-theme="dark"] .m-datacli .kv dt,
:root[data-theme="dark"] .m-datacli .dc-pcard-s,
:root[data-theme="dark"] .m-datacli .dc-slot,
:root[data-theme="dark"] .m-datacli .dc-log-line.muted,
:root[data-theme="dark"] .m-datacli .player-narr .pc,
:root[data-theme="dark"] .m-datacli .player-steps button:not(.on),
:root[data-theme="dark"] .m-datacli .ba .ba-arrow { color: color-mix(in srgb, var(--text-2) 68%, var(--text-3)); }
:root[data-theme="dark"] .m-datacli .sec > .sec-h .no { border-color: var(--border-strong); }
:root[data-theme="dark"] .m-datacli .dc-here { color: color-mix(in srgb, var(--c-violet) 52%, var(--text)); }
:root[data-theme="dark"] .m-datacli code { background: var(--surface-3); border-color: var(--border-strong); color: var(--text); }
:root[data-theme="dark"] .m-datacli .tabs-b .card:not(.tinted),
:root[data-theme="dark"] .m-datacli .stage-body .card { background: var(--surface-2); border-color: var(--border-strong); }
:root[data-theme="dark"] .m-datacli .dc-term { background: var(--bg); }
:root[data-theme="dark"] .m-datacli .dc-tseg { background: color-mix(in srgb, var(--tone, var(--c-blue)) 30%, var(--surface)); }
:root[data-theme="dark"] .m-datacli .dc-log-line.cmd { color: color-mix(in srgb, var(--c-blue) 76%, var(--text)); }
:root[data-theme="dark"] .m-datacli .dc-slot.ok,
:root[data-theme="dark"] .m-datacli .dc-pcard.ok .dc-pcard-s,
:root[data-theme="dark"] .m-datacli .dc-log-line.ok,
:root[data-theme="dark"] .m-datacli .dc-tag.ok,
:root[data-theme="dark"] .m-datacli .dc-tiny-tag { color: color-mix(in srgb, var(--good) 68%, var(--text)); }
:root[data-theme="dark"] .m-datacli .dc-slot.ok,
:root[data-theme="dark"] .m-datacli .dc-tag.ok { border-color: color-mix(in srgb, var(--good) 72%, var(--text)); }
:root[data-theme="dark"] .m-datacli .dc-log-line.bad,
:root[data-theme="dark"] .m-datacli .dc-wstep.bad,
:root[data-theme="dark"] .m-datacli .dc-tag.bad { color: var(--c-red); }
:root[data-theme="dark"] .m-datacli .dc-wstep.bad,
:root[data-theme="dark"] .m-datacli .dc-tag.bad { border-color: var(--c-red); }
:root[data-theme="dark"] .m-datacli .dc-pcard.err,
:root[data-theme="dark"] .m-datacli .dc-pcard.err:hover { border-color: var(--c-red); background: color-mix(in srgb, var(--c-red) 12%, var(--surface)); }
:root[data-theme="dark"] .m-datacli .ba .card.tone-bad { --tone: var(--c-red); }
:root[data-theme="dark"] .m-datacli .ba .chip.tone-bad { --tone: var(--c-red); }
:root[data-theme="dark"] .m-datacli .ba .chip.tone-good { --tone: color-mix(in srgb, var(--good) 74%, var(--text)); }
:root[data-theme="dark"] .m-datacli .tabs-h button.on,
:root[data-theme="dark"] .m-datacli .seg button.on { background: color-mix(in srgb, var(--accent) 18%, var(--surface-3)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 52%, var(--border-strong)), var(--shadow-sm); }
:root[data-theme="dark"] .m-datacli .btn[disabled] { opacity: 0.52; }
:root[data-theme="dark"] .m-datacli .dg .nd.is-off .sh { fill: var(--surface); stroke: var(--border-strong); }
:root[data-theme="dark"] .m-datacli .dg .nd.is-off .lb { fill: var(--text-2); }
:root[data-theme="dark"] .m-datacli .dg .nd.is-off .sb { fill: color-mix(in srgb, var(--text-2) 70%, var(--text-3)); }
:root[data-theme="dark"] .m-datacli .dg .eg.is-off { color: var(--border-strong); opacity: 1; }
:root[data-theme="dark"] .m-datacli .dg .eg.is-off .el { fill: color-mix(in srgb, var(--text-2) 68%, var(--text-3)); opacity: 1; }
:root[data-theme="dark"] .m-datacli .dg .bdg rect { fill: color-mix(in srgb, var(--tone, var(--text)) 70%, var(--bg)); }
:root[data-theme="dark"] .m-datacli .quiz .qo button:not(.ok):not(.no) { background: var(--surface-2); border-color: color-mix(in srgb, var(--border-strong) 75%, var(--border)); }
:root[data-theme="dark"] .m-datacli .quiz .qo button:not(.ok):not(.no):hover { background: var(--surface-3); border-color: var(--border-strong); }
:root[data-theme="dark"] .m-datacli .quiz .qo button.ok,
:root[data-theme="dark"] .m-datacli .quiz .qo button.ok:hover { border-color: color-mix(in srgb, var(--good) 72%, var(--text)); background: color-mix(in srgb, var(--good) 16%, var(--surface-2)); }
:root[data-theme="dark"] .m-datacli .quiz .qo button.no,
:root[data-theme="dark"] .m-datacli .quiz .qo button.no:hover { border-color: var(--c-red); background: color-mix(in srgb, var(--c-red) 15%, var(--surface-2)); }
:root[data-theme="dark"] .m-datacli .callout.tone-serious { --tone: var(--c-red); }
:root[data-theme="dark"] .m-datacli .callout .co-b b,
:root[data-theme="dark"] .m-datacli .callout .co-b strong { color: var(--text); }
@media (max-width: 720px) {
  .m-datacli .sec > .sec-h { align-items: flex-start; }
  .m-datacli .sec > .sec-h .no { margin-top: 3px; transform: none; }
  .m-datacli .sec > .sec-h h2 { flex: 1 1 200px; min-width: 0; }
  .m-datacli .sec > .sec-h .hint { flex-basis: 100%; }
  .m-datacli .dc-param-tabs .tabs-h button { flex: 1 1 100%; text-align: left; }
  .m-datacli .stage-bar > .grow { display: none; }
  .m-datacli .stage-bar .seg { width: 100%; }
  .m-datacli .stage-bar .seg button { flex: 1 1 100%; text-align: left; }
  .m-datacli .dc-bar-actions { width: 100%; justify-content: space-between; }
  .m-datacli .dc-bar-actions .mono { margin-right: auto; }
  .m-datacli .dc-slot, .m-datacli .dc-arr { flex: none; white-space: nowrap; }
  .m-datacli .dc-term { min-height: 140px; max-height: 260px; }
  .m-datacli .dc-tl-stage .dc-tl-title { flex: 1; }
  .m-datacli .dc-tl-stage .dc-tl-play { order: 2; }
  .m-datacli .dc-tl-stage .seg { order: 3; }
  .m-datacli .dc-tseg.has-no span { display: none; }
  .m-datacli .dc-tseg.has-no::after { content: attr(data-no); font-size: 12px; }
  .m-datacli .dc-mlegend { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 8px; }
  .m-datacli .dc-mlegend.is-hidden-m { display: none; }
  .m-datacli .dc-mleg-item { display: flex; align-items: baseline; gap: 5px; font-size: 12px; color: var(--text-2); line-height: 1.4; }
  .m-datacli .dc-mleg-item i { font-style: normal; font-weight: 700; color: var(--tone, var(--text)); flex: none; }
  .m-datacli .dc-wlog { min-height: 48px; }
  .m-datacli .ba .card h4 { flex-wrap: wrap; row-gap: 6px; }
  .m-datacli .dc-tbl-wrap { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); padding: 8px 10px; }
  .m-datacli .dc-tbl-wrap::before { content: "← 左右滑动看全表 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 4px; }
  .m-datacli .bar-row { grid-template-columns: minmax(0, 1fr); gap: 3px; }
  .m-datacli .bar-row .bl { text-align: left; font-weight: 600; }
  .m-datacli .bar-row .bt { flex-wrap: wrap; height: auto; gap: 4px 8px; }
  .m-datacli .bar-row .bn { white-space: normal; flex-basis: 100%; }
  .m-datacli .dc-tiny-tag { font-size: 10.5px; }
  .m-datacli .pager { grid-template-columns: 1fr; gap: 10px; margin-top: 32px; }
  .m-datacli .pager a { padding: 12px 14px; }
  .m-datacli .pager a.next { text-align: left; }
}
.m-datacli .dc-svg-box { overflow-x: auto; }
.m-datacli .dc-kpi { padding: 10px 12px; border-radius: var(--radius-sm); background: var(--surface); border: 1px solid var(--border); border-left: 3px solid var(--tone, var(--c-blue)); }
.m-datacli .dc-kpi-v { font-family: var(--mono); font-size: 16px; font-weight: 750; color: var(--text); }
.m-datacli .dc-kpi-l { font-size: 12.5px; font-weight: 650; color: var(--text-2); margin-top: 2px; }
.m-datacli .dc-kpi-n { font-size: 12px; color: var(--text-3); margin-top: 2px; }
.m-datacli .dc-mini-note { font-size: 13px; color: var(--text-2); padding: 9px 11px; border-radius: var(--radius-sm); background: var(--surface); border: 1px solid var(--border); }
.m-datacli .dc-mini-note.on { border-left: 3px solid var(--c-violet); color: var(--text); }
.m-datacli .dc-sl .slider { justify-content: space-between; }
.m-datacli .dc-sl .slider input[type="range"] { flex: 1 1 100px; max-width: 170px; }
:root[data-theme="dark"] .m-datacli .dg .eg .el { fill: var(--text); }
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          h('div', { class: 'dc-stages' },
            h('div', { class: 'dc-st-item' }, h('b', null, '① 需求与用例'), '理解需求、写测试方案并评审'),
            h('div', { class: 'dc-st-item on' }, h('b', null, '② 造数与任务构造', h('span', { class: 'dc-here' }, '当前讲这步')), '把跑用例前的数据和任务搭好'),
            h('div', { class: 'dc-st-item' }, h('b', null, '③ 执行与复测'), '跑脚本、提缺陷、归因修复'),
            h('div', { class: 'dc-st-item' }, h('b', null, '④ 准出与报告'), '验覆盖率、留证据、出质量报告')),
          callout('analogy', '打个比方：做菜前先备齐配菜', '想试一道番茄炒蛋好不好吃，真正开火翻炒只要两分钟，最耗人的是开火前：先得有灶台、买回番茄鸡蛋、洗净切块、调料摆齐。如果帮厨偷懒，口头说「假装锅里有鸡蛋」直接下铲，炒出来的只是一锅空气。<br>这里：<b>灶台</b> = 大数据项目，<b>食材来源</b> = 数据源，<b>切好的菜</b> = 源表与测试数据，<b>备菜顺序</b> = 资源依赖图，<b>带配料表的标准厨具</b> = Schema 约束的造数 CLI，<b>帮厨</b> = 测试助手里的 Agent。'),
          metrics([
            { v: '5 分 30 秒', l: '复刻 POC 数据链路', n: '去年人工 5 人共 10 人日搭建 → 现单人对话 1:1 复刻（Agent 执行耗时）', tone: 'good' },
            { v: '60%', u: '(24/40)', l: '研发渗透率', n: '40 位研发里 24 位在用测试助手；与 QA 需求渗透率 100% 是不同口径', tone: 'violet' },
            { v: '100+', u: '次/版本', l: '平均调用频次', n: '测试助手嵌入需求迭代流程，节点流转无感测新', tone: 'blue' },
            { v: '5', u: '个', l: '核心原子 Skill', n: '数据构造 · 任务构造 · 用例生成 · 用例转自动化 · 线上问题回流', tone: 'orange' },
          ])),

        section('为什么造数最耗人？入参怎么分三类处理', { hint: '点标签看三类字段各自怎么造' },
          h('p', { html: '在这种大数据开发治理平台上，跑一条用例前，往往要先把<b>项目、数据源、源表、测试数据、上游任务、调度配置</b>整条链路全搭出来。人工在页面上一步步点既慢又容易漏；让大模型直接写请求，又经常乱编不存在的 ID。解法是先把接口封装成<b>带 Schema 约束的造数 CLI</b>，再按字段来源把入参拆成三类分别处理：' }),
          h('div', { class: 'dc-param-tabs' }, tabs(scope, [
            { label: '🔗 引用型（真创建，不编 ID）', render: paramRefTab },
            { label: '📐 约束型（按 Schema 机器出）', render: paramConstraintTab },
            { label: '🧩 自由语义型（拿 Example 做变体）', render: paramSemanticTab },
          ]))),

        section('核心动画：一句话需求，Agent 怎么把链路搭起来', { hint: '点「下一步」或直接点步骤圆点跳看' },
          h('p', { html: '从一句自然语言开始，看 Agent 怎么拆出依赖图、按拓扑顺序调 CLI 真实创建资源、再把整条可用链路交给下游用例执行。下面节点名称和 ID 为演示链路。' }),
          mainAnimation(scope)),

        section('动手试试 ①：依赖拼图，顺序错了会怎样', { hint: '点下面的积木，亲自试错或让 Agent 自动排' },
          h('p', { html: '造数不是把几个接口随便调一遍就行，每一步都吃上一步返回的真实 ID。试着按你觉得对的顺序点选资源积木——<b>故意先点后面的任务，看看真实平台和 CLI 会报什么错</b>。' }),
          depPuzzle(scope)),

        section('动手试试 ②：人工搭 vs Agent 造数时间线对比', { hint: '点「对比回放」，再切到真实比例看差距' },
          h('p', { html: '把去年的客户 POC 数据链路搬上同一条时间轴：同样是把整条数据与任务链路 1:1 搭出来，人工团队和单人对话调 Agent 的耗时差了几个数量级。' }),
          timelineSim(scope)),

        section('承载这套能力的工具：测试助手', { hint: '5 个核心 Skill · 两个入口 · 防规则膨胀' },
          h('p', { html: '造数和任务构造不是孤立脚本，而是沉淀在团队级的 <b>测试助手</b>里。它和 AI 闭环是上下两层：下层是这 5 个日常就能单独用的原子 Skill，上层 AI 闭环把它们和开发 Agent 串成全自动闭环。' }),
          cards([
            { icon: '💬', title: '入口一：IM 直接对话', html: '单人一句话拉起数据或任务构造，比如 1:1 复刻客户 POC 链路，研发自测前也能直接呼出。', tone: 'blue' },
            { icon: '🔄', title: '入口二：需求流程自动触发', html: '接入整个需求迭代流程，<b>节点流转到提测时自动拉起</b>，做到节点流转无感测新，每版本平均调用 100+ 次。', tone: 'violet' },
            { icon: '📊', title: '为什么研发渗透率是 60%（24/40）？', html: '40 位研发里 24 位在用；未覆盖的 16 位主要做 <b>Agent 开发</b>，改动在模型和 prompt，普通功能用例盖不住，下一步接 Skill 评测门禁。', tone: 'orange' },
          ], 3),
          h('div', { style: { marginTop: '14px' } }, skillTabs(scope)),
          callout('idea', '5 个 Skill 每版本调 100+ 次，业务规则越写越多会不会把上下文撑爆？', '把<b>框架协议</b>和<b>业务规则</b>拆开，按三层渐进式加载：常驻上下文只放 Skill 名称和一句描述；命中了才读通用协议；具体每个接口落哪张表、看哪条日志外置成 YAML 规则文件，按本次改动涉及的接口路径<b>精确匹配加载</b>，不用向量硬凑 Top-K。')),

        section('写操作类用例：数据怎么抽象、隔离、保鲜与清理', { hint: '先动手试并发冲突，再看四条设计原则' },
          h('p', { html: '只读查询类用例容易复跑，难的是<b>会改状态的写操作类用例</b>：两条用例同时跑会互相改乱数据，跑完不清理还会污染下一轮。下面先亲手试一遍共享数据与命名空间隔离的区别。' }),
          writeIsoSim(scope),
          h('div', { style: { marginTop: '14px' } },
            cards([
              { icon: '📦', title: '抽象：三层参数 + 缺参即阻断', html: '一个 Case ID 一个目录、脚本配 JSON 元数据；参数分 <code>metadata</code> / 环境 <code>profile</code> / 命令行覆盖三层。缺必填参数直接判 <b>BLOCKED</b> 并列出全量缺失项，不带病跑。', tone: 'blue' },
              { icon: '🧱', title: '隔离：独立命名空间 + 唯一 ID', html: '写操作数据每次按独立命名空间和唯一 ID 生成，配合读写分离库，并发跑用例互不踩踏。', tone: 'violet' },
              { icon: '🌿', title: '保鲜：把测试数据当资产维护', html: '数据模板和造数 CLI 跟着 <code>swagger.json</code> 与接口契约版本化更新；接口字段一改，按 schema diff 触发回归，不靠人肉翻脚本。', tone: 'aqua' },
              { icon: '🧹', title: '清理：回读验真 + 用完即清', html: '写操作执行完先凭 <code>request_id</code> 回读库和日志确认真生效，再按命名空间用完即清并配合定期清理，保证反复重跑结果一致。', tone: 'orange' },
            ], 2))),

        section('踩过的坑：怎么把造数 CLI 打磨到 Agent 真能用稳', { hint: '真实返工账本 + 前后对比' },
          h('p', { html: '最初把测试流程串进 AI 闭环时，首次搭建跑了 <b>29 个工程轮次</b>，其中前 <b>22 轮</b>主要卡在登录、域名、部署和夹具上；审计试点需求里被 AI 直接改动的 <b>121 条</b>脚本，前两大返工原因正是「公共封装」和「取值传参」：' }),
          h('div', { class: 'card', style: { marginBottom: '14px' } },
            h('h4', { style: { marginBottom: '10px' } }, 'AI 闭环试点被直接改动的 121 条脚本：前五大返工原因（真实台账）'),
            bars(scope, { max: 121, items: [
              { label: '公共封装', value: 38, display: '38 条', note: '占近 1/3 → 登录/造数/清理下沉 CLI', tone: 'bad' },
              { label: '取值问题', value: 23, display: '23 条', note: '引用型走 CLI、约束型走 Schema', tone: 'orange' },
              { label: '断言问题', value: 22, display: '22 条', note: '验收点映射 + 守卫校验', tone: 'violet' },
              { label: '业务口径', value: 17, display: '17 条', note: '评审阶段前置冻结', tone: 'blue' },
              { label: '传参问题', value: 11, display: '11 条', note: '契约门禁 + 缺参即阻断', tone: 'aqua' },
            ] }),
            h('p', { class: 'small muted', style: { marginTop: '8px' } }, '总计 121 条（49 次脚本提交审计结果；以上前五类共 111 条，其余 10 条为其他零散原因）。公共封装与取值传参合计 72 条，占了一半以上，所以优先把造数和环境准备从模型手里拿走，下沉成确定性工具。')),
          beforeAfter({
            beforeTag: '踩过的坑', afterTag: '工程优化后',
            before: {
              title: '裸调接口 + 登录绑在 bash hook',
              html: '<ul><li>自动登录绑在 bash hook 上，Agent 改用 <b>Python 脚本调用时不触发</b>，查不到有权限的项目</li><li>让模型自己拼登录、造数和清理，每条脚本重写一遍，返工率高</li><li>Agent 网络抖动重试或死循环，容易在环境里建出一堆重复脏资源</li></ul>',
            },
            after: {
              title: 'Swagger 生成 CLI + Token 定时刷新 + 幂等兜底',
              html: '<ul><li>鉴权改成 <b>token 定时刷新</b>，由网关注入当前用户真实身份，bash / Python 调用全通</li><li>CLI 由 <code>swagger.json</code> 自动生成并补单测，报错写清<b>哪个参数错、合法值是什么、怎么改</b>，输出精简 JSON、不弹交互确认</li><li>写操作带<b>幂等键</b>、按租户限流配额，删除与修改支持 <code>--dry-run</code> 预演</li></ul>',
            },
          }),
          h('div', { class: 'dc-tbl-wrap', style: { marginTop: '14px' } },
            table(['CLI 保障层', '解决什么问题', '具体做法'], [
              ['命令本身对不对', '接口升级后 CLI 过时、写完假成功', '由 <code>swagger.json</code> 单一来源自动生成并补单测；写后按 <code>request_id</code> 回读库和日志'],
              ['Agent 用得对不对', '选错命令、看不懂报错、返回撑爆上下文', '按资源分命名空间、写清 <code>--help</code>、报错可操作、默认精简分页 JSON；按轨迹统计工具误选率定向改写'],
              ['线上能不能一直用', '鉴权方式和调用环境不匹配导致静默失效', '踩过 bash hook 坑后改为 token 定时刷新，网关注入真实用户凭证'],
              ['并发和重试安不安全', 'Agent 重试或死循环造脏数据、打爆接口', '写操作加幂等键防重、按用户/租户限流和设超时、删改命令支持 <code>--dry-run</code>'],
            ]))),

        section('业界全景：大厂与开源社区怎么解「造数与任务构造」', { hint: '切换 5 种主流范式，看流程动画与适用边界' },
          h('p', { html: '造数从来不是只有「写脚本」一条路。不同业务形态下，一线大厂和开源社区沉淀了五种互补范式——从契约推断、流量回放、原子数据工厂到容器沙箱与合规合成数据：' }),
          industryDataAtlas(scope)),

        section('怎么衡量与持续优化造数能力：指标实验室与策略路由', { hint: '五维指标诊断 · 五大场景策略路由 · 调优清单' },
          h('p', { html: '造数底座建好之后，不能只看「快了多少」，必须同时盯住<b>首调成功率、原子复用率、工具误选率、环境自洁率、契约保鲜率</b>五个硬指标，并按场景选对造数武器：' }),
          dataMetricsLab(scope)),

        section('考考你',
          quiz({ q: '跑一条带上游依赖的调度任务用例，请求里需要 project_id 和 upstream_task_id，最稳妥的做法是？', opts: [
            { t: '让大模型按平台 ID 格式自己编一个看起来很像的 ID', why: '这类属于引用型字段，平台数据库里根本没有这条记录，接口直接报 404 或无权限。' },
            { t: '从文档里抄一个别人建好的存量任务 ID 直接复用', why: '跨环境可能不存在，而且写操作并发执行时会互相改坏数据，导致测试不稳定。' },
            { t: '按拓扑顺序调用造数 CLI 真实创建，把上一步返回的真实 ID 传给下一步', ok: true, why: '引用型入参必须真实创建并传递依赖，既保证链路真能跑通，也能按独立命名空间隔离和清理。' },
          ] }),
          quiz({ q: 'Agent 调造数 CLI 时因为网络超时自动重试了一次，怎么避免在测试环境里建出两份重复资源？', opts: [
            { t: '在提示词里反复叮嘱 Agent 千万不要重试', why: '提示词是软约束，管不住模型；而且遇到瞬时网络抖动时，重试本身是合理的。' },
            { t: '给写操作 CLI 加上幂等键，同一笔请求重试只生效一次', ok: true, why: 'Agent 天生会重试甚至循环调用，必须靠工程层的幂等键、限流和 --dry-run 兜底。' },
            { t: '每次重试前把整个测试项目里的任务全删掉', why: '会误伤同时在跑的其他用例，彻底破坏测试环境的数据隔离。' },
          ] }),
          quiz({ q: '测试助手目前研发渗透率 60%（24/40），剩下 16 位研发没用，主要原因是什么？', opts: [
            { t: '他们觉得造数 CLI 太慢，宁愿自己在页面手工点', why: 'POC 数据链路已经从 5 人共 10 人日压到单人对话约 5 分 30 秒，效率不是阻碍。' },
            { t: '他们主要做 Agent 开发，改动在模型和 prompt，普通功能用例覆盖不了效果回归', ok: true, why: '确定性功能测试盖不住概率性的模型效果回归，这批同学需要接入评测集和 Skill 发布门禁，也是下一步的方向。' },
            { t: '因为测试助手只支持手动点按钮，流程里不好接入', why: '测试助手已经接入需求迭代流程，支持 IM 对话和节点流转自动触发，每版本调用 100+ 次。' },
          ] }),
          quiz({ q: '以下哪种场景最不适合只用「线上流量回放（如 AREX / repeater）」来解决造数，而应该走契约 Schema CLI 真实造数？', opts: [
            { t: '存量读接口做版本重构回归，要覆盖海量线上复杂组合参数', why: '这恰恰是流量回放最擅长的场景：无侵入录制 + 子调用 Mock + 降噪即可低成本覆盖。' },
            { t: '全新上线且带多步写操作依赖的业务链路，线上尚无流量且需验证真实落库', ok: true, why: '全新接口没有历史流量可录，且写链路必须验证真实下游状态落库，需要走 OpenAPI 契约 + 依赖拓扑 CLI 真实创建并回读验真。' },
            { t: '老接口响应字段比对，排查字段缺失或序列化变更', why: '老接口响应 Diff 比对正是流量回放的经典强项。' },
          ] })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「测试流程四阶段里最耗人的是第 ② 阶段造数。我从 0 到 1 负责 <b>测试助手</b>，把数据构造、任务构造等 <b>5 个核心 Skill</b> 封成 Schema 约束的 CLI 接进迭代流程，研发渗透率 <b>60%（24/40）</b>、每版本调用 <b>100+ 次</b>。客户 POC 数据链路过去 <b>5 人共 10 人日</b>手工搭，现在单人对话 1:1 复刻、Agent 执行只要约 <b>5 分 30 秒</b>。」'),
          callout('pit', '别踩的坑', '别把「QA 需求渗透率 100%」和「测试助手研发渗透率 60%（24/40）」混成一个数；被追问为什么还有 40% 研发没用，直接讲清是做 Agent 开发的同学需要评测集而不是功能用例；被追问怎么持续运营造数底座时，主动亮出五维指标（首调成功率、原子复用率、工具误选率、自洁率、契约保鲜率）与「流量回放 vs Schema CLI vs 合成数据」的场景选型边界。')));
    },
  });
})();
