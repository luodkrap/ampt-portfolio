/* 박도울 포트폴리오 · AmpT — 움직임은 전부 사용자의 동작(스크롤 · 누르기 · 끌기)에 답하는 것뿐이다. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1) 맨 위 LED 선: 읽은 만큼 차고, 끝에 닿으면 초록 */
  const bar = $('.ledbar'), hd = $('[data-hd]');
  const darks = $$('[data-dark]');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    bar.style.transform = `scaleX(${p.toFixed(4)})`;
    bar.toggleAttribute('data-done', p > 0.992);
    hd.toggleAttribute('data-stuck', scrollY > 8);
    // 머리가 어두운 장 위에 있으면 글자색을 바꾼다
    const y = 28;
    hd.toggleAttribute('data-on-dark', darks.some(d => { const r = d.getBoundingClientRect(); return r.top <= y && r.bottom > y; }));
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* 2) 지금 보는 장 표시 */
  const links = $$('.hd__nav a');
  const secs = links.map(a => $(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window && secs.length) {
    const io = new IntersectionObserver(es => {
      es.forEach(e => {
        if (!e.isIntersecting) return;
        links.forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#' + e.target.id ? 'true' : 'false'));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    secs.forEach(s => io.observe(s));
  }

  /* 3) 화면에 들어온 영상만 재생 (움직임 줄이기 설정이면 조작 막대를 보여 주고 멈춰 둔다) */
  const autos = $$('video[data-auto]');
  if (reduce) autos.forEach(v => { v.controls = true; });
  else if ('IntersectionObserver' in window) {
    const vo = new IntersectionObserver(es => {
      es.forEach(e => {
        const v = e.target;
        if (e.isIntersecting) { const pr = v.play(); if (pr) pr.catch(() => {}); } else v.pause();
      });
    }, { threshold: 0.35 });
    autos.forEach(v => vo.observe(v));
  }

  /* 4) 유튜브: 누르면 그 자리에 플레이어를 넣는다 */
  $$('[data-yt]').forEach(box => {
    const btn = $('.yt__btn', box);
    btn.addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${box.dataset.yt}?autoplay=1&rel=0`;
      f.title = 'AmpT 광고 필름';
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      f.allowFullscreen = true;
      btn.replaceWith(f);
      f.focus();
    });
  });

  /* 5) 16컷 타임라인 */
  $$('[data-cuts]').forEach(box => {
    const tabs = $$('.cut', box);
    const panel = $('[data-panel]', box), clip = $('video[data-clip]', box), none = $('[data-none]', box);
    const meta = $('.cuts__meta', box);
    const id = $('[data-id]', meta), name = $('[data-name]', meta), time = $('[data-time]', meta), kind = $('[data-kind]', meta);
    const fmt = t => { t = +t; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(1).padStart(4, '0')}`; };
    let cur = tabs.find(b => b.getAttribute('aria-selected') === 'true');
    const pick = (t, focus) => {
      cur = t;
      tabs.forEach(b => { const on = b === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
      const d = t.dataset;
      panel.src = `media/film/panel_${d.id}-1280.webp`; panel.alt = `${d.id.toUpperCase()} 콘티 스케치`;
      id.textContent = d.id.toUpperCase(); name.textContent = d.name; kind.textContent = d.kind;
      time.textContent = `${fmt(d.t0)} – ${fmt(d.t1)}`;
      if (d.clip === '1') {
        if (none) none.hidden = true; clip.hidden = false;
        clip.poster = `media/film/frame_${d.id}-1280.webp`;
        clip.src = `media/film/cut_${d.id}.mp4`;
        clip.setAttribute('aria-label', `${d.id.toUpperCase()} 최종 컷`);
        if (!reduce) { const pr = clip.play(); if (pr) pr.catch(() => {}); } else clip.controls = true;
      } else { clip.pause(); clip.hidden = true; if (none) none.hidden = false; }
      if (focus) t.focus();
    };
    tabs.forEach((b, i) => {
      b.addEventListener('click', () => pick(b));
      b.addEventListener('keydown', e => {
        const k = e.key; let j = -1;
        if (k === 'ArrowRight') j = (i + 1) % tabs.length; else if (k === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
        else if (k === 'Home') j = 0; else if (k === 'End') j = tabs.length - 1;
        if (j >= 0) { e.preventDefault(); pick(tabs[j], true); }
      });
    });
    // 막대를 누른 채 옆으로 훑으면 손끝 아래 컷으로 바뀐다 (폰에서는 컷 하나가 8px까지 좁다).
    // 터치는 세로 스크롤과 헷갈리지 않게 옆으로 움직였거나 손을 뗄 때만 고른다.
    const bar = $('.cuts__bar', box);
    let scrub = null;
    const under = e => { const el = document.elementFromPoint(e.clientX, bar.getBoundingClientRect().top + 30); return el && el.closest ? el.closest('.cut') : null; };
    const go = e => { const t = under(e); if (t && t !== cur) pick(t); };
    bar.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      scrub = e.pointerId; try { bar.setPointerCapture(scrub); } catch (_) {}
      if (e.pointerType === 'mouse') go(e);
    });
    bar.addEventListener('pointermove', e => { if (e.pointerId === scrub) go(e); });
    bar.addEventListener('pointerup', e => { if (e.pointerId !== scrub) return; scrub = null; go(e); });
    bar.addEventListener('pointercancel', () => { scrub = null; });
    // 처음 고른 컷은 화면에 들어올 때만 돈다
    if (!reduce && 'IntersectionObserver' in window) {
      new IntersectionObserver(es => es.forEach(e => { if (clip.hidden) return; if (e.isIntersecting) { const pr = clip.play(); if (pr) pr.catch(() => {}); } else clip.pause(); }), { threshold: 0.3 }).observe(clip);
    } else clip.controls = true;
  });

  /* 6) 비교 슬라이더: 끌기는 포인터를 붙잡고, 키보드는 숨은 range가 받는다 */
  $$('[data-cmp]').forEach(box => {
    const top = $('[data-top]', box), bot = $('[data-bot]', box), handle = $('[data-handle]', box), range = $('.cmp__range', box);
    const set = v => {
      v = Math.min(100, Math.max(0, v));
      top.style.clipPath = `inset(0 0 0 ${v}%)`;
      bot.style.clipPath = `inset(0 ${100 - v}% 0 0)`;
      handle.style.transform = `translateX(${(box.clientWidth * v / 100).toFixed(1)}px)`;
      range.value = v;
    };
    let id = null;
    const at = e => { const r = box.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); };
    box.addEventListener('pointerdown', e => {
      if (id !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
      id = e.pointerId; box.setPointerCapture(id); box.setAttribute('data-drag', ''); at(e);
    });
    box.addEventListener('pointermove', e => { if (e.pointerId === id) at(e); });
    const end = e => { if (e.pointerId !== id) return; id = null; box.removeAttribute('data-drag'); };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    range.addEventListener('input', () => set(+range.value));
    addEventListener('resize', () => set(+range.value));
    set(+range.value);
  });

  /* 7) 상태 LED */
  $$('[data-ledsel]').forEach(box => {
    const btns = $$('[role="radio"]', box), ovs = $$('.ov', box);
    const pick = (b, focus) => {
      btns.forEach(x => { const on = x === b; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; });
      ovs.forEach(o => o.classList.toggle('is-on', o.dataset.led === b.dataset.state));
      if (focus) b.focus();
    };
    btns.forEach((b, i) => {
      b.tabIndex = b.getAttribute('aria-checked') === 'true' ? 0 : -1;
      b.addEventListener('click', () => pick(b));
      b.addEventListener('keydown', e => {
        let j = -1;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % btns.length;
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + btns.length) % btns.length;
        if (j >= 0) { e.preventDefault(); pick(btns[j], true); }
      });
    });
    pick(btns.find(b => b.getAttribute('aria-checked') === 'true') || btns[0]);
  });

  /* 8) 관리자 웹 화면 탭 */
  $$('[data-tabs]').forEach(box => {
    const tabs = $$('[role="tab"]', box), imgs = $$('.tabs__stage img', box), note = $('p[data-note]', box);  // 탭 단추에도 data-note가 있어 p로 좁힌다
    const pick = (t, focus) => {
      const i = tabs.indexOf(t);
      tabs.forEach((x, k) => { x.setAttribute('aria-selected', k === i); x.tabIndex = k === i ? 0 : -1; });
      imgs.forEach((im, k) => { if (k === i) im.loading = 'eager'; im.classList.toggle('is-on', k === i); });
      note.textContent = t.dataset.note;
      if (focus) t.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => pick(t));
      t.addEventListener('keydown', e => {
        let j = -1;
        if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
        if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
        if (j >= 0) { e.preventDefault(); pick(tabs[j], true); }
      });
    });
  });

  /* 9) 그래프: 가리킨 자리의 값 */
  $$('.chart[data-chart]').forEach(box => {
    const pts = JSON.parse(box.dataset.chart), tip = $('.chart__tip', box);
    $$('.chart__svg', box).forEach(svg => {
      const d = svg.dataset, ml = +d.ml, pw = +d.pw, mt = +d.mt, ph = +d.ph, w = +d.w, x0 = +d.x0, x1 = +d.x1;
      const g = $('.chart__hover', svg), cross = $('.cross', g), dots = $$('.dot', g);
      const X = x => ml + (x - x0) / (x1 - x0) * pw, Y = y => mt + (7 - y) / 7.5 * ph;
      const move = e => {
        const r = svg.getBoundingClientRect(), k = w / r.width, px = (e.clientX - r.left) * k;
        const xv = x0 + (px - ml) / pw * (x1 - x0);
        let p = pts[0]; for (const q of pts) if (Math.abs(q[0] - xv) < Math.abs(p[0] - xv)) p = q;
        cross.setAttribute('transform', `translate(${X(p[0])} 0)`);
        dots[0].setAttribute('cx', X(p[0])); dots[0].setAttribute('cy', Y(p[1]));
        dots[1].setAttribute('cx', X(p[0])); dots[1].setAttribute('cy', Y(p[2]));
        g.removeAttribute('hidden');
        tip.innerHTML = `민 거리 ${p[0].toFixed(2)} mm<br><i style="background:var(--c1)"></i>원래 값 ${p[1].toFixed(2)} N<br><i style="background:var(--c2)"></i>끌림 뺀 값 ${p[2].toFixed(2)} N`;
        tip.hidden = false;
        const b = box.getBoundingClientRect(), tx = r.left - b.left + X(p[0]) / k;
        tip.style.left = Math.min(b.width - tip.offsetWidth, Math.max(0, tx + 12)) + 'px';
        tip.style.top = (r.top - b.top + mt / k) + 'px';
      };
      svg.addEventListener('pointermove', move);
      svg.addEventListener('pointerdown', move);
      svg.addEventListener('pointerleave', () => { g.setAttribute('hidden', ''); tip.hidden = true; });
    });
  });
})();
