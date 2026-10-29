/* PROTOTYPE — Three loading designs on /?variant=A|B|C. Disposable UI exploration. */
(() => {
  const url = new URL(location.href);
  if (!['A', 'B', 'C'].includes(url.searchParams.get('variant'))) return;
  const designs = {
    A: { name: '草帽', detail: '草帽轻呼吸', hold: 2000 },
    B: { name: '小船', detail: '小船轻摇', hold: 2000 },
    C: { name: '字标', detail: '字标动效 · 路飞可互动', hold: 3200 }
  };
  let variant = url.searchParams.get('variant');
  let mode = url.searchParams.get('mode') === 'dark' ? 'dark' : 'light';
  let auto = false;
  let timer;
  let autoExitAt = 0;
  let luffyTimer;
  let luffyAnimation;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const host = document.createElement('div');
  host.id = 'lp-host';
  const controls = document.createElement('aside');
  controls.id = 'lp-controls';
  controls.setAttribute('aria-label', 'Loading 设计原型切换器');
  controls.innerHTML = `<div class="lp-tools"><span class="lp-lab">DESIGN LAB <b>原型</b></span>
    <button type="button" data-action="previous" aria-label="上一个方案">←</button>
    <select aria-label="选择设计方案"><option value="A">A — 草帽</option><option value="B">B — 小船</option><option value="C">C — 字标</option></select>
    <button type="button" data-action="next" aria-label="下一个方案">→</button><i></i>
    <button type="button" data-action="mode">夜间</button>
    <button type="button" data-action="replay">重播</button>
    <button type="button" data-action="play" class="lp-play">播放过渡</button>
    </div><p id="lp-state" aria-live="polite"></p>`;
  document.body.append(host, controls);
  const enter = '<button type="button" class="lp-enter">跳过</button>';
  const hat = `<svg viewBox="0 0 160 100" fill="none" aria-hidden="true"><ellipse cx="80" cy="70" rx="65" ry="17" fill="var(--hat)" stroke="var(--hat-line)" stroke-width="2"/><path d="M40 64c1-30 13-45 40-45s39 15 40 45c-24 11-56 11-80 0Z" fill="var(--hat)" stroke="var(--hat-line)" stroke-width="2"/><path d="M42 52c23 9 53 9 76 0l2 12c-24 11-56 11-80 0Z" fill="var(--accent)"/><path d="M24 72c29 13 83 13 112 0" stroke="var(--hat-line)" stroke-width="1.5" opacity=".4"/></svg>`;

  function VariantA() {
    return `<section class="lp-scene lp-a" aria-label="A 草帽"><div class="lp-center"><div class="lp-hat">${hat}</div><p class="lp-status" role="status">正在启航<span class="lp-ellipsis" aria-hidden="true">…</span></p></div>${enter}</section>`;
  }
  function VariantB() {
    return `<section class="lp-scene lp-b" aria-label="B 小船"><div class="lp-center"><svg class="lp-boat" viewBox="0 0 180 100" fill="none" aria-hidden="true"><g class="lp-boat-hull"><path d="M90 15v49" stroke="var(--ink)" stroke-width="1.5"/><path d="M85 21 61 55h24ZM96 28l22 27H96Z" fill="var(--sail)" stroke="var(--ink)" stroke-width="1.5" stroke-linejoin="round"/><path d="m58 65 8 10h47l10-10Z" fill="var(--accent)"/><path d="M91 15h13l-13 8" fill="var(--accent)"/></g><path class="lp-sea" d="M22 83q11-5 22 0t22 0 22 0 22 0 22 0 22 0" stroke="var(--muted)" stroke-width="1.4" stroke-linecap="round"/></svg><p class="lp-status" role="status">正在扬帆</p></div>${enter}</section>`;
  }
  function VariantC() {
    const sprite = '/__loading-prototype__/assets/luffy-poses.png';
    return `<section class="lp-scene lp-c" aria-label="C 字标"><div class="lp-center"><div class="lp-brand-cluster"><span class="lp-wordmark" aria-label="Hey One Piece"><span class="lp-wordmark-letters" aria-hidden="true"><span class="lp-word">Hey</span> <span class="lp-word">One</span> <span class="lp-word">Piece</span></span><span class="lp-wordmark-shine" aria-hidden="true">Hey One Piece</span></span><button type="button" class="lp-luffy" aria-label="和路飞打个招呼"><span class="lp-luffy-art" aria-hidden="true"><img class="lp-luffy-pose lp-luffy-idle" src="${sprite}" alt="" draggable="false"><img class="lp-luffy-pose lp-luffy-look" src="${sprite}" alt="" draggable="false"><img class="lp-luffy-pose lp-luffy-wave" src="${sprite}" alt="" draggable="false"></span><span class="lp-luffy-hint" aria-hidden="true">点点路飞</span><span class="lp-luffy-response" role="status" aria-live="polite"></span></button></div><span class="lp-wordmark-line" aria-hidden="true"><i></i></span><p class="lp-status" role="status">正在加载<span class="lp-ellipsis" aria-hidden="true">…</span></p></div>${enter}</section>`;
  }

  function resetLuffy() {
    clearTimeout(luffyTimer);
    if (luffyAnimation) luffyAnimation.cancel();
    luffyAnimation = null;
  }
  function bindLuffy() {
    const character = host.querySelector('.lp-luffy');
    if (!character) return;
    const portrait = character.querySelector('img');
    const hideMissingCharacter = () => { character.hidden = true; };
    portrait.addEventListener('error', hideMissingCharacter);
    if (portrait.complete && !portrait.naturalWidth) hideMissingCharacter();
    character.addEventListener('click', () => {
      if (host.querySelector('.lp-scene').classList.contains('lp-exit')) return;
      resetLuffy();
      character.classList.add('is-waving');
      character.querySelector('.lp-luffy-response').textContent = '一起出发！';
      updateState('路飞正在和你打招呼');
      if (!reduced.matches) {
        luffyAnimation = character.querySelector('.lp-luffy-art').animate([
          { transform: 'translateY(0) rotate(0deg)' },
          { transform: 'translateY(-3px) rotate(-4deg)', offset: .22 },
          { transform: 'translateY(-2px) rotate(3deg)', offset: .43 },
          { transform: 'translateY(-2px) rotate(-2deg)', offset: .65 },
          { transform: 'translateY(0) rotate(0deg)' }
        ], { duration: 1100, easing: 'ease-in-out' });
      }
      luffyTimer = setTimeout(() => {
        character.classList.remove('is-waving');
        character.querySelector('.lp-luffy-response').textContent = '';
        updateState(auto ? '过渡播放中' : '停留预览');
      }, 1600);
      // A greeting can finish before an automatic preview exit; skip stays immediate.
      if (auto) {
        clearTimeout(timer);
        autoExitAt = Math.max(autoExitAt, performance.now() + (reduced.matches ? 1800 : 2000));
        timer = setTimeout(dismiss, autoExitAt - performance.now());
      }
    });
  }

  function updateState(stage) {
    const design = designs[variant];
    controls.querySelector('#lp-state').textContent = `${design.detail} · ${mode === 'dark' ? '夜间' : '白天'} · ${reduced.matches ? '减少动态效果' : `${design.hold / 1000}s 展示 + 0.35s 淡出`} · ${stage}`;
  }
  function updateURL() {
    const next = new URL(location.href);
    next.searchParams.set('variant', variant);
    next.searchParams.set('mode', mode);
    history.replaceState(null, '', next);
  }
  function dismiss() {
    clearTimeout(timer);
    resetLuffy();
    const scene = host.querySelector('.lp-scene');
    if (!scene || scene.classList.contains('lp-exit')) return;
    document.documentElement.dataset.theme = mode === 'dark' ? 'dark' : '';
    document.body.classList.add('loaded');
    document.querySelector('#container').inert = false;
    scene.classList.add('lp-exit');
    updateState('已进入首页 · 可重播');
    timer = setTimeout(() => {
      host.hidden = true;
      document.documentElement.classList.remove('lp-presenting');
      controls.querySelector('[data-action="replay"]').focus({ preventScroll: true });
    }, reduced.matches ? 0 : 350);
  }
  function render() {
    clearTimeout(timer);
    resetLuffy();
    host.hidden = false;
    host.dataset.mode = mode;
    host.innerHTML = ({ A: VariantA, B: VariantB, C: VariantC })[variant]();
    document.documentElement.classList.add('lp-presenting');
    document.querySelector('#container').inert = true;
    controls.querySelector('select').value = variant;
    controls.querySelector('[data-action="mode"]').textContent = mode === 'dark' ? '切到白天' : '切到夜间';
    controls.querySelector('[data-action="play"]').textContent = auto ? '定格欣赏' : '播放过渡';
    host.querySelector('.lp-enter').addEventListener('click', dismiss);
    bindLuffy();
    updateURL();
    updateState(auto ? '过渡播放中' : '停留预览');
    host.querySelector('.lp-scene').classList.add('lp-start');
    if (auto) {
      const duration = reduced.matches ? 500 : designs[variant].hold;
      autoExitAt = performance.now() + duration;
      timer = setTimeout(dismiss, duration);
    }
  }
  function move(direction) {
    variant = ['A', 'B', 'C'][(['A', 'B', 'C'].indexOf(variant) + direction + 3) % 3];
    render();
  }
  controls.addEventListener('click', event => {
    const action = event.target.closest('button')?.dataset.action;
    if (action === 'previous') move(-1);
    if (action === 'next') move(1);
    if (action === 'mode') { mode = mode === 'dark' ? 'light' : 'dark'; render(); }
    if (action === 'replay') render();
    if (action === 'play') { auto = !auto; render(); }
  });
  controls.querySelector('select').addEventListener('change', event => { variant = event.target.value; render(); });
  document.addEventListener('keydown', event => {
    if (event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  reduced.addEventListener('change', render);
  render();
})();
