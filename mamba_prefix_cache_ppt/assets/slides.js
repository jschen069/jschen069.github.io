(function () {
  const deck = document.getElementById('deck');
  const slides = Array.from(document.querySelectorAll('.slide'));
  const total = slides.length;
  const progressFill = document.getElementById('progressFill');
  const indicator = document.getElementById('pageIndicator');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const modeBtn = document.getElementById('modeBtn');
  const themeBtn = document.getElementById('themeBtn');
  const fsBtn = document.getElementById('fsBtn');
  const outlineBtn = document.getElementById('outlineBtn');
  const drawer = document.getElementById('outlineDrawer');
  const drawerBackdrop = document.getElementById('drawerBackdrop');
  const drawerList = document.getElementById('drawerList');
  const drawerClose = document.getElementById('drawerClose');
  const dotNav = document.getElementById('dotNav');

  let currentIdx = 0;
  let isHorizontal = false;
  let isLight = false;

  // Build right-side dots and outline drawer
  slides.forEach((slide, idx) => {
    const title = slide.getAttribute('data-title') || `Slide ${idx + 1}`;
    const num = String(idx + 1).padStart(2, '0');

    const dot = document.createElement('button');
    dot.className = 'dot-btn' + (idx === 0 ? ' active' : '');
    dot.setAttribute('data-label', `${num} · ${title}`);
    dot.setAttribute('aria-label', `跳转到第 ${idx + 1} 页`);
    dot.addEventListener('click', () => goTo(idx));
    dotNav.appendChild(dot);

    const item = document.createElement('button');
    item.className = 'drawer-item' + (idx === 0 ? ' active' : '');
    item.innerHTML = `<span class="drawer-num">${num}</span><span>${title}</span>`;
    item.addEventListener('click', () => {
      closeDrawer();
      goTo(idx);
    });
    drawerList.appendChild(item);
  });

  const dotBtns = Array.from(dotNav.querySelectorAll('.dot-btn'));
  const drawerItems = Array.from(drawerList.querySelectorAll('.drawer-item'));

  function updateUI(idx) {
    currentIdx = Math.max(0, Math.min(total - 1, idx));
    const pct = ((currentIdx + 1) / total) * 100;
    progressFill.style.width = `${pct}%`;
    indicator.textContent = `${String(currentIdx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    prevBtn.disabled = currentIdx === 0;
    nextBtn.disabled = currentIdx === total - 1;
    dotBtns.forEach((b, i) => b.classList.toggle('active', i === currentIdx));
    drawerItems.forEach((b, i) => b.classList.toggle('active', i === currentIdx));
  }

  function goTo(idx) {
    const targetIdx = Math.max(0, Math.min(total - 1, idx));
    const target = slides[targetIdx];
    if (!target) return;
    updateUI(targetIdx);
    target.scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'start' });
  }

  // Sync active slide on scroll
  const io = new IntersectionObserver(
    (entries) => {
      let best = null;
      for (const entry of entries) {
        if (entry.isIntersecting && (!best || entry.intersectionRatio > best.intersectionRatio)) {
          best = entry;
        }
      }
      if (best) {
        const idx = slides.indexOf(best.target);
        if (idx !== -1 && idx !== currentIdx) updateUI(idx);
      }
    },
    { root: deck, threshold: [0.55] }
  );
  slides.forEach((s) => io.observe(s));

  function openDrawer() {
    drawer.classList.add('open');
    drawerBackdrop.classList.add('open');
  }
  function closeDrawer() {
    drawer.classList.remove('open');
    drawerBackdrop.classList.remove('open');
  }

  function toggleMode() {
    isHorizontal = !isHorizontal;
    document.body.classList.toggle('mode-horizontal', isHorizontal);
    modeBtn.textContent = isHorizontal ? '⇄ 横向翻页' : '⇅ 纵向滚动';
    // Re-align to current slide after layout switch
    requestAnimationFrame(() => slides[currentIdx].scrollIntoView({ behavior: 'auto', block: 'start', inline: 'start' }));
  }

  function toggleTheme() {
    isLight = !isLight;
    document.documentElement.setAttribute('data-theme', isLight ? 'light' : 'dark');
    themeBtn.textContent = isLight ? '🌙 深色演讲' : '☀️ 浅色投影';
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  prevBtn.addEventListener('click', () => goTo(currentIdx - 1));
  nextBtn.addEventListener('click', () => goTo(currentIdx + 1));
  modeBtn.addEventListener('click', toggleMode);
  themeBtn.addEventListener('click', toggleTheme);
  fsBtn.addEventListener('click', toggleFullscreen);
  outlineBtn.addEventListener('click', openDrawer);
  drawerClose.addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);

  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'Escape') {
      closeDrawer();
      return;
    }
    if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key)) {
      e.preventDefault();
      goTo(currentIdx + 1);
    } else if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      goTo(currentIdx - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      goTo(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      goTo(total - 1);
    } else if (e.key.toLowerCase() === 'm') {
      toggleMode();
    } else if (e.key.toLowerCase() === 't') {
      toggleTheme();
    } else if (e.key.toLowerCase() === 'f') {
      toggleFullscreen();
    }
  });

  // =========================================================
  // Interactive Widget 1 (Slide 4): 4K -> 128K Scaling Slider
  // =========================================================
  const ctxSlider = document.getElementById('ctxSlider');
  if (ctxSlider) {
    const ctxVal = document.getElementById('ctxVal');
    const attnFlopsBar = document.getElementById('attnFlopsBar');
    const attnFlopsTxt = document.getElementById('attnFlopsTxt');
    const hybridFlopsBar = document.getElementById('hybridFlopsBar');
    const hybridFlopsTxt = document.getElementById('hybridFlopsTxt');
    const attnKvBar = document.getElementById('attnKvBar');
    const attnKvTxt = document.getElementById('attnKvTxt');
    const hybridKvBar = document.getElementById('hybridKvBar');
    const hybridKvTxt = document.getElementById('hybridKvTxt');

    const MAX_K = 128;
    const BASE_K = 4;

    function updateScaling() {
      const k = Number(ctxSlider.value);
      ctxVal.textContent = `${k}K tokens`;

      // Relative to 4K baseline:
      // Pure 32L Full-Attention attention-score FLOPs ~ (k/4)^2
      const ratio = k / BASE_K;
      const pureFlops = ratio * ratio;
      // Hybrid 3:1: 24L Mamba O(N) + 8L Full-Attention O(N^2)
      const hybridFlops = 0.75 * ratio + 0.25 * pureFlops;
      const maxPureFlops = (MAX_K / BASE_K) * (MAX_K / BASE_K); // 1024x

      // Memory (normalized to Qwen3.5-9B scale: 4KB/tok/layer KV, 2.05MB/layer Mamba state)
      // Pure 32L Transformer KV = k * 1024 * 32 * 4KB = k * 128 MB
      const pureKvMB = k * 128;
      // Hybrid 8L Attn KV + 24L Mamba 1x state = k * 32 MB + 49.1 MB
      const hybridKvMB = k * 32 + 49.1;
      const maxKvMB = MAX_K * 128;

      attnFlopsBar.style.width = `${Math.max(2, (pureFlops / maxPureFlops) * 100)}%`;
      hybridFlopsBar.style.width = `${Math.max(2, (hybridFlops / maxPureFlops) * 100)}%`;
      attnFlopsTxt.textContent = `${pureFlops.toFixed(pureFlops >= 100 ? 0 : 1)}× (基准4K)`;
      hybridFlopsTxt.textContent = `${hybridFlops.toFixed(hybridFlops >= 100 ? 0 : 1)}× (省 ${(100 - (hybridFlops / pureFlops) * 100).toFixed(0)}%)`;

      attnKvBar.style.width = `${Math.max(2, (pureKvMB / maxKvMB) * 100)}%`;
      hybridKvBar.style.width = `${Math.max(2, (hybridKvMB / maxKvMB) * 100)}%`;
      attnKvTxt.textContent = pureKvMB >= 1024 ? `${(pureKvMB / 1024).toFixed(2)} GB` : `${pureKvMB.toFixed(0)} MB`;
      hybridKvTxt.textContent = hybridKvMB >= 1024 ? `${(hybridKvMB / 1024).toFixed(2)} GB` : `${hybridKvMB.toFixed(0)} MB`;
    }

    ctxSlider.addEventListener('input', updateScaling);
    updateScaling();
  }

  // =========================================================
  // Interactive Widget 2 (Slide 7): 100 Requests Fork Simulator
  // =========================================================
  const forkNoBtn = document.getElementById('forkNoBtn');
  const forkYesBtn = document.getElementById('forkYesBtn');
  if (forkNoBtn && forkYesBtn) {
    const simHitBar = document.getElementById('simHitBar');
    const simHitTxt = document.getElementById('simHitTxt');
    const simComputeBar = document.getElementById('simComputeBar');
    const simComputeTxt = document.getElementById('simComputeTxt');
    const simMemTxt = document.getElementById('simMemTxt');
    const simExplain = document.getElementById('simExplain');

    function setForkMode(withFork) {
      forkNoBtn.classList.toggle('active', !withFork);
      forkYesBtn.classList.toggle('active', withFork);

      if (!withFork) {
        simHitBar.className = 'bar-fill red';
        simHitBar.style.width = '2%';
        simHitTxt.textContent = '0 / 100 (0%)';
        simComputeBar.className = 'bar-fill red';
        simComputeBar.style.width = '100%';
        simComputeTxt.textContent = '192,000 tokens';
        simMemTxt.textContent = '100 份一次性末尾快照（~4.9 GB，无人复用）';
        simExplain.innerHTML = '<strong>无分叉点补写：</strong>每条请求只在末尾 2560 存快照（已混入各自问题），第 2~100 条全部 Miss，同一段 1920-token System Prompt 被重复算了 <strong>100 遍</strong>。';
      } else {
        simHitBar.className = 'bar-fill green';
        simHitBar.style.width = '98%';
        simHitTxt.textContent = '98 / 100 (98%)';
        simComputeBar.className = 'bar-fill green';
        simComputeBar.style.width = '2%';
        simComputeTxt.textContent = '3,840 tokens (省 98%)';
        simMemTxt.textContent = '仅额外 1 份纯净 S_1920（~49.1 MB）';
        simExplain.innerHTML = '<strong>动态分叉点补写：</strong>第 1 条冷启动；第 2 条由 Full-Attention 雷达发现 1920 分叉并补存 <code>S_1920</code>；第 3~100 条<strong>全部命中跳过前 1920 token</strong>（若配合 <code>p+2</code> warmup，则 100/100 命中）。';
      }
    }

    forkNoBtn.addEventListener('click', () => setForkMode(false));
    forkYesBtn.addEventListener('click', () => setForkMode(true));
    setForkMode(true);
  }

  // =========================================================
  // Interactive Widget 3 (Slide 10): 6-Step Map->Queue->GPU
  // =========================================================
  const stepperBtns = Array.from(document.querySelectorAll('[data-bstep]'));
  if (stepperBtns.length > 0) {
    const mapTxt = document.getElementById('bstepMap');
    const queueTxt = document.getElementById('bstepQueue');
    const gpuTxt = document.getElementById('bstepGpu');
    const summaryTxt = document.getElementById('bstepSummary');

    const STEPS = [
      {
        map: '(1,H3)→#10\n(1,H2)→#11 (0x7f8a1234)\n(1,H3\')→#12',
        queue: 'HEAD→[#13空]⇄[#10]⇄[#11]⇄[#12]←TAIL\n(请求3刚到达，尚未查表)',
        gpu: 'ssm[11]=S_1920 (只读)\nssm[13]=空闲槽位',
        summary: '第 1 步（CPU 算指纹 + 定界）：请求 3 切块算出 [H0,H1,H2,H3\'\',H4\'\']，Attn 正序查出 L_attn = 1920 (下标 2, H2)。',
      },
      {
        map: 'hash_map.get((1, H2))\n=> 命中 0x7f8a1234 (Block #11)\n立即 break 停查 H1/H0',
        queue: 'HEAD→[#13空]⇄[#10]⇄[#11]⇄[#12]←TAIL\n(#11 ref_cnt 仍为 0)',
        gpu: 'GPU 尚未收到指令\n(纯 CPU 几十字节操作)',
        summary: '第 2 步（查 Map O(1)）：顺着 (1, H2) 一步拿到 Block #11 对象地址 0x7f8a1234，读出门牌号 block_id = 11。',
      },
      {
        map: 'hash_map 保持不变\n(并发请求4/5仍可继续命中#11)',
        queue: '摘离 #11: #10⇄#12 (ref=1 锁定)\n弹出 #13 作为新工作页 (ref=1)',
        gpu: '待下发下标 (src=11, dst=13)',
        summary: '第 3 步（动链表 O(1)）：直接改 #11.prev/next 摘离链表防淘汰，再从 HEAD 弹出空页 #13 避免污染只读快照。',
      },
      {
        map: 'req_to_blocks[req3]\n持有 [#11, #13] 引用',
        queue: 'HEAD→[#10(H3)]⇄[#12(H3\')]←TAIL\n(#11 与 #13 均不在链表中)',
        gpu: '收到极小指令:\n"跳过1920, copy 11→13"',
        summary: '第 4 步（CPU→GPU 控制桥）：CPU 调度器只下发整数下标 (11 → 13)，绝不在 CPU/GPU 之间搬运 49 MB 张量。',
      },
      {
        map: '等待请求 3 Prefill 完成',
        queue: 'HEAD→[#10(H3)]⇄[#12(H3\')]←TAIL\n(运行期间绝对安全)',
        gpu: 'ssm[13] ←HBM拷贝─ ssm[11]\n从第 1921 token 起算更新 [13]',
        summary: '第 5 步（访 GPU 显存）：算子直接按下标 ssm_state_cache[11] 在 HBM 内高速拷到 [13]，#11 原封不动保留。',
      },
      {
        map: '新增 (1,H3\'\')→#13\n保留 (1,H2)→#11',
        queue: 'HEAD→[#10]⇄[#12]⇄[#11]⇄[#13]←TAIL\n(#11 跃迁到 TAIL 最热端!)',
        gpu: 'ssm[11]=S_1920\nssm[13]=S_2560\'\'',
        summary: '第 6 步（释放刷新热值）：ref_cnt 归 0 后将 #11 和 #13 插回 TAIL，#10 被挤到队头成为下次淘汰目标。',
      },
    ];

    function setStep(i) {
      stepperBtns.forEach((b, idx) => b.classList.toggle('active', idx === i));
      const st = STEPS[i];
      mapTxt.textContent = st.map;
      queueTxt.textContent = st.queue;
      gpuTxt.textContent = st.gpu;
      summaryTxt.textContent = st.summary;
    }

    stepperBtns.forEach((btn) => {
      btn.addEventListener('click', () => setStep(Number(btn.getAttribute('data-bstep'))));
    });
    setStep(0);
  }

  updateUI(0);
})();
