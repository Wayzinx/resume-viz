/* 一件事怎么才算「保障住了」：六步法 */
(function () {
  'use strict';
  const { h, section, callout, chip, btn, seg, metrics, cards, tabs, quiz, beforeAfter, legend, table, stage, bars, diagram, player } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 450 : gap); } })();
  }

  /* ============ 03 核心动画：用新版 IDE 把六步走一遍 ============ */
  function sixStepsAnimation(scope) {
    const d = diagram({ w: 960, h: 460 });

    // 上半区：六步流程
    d.group('gPipe', { x: 16, y: 14, w: 928, h: 120, label: '六步质量保障流程（点击任意一步可跳转）', tone: 'blue' });
    const STEP_IDS = ['s1', 's2', 's3', 's4', 's5', 's6'];
    const PIPE_EDGES = ['p12', 'p23', 'p34', 'p45', 'p56'];
    const STEP_META = [
      { id: 's1', x: 99, label: '① 弄清变了啥', sub: '变更 → 影响面', tone: 'blue' },
      { id: 's2', x: 252, label: '② 找最怕啥', sub: '风险排优先级', tone: 'orange' },
      { id: 's3', x: 405, label: '③ 写死判据', sub: '可判定的数', tone: 'violet' },
      { id: 's4', x: 558, label: '④ 按风险选手段', sub: '功能/压测/演练', tone: 'blue' },
      { id: 's5', x: 711, label: '⑤ 推别人做', sub: '环境/回退/探活', tone: 'yellow' },
      { id: 's6', x: 864, label: '⑥ 盯到底', sub: '巡检/闭环/沉淀', tone: 'violet' },
    ];
    let api = null;
    STEP_META.forEach((m, idx) => {
      d.node(m.id, {
        x: m.x, y: 84, w: 130, h: 60, label: m.label, sub: m.sub, tone: m.tone,
        title: '跳到第 ' + (idx + 1) + ' 步',
        onClick: () => { if (api) { api.pause(); api.go(idx); } },
      });
    });
    for (let i = 0; i < 5; i++) {
      d.edge(PIPE_EDGES[i], STEP_IDS[i], STEP_IDS[i + 1], { curve: 'line' });
    }

    // 左下区：这一步先问自己（留足纯空白放两块 note，绝不压节点）
    d.group('gAsk', { x: 16, y: 150, w: 244, h: 296, label: '💡 这一步先问自己', tone: 'violet' });

    // 右下区：新版 IDE 实战现场（三列均衡分布，左右走廊留白充足，边标签完全避开曲线）
    d.group('gCase', { x: 276, y: 150, w: 668, h: 296, label: '🛠️ 新版 IDE 实战现场：对象文件化 + 调度运维解耦', tone: 'aqua' });
    d.node('ide', { x: 360, y: 240, w: 148, h: 56, label: '工作空间 / Git', sub: 'YAML · Git · 文件', icon: '📁', tone: 'blue' });
    d.node('old', { x: 360, y: 358, w: 148, h: 56, label: '老 IDE 6 方向', sub: '各业务模块', icon: '🧩', tone: 'gray' });
    d.node('dev', { x: 592, y: 222, w: 160, h: 48, label: '开发态运行链', sub: '直连 Kernel 不建实例', tone: 'violet' });
    d.node('prod', { x: 592, y: 300, w: 160, h: 52, label: '生产态调度链', sub: 'Task→Inst→Job→Engine', tone: 'aqua' });
    d.node('env', { x: 592, y: 378, w: 160, h: 48, label: '四级环境推进', sub: 'Dev→QA→预发→投产', tone: 'yellow' });
    d.node('sr', { x: 848, y: 240, w: 158, h: 56, label: 'StarRocks 运维', sub: '列表 · 日志 · 同步', icon: '🗄️', tone: 'blue' });
    d.node('alm', { x: 848, y: 358, w: 158, h: 56, label: '两层告警 & 巡检', sub: 'IM 实收 · 白屏探活', icon: '🔔', tone: 'orange' });

    d.edge('e_dev', 'ide', 'dev', { fromOff: -6, label: '调试', labelDy: -16 });
    d.edge('e_prod', 'ide', 'prod', { fromOff: 14, label: '发布', labelDx: -8, labelDy: 14 });
    d.edge('e_old', 'old', 'env', { label: '预发回归', labelDx: 3, labelDy: 19 });
    d.edge('e_sr', 'prod', 'sr', { fromOff: -6, toOff: 10, label: '事件同步', labelDx: 0, labelDy: -42 });
    d.edge('e_alm', 'prod', 'alm', { fromOff: 14, toOff: -10, label: '两层告警', labelDx: 14, labelDy: -27 });
    d.edge('e_env_alm', 'env', 'alm', { toOff: 10, dashed: true, label: '探活兜底', labelDx: 2, labelDy: 18 });

    // 绕开 core.js badge 居中压角导致宽徽章伸入边走廊且贴近矮节点标题的问题
    function setBadge(id, txt, tone) {
      d.badge(id, txt, tone);
      if (!txt) return;
      const r = d.pos(id);
      const bdg = r && r.el.querySelector('.bdg');
      const rect = bdg && bdg.querySelector('rect');
      if (!rect) return;
      const w = Number(rect.getAttribute('width') || 0);
      const shiftX = w > 24 ? -(w / 2 - 10) : 0;
      bdg.setAttribute('transform', 'translate(' + shiftX.toFixed(1) + ', -7)');
    }

    const ALL_NODES = STEP_IDS.concat(['ide', 'old', 'dev', 'prod', 'env', 'sr', 'alm']);
    function base(stepIdx) {
      d.reset();
      ALL_NODES.forEach((id) => d.badge(id, ''));
      for (let i = 0; i < 6; i++) {
        if (i < stepIdx) d.set(STEP_IDS[i], 'good');
        else if (i === stepIdx) d.set(STEP_IDS[i], 'hot');
        else d.set(STEP_IDS[i], 'dim');
      }
      for (let i = 0; i < 5; i++) {
        if (i < stepIdx - 1) d.set(PIPE_EDGES[i], 'good');
        else if (i === stepIdx - 1) d.set(PIPE_EDGES[i], 'active');
        else d.set(PIPE_EDGES[i], 'dim');
      }
      d.set(['gAsk', 'gCase'], 'active');
    }

    function showAsk(askLines, actLines, footText) {
      const fixNoteW = (g) => {
        const rect = g && g.querySelector('rect');
        if (!rect) return;
        const w = 212;
        const x0 = 138 - w / 2;
        rect.setAttribute('x', x0);
        rect.setAttribute('width', w);
        g.querySelectorAll('text').forEach((t) => t.setAttribute('x', x0 + 12));
      };
      fixNoteW(d.note('qAsk', { x: 138, y: 248, anchor: 'middle', tone: 'violet', text: askLines }));
      fixNoteW(d.note('qOut', { x: 138, y: 370, anchor: 'middle', tone: 'aqua', text: actLines }));
      if (footText) d.text('cFoot', { x: 610, y: 428, anchor: 'middle', class: 'strong', temp: true, text: footText });
    }

    const st = stage({
      bar: [
        h('b', null, '贯穿案例：新版 IDE 新一代数据开发 IDE'),
        h('span', { class: 'grow' }),
        legend([
          { tone: 'violet', label: '问自己的问题', shape: 'dot' },
          { tone: 'aqua', label: '新版 IDE 落地动作', shape: 'dot' },
          { tone: 'orange', label: '高风险 / 事件链', shape: 'dot' },
          { tone: 'good', label: '已完成 / 过线', shape: 'dot' },
        ]),
      ],
      body: d.svg,
    });

    api = player(scope, {
      stage: st,
      autoMs: 6800,
      steps: [
        {
          short: '弄清变了啥',
          title: '第 1 步 · 弄清变了什么：先对齐语义、契约和两条运行链',
          desc: '这一步先和研发把三件事对齐：<b>YAML / DSL 文件契约</b>、<b>事件同步与两层告警链路</b>，以及最容易漏掉的<b>两条运行链</b>——开发态直连 Kernel，不建正式调度实例；只有生产态走完整调度状态机，两条链不能共用同一个「运行成功」断言。老 IDE 6 个方向和数据集成也要按 MR 影响面划定回归范围。',
          enter(ctx) {
            base(0);
            d.set(['ide', 'dev', 'prod', 'sr', 'alm', 'old'], 'active');
            d.set(['e_dev', 'e_prod', 'e_sr', 'e_alm'], 'active');
            d.set(['env', 'e_old', 'e_env_alm'], 'dim');
            setBadge('ide', '对象全文件化', 'blue');
            setBadge('dev', '不建实例', 'violet');
            setBadge('prod', '完整状态机', 'aqua');
            setBadge('old', '6 方向 + Sail', 'blue');
            showAsk(
              '问自己：\n改功能、实现、数据位置\n还是运行环境？\n改动落在哪条链路上？',
              '新版 IDE 落地：\n对齐 YAML 契约与事件链\n分清开发态 / 生产态双链\n按 MR 影响面拉回归表',
              '产出：变更点 → 影响链路清单（不做就会漏掉文档没写的风险）'
            );
            loop(ctx.scope, async () => {
              d.send(ctx.scope, 'e_dev', { tone: 'violet', r: 6, dur: 760 });
              await d.route(ctx.scope, ['e_prod', 'e_sr'], { tone: 'aqua', r: 6, dur: 720 });
              await d.send(ctx.scope, 'e_alm', { tone: 'orange', r: 6, dur: 680 });
            }, 420);
          },
        },
        {
          short: '找最怕啥',
          title: '第 2 步 · 找出最怕什么：盯死「新变量」排优先级',
          desc: '常规小文件一定没问题，平均用力会把时间全耗在页面按钮上。真正致命的风险来自新变量：一是<b>大客户极限规模</b>（10 万行 Notebook、20G 仓库、5 万文件 pull/push）；二是解耦后的<b>状态一致性</b>（事件丢失、StarRocks 延迟、告警假到达、YAML 引用失效、run_as 权限穿透、数据质量熔断状态码失效）。',
          enter(ctx) {
            base(1);
            d.send(ctx.scope, 'p12', { tone: 'blue', r: 5, dur: 520 });
            d.set('ide', 'bad');
            d.set(['sr', 'alm'], 'warn');
            d.set(['prod', 'old'], 'active');
            d.set(['dev', 'env', 'e_dev', 'e_old', 'e_env_alm'], 'dim');
            d.set(['e_prod', 'e_sr', 'e_alm'], 'warn');
            setBadge('ide', '大客户极限', 'bad');
            setBadge('sr', '同步延迟?', 'warn');
            setBadge('alm', '漏报/轰炸?', 'warn');
            setBadge('old', '数据质量熔断', 'orange');
            showAsk(
              '问自己：\n出事用户会看到什么？\n哪种最严重、最可能？\n以前这里出过什么事？',
              '新版 IDE 落地：\n按「可能 × 严重」排 P0\n锁死状态一致性与\n大客户工作空间天花板',
              '产出：带优先级的风险清单（把时间压在最致命的两类新变量上）'
            );
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'e_prod', { tone: 'red', r: 6, dur: 720 });
              await d.send(ctx.scope, 'e_sr', { tone: 'orange', r: 6, dur: 720 });
              await d.send(ctx.scope, 'e_alm', { tone: 'orange', r: 6, dur: 720 });
            }, 460);
          },
        },
        {
          short: '写死判据',
          title: '第 3 步 · 把「好」写成判据：开测前全部指标化',
          desc: '测试开始前就把过线标准写死，绝不写「流畅、正常、稳定」：工作空间要求 <b>10 万行 Notebook、大仓库拉推 15 分钟内</b>；实例列表 10 万条单页 1000 条 <b>3 秒内返回</b>，运维同步平均 <b>&lt; 15 秒、P99 &lt; 20 秒</b>；老 IDE  强规则驱动 <b>32 / 36 熔断码</b>；报警必须<b>写完回读 → 失败实例生成记录 → IM 侧独立验实收</b>，因为控制台显示「1/1」不等于客户真收到。',
          enter(ctx) {
            base(2);
            d.send(ctx.scope, 'p23', { tone: 'orange', r: 5, dur: 520 });
            d.set(['ide', 'sr', 'alm', 'old', 'prod'], 'active');
            d.set(['dev', 'env', 'e_dev', 'e_old', 'e_env_alm'], 'dim');
            d.set(['e_prod', 'e_sr', 'e_alm'], 'active');
            setBadge('ide', '10万行/15分', 'violet');
            setBadge('sr', '3s · <20s', 'blue');
            setBadge('alm', 'IM 实收', 'orange');
            setBadge('old', '32/36码', 'aqua');
            showAsk(
              '问自己：\n什么数字、什么现象算过？\n什么情况必须回滚？\n（开测前就写下来）',
              '新版 IDE 落地：\n不写「流畅、稳定」\n全量场景配规模 + 硬阈值\n报警验到 IM 卡片实收',
              '产出：每个场景的过线数字（测完一眼判对错，不靠「差不多」）'
            );
            loop(ctx.scope, async () => {
              await d.route(ctx.scope, ['e_prod', 'e_sr'], { tone: 'violet', r: 6, dur: 720 });
              await d.send(ctx.scope, 'e_alm', { tone: 'orange', r: 6, dur: 680 });
            }, 450);
          },
        },
        {
          short: '按风险选手段',
          title: '第 4 步 · 按风险选手段：功能 + 14 性能压测 + 6 类故障注入',
          desc: '不同风险用不同手段打：功能按模块测并做老 IDE 回归；我负责的 <b>14 个性能场景</b>全部按大客户天花板压，提前压出工作空间 <b>4 个不符合预期</b>；同时围绕解耦后的事件链路做 <b>6 类故障注入</b>（丢事件、同步滞后、告警中断、文件删移、Pod 失败、越权），重点看多久自愈、留不留永久中间态。',
          enter(ctx) {
            base(3);
            d.send(ctx.scope, 'p34', { tone: 'violet', r: 5, dur: 520 });
            d.set('ide', 'bad');
            d.set(['prod', 'sr', 'alm', 'old'], 'active');
            d.set(['dev', 'env', 'e_dev', 'e_old', 'e_env_alm'], 'dim');
            d.set(['e_sr', 'e_alm'], 'flow');
            d.set('e_prod', 'active');
            setBadge('ide', '4/14 超标', 'bad');
            setBadge('prod', '6 类故障注入', 'aqua');
            setBadge('sr', '压延迟', 'warn');
            setBadge('old', '老 IDE', 'blue');
            showAsk(
              '问自己：\n每条风险用哪种测试\n才能真正验到？\n不该平均铺人力',
              '新版 IDE 落地：\n功能分模块 + 老链回归\n14 大客户性能场景压测\n6 类事件链故障演练',
              '压测提前拦截：单文件断连 + 20G 映射 / 5 万文件 pull & push 超标'
            );
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'e_prod', { tone: 'red', r: 6, dur: 700 });
              await d.send(ctx.scope, 'e_sr', { tone: 'aqua', r: 6, dur: 740 });
              await d.send(ctx.scope, 'e_alm', { tone: 'orange', r: 6, dur: 740 });
            }, 460);
          },
        },
        {
          short: '推别人做',
          title: '第 5 步 · 推别人做的事：四级环境推进 + 回退点 + 投产前再验',
          desc: '只靠测试自己跑用例保不住上线。把发布节奏和兜底机制推到位：按 <b>Dev → QA → 预发 → 客户投产</b> 四级推进，每级留可回退点。QA 跑功能与性能，预发跑 6 个老系统回归与演示链路，客户投产前再补一轮报警与权限角色验证，并提前布好白屏探活与拨测巡检。',
          enter(ctx) {
            base(4);
            d.send(ctx.scope, 'p45', { tone: 'aqua', r: 5, dur: 520 });
            d.set('env', 'hot');
            d.set(['old', 'alm'], 'active');
            d.set(['ide', 'dev', 'prod', 'sr', 'e_dev', 'e_prod', 'e_sr', 'e_alm'], 'dim');
            d.set(['e_old', 'e_env_alm'], 'active flow');
            setBadge('env', '留回退点', 'yellow');
            setBadge('old', '6 方向+演示', 'blue');
            setBadge('alm', '探活+拨测', 'orange');
            showAsk(
              '问自己：\n哪些事不归测试做\n但不做就保不住？\n开关、监控、回滚在哪？',
              '新版 IDE 落地：\n四级环境逐级验证推进\n投产前补验报警与权限\n白屏探活 + 拨测提前就位',
              '产出：发布节奏 + 准出把关 + 监控探活（不带盲区进生产）'
            );
            loop(ctx.scope, async () => {
              await d.route(ctx.scope, ['e_old', 'e_env_alm'], { tone: 'yellow', r: 6, dur: 780 });
            }, 420);
          },
        },
        {
          short: '盯到底',
          title: '第 6 步 · 上线后盯到底：结果有去向，长稳有人盯',
          desc: '整份性能报告 <b>23 个场景 = 15 个符合 / 4 个不符合 / 4 个未覆盖</b>（测试中发现 6 个问题、已修 5 个）。4 个不符合去向明确：<b>3 个大仓库问题随 730 版本修复上线</b>，1 个单文件问题待研发出方案排期；4 个未覆盖进补测清单；日志 7 秒卡顿标部分符合进优化池。预发环境配分钟级周期调度任务持续盯长期稳定性。',
          enter(ctx) {
            base(5);
            d.send(ctx.scope, 'p56', { tone: 'yellow', r: 5, dur: 520 });
            d.set(['ide', 'prod', 'sr', 'alm', 'env', 'old'], 'good');
            d.set(['dev', 'e_dev'], 'dim');
            d.set(['e_prod', 'e_sr', 'e_alm', 'e_old', 'e_env_alm'], 'good');
            setBadge('ide', '3项随730修', 'good');
            setBadge('sr', '7s入优化', 'blue');
            setBadge('env', '预发环境', 'good');
            setBadge('alm', '巡检兜底', 'good');
            showAsk(
              '问自己：\n上线每步怎么验？\n谁比客户更早发现？\n坑怎么以后不再踩？',
              '新版 IDE 落地：\n23 场景全部有明确去向\n3 大仓库问题随 730 闭环\n预发环境分钟级任务长跑',
              '闭环：问题有去向 + 线上有巡检 + 用例回流成下次基线'
            );
            loop(ctx.scope, async () => {
              d.send(ctx.scope, 'e_env_alm', { tone: 'good', r: 6, dur: 760 });
              await d.route(ctx.scope, ['e_prod', 'e_sr'], { tone: 'good', r: 6, dur: 760 });
            }, 520);
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 04 动手试试 ①：改了什么 → 该上什么手段 ============ */
  const CHANGE_TYPES = [
    {
      id: 'feat', icon: '🧩', title: '加了新功能', tone: 'blue',
      brief: '新增页面、接口、工作流能力',
      must: ['功能 / 边界 / 异常测试', '老功能回归'],
      why: '新逻辑本身可能写错，也可能把原来好好的老功能带坏。',
      miss: '只测新按钮能点通，上线后发现老任务全挂了或边界输入直接报错。',
    },
    {
      id: 'arch', icon: '🧱', title: '换了实现方式（架构升级）', tone: 'aqua',
      brief: '比如推改拉、调度与运维解耦',
      must: ['新旧同批输入对比', '性能基线压测', '故障注入'],
      why: '对外功能没变，但内部行为可能悄悄变了；性能瓶颈和故障点也都换了位置。',
      miss: '老接口都能通，上线后并发一上来就排队堵死，或者状态机和老版本行为对不上。',
    },
    {
      id: 'dep', icon: '🔌', title: '引入了新的依赖组件', tone: 'orange',
      brief: '新接入存储、引擎、总线或外部服务',
      must: ['针对新依赖做故障注入（挂了 / 慢了 / 返错）'],
      why: '这个新依赖的容错和降级逻辑从来没在生产上验证过。',
      miss: '平时跑得好好的，一旦新依赖短暂抖动，就把主业务线程池拖死。',
    },
    {
      id: 'mig', icon: '🚚', title: '数据换了存放位置（迁移）', tone: 'violet',
      brief: '跨区搬 Redis、换库、切存储',
      must: ['数据对账', '切换演练', '回滚演练', '容量压测'],
      why: '真正的风险集中在切换那一瞬间的在途数据，以及新环境能不能扛住生产峰值。',
      miss: '切完才发现丢了在途消息、重复发了一波告警，或者想回滚却回不去。',
    },
    {
      id: 'query', icon: '📊', title: '改了数据模型或查询方式', tone: 'blue',
      brief: '换表结构、改索引、查询改走 StarRocks',
      must: ['用线上真实数据量做性能回归'],
      why: '测试库里几十条数据永远测不出慢查询，只有上了真实量级才会暴露。',
      miss: '测试环境几十条数据瞬间打开，大客户 10 万条数据一打开页面直接转圈超时。',
    },
    {
      id: 'ha', icon: '🛡️', title: '改了高可用机制', tone: 'red',
      brief: '主从切换、选主、多活、应急降级',
      must: ['主节点切换演练', '节点宕机 / 断网演练'],
      why: '高可用代码平时根本走不到，只有真出事那一刻才会第一次执行。',
      miss: '真宕机时才发现切主失败、脑裂双主，或者应急模式压根切不过去。',
    },
    {
      id: 'env', icon: '🌍', title: '只换了运行环境（新区开服）', tone: 'yellow',
      brief: '代码没改，部署到新 Region / 新集群',
      must: ['全产品主流程冒烟'],
      why: '功能代码虽然没变，但要验证的是新环境的网络连通、权限配置和依赖配套。',
      miss: '代码明明是线上稳定版，开服后因为少配一条白名单或权限角色全链路不通。',
    },
    {
      id: 'ai', icon: '🤖', title: '换了模型、提示词、Skill', tone: 'magenta',
      brief: '升级底座模型、改 Prompt、迭代 Skill',
      must: ['固定题集上和基线对比（配硬规则门禁）'],
      why: 'AI 输出有波动，效果可能涨也可能偷偷退化，靠人肉试两句根本看不出来。',
      miss: '手试的那几道题变好看了，别的老场景悄悄退化或者出现「高分假通过」。',
    },
  ];

  const PRESETS = [
    { icon: '📦', label: '新版 IDE 大需求', ids: ['feat', 'arch', 'dep', 'query'], note: '新版 IDE 兼具功能新增、对象文件化与运维解耦、引入 StarRocks 与独立告警链路，同时触发功能回归、大数据量压测和事件链故障注入。' },
    { icon: '🚚', label: 'Redis 跨区迁移', ids: ['mig', 'ha'], note: 'Redis 迁移核心是数据搬家 + 主从高可用，因此必上容量压测（1.5 倍高峰）、切回演练、主节点切换注入和事后状态机对账。' },
    { icon: '🔧', label: 'JobManager 2.0', ids: ['arch', 'ha'], note: 'JobManager 2.0 属于核心组件推改拉重构，必做 6 引擎存量同批对比、并发压测，以及 Master 脑裂 / Worker 宕机 / Redis 整体不可用演练。' },
    { icon: '🤖', label: 'Skill 迭代上线', ids: ['ai'], note: '换了 Prompt 或 Skill 属于非确定性变更，必须上固定回归集（32 条 / 8 条 P0）对比基线，并用脚本硬门禁拦下假通过。' },
  ];

  function strategyPicker() {
    const selected = new Set(['feat', 'arch', 'dep', 'query']);
    let activePreset = 0;
    let presetNote = PRESETS[0].note;

    const gridEl = h('div', { class: 'grid c2 ss-picks' });
    const outHead = h('div', { class: 'ss-out-h' });
    const outList = h('div', { class: 'ss-out-list' });
    const outPreset = h('div', { class: 'ss-preset-note' });
    const btns = {};
    const presetBtns = [];

    function renderOut() {
      CHANGE_TYPES.forEach((c) => {
        btns[c.id].classList.toggle('on', selected.has(c.id));
        btns[c.id].setAttribute('aria-pressed', selected.has(c.id) ? 'true' : 'false');
      });
      presetBtns.forEach((pb, idx) => pb.classList.toggle('on', idx === activePreset));

      const active = CHANGE_TYPES.filter((c) => selected.has(c.id));
      outHead.textContent = '';
      outList.textContent = '';
      outPreset.textContent = '';

      if (!active.length) {
        outHead.append(h('b', null, '还没有勾选任何变更特征'), h('span', { class: 'muted small' }, '点上方卡片勾选，或直接套用真实项目预设'));
        outList.append(h('div', { class: 'ss-empty' }, '👆 勾选这次改动踩中了哪几类变化，这里会立刻算出必上的测试手段和理由。'));
        return;
      }

      const mustCount = active.reduce((acc, c) => acc + c.must.length, 0);
      outHead.append(
        h('b', null, '已勾选 ' + active.length + ' 类变更 → 至少补齐 ' + mustCount + ' 项必上手段'),
        chip('按 8 类变更对照表推导', 'blue', true)
      );

      if (presetNote) {
        outPreset.append(callout('idea', '真实项目对照', presetNote));
      }

      active.forEach((c) => {
        outList.append(
          h('div', { class: 'ss-plan-item tone-' + c.tone },
            h('div', { class: 'ss-plan-top' },
              h('span', { class: 'ss-plan-cat' }, h('span', { class: 'ss-ico' }, c.icon), c.title),
              h('div', { class: 'ss-must-chips' }, c.must.map((m) => h('span', { class: 'ss-must' }, '✓ ' + m)))),
            h('div', { class: 'ss-plan-why' }, h('b', null, '为什么必做：'), c.why),
            h('div', { class: 'ss-plan-miss' }, h('b', null, '省掉会怎样：'), c.miss))
        );
      });
    }

    CHANGE_TYPES.forEach((c) => {
      const b = h('button', {
        type: 'button',
        class: 'ss-pick tone-' + c.tone,
        onclick: () => {
          activePreset = -1;
          presetNote = '';
          if (selected.has(c.id)) selected.delete(c.id);
          else selected.add(c.id);
          renderOut();
        },
      },
      h('span', { class: 'ss-chk' }, '✓'),
      h('span', { class: 'ss-pick-body' },
        h('b', null, h('span', { class: 'ss-ico' }, c.icon), c.title),
        h('small', null, c.brief)));
      btns[c.id] = b;
      gridEl.appendChild(b);
    });

    const clearBtn = btn('↺ 清空', {
      sm: true,
      class: 'ss-clear-btn',
      onClick: () => { activePreset = -1; selected.clear(); presetNote = ''; renderOut(); },
    });
    const presetRow = h('div', { class: 'row ss-preset-row' },
      h('span', { class: 'small muted ss-preset-lbl' }, '套用真实项目：'),
      PRESETS.map((p, idx) => {
        const pb = btn([h('span', { class: 'ss-ico sm' }, p.icon), p.label], {
          sm: true,
          onClick: () => {
            activePreset = idx;
            selected.clear();
            p.ids.forEach((id) => selected.add(id));
            presetNote = p.note;
            renderOut();
          },
        });
        presetBtns.push(pb);
        return pb;
      }),
      clearBtn);

    const st = stage({
      bar: [presetRow],
      body: h('div', { class: 'col', style: { gap: '16px' } },
        gridEl,
        h('div', { class: 'ss-out-box' }, outHead, outPreset, outList)),
      foot: h('span', { class: 'small muted' }, '注：8 类变更与对应手段取自方法论对照表；自由多选组合用于交互演练示意。'),
    });

    renderOut();
    return st.el;
  }

  /* ============ 05 动手试试 ②：把模糊判据改写成「能判定的数」 ============ */
  const CRITERIA_CASES = [
    {
      tag: '场景 1 · 新版 IDE 列表查询',
      vague: '「实例列表加载要流畅，不能太慢。」',
      source: '合格项取自真实判据（干扰项为演示对比）',
      opts: [
        {
          t: '页面打开速度正常，人工体验下来不卡顿即可上线。',
          ok: false,
          why: '「正常」「不卡顿」全靠主观体感。测试觉得几秒算慢、研发觉得能忍，最后评审只能扯皮。',
        },
        {
          t: '接口响应时间控制在 3 秒以内。',
          ok: false,
          why: '少了<b>数据规模前提</b>！测试库只有几十条数据时当然瞬间返回，到了大客户 10 万条数据照样超时。',
        },
        {
          t: '实例列表数据总量 10 万条、单页结果集超 1000 条时，3 秒内返回。',
          ok: true,
          why: '同时写清了<b>数据前提（10 万总量 / 单页 1000 条）</b>和<b>硬时间阈值（3 秒内）</b>，过或不过机器一眼就能判。',
        },
      ],
    },
    {
      tag: '场景 2 · 新版 IDE 报警监控',
      vague: '「任务跑挂之后，报警要能正常触发。」',
      source: '合格项取自真实判据（干扰项为演示对比）',
      opts: [
        {
          t: '控制台报警记录列表里出现一条记录，且发送状态显示「1/1」。',
          ok: false,
          why: '这是最容易踩的假通过坑！报警记录存在只证明规则命中过，「1/1」只证明控制台报了一次发完，都不等于客户真的收到消息。',
        },
        {
          t: '规则写完回读一致 → 用可控失败实例生成记录 → 到 IM 侧独立验卡片正文、跳转链接与实收；同分钟 1000+ 条报警同渠道正常通知并测延迟。',
          ok: true,
          why: '把验收链拉到了<b>用户侧真实到达</b>，并且同时锁死了规则完整性和高并发通知上限。',
        },
        {
          t: '自己配一条测试规则，跑挂一次后在 IM 群里能看到一条消息。',
          ok: false,
          why: '只验了 1 条小流量场景，既没检查规则写后回读有没有漏字段，也没验证 500 规则绑定和千条并发轰炸。',
        },
      ],
    },
    {
      tag: '场景 3 · 新版 IDE 大 Git 仓库',
      vague: '「支持大仓库建映射以及 pull / push，操作稳定不报错。」',
      source: '合格项取自真实判据（干扰项为演示对比）',
      opts: [
        {
          t: '常用业务仓库都能正常建映射、拉取和推送，无 500 报错。',
          ok: false,
          why: '常规小仓库本来就不容易出事。不按大客户天花板定规模，真正上线撞上 20G 仓库才会翻车。',
        },
        {
          t: '超 20G 仓库建 Git 映射 30 分钟内完成；5 万文件 / 100 万行仓库 pull 与 push 各在 15 分钟内完成。',
          ok: true,
          why: '直接把大客户真实天花板写成规模 + 时限。新版 IDE 就是靠这条判据，在上线前提前拦下了 3 个大仓库超标问题。',
        },
        {
          t: '连续测 5 次不同大小的仓库，平均拉取耗时不超过 15 分钟。',
          ok: false,
          why: '平均值会把最慢的那次大仓库超时摊平。压天花板看的是极限规模本身能不能过线，不能拿小仓库平均。',
        },
      ],
    },
    {
      tag: '场景 4 · 新版 IDE 事件链故障演练',
      vague: '「StarRocks 同步延迟或者事件丢了，系统要能稳住并自动恢复。」',
      source: '合格项取自真实判据（干扰项为演示对比）',
      opts: [
        {
          t: '注入事件丢失或写入滞后后：同步延迟保持平均 < 15 秒 / P99 < 20 秒、超阈值必告警；页面不留永久中间态，可通过对账或事件重放补齐。',
          ok: true,
          why: '同时盯住了三个硬条件：<b>延迟分位阈值（均值 + P99）</b>、<b>超线必告警不静默失真</b>、<b>终态不卡死可补齐</b>。',
        },
        {
          t: '故障撤掉以后，手动刷新页面能打开任务列表，说明恢复正常。',
          ok: false,
          why: '事后点一下只能证明「现在还能打开」，看不出刚才延迟了多久、有没有在途任务永远卡在「运行中」。',
        },
        {
          t: '出现异常时要尽快自愈，尽量不影响用户使用。',
          ok: false,
          why: '「尽快」「尽量」没法写进测试结论，也没法决定到底要不要阻断上线。',
        },
      ],
    },
    {
      tag: '场景 5 · 上线回滚闸门（跨项目通用）',
      vague: '「上线过程中如果感觉不太稳，就视情况回滚。」',
      source: '演示情景（阈值引用 Redis 迁移真实闸门）',
      opts: [
        {
          t: '值班同学觉得监控曲线抖得有点厉害，或者客户群开始反馈，再讨论要不要回滚。',
          ok: false,
          why: '等客户来反馈已经成事故了；没有事先写死数字，临场讨论很容易拖过止损窗口。',
        },
        {
          t: '监控里只要冒出 1 条错误日志，立刻无条件回滚。',
          ok: false,
          why: '过于敏感的单一指标会把正常网络偶发抖动当成故障，导致反复误回滚，反而制造新风险。',
        },
        {
          t: '分两档写死：成功率降超 3% 或 P99 涨超 20% 立即介入暂停；P1 告警 15 分钟未解或核心指标负向波动超 5%，5 分钟内决策回滚。',
          ok: true,
          why: '把「暂停介入」和「拍板回滚」拆成两档硬数字，到点只看数、不靠感觉争论。',
        },
      ],
    },
  ];

  function criteriaTrainer() {
    let cur = 0;
    const solved = new Array(CRITERIA_CASES.length).fill(false);
    const chosen = new Array(CRITERIA_CASES.length).fill(-1);

    const scoreEl = h('span', { class: 'ss-score' });
    const navWrap = h('div', { class: 'row ss-cnav' });
    const bodyEl = h('div', { class: 'ss-cbody' });
    const navBtns = [];

    function updateNav() {
      const done = solved.filter(Boolean).length;
      scoreEl.textContent = '已完成 ' + done + ' / ' + CRITERIA_CASES.length;
      scoreEl.className = 'ss-score' + (done === CRITERIA_CASES.length ? ' good' : '');
      navBtns.forEach((b, i) => {
        b.classList.toggle('on', i === cur);
        b.classList.toggle('solved', solved[i]);
      });
    }

    function renderCase() {
      updateNav();
      const item = CRITERIA_CASES[cur];
      bodyEl.textContent = '';

      const fb = h('div', { class: 'ss-cfb' });
      const optsBox = h('div', { class: 'ss-copts' });
      const optEls = item.opts.map((op, idx) => {
        const b = h('button', {
          type: 'button',
          class: 'ss-copt',
          onclick: () => {
            chosen[cur] = idx;
            if (op.ok) solved[cur] = true;
            paintFeedback();
            updateNav();
          },
        }, h('span', { class: 'ss-opt-k' }, String.fromCharCode(65 + idx)), h('span', null, op.t));
        optsBox.appendChild(b);
        return b;
      });

      function paintFeedback() {
        const pick = chosen[cur];
        optEls.forEach((b, i) => {
          b.classList.remove('ok', 'no', 'shake');
          if (i === pick) {
            const isOk = item.opts[i].ok;
            b.classList.add(isOk ? 'ok' : 'no');
            if (!isOk) { void b.offsetWidth; b.classList.add('shake'); }
          } else if (solved[cur] && item.opts[i].ok) {
            b.classList.add('ok');
          }
        });
        if (pick < 0) {
          fb.className = 'ss-cfb';
          fb.innerHTML = '选一句你认为<b>可以直接放进验收文档</b>的改写，看看它为什么过关或踩坑。';
        } else {
          const op = item.opts[pick];
          fb.className = 'ss-cfb ' + (op.ok ? 'good' : 'bad');
          fb.innerHTML = (op.ok ? '<b>✅ 合格！</b> ' : '<b>❌ 这样写还是没法验收。</b> ') + op.why;
        }
      }

      const nextBtn = cur < CRITERIA_CASES.length - 1
        ? btn('下一题 →', { sm: true, kind: 'primary', onClick: () => { cur += 1; renderCase(); } })
        : btn('↺ 重新练习', { sm: true, onClick: () => { cur = 0; solved.fill(false); chosen.fill(-1); renderCase(); } });

      bodyEl.append(
        h('div', { class: 'ss-vague-card' },
          h('div', { class: 'row', style: { justifyContent: 'space-between' } },
            chip(item.tag, 'orange'),
            h('span', { class: 'small muted' }, item.source)),
          h('div', { class: 'ss-vague-txt' }, '模糊原句：', h('b', null, item.vague))),
        optsBox,
        h('div', { class: 'row ss-cfoot', style: { justifyContent: 'space-between', alignItems: 'center', marginTop: '10px' } },
          h('div', { class: 'grow' }, fb),
          nextBtn)
      );
      paintFeedback();
    }

    CRITERIA_CASES.forEach((c, i) => {
      const b = h('button', {
        type: 'button',
        class: 'ss-cbtn',
        onclick: () => { cur = i; renderCase(); },
      }, '题 ' + (i + 1));
      navBtns.push(b);
      navWrap.appendChild(b);
    });

    const st = stage({
      bar: [navWrap, h('span', { class: 'grow' }), scoreEl],
      body: bodyEl,
      foot: h('span', { class: 'small muted' }, '注：每题的模糊原句与错误干扰项均为演示示意；合格判据取自真实项目口径。'),
    });
    renderCase();
    return st.el;
  }

  /* ============ 06 新版 IDE 性能压测结果明细 ============ */
  function newIdeResults(scope) {
    const resItems = [
      { label: '符合预期', value: 15, display: '15 个', note: '65.2% · 达到预设数字判据', tone: 'good' },
      { label: '不符合预期', value: 4, display: '4 个', note: '17.4% · 详见下表 4 项及闭环去向', tone: 'bad' },
      { label: '未覆盖 · 待补测', value: 4, display: '4 个', note: '17.4% · 集中在多角色与多 Activity 调度', tone: 'warn' },
    ];
    const resBars = bars(scope, { max: 23, items: resItems });
    resBars.querySelectorAll('.bf').forEach((f, i) => f.style.setProperty('--ss-r', (resItems[i].value / 23).toFixed(4)));
    return h('div', { class: 'col', style: { gap: '16px' } },
      h('div', { class: 'card' },
        h('h4', null, '整份新版 IDE 性能测试报告：23 个场景分布'),
        h('p', { class: 'small', style: { marginBottom: '12px', color: 'var(--text-2)' }, html: '其中本人承担 <b>14 个</b>场景，全部按大客户极限规模构造；4 个不符合预期全部出在「我的工作空间」。含测试中已修复问题，全程累计发现 <b>6 个</b>问题、已修复 <b>5 个</b>。' }),
        resBars),
      h('div', { class: 'card' },
        h('h4', { style: { marginBottom: '10px' } }, '提前压出来的 4 个不符合预期问题 & 闭环去向'),
        h('div', { class: 'ss-tbl-wrap' }, (() => {
          const t = table(['场景', '事前写死的判据', '实测表现', '闭环去向'], [
            ['<b>单个文件大小</b>', 'Notebook 支持 10 万行；Jar 支持 1G', '超大 Notebook 下 EMR Serverless 类型 Kernel 无法启动，直接执行 cell 断连', chip('待研发调研方案排期', 'warn')],
            ['<b>20G 仓库建 Git 映射</b>', '文件夹 30 分钟内创建完成', '实测超过 30 分钟', chip('跟随 730 版本修复上线', 'good')],
            ['<b>大仓库 pull</b>', '5 万文件、总行数 100 万，15 分钟内完成', '实测超过 15 分钟', chip('跟随 730 版本修复上线', 'good')],
            ['<b>大仓库 push</b>', '同规模（5 万文件 / 100 万行），15 分钟内完成', '实测推送失败', chip('跟随 730 版本修复上线', 'good')],
          ]);
          t.classList.add('ss-res-tbl');
          return t;
        })())),
      callout('info', '没达满分但没阻断的，也要写清去向', '日志查看（30 万行，判据 5 秒内展示）实测加载约 <b>7 秒</b>、拖动有卡顿，报告里如实标为<b>「部分符合」</b>（未计入 4 个不符合预期项、单列优化池），而不是含糊写「通过」。长期调度稳定性则在<b>预发环境</b> 配了分钟级全类型周期调度任务持续观察。'));
  }

  /* ============ 07 横向串联 + 方法论深化 ============ */
  function methodTabs(scope) {
    return tabs(scope, [
      {
        label: '🔗 三个真实项目横向对照',
        render(el) {
          const cmpTbl = table(['项目', '盯死的新变量', '最怕的事', '核心手段', '量化结果（带口径）'], [
            ['<b>Redis 跨区迁移</b>', '跨区双集群切换瞬间', '在途延迟聚合消息丢了或发两遍', '只写新两边读、三档开关、回滚阈值、状态机对账 SQL', '零 P0 / P1；对账找回 <b class="ss-nw">5 条</b>漏发并补发，最终零丢失'],
            ['<b>JobManager 2.0</b>', 'Queue / Slot、Redis 计数、Worker 拉取与 Rebalance', '并发超卖、重复执行、Master 脑裂、节点缩容卡死', '6 引擎存量同批对比、并发压测、15 场景故障演练', '团队 15 个场景发现 <b class="ss-nw">26 个问题 / 待改进项</b>（含 12 个缺陷：<span class="ss-nw">4 个 P0</span>、<span class="ss-nw">8 个 P1</span>）；本人负责存量回归与部分压测，上线后巡检拦截 <b class="ss-nw">2 例 P1</b>'],
            ['<b>新版 IDE 大需求</b>', '对象文件化（YAML / Git）+ 调度运维解耦', '开发 / 生产双链脱节、状态不一致、大客户极限规模', '契约对齐、功能与老 IDE 回归、14 场景压测、<span class="ss-nw">6 类事件链演练</span>', '本人 14 个性能场景发现 <b class="ss-nw">4 个不符合</b>；整份报告 <span class="ss-nw">23 个场景</span> = 15 个符合 / 4 个不符合 / 4 个未覆盖'],
          ]);
          cmpTbl.classList.add('ss-cmp-tbl');
          el.append(
            h('p', { html: '把前面几页的真实项目摆在一起，会发现具体技术栈完全不同，但套路一模一样：<b>先盯死「新增变量」→ 写死数字判据 → 按风险上手段 → 线上兜底</b>。' }),
            h('div', { class: 'ss-tbl-wrap' }, cmpTbl));
        },
      },
      {
        label: '🧭 怎么证明没漏：三轴覆盖 + 风险前置',
        render(el) {
          el.append(
            h('p', { html: '只靠「发现几个 bug」回答不了「测试覆盖到底全不全」。系统级覆盖按<b>三条轴</b>交叉校验，并且把风险识别往测试前面挪：' }),
            cards([
              { icon: '📋', title: '需求轴（正向功能）', html: '按 Feature ID 映射，检查每个可验证功能点至少有<b>正向 / 反向 / 边界 / 异常</b>四类用例，杜绝漏需求点。', tone: 'blue' },
              { icon: '⚠️', title: '风险轴（5 类固定弱点）', html: '拆成<b>状态机流转、数据一致性、上下游依赖、资源与并发、异常与恢复</b>五维，逐项点检「有没有用例 / 监控 / 预案」。', tone: 'orange' },
              { icon: '🔎', title: '变更轴（代码实现反推）', html: '拿 MR diff 用 CodeGraph 反推受影响函数 <b class="ss-nw">1–2 跳</b>调用方，叠加增量代码覆盖率（<b class="ss-nw">80% → 86.64%</b>）守住下限。', tone: 'violet' },
            ], 3),
            h('div', { class: 'grid c2', style: { marginTop: '14px' } },
              h('div', { class: 'card tinted tone-good' },
                h('h4', null, '风险前置的两个真实落地'),
                h('ul', { class: 'small', style: { color: 'var(--text-2)' } },
                  h('li', { html: '<b>VCI &amp; VKE 混合资源调度 P0</b>：测试前逐个剖析 <b>31 个关联 MR</b>，前置锁死跨租户 VPC 访问、失败重试分类、日志采集三处高危，还挖出设计文档没写的「Pod 延迟清理」并补断言；8 月底快照<b>零关联线上问题</b>。' }),
                  h('li', { html: '<b>代码图谱 + 规则前置扫描</b>：上线前直接扫出中台并发上限硬编码 <b>500</b>、引擎侧实际只扛 <b>200</b> 的容量错配，提前推动对齐。' }))),
              h('div', { class: 'card tinted tone-warn' },
                h('h4', null, '打破「只测变更」盲区：存量风险主动盘点'),
                h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '过去只盯本次改动，容易漏掉老代码里的暗雷（比如几年前写死查询上限 100，大用量客户超限截断数据引发事故）。现在定期盘点三类天然高危：<b>状态机一致性</b>、<b>上下游 / 第三方数据一致性</b>、<b>配置与配额硬编码上限</b>，踩过的历史 badcase 固化为每次改造必测清单。' }))));
        },
      },
      {
        label: '🛡️ 大变更 & 紧急需求怎么兜底',
        render(el) {
          el.append(
            h('p', { html: '面对跨多个仓库上万行的大变更，或者高研测比下的大批日常需求，全靠人工铺满不现实，靠的是<b>分层投入 + 硬门禁</b>：' }),
            cards([
              { icon: '🔴', title: 'P0 · 阻断上线', html: '数据损坏 / 丢失 / 重写、跨租户越权、核心主链路不可用、状态机死锁。<b>100% 深度验证，不留口子</b>。', tone: 'bad' },
              { icon: '🟠', title: 'P1 · 高优回归', html: '新老版本行为差异、边界参数与大客户极限性能。按技术方案和代码影响面精准枚举复测。', tone: 'orange' },
              { icon: '🔵', title: 'P2 · 自动化与监控兜底', html: '常规 UI 交互、低频配置项。交给跨仓库 CI（累计前置拦截 <b>67 例 P1+</b>）与线上 7 条高频拨测兜底。', tone: 'blue' },
            ], 3),
            h('div', { class: 'grid c2', style: { marginTop: '14px' } },
              h('div', { class: 'card' },
                h('h4', null, '高研测比下的 ABCD 分级'),
                h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '如月发版 V1.49.0 共 <b>125 个需求</b>（团队该版本口径），QA 团队深度承接 A/B 类 <b>66 个（52.8%）</b>，设计 377 条用例、发现 82 个问题。其余 C/D 类由研发自测，但必须过 6 轴自测回归门禁 + CI 冒烟（5–8 分钟）+ 增量单测覆盖率卡点，范围未封口直接不准出。' })),
              h('div', { class: 'card' },
                h('h4', null, '紧急需求四步兜底（绝不静默放行）'),
                h('ol', { class: 'small', style: { color: 'var(--text-2)' } },
                  h('li', { html: '<b>准入判断</b>：按影响面和止损紧迫性决定是否走独立 Hotfix 窗口。' }),
                  h('li', { html: '<b>最小必验集</b>：5–8 分钟核心冒烟 + 代码 diff 精准影响面封口。' }),
                  h('li', { html: '<b>风险显式签字</b>：来不及测的区域和风险书面列出，需求方与研发确认。' }),
                  h('li', { html: '<b>上线保护 + 事后补齐</b>：备好一键回滚开关、加强拨测、上线后补跑全量。' })))));
        },
      },
    ]);
  }

  /* ============ 页面注册 ============ */
  Viz.register({
    id: 'sixsteps',
    group: 'qa',
    icon: '🧭',
    title: '一件事怎么才算「保障住了」：六步法',
    short: '六步法 · 怎么才算保障住了',
    tags: ['质量方法论', '新版 IDE 实战', '可判定判据'],
    lead: '前面看了 Redis 迁移、JobManager 2.0 和故障演练，技术完全不同，背后其实跑的是<b>同一套六步法</b>。这一页把这套方法拆开，并用 <b>新版 IDE</b> 大型需求从头到尾走一遍。',
    resume: '参与新版 IDE 新一代数据开发 IDE 大型需求保障（2026 上半年至 7 月）：以统一文件系统、DSL 描述和标准化文件读写实现「对大模型友好」为设计目标；负责任务运维、报警监控、控制台、Notebook 功能测试及老 IDE 回归，承担 14 个性能场景，发现 4 个不符合预期问题。',
    css: `
.m-sixsteps .ss-nw { white-space: nowrap; }
.m-sixsteps .ss-tbl-wrap { overflow-x: auto; }
.m-sixsteps .resume-quote b.tag { color: var(--text-2); }
.m-sixsteps .ss-six-tbl td:first-child { white-space: nowrap; padding-right: 12px; }
.m-sixsteps .ss-six-tbl th:nth-child(2), .m-sixsteps .ss-six-tbl td:nth-child(2) { width: 27%; }
.m-sixsteps .ss-six-tbl th:nth-child(3), .m-sixsteps .ss-six-tbl td:nth-child(3) { width: 29%; }
.m-sixsteps .ss-six-tbl th:nth-child(4), .m-sixsteps .ss-six-tbl td:nth-child(4) { width: 26%; }
.m-sixsteps .ss-res-tbl th:nth-child(1), .m-sixsteps .ss-res-tbl td:nth-child(1) { width: 19%; min-width: 150px; white-space: nowrap; }
.m-sixsteps .ss-res-tbl th:nth-child(2), .m-sixsteps .ss-res-tbl td:nth-child(2) { width: 31%; }
.m-sixsteps .ss-res-tbl th:nth-child(3), .m-sixsteps .ss-res-tbl td:nth-child(3) { width: 31%; }
.m-sixsteps .ss-res-tbl th:nth-child(4), .m-sixsteps .ss-res-tbl td:nth-child(4) { width: 19%; white-space: nowrap; }
.m-sixsteps .ss-cmp-tbl td:first-child { white-space: nowrap; min-width: 126px; }
.m-sixsteps .ss-cmp-tbl th:nth-child(1), .m-sixsteps .ss-cmp-tbl td:nth-child(1) { width: 13%; }
.m-sixsteps .ss-cmp-tbl th:nth-child(2), .m-sixsteps .ss-cmp-tbl td:nth-child(2) { width: 19%; }
.m-sixsteps .ss-cmp-tbl th:nth-child(3), .m-sixsteps .ss-cmp-tbl td:nth-child(3) { width: 19%; }
.m-sixsteps .ss-cmp-tbl th:nth-child(4), .m-sixsteps .ss-cmp-tbl td:nth-child(4) { width: 20%; }
.m-sixsteps .ss-cmp-tbl th:nth-child(5), .m-sixsteps .ss-cmp-tbl td:nth-child(5) { width: 29%; }
.m-sixsteps .bar-row { grid-template-columns: minmax(110px, 148px) 1fr; }

/* 浅色模式次要文字、按钮与 callout 对比度补强（全部使用设计 token） */
.m-sixsteps .sec > .sec-h .no,
.m-sixsteps .sec > .sec-h .hint,
.m-sixsteps .metric .mn,
.m-sixsteps .pager a small,
.m-sixsteps .tbl th,
.m-sixsteps .bar-row .bn,
.m-sixsteps .stage-bar .muted,
.m-sixsteps .stage-foot .muted,
.m-sixsteps .ss-vague-card .muted,
.m-sixsteps .player-narr .pc {
  color: color-mix(in srgb, var(--text-2) 72%, var(--text-3));
}
.m-sixsteps .callout.tone-serious { --tone: var(--c-red); }
.m-sixsteps .chip.tone-warn::before { background: var(--c-yellow); }
.m-sixsteps .quiz .qo button {
  background: color-mix(in srgb, var(--surface-2) 38%, var(--surface));
  border-color: color-mix(in srgb, var(--border-strong) 55%, var(--border));
}
.m-sixsteps .quiz .qo button:hover {
  background: var(--surface-2);
  border-color: var(--border-strong);
}
.m-sixsteps .quiz .qo button.ok { border-color: var(--good); background: color-mix(in srgb, var(--good) 11%, var(--surface)); }
.m-sixsteps .quiz .qo button.no { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 10%, var(--surface)); }

/* SVG 浅色与深色对比度补强（全部使用设计 token，不写死颜色值） */
.m-sixsteps .dg .is-dim { opacity: 0.74; }
.m-sixsteps .dg .nd.is-dim .sh { opacity: 0.72; }
.m-sixsteps .dg .nd.is-dim .sb { fill: var(--text-2); }
.m-sixsteps .dg .eg.is-dim { color: color-mix(in srgb, var(--text-2) 62%, var(--border-strong)); }
.m-sixsteps .dg .eg .el-bg {
  fill: color-mix(in srgb, var(--c-aqua) 8%, var(--surface));
  opacity: 0.96;
}
.m-sixsteps .dg .nd.is-hot .sh {
  stroke-width: 2.8;
  filter: drop-shadow(0 0 6px color-mix(in srgb, var(--tone, var(--c-blue)) 45%, transparent));
}
.m-sixsteps .dg .eg.is-warn { color: color-mix(in srgb, var(--warn) 68%, var(--text)); }
.m-sixsteps .dg .bdg:not(.tone-warn):not(.tone-yellow) rect,
.m-sixsteps .dg .tk:not(.ghost):not(.tone-warn):not(.tone-yellow) circle,
.m-sixsteps .dg .tk:not(.ghost):not(.tone-warn):not(.tone-yellow) rect {
  fill: color-mix(in srgb, var(--tone, var(--text)) 80%, var(--text));
}
.m-sixsteps .dg .bdg.tone-warn text,
.m-sixsteps .dg .bdg.tone-yellow text,
.m-sixsteps .dg .tk.tone-warn text,
.m-sixsteps .dg .tk.tone-yellow text { fill: var(--text); }

/* 深色模式全面对比度补强（绕开 base.css 限制，限定在 .m-sixsteps 内） */
[data-theme="dark"] .m-sixsteps .dg .is-dim { opacity: 0.78; }
[data-theme="dark"] .m-sixsteps .dg .nd.is-dim .sh { opacity: 0.76; }
[data-theme="dark"] .m-sixsteps .dg .nd.is-dim .lb,
[data-theme="dark"] .m-sixsteps .dg .eg.is-dim .el { fill: var(--text); }
[data-theme="dark"] .m-sixsteps .dg .nd.is-dim .sb { fill: var(--text-2); }
[data-theme="dark"] .m-sixsteps .dg .eg.is-dim {
  color: color-mix(in srgb, var(--text-2) 72%, var(--text-3));
  opacity: 0.80;
}
[data-theme="dark"] .m-sixsteps .dg .nd .sb { fill: var(--text-2); }
[data-theme="dark"] .m-sixsteps .dg .nd.is-off .sb { fill: var(--text-3); }
[data-theme="dark"] .m-sixsteps .dg .eg.is-warn { color: var(--warn); }
[data-theme="dark"] .m-sixsteps .dg .eg .el-bg {
  fill: color-mix(in srgb, var(--c-aqua) 10%, var(--surface));
  opacity: 0.96;
}
[data-theme="dark"] .m-sixsteps .dg .nt rect {
  fill: color-mix(in srgb, var(--tone, var(--c-yellow)) 20%, var(--surface-2));
  stroke: color-mix(in srgb, var(--tone, var(--c-yellow)) 65%, var(--surface));
}
[data-theme="dark"] .m-sixsteps .dg .bdg.tone-warn text,
[data-theme="dark"] .m-sixsteps .dg .bdg.tone-yellow text,
[data-theme="dark"] .m-sixsteps .dg .tk.tone-warn text,
[data-theme="dark"] .m-sixsteps .dg .tk.tone-yellow text { fill: var(--bg); }
[data-theme="dark"] .m-sixsteps .dg .bdg:not(.tone-warn):not(.tone-yellow) rect,
[data-theme="dark"] .m-sixsteps .dg .tk:not(.ghost):not(.tone-warn):not(.tone-yellow) circle,
[data-theme="dark"] .m-sixsteps .dg .tk:not(.ghost):not(.tone-warn):not(.tone-yellow) rect {
  fill: color-mix(in srgb, var(--tone, var(--text)) 62%, var(--bg));
}
[data-theme="dark"] .m-sixsteps .dg .bdg.tone-good rect {
  fill: color-mix(in srgb, var(--good) 46%, var(--bg));
}
[data-theme="dark"] .m-sixsteps .resume-quote {
  border-left: 3px solid var(--accent);
}
[data-theme="dark"] .m-sixsteps .metric,
[data-theme="dark"] .m-sixsteps .pager a {
  border-color: color-mix(in srgb, var(--border-strong) 72%, var(--border));
}
[data-theme="dark"] .m-sixsteps .sec > .sec-h .no {
  color: var(--text-2);
  border-color: var(--border-strong);
}
[data-theme="dark"] .m-sixsteps .sec > .sec-h .hint,
[data-theme="dark"] .m-sixsteps .metric .mn,
[data-theme="dark"] .m-sixsteps .pager a small,
[data-theme="dark"] .m-sixsteps .tbl th,
[data-theme="dark"] .m-sixsteps .bar-row .bn,
[data-theme="dark"] .m-sixsteps .stage-bar .muted,
[data-theme="dark"] .m-sixsteps .stage-foot .muted,
[data-theme="dark"] .m-sixsteps .ss-vague-card .muted,
[data-theme="dark"] .m-sixsteps .player-narr .pc {
  color: color-mix(in srgb, var(--text-2) 84%, var(--text-3));
}
[data-theme="dark"] .m-sixsteps .tbl thead th { background: var(--surface-2); }
[data-theme="dark"] .m-sixsteps .tbl td { border-bottom-color: color-mix(in srgb, var(--border-strong) 55%, var(--border)); }
[data-theme="dark"] .m-sixsteps .ph .lead b,
[data-theme="dark"] .m-sixsteps .callout .co-b b,
[data-theme="dark"] .m-sixsteps .callout .co-b strong,
[data-theme="dark"] .m-sixsteps .ba .card b,
[data-theme="dark"] .m-sixsteps .player-narr .pd b,
[data-theme="dark"] .m-sixsteps .ss-cfb b,
[data-theme="dark"] .m-sixsteps .ss-plan-why b,
[data-theme="dark"] .m-sixsteps .ss-plan-miss b { color: var(--text); }
[data-theme="dark"] .m-sixsteps .callout .co-ico {
  width: 32px; height: 32px; border-radius: 8px;
  display: grid; place-items: center;
  background: color-mix(in srgb, var(--text) 18%, var(--surface-3));
}
.m-sixsteps .ss-ico { display: inline-flex; align-items: center; justify-content: center; margin-right: 5px; }
.m-sixsteps .ss-ico.sm { margin-right: 0; }
[data-theme="dark"] .m-sixsteps .ss-ico {
  width: 22px; height: 22px; border-radius: 6px; font-size: 13px; line-height: 1;
  background: color-mix(in srgb, var(--text) 16%, var(--surface-3));
  vertical-align: -1px;
}
[data-theme="dark"] .m-sixsteps .ss-ico.sm { width: 19px; height: 19px; font-size: 12px; border-radius: 5px; }
[data-theme="dark"] .m-sixsteps .chip {
  background: color-mix(in srgb, var(--tone, var(--c-gray)) 20%, var(--surface-2));
  border-color: color-mix(in srgb, var(--tone, var(--c-gray)) 55%, var(--surface));
  color: var(--text);
}
[data-theme="dark"] .m-sixsteps .player-steps button {
  border-color: var(--border-strong);
  color: var(--text-2);
}
[data-theme="dark"] .m-sixsteps .player-steps button.on {
  color: var(--text);
  border-color: var(--accent);
  background: color-mix(in srgb, var(--accent) 18%, var(--surface));
}
[data-theme="dark"] .m-sixsteps .player-steps button.on i {
  background: color-mix(in srgb, var(--accent) 68%, var(--bg));
}
[data-theme="dark"] .m-sixsteps .btn.primary {
  background: color-mix(in srgb, var(--accent) 72%, var(--bg));
  border-color: var(--accent);
  color: var(--text);
}
[data-theme="dark"] .m-sixsteps .btn.on {
  background: color-mix(in srgb, var(--accent) 24%, var(--surface-3));
  border-color: var(--accent);
  color: var(--text);
}
[data-theme="dark"] .m-sixsteps .btn[disabled] { opacity: 0.55; }
[data-theme="dark"] .m-sixsteps .tabs-h button.on {
  background: color-mix(in srgb, var(--accent) 18%, var(--surface-3));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 55%, var(--border-strong));
  color: var(--text);
}
[data-theme="dark"] .m-sixsteps .quiz .qo button {
  background: var(--surface-2);
  border-color: color-mix(in srgb, var(--border-strong) 72%, var(--border));
}
[data-theme="dark"] .m-sixsteps .quiz .qo button:hover {
  background: var(--surface-3);
  border-color: var(--border-strong);
}
[data-theme="dark"] .m-sixsteps .quiz .qo button.ok,
[data-theme="dark"] .m-sixsteps .quiz .qo button.ok:hover {
  border-color: var(--good);
  background: color-mix(in srgb, var(--good) 18%, var(--surface-2));
}
[data-theme="dark"] .m-sixsteps .quiz .qo button.no,
[data-theme="dark"] .m-sixsteps .quiz .qo button.no:hover {
  border-color: var(--bad);
  background: color-mix(in srgb, var(--bad) 18%, var(--surface-2));
}

.m-sixsteps .ss-step-badge {
  display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; font-weight: 700; font-size: 13px;
  padding: 2px 9px; border-radius: 999px;
  background: color-mix(in srgb, var(--tone, var(--c-blue)) 14%, var(--surface));
  border: 1px solid color-mix(in srgb, var(--tone, var(--c-blue)) 40%, var(--surface));
  color: var(--text);
}
[data-theme="dark"] .m-sixsteps .ss-step-badge {
  background: color-mix(in srgb, var(--tone, var(--c-blue)) 20%, var(--surface-2));
  border-color: color-mix(in srgb, var(--tone, var(--c-blue)) 58%, var(--surface));
}
.m-sixsteps .ss-picks { gap: 10px; }
.m-sixsteps .ss-pick {
  appearance: none; font-family: inherit; text-align: left; cursor: pointer;
  display: flex; align-items: flex-start; gap: 10px; padding: 11px 13px; border-radius: var(--radius-sm);
  background: var(--surface); border: 1px solid var(--border); color: var(--text);
  transition: border-color 0.16s, background 0.16s, transform 0.12s;
}
.m-sixsteps .ss-pick:hover { border-color: var(--border-strong); background: var(--surface-2); }
.m-sixsteps .ss-pick:active { transform: translateY(1px); }
.m-sixsteps .ss-pick.on {
  border-color: var(--tone, var(--c-blue));
  background: color-mix(in srgb, var(--tone, var(--c-blue)) 10%, var(--surface));
}
[data-theme="dark"] .m-sixsteps .ss-pick {
  background: var(--surface-2);
  border-color: color-mix(in srgb, var(--border-strong) 72%, var(--border));
}
[data-theme="dark"] .m-sixsteps .ss-pick:hover {
  background: var(--surface-3);
  border-color: var(--border-strong);
}
[data-theme="dark"] .m-sixsteps .ss-pick.on {
  border-color: var(--tone, var(--c-blue));
  background: color-mix(in srgb, var(--tone, var(--c-blue)) 15%, var(--surface-2));
}
.m-sixsteps .ss-chk {
  width: 20px; height: 20px; border-radius: 6px; flex: none; margin-top: 2px;
  display: grid; place-items: center; font-size: 12px; font-weight: 800;
  border: 1.5px solid var(--border-strong); color: transparent; background: var(--surface);
  transition: all 0.15s;
}
.m-sixsteps .ss-pick.on .ss-chk {
  background: var(--tone, var(--c-blue)); border-color: var(--tone, var(--c-blue)); color: var(--surface);
}
.m-sixsteps .ss-pick.on.tone-yellow .ss-chk { color: var(--text); }
[data-theme="dark"] .m-sixsteps .ss-pick.on .ss-chk {
  background: color-mix(in srgb, var(--tone, var(--c-blue)) 64%, var(--bg));
  border-color: var(--tone, var(--c-blue));
  color: var(--text);
}
[data-theme="dark"] .m-sixsteps .ss-pick.on.tone-yellow .ss-chk {
  background: var(--tone);
  color: var(--bg);
}
.m-sixsteps .ss-pick-body { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.m-sixsteps .ss-pick-body b { font-size: 14px; line-height: 1.35; }
.m-sixsteps .ss-pick-body small { font-size: 12.5px; color: color-mix(in srgb, var(--text-2) 72%, var(--text-3)); line-height: 1.4; }
[data-theme="dark"] .m-sixsteps .ss-pick-body small { color: color-mix(in srgb, var(--text-2) 78%, var(--text-3)); }
[data-theme="dark"] .m-sixsteps .ss-pick.on .ss-pick-body small { color: var(--text-2); }

.m-sixsteps .ss-out-box {
  border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 14px 16px; background: var(--surface-2);
}
.m-sixsteps .ss-out-h {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  margin-bottom: 10px; font-size: 14.5px;
}
.m-sixsteps .ss-out-list { display: grid; gap: 10px; }
.m-sixsteps .ss-empty { padding: 14px; text-align: center; color: var(--text-2); font-size: 13.5px; }
.m-sixsteps .ss-plan-item {
  background: var(--surface); border: 1px solid var(--border);
  border-left: 3.5px solid var(--tone, var(--c-blue));
  border-radius: var(--radius-sm); padding: 9px 13px;
  display: flex; flex-direction: column; gap: 5px; animation: narr-in 0.25s var(--ease);
}
[data-theme="dark"] .m-sixsteps .ss-plan-item {
  border-top-color: color-mix(in srgb, var(--border-strong) 55%, var(--border));
  border-right-color: color-mix(in srgb, var(--border-strong) 55%, var(--border));
  border-bottom-color: color-mix(in srgb, var(--border-strong) 55%, var(--border));
}
.m-sixsteps .ss-plan-top { display: flex; align-items: center; gap: 8px 12px; flex-wrap: wrap; }
.m-sixsteps .ss-plan-cat { font-size: 13.5px; font-weight: 700; color: var(--text); white-space: nowrap; }
.m-sixsteps .ss-must-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.m-sixsteps .ss-must {
  font-size: 12.5px; font-weight: 650; padding: 2px 9px; border-radius: 7px;
  background: color-mix(in srgb, var(--tone, var(--c-blue)) 12%, var(--surface));
  color: var(--text); border: 1px solid color-mix(in srgb, var(--tone, var(--c-blue)) 32%, var(--surface));
}
[data-theme="dark"] .m-sixsteps .ss-must {
  background: color-mix(in srgb, var(--tone, var(--c-blue)) 18%, var(--surface-2));
  border-color: color-mix(in srgb, var(--tone, var(--c-blue)) 50%, var(--surface));
}
.m-sixsteps .ss-plan-why { font-size: 13.5px; color: var(--text-2); }
.m-sixsteps .ss-plan-miss { font-size: 12.5px; color: color-mix(in srgb, var(--text-2) 72%, var(--text-3)); }
[data-theme="dark"] .m-sixsteps .ss-plan-miss { color: color-mix(in srgb, var(--text-2) 86%, var(--text-3)); }

.m-sixsteps .ss-cnav { gap: 6px; }
.m-sixsteps .ss-cbtn {
  appearance: none; font-family: inherit; font-size: 12.5px; font-weight: 650; cursor: pointer;
  padding: 4px 11px; border-radius: 999px; border: 1px solid var(--border);
  background: var(--surface); color: var(--text-2); transition: all 0.15s;
}
[data-theme="dark"] .m-sixsteps .ss-cbtn {
  background: var(--surface-3); border-color: var(--border-strong); color: var(--text-2);
}
.m-sixsteps .ss-cbtn.solved { border-color: var(--good); color: var(--good); }
[data-theme="dark"] .m-sixsteps .ss-cbtn.solved {
  background: color-mix(in srgb, var(--good) 18%, var(--surface-2));
  border-color: var(--good);
  color: color-mix(in srgb, var(--good) 65%, var(--text));
}
.m-sixsteps .ss-cbtn.on { background: var(--text); color: var(--bg); border-color: var(--text); }
[data-theme="dark"] .m-sixsteps .ss-cbtn.on {
  background: color-mix(in srgb, var(--accent) 72%, var(--bg));
  border-color: var(--accent);
  color: var(--text);
}
.m-sixsteps .ss-score { font-family: var(--mono); font-size: 12.5px; font-weight: 700; color: var(--text-2); }
.m-sixsteps .ss-score.good { color: var(--good); }
[data-theme="dark"] .m-sixsteps .ss-score.good { color: color-mix(in srgb, var(--good) 68%, var(--text)); }
.m-sixsteps .ss-vague-card {
  background: color-mix(in srgb, var(--c-orange) 8%, var(--surface));
  border: 1px solid color-mix(in srgb, var(--c-orange) 30%, var(--border));
  border-radius: var(--radius-sm); padding: 12px 14px; margin-bottom: 12px;
}
.m-sixsteps .ss-vague-txt { margin-top: 8px; font-size: 15px; color: var(--text); }
.m-sixsteps .ss-copts { display: grid; gap: 8px; }
.m-sixsteps .ss-copt {
  appearance: none; font-family: inherit; text-align: left; cursor: pointer;
  display: flex; align-items: flex-start; gap: 10px; padding: 10px 13px; border-radius: 10px;
  border: 1px solid var(--border); background: var(--surface); color: var(--text);
  font-size: 14px; line-height: 1.55; transition: all 0.15s;
}
.m-sixsteps .ss-copt:hover { border-color: var(--border-strong); background: var(--surface-2); }
[data-theme="dark"] .m-sixsteps .ss-copt {
  background: var(--surface-2);
  border-color: color-mix(in srgb, var(--border-strong) 72%, var(--border));
}
[data-theme="dark"] .m-sixsteps .ss-copt:hover {
  background: var(--surface-3);
  border-color: var(--border-strong);
}
.m-sixsteps .ss-copt.ok { border-color: var(--good); background: color-mix(in srgb, var(--good) 11%, var(--surface)); }
.m-sixsteps .ss-copt.no { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 9%, var(--surface)); }
[data-theme="dark"] .m-sixsteps .ss-copt.ok,
[data-theme="dark"] .m-sixsteps .ss-copt.ok:hover {
  border-color: var(--good);
  background: color-mix(in srgb, var(--good) 18%, var(--surface-2));
}
[data-theme="dark"] .m-sixsteps .ss-copt.no,
[data-theme="dark"] .m-sixsteps .ss-copt.no:hover {
  border-color: var(--bad);
  background: color-mix(in srgb, var(--bad) 18%, var(--surface-2));
}
.m-sixsteps .ss-opt-k {
  flex: none; width: 22px; height: 22px; border-radius: 6px; display: grid; place-items: center;
  font-family: var(--mono); font-size: 12px; font-weight: 750;
  background: var(--surface-2); border: 1px solid var(--border); color: var(--text-2); margin-top: 1px;
}
[data-theme="dark"] .m-sixsteps .ss-opt-k {
  background: var(--surface-3); border-color: var(--border-strong);
}
.m-sixsteps .ss-copt.ok .ss-opt-k { background: var(--good); border-color: var(--good); color: var(--surface); }
.m-sixsteps .ss-copt.no .ss-opt-k { background: var(--bad); border-color: var(--bad); color: var(--surface); }
[data-theme="dark"] .m-sixsteps .ss-copt.ok .ss-opt-k {
  background: color-mix(in srgb, var(--good) 76%, var(--bg)); border-color: var(--good); color: var(--text);
}
[data-theme="dark"] .m-sixsteps .ss-copt.no .ss-opt-k {
  background: var(--bad); border-color: var(--bad); color: var(--text);
}
.m-sixsteps .ss-cfb {
  font-size: 13.5px; color: var(--text-2); padding: 8px 12px; border-radius: 8px;
  background: var(--surface-2); border: 1px solid var(--border); border-left: 3px solid var(--border-strong);
}
.m-sixsteps .ss-cfb.good { border-left-color: var(--good); background: color-mix(in srgb, var(--good) 9%, var(--surface)); }
.m-sixsteps .ss-cfb.bad { border-left-color: var(--bad); background: color-mix(in srgb, var(--bad) 8%, var(--surface)); }
@media (max-width: 720px) {
  .m-sixsteps .card { padding: 14px; }
  .m-sixsteps .sec > .sec-h { align-items: flex-start; }
  .m-sixsteps .sec > .sec-h h2 { flex: 1; min-width: 0; font-size: 18px; }
  .m-sixsteps .sec > .sec-h .hint { flex-basis: 100%; }
  .m-sixsteps .player-steps { flex-wrap: wrap; overflow-x: visible; gap: 5px; }
  .m-sixsteps .player-steps button { padding: 3px 9px 3px 4px; font-size: 12px; }
  .m-sixsteps .bar-row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .m-sixsteps .bar-row .bl { text-align: left; font-weight: 600; }
  .m-sixsteps .bar-row .bt { flex-wrap: wrap; height: auto; gap: 4px 8px; }
  .m-sixsteps .bar-row .bf[style*="calc"] { width: calc((100% - 56px) * var(--ss-r, 0.5)) !important; }
  .m-sixsteps .bar-row .bn { white-space: normal; flex-basis: 100%; }
  .m-sixsteps .ss-tbl-wrap {
    -webkit-overflow-scrolling: touch;
    background-image:
      linear-gradient(to right, var(--surface), var(--surface)),
      linear-gradient(to right, var(--surface), var(--surface)),
      linear-gradient(to right, color-mix(in srgb, var(--text) 10%, transparent), transparent),
      linear-gradient(to left, color-mix(in srgb, var(--text) 14%, transparent), transparent);
    background-position: left center, right center, left center, right center;
    background-repeat: no-repeat;
    background-size: 18px 100%, 18px 100%, 12px 100%, 14px 100%;
    background-attachment: local, local, scroll, scroll;
  }
  .m-sixsteps .ss-tbl-wrap::before {
    content: "← 左右滑动查看完整表格 →"; display: block; position: sticky; left: 0;
    font-size: 11.5px; color: var(--text-2); margin-bottom: 6px; padding-left: 0;
  }
  .m-sixsteps .ss-tbl-wrap .tbl th:first-child,
  .m-sixsteps .ss-tbl-wrap .tbl td:first-child { padding-left: 0; }
  .m-sixsteps .ss-step-badge { font-size: 12px; padding: 2px 7px; }
  .m-sixsteps .ss-six-tbl td:first-child { padding-right: 10px; }
  .m-sixsteps .ss-tbl-wrap .ss-six-tbl { min-width: 600px; }
  .m-sixsteps .ss-tbl-wrap .ss-six-tbl th:nth-child(1),
  .m-sixsteps .ss-tbl-wrap .ss-six-tbl td:nth-child(1) { width: 120px; }
  .m-sixsteps .ss-tbl-wrap .ss-six-tbl th:nth-child(2),
  .m-sixsteps .ss-tbl-wrap .ss-six-tbl td:nth-child(2) { width: 148px; }
  .m-sixsteps .ss-tbl-wrap .ss-res-tbl { min-width: 640px; }
  .m-sixsteps .ss-tbl-wrap .ss-res-tbl th:nth-child(1),
  .m-sixsteps .ss-tbl-wrap .ss-res-tbl td:nth-child(1) { width: 15%; min-width: 96px; white-space: normal; }
  .m-sixsteps .ss-tbl-wrap .ss-res-tbl th:nth-child(2),
  .m-sixsteps .ss-tbl-wrap .ss-res-tbl td:nth-child(2) { width: 24%; }
  .m-sixsteps .ss-tbl-wrap .ss-res-tbl th:nth-child(3),
  .m-sixsteps .ss-tbl-wrap .ss-res-tbl td:nth-child(3) { width: 39%; }
  .m-sixsteps .ss-tbl-wrap .ss-cmp-tbl { min-width: 820px; }
  .m-sixsteps .ss-tbl-wrap .tbl td:first-child { min-width: 108px; }
  .m-sixsteps .stage-body { padding: 10px; }
  .m-sixsteps .ss-out-box { padding: 10px; }
  .m-sixsteps .ss-plan-item { padding: 9px 10px; }
  .m-sixsteps .ss-out-box .callout { padding: 10px 11px; gap: 8px; }
  .m-sixsteps .ss-must { font-size: 12px; padding: 2px 7px; }
  .m-sixsteps .ss-preset-row { gap: 6px; width: 100%; }
  .m-sixsteps .ss-preset-row .ss-preset-lbl { order: 0; }
  .m-sixsteps .ss-preset-row .ss-clear-btn { order: 1; margin-left: auto; }
  .m-sixsteps .ss-preset-row::after { content: ""; flex-basis: 100%; height: 0; margin-top: -6px; order: 2; }
  .m-sixsteps .ss-preset-row > button:not(.ss-clear-btn) { order: 3; }
  .m-sixsteps .ss-cfoot { flex-direction: column; align-items: stretch !important; gap: 8px; }
  .m-sixsteps .ss-cfoot .btn { align-self: flex-end; }
  .m-sixsteps .ba .card h4 { flex-wrap: wrap; row-gap: 4px; }
  .m-sixsteps .player-ctrl { flex-wrap: wrap; }
  .m-sixsteps .tabs-h { flex-direction: column; }
  .m-sixsteps .tabs-h button { width: 100%; text-align: left; }
}
@media (max-width: 640px) {
  .m-sixsteps .pager { grid-template-columns: 1fr; gap: 10px; }
  .m-sixsteps .pager a.next { text-align: left; }
}
`,
    render(body, scope) {
      const sixTbl = table(['步骤', '问自己', '要拿到的产出', '不做会怎样'], [
        [h('span', { class: 'ss-step-badge tone-blue' }, '1 · 弄清变了什么'), '改的是功能、实现方式、数据存放位置，还是运行环境？改动落在哪条链路上？', '一张「变更点 → 影响到哪」的表', '只能照着需求文档测，风险都在文档没写的地方'],
        [h('span', { class: 'ss-step-badge tone-orange' }, '2 · 找出最怕什么'), '出了事用户会看到什么？哪种最严重、哪种最可能？这里以前出过什么事？', '风险清单，按「多可能 × 多严重」排序', '平均用力，时间花在不要紧的地方'],
        [h('span', { class: 'ss-step-badge tone-violet' }, '3 · 把「好」写成判据'), '什么数字、什么现象算过？什么情况必须回滚？', '提测标准、准出标准、每个场景的过线标准、回滚判据，<b>测试开始前就写下来</b>', '测完各说各的，最后变成「差不多能上」'],
        [h('span', { class: 'ss-step-badge tone-aqua' }, '4 · 按风险选手段'), '每条风险用哪种测试才能验到？', '测试策略：明确哪些做功能，哪些做一致性、性能、故障', '做了很多，关键的没验到'],
        [h('span', { class: 'ss-step-badge tone-yellow' }, '5 · 推别人做的事'), '哪些事不归测试做，但不做就保不住？', '研发自测、开关、监控告警、回滚预案、发布节奏', '测试通过了，上线照样出事'],
        [h('span', { class: 'ss-step-badge tone-good' }, '6 · 上线后盯到底'), '上线过程每一步怎么验？上线后谁先发现问题？这次的坑以后怎么不再踩？', '灰度验证点、对账、巡检、复盘和回归用例', '问题由客户先发现'],
      ]);
      sixTbl.classList.add('ss-six-tbl');

      body.append(
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：飞机起飞前的机长检查单', '飞机每次起飞前，机长绝不会说「我飞了十年，听引擎声音挺稳的」就拉杆上天，而是对照一张<b>起飞检查单</b>逐项核对：油量够不够、液压表在不在绿区、万一单发失效去哪备降；飞起来之后，仪表盘和塔台也全程在盯。<br>检查单 6 大项 = <b>质量保障六步法</b>；仪表盘红绿刻度 = <b>能判对错的数字判据</b>；按机型增减项 = <b>看改动选手段</b>；这次护航的新机型 = <b>新版 IDE</b>。'),
          metrics([
            { v: '6', u: '步', l: '通用质量保障闭环', n: '事前 4 步 + 推别人做 + 上线后盯到底', tone: 'blue' },
            { v: '14', u: '个', l: '新版 IDE 本人性能场景', n: '按大客户天花板压测，提前暴露 4 个不符合预期', tone: 'orange' },
            { v: '15/23', l: '新版 IDE 性能报告通过数', n: '15 符合 / 4 不符合 / 4 未覆盖；全程发现 6 个问题、已修复 5 个', tone: 'aqua' },
            { v: '67', u: '例', l: '跨仓库 CI 累计拦截 P1+', n: 'CI/CD 门禁；增量单测覆盖率 80% → 86.64%', tone: 'violet' },
          ])),

        section('六步法全景：每一步问自己什么', { hint: '前 4 步定策略，第 5 步拉防线，第 6 步做收口' },
          h('p', { html: '一件事怎么才算「保障住了」？不管做的是中间件搬家、架构重构还是全新 IDE，真正拉开差距的不是测得多辛苦，而是这六个问题有没有按顺序答实。' }),
          h('div', { class: 'card' }, h('div', { class: 'ss-tbl-wrap' }, sixTbl)),
          callout('info', '常规业务保障 vs AI 效果保障的区别', '这套六步法的骨架是通用的，区别只在第 3、4 步：常规需求和架构改造要求<b>行为确定</b>（同样输入必得同样结果），所以第 3 步把判据写成硬阈值；换了模型、提示词或 Skill 允许输出有波动，所以第 3、4 步要换成<b>固定题集基线对比 + 硬规则门禁</b>。')),

        section('核心动画：用新版 IDE 把六步走一遍', { hint: '点「下一步」或直接点图上的步骤方块' },
          h('p', { html: '<b>新版 IDE</b> 是新一代数据开发 IDE，目标是对大模型友好：把工作流从数据库全变成 <b>YAML + Git 文件</b>，把运维查询拆给 StarRocks、告警拆成两层。所有老 IDE 能力都要回归，真正的风险点从「页面功能」变成了<b>状态一致性</b>和<b>大客户极限规模</b>。下面用它把六步走一遍。' }),
          sixStepsAnimation(scope)),

        section('动手试试 ①：改了什么 → 该上什么手段', { hint: '勾选变更特征，或套用真实项目预设' },
          h('p', { html: '不是每个需求都把功能、压测、故障注入、对账全做一遍。<b>改了什么，决定了必须上哪些手段</b>。点下面卡片勾选这次改动的特征，看系统怎么推导策略清单。' }),
          strategyPicker()),

        section('动手试试 ②：把模糊判据改写成「能判定的数」', { hint: '5 道题，挑出真正能验收的那一句' },
          h('p', { html: '「运行正常、体验流畅、系统稳定」是测试文档里最危险的词，测完谁都可以说自己过了。试着把下面 5 句模糊标准，改写成开测前就能判对错的<b>硬判据</b>。' }),
          criteriaTrainer(),
          h('div', { style: { marginTop: '14px' } },
            beforeAfter({
              beforeTag: '没法验收', afterTag: '一眼能判',
              before: { title: '「正常 / 流畅 / 稳定」', html: '<ul><li>没有数据规模前提（10 条和 10 万条天差地别）</li><li>只看平均值或接口 200，遮住尾部慢请求和假到达</li><li>测完靠主观感觉争论「差不多能上」</li></ul>' },
              after: { title: '规模 + 硬数字 + 用户侧闭环', html: '<ul><li>写清<b>前提规模</b>（10 万条、20G 仓库、5 万文件）</li><li>写清<b>硬阈值与分位</b>（列表 3 秒内、日志 P99 &lt; 10 秒）</li><li>验到<b>用户真实感知</b>（IM 卡片实收、不留永久中间态）</li></ul>' },
            }))),

        section('新版 IDE 实战结果：14 个性能场景压出了什么', { hint: '数字全部来自测试报告口径' },
          newIdeResults(scope)),

        section('把整个「业务质量保障」串起来', { hint: '点标签看横向对照、防漏体系和大变更策略' },
          methodTabs(scope)),

        section('考考你', { hint: '点击选项立即看解析' },
          quiz({
            q: '新版 IDE 里，一个 Notebook 任务在开发态点击运行成功了，为什么还不能直接算「生产调度链路测试通过」？',
            opts: [
              { t: '因为开发态页面按钮样式和生产态不一样', why: '差异不在界面，而在底层执行链路完全是两条。' },
              { t: '因为开发态直连 JobManager / Kernel、不创建正式调度实例，生产态才走完整调度状态机', ok: true, why: '两条运行链不能共用同一个「运行成功」断言，否则开发态全绿，生产态状态机其实根本没走通。' },
              { t: '因为开发态只能运行 100 行代码，生产态才能跑 10 万行', why: '大文件上限需要单独压测，但这里最关键的陷阱是两条链路的调度机制不同。' },
            ],
          }),
          quiz({
            q: '某个技改「换了底层实现方式（架构升级），对外功能完全没变」，按手段对照表，哪一组最不该省？',
            opts: [
              { t: '全量接口调通返回 HTTP 200', why: '功能接口能通，不代表内部行为和老版本一致，更测不出新瓶颈和新故障点。' },
              { t: '全量 UI 样式走查与按钮文案核对', why: '界面根本没动，把时间花在无关的地方正是第 2 步要避免的「平均用力」。' },
              { t: '新旧同批输入对比、性能基线、故障注入', ok: true, why: '实现方式一换，行为可能暗中改变，性能瓶颈和故障点也都搬了家，这三板斧最能打到痛点。' },
            ],
          }),
          quiz({
            q: '新版 IDE 报警监控测试中，控制台显示「报警记录已生成，发送状态 1/1」，为什么还不能签字通过？',
            opts: [
              { t: '「记录存在」和「1/1」只证明控制台触发了发送，还未到 IM 侧独立验证正文与真实到达', ok: true, why: '必须跑完「规则写后回读 → 真实可控失败实例 → IM 侧独立验证到达与正文」整条链，才算客户真收到。' },
              { t: '因为 1/1 说明只发给了 1 个人，必须全员收到', why: '1/1 只是接收人数量为 1，不是问题所在。' },
              { t: '因为必须先注入 StarRocks 宕机才算功能通过', why: '事件链故障注入属于专项演练；常规报警功能本身就必须端到端验到真实渠道到达。' },
            ],
          })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给六步骨架 + 新版 IDE 落地数字', '「一件事怎么才算保障住？我按<b>六步法</b>做：事前弄清变了什么、找出最怕什么、把『好』写成数字判据、按变更类型选手段；再推研发和发布补齐开关、监控与回退点；上线后靠巡检和对账盯到底。落到 <b>新版 IDE</b> 大需求上，我盯死对象文件化和调度解耦两个新变量，按大客户天花板压了 <b>14 个性能场景</b>，提前压出 <b>4 个不符合预期</b>（3 个大 Git 仓库问题随 730 版本修复、1 个大文件问题待研发排期），整份报告 23 个场景里 15 个符合、4 个未覆盖记入补测。」'),
          callout('pit', '别踩的坑', '别把质量保障答成「看文档 → 写用例 → 执行」的流水账。面试官最看重三件事：<b>怎么抓重点</b>（盯死新变量 + 三轴覆盖 + 存量盘点）、<b>判据有多硬</b>（写清<span class="ss-nw">前提规模</span>和数字，不写「正常、流畅」）、<b>报数带口径</b>（自己负责 14 个、整份报告 23 个，不混说）。')));
    },
  });
})();
