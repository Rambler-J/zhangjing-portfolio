(() => {
  const front = document.querySelector('.folio-front');
  if (!front) return;
  const plate = front.querySelector('.folio-print');
  const selector = front.querySelector('.folio-selector');
  const name = front.querySelector('.folio-scene-name');
  const choices = Array.from(selector.querySelectorAll('button'));
  let pending = 0;
  async function switchScene(choice) {
    const request = ++pending;
    if (choice.getAttribute('aria-pressed') === 'true') return;
    const next = new Image();
    next.src = choice.dataset.image;
    next.alt = choice.dataset.alt;
    next.className = 'folio-landscape';
    next.width = 2000;
    next.height = 1125;
    try { await next.decode(); } catch { return; }
    if (request !== pending) return;
    const previous = Array.from(plate.querySelectorAll('img'));
    plate.append(next);
    name.textContent = choice.dataset.scene;
    choices.forEach(button => button.setAttribute('aria-pressed', String(button === choice)));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && typeof next.animate === 'function') {
      await next.animate([{opacity:0},{opacity:1}],{duration:240,easing:'ease-out'}).finished.catch(() => {});
    }
    previous.forEach(image => image.remove());
  }
  choices.forEach((button, index) => {
    button.addEventListener('click', () => switchScene(button));
    button.addEventListener('keydown', event => {
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      event.preventDefault();
      let target = event.key === 'Home' ? 0 : choices.length - 1;
      if (event.key.startsWith('Arrow')) target = (index + (event.key === 'ArrowLeft' ? -1 : 1) + choices.length) % choices.length;
      choices[target].focus(); switchScene(choices[target]);
    });
  });
  selector.hidden = false;
})();

(() => {
  const film = document.getElementById('dark-film');
  if (!film) return;
  const video = film.querySelector('video');
  const source = video.querySelector('source');
  const button = film.querySelector('.folio-watch');
  const cover = film.querySelector('.film-cover');
  const status = film.querySelector('.film-status');
  let phase = 'idle';
  let attempt = 0;
  let timer;
  let fetchController;
  let blobURL;

  function show(phaseName, message = '') {
    phase = phaseName;
    status.textContent = message;
    status.hidden = !message;
    cover.hidden = phase === 'playing';
    button.hidden = !['idle', 'failed', 'ready', 'ended'].includes(phase);
    button.setAttribute('aria-label', phase === 'failed' ? '重试播放暗黑修仙录实录' : '播放暗黑修仙录狂战士实录');
    video.controls = phase === 'playing';
  }
  function fail() {
    clearTimeout(timer);
    fetchController?.abort();
    show('failed', '实录暂时未能载入。可以点封面重试，或在 TapTap 观看。');
  }
  function firstFrame() {
    if (phase !== 'starting' && phase !== 'starting-local') return;
    clearTimeout(timer);
    show('playing');
  }
  function watchFrame() {
    if (typeof video.requestVideoFrameCallback === 'function') video.requestVideoFrameCallback(firstFrame);
  }
  video.addEventListener('playing', watchFrame);
  video.addEventListener('timeupdate', () => {
    if (video.currentTime > 0 && video.readyState >= 2 && !video.paused) firstFrame();
  });
  video.addEventListener('ended', () => { show('ended'); });

  function startMedia(local) {
    const token = attempt;
    show(local ? 'starting-local' : 'starting', '正在打开实录…');
    clearTimeout(timer);
    timer = setTimeout(() => { if (local) fail(); else loadLight(); }, local ? 15000 : 10000);
    video.play().catch(error => {
      if (token !== attempt || phase !== (local ? 'starting-local' : 'starting')) return;
      if (error.name === 'NotAllowedError') {
        clearTimeout(timer);
        show('ready', '点封面播放实录。');
      } else if (local) fail();
      else loadLight();
    });
  }
  async function loadLight() {
    if (phase !== 'starting' && phase !== 'playing') return;
    clearTimeout(timer);
    const token = ++attempt;
    show('fetching', '正在加载小体积版本…');
    video.pause();
    const controller = new AbortController();
    fetchController = controller;
    timer = setTimeout(() => controller.abort(), 35000);
    try {
      const response = await fetch(video.dataset.lightSrc, { signal: controller.signal });
      if (!response.ok) throw Error('Unavailable recording');
      const bytes = await response.arrayBuffer();
      if (token !== attempt) return;
      if (bytes.byteLength < 12 || String.fromCharCode(...new Uint8Array(bytes, 4, 4)) !== 'ftyp') throw Error('Invalid recording');
      if (blobURL) URL.revokeObjectURL(blobURL);
      blobURL = URL.createObjectURL(new Blob([bytes], {type:'video/mp4'}));
      video.src = blobURL;
      video.load();
      watchFrame();
      startMedia(true);
    } catch {
      if (token === attempt) fail();
    }
  }
  function mediaError() {
    if (phase === 'starting-local' || (phase === 'playing' && blobURL)) fail();
    else if (phase === 'starting' || phase === 'playing') loadLight();
  }
  source.addEventListener('error', mediaError);
  video.addEventListener('error', mediaError);
  function play() {
    if (['starting', 'fetching', 'starting-local'].includes(phase)) return;
    if (phase === 'playing' && !video.paused) return;
    ++attempt;
    if (phase === 'failed') {
      video.removeAttribute('src');
      if (blobURL) URL.revokeObjectURL(blobURL);
      blobURL = null;
      video.load();
    } else if (video.ended) {
      video.currentTime = 0;
    }
    watchFrame();
    startMedia(Boolean(blobURL));
  }
  button.addEventListener('click', play);
  document.querySelectorAll('a[data-play-dark]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      play();
      if (location.hash !== '#dark-film') history.pushState(null, '', '#dark-film');
      film.scrollIntoView({block:'start'});
      video.focus({preventScroll:true});
    });
  });
  show('idle');
})();

(() => {
  const section = document.getElementById('games');
  if (!section) return;
  section.querySelectorAll('img[data-fallback-src]').forEach(img => {
    function useFallback() {
      img.removeEventListener('error', useFallback);
      const fallback = img.dataset.fallbackSrc;
      const original = img.closest('.game-print__original');
      img.src = fallback;
      if (original) original.href = fallback;
    }
    img.addEventListener('error', useFallback, {once: true});
    if (img.complete && !img.naturalWidth) useFallback();
  });
  const menu = section.querySelector('.game-archive__menu');
  if (!menu) return;
  const tabs = Array.from(menu.querySelectorAll('.game-choice'));
  const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
  if (!tabs.length || panels.some(panel => !panel)) return;

  let active = 0;
  const indexFromHash = () => tabs.findIndex(tab => tab.hash === location.hash);
  const setTabStop = index => tabs.forEach((tab, i) => { tab.tabIndex = i === index ? 0 : -1; });

  function select(index) {
    active = index;
    setTabStop(index);
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.setAttribute('aria-selected', String(selected));
      if (!selected) {
        panels[i].querySelectorAll('video').forEach(video => {
          if (!video.paused) video.pause();
        });
      }
      panels[i].hidden = !selected;
    });
  }

  function activate(index) {
    if (location.hash !== tabs[index].hash) {
      history.pushState(history.state, '', tabs[index].hash);
    }
    select(index);
  }

  function syncFromURL(align) {
    const index = indexFromHash();
    if (index < 0) {
      select(0);
      return;
    }
    select(index);
    if (align) requestAnimationFrame(() => {
      if (indexFromHash() === index) panels[index].scrollIntoView({block:'start', behavior:'instant'});
    });
  }

  section.dataset.tabs = '';
  menu.setAttribute('role', 'tablist');
  tabs.forEach((tab, i) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panels[i].id);
    panels[i].setAttribute('role', 'tabpanel');
    panels[i].setAttribute('aria-labelledby', tab.id);
    tab.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      activate(i);
    });
    tab.addEventListener('keydown', event => {
      let next = i;
      switch (event.key) {
        case 'ArrowRight': next = (i + 1) % tabs.length; break;
        case 'ArrowLeft': next = (i + tabs.length - 1) % tabs.length; break;
        case 'Home': next = 0; break;
        case 'End': next = tabs.length - 1; break;
        case ' ':
        case 'Enter': event.preventDefault(); activate(i); return;
        default: return;
      }
      event.preventDefault();
      setTabStop(next);
      tabs[next].focus({preventScroll:true});
    });
  });

  menu.addEventListener('focusout', event => {
    if (!menu.contains(event.relatedTarget)) setTabStop(active);
  });
  window.addEventListener('hashchange', () => syncFromURL(true));
  window.addEventListener('pageshow', event => {
    if (event.persisted) syncFromURL(indexFromHash() >= 0);
  });
  syncFromURL(indexFromHash() >= 0);
})();

(() => {
  function start() {
    const gallery = document.querySelector('.artbook#art');
    if (!gallery || gallery.dataset.artInitialized) return;
    gallery.dataset.artInitialized = 'true';
    const viewer = document.querySelector('dialog#ab-viewer');
    const filters = gallery.querySelector('[data-art-filters]');
    const groups = [...gallery.querySelectorAll('[data-art-group]')];
    const works = [...gallery.querySelectorAll('[data-art-item]')];
    const feedback = gallery.querySelector('[data-art-status]');
    const position = viewer && viewer.querySelector('[data-art-index]');
    const choices = [...filters.querySelectorAll('[data-art-filter]')];
    let visible = works;

    filters.hidden = false;
    filters.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-art-filter]');
      if (!button) return;
      const filter = button.dataset.artFilter;
      choices.forEach((choice) => choice.setAttribute('aria-pressed', String(choice === button)));
      groups.forEach((group) => {
        group.hidden = filter !== 'all' && group.dataset.artGroup !== filter;
      });
      visible = works.filter((work) => filter === 'all' || work.dataset.artItem === filter);
      feedback.textContent = '已显示' + button.dataset.artName + '作品，共 ' + visible.length + ' 张。';
    });

    if (!viewer || typeof viewer.showModal !== 'function') return;
    const image = viewer.querySelector('[data-art-current]');
    const title = viewer.querySelector('#ab-view-title');
    const info = viewer.querySelector('[data-art-description]');
    const parentLabel = viewer.querySelector('[data-art-section]');
    const original = viewer.querySelector('[data-art-original]');
    const stage = viewer.querySelector('.ab-stage');
    let opener = null;
    let index = 0;
    let gesture = null;
    function display() {
      const work = visible[index];
      const link = work.querySelector('.ab-image-link');
      const thumb = link.querySelector('img');
      image.src = link.href;
      image.alt = thumb.alt;
      original.href = link.href;
      position.textContent = (index + 1) + ' / ' + visible.length;
      title.textContent = work.querySelector('h4').textContent;
      const description = work.querySelector('figcaption p')?.textContent.trim() || '';
      info.textContent = description;
      info.hidden = !description;
      parentLabel.textContent = work.closest('[data-art-group]').querySelector('h3').textContent;
    }
    function move(amount) {
      index = (index + amount + visible.length) % visible.length;
      display();
    }
    gallery.addEventListener('click', (event) => {
      const link = event.target.closest('a.ab-image-link');
      if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
          event.metaKey || event.altKey || event.shiftKey) return;
      const target = visible.indexOf(link.closest('[data-art-item]'));
      if (target < 0) return;
      event.preventDefault();
      index = target;
      opener = link;
      display();
      viewer.showModal();
      document.documentElement.classList.add('ab-modal-active');
    });
    viewer.querySelector('[data-art-close]').addEventListener('click', () => viewer.close());
    viewer.querySelector('[data-art-prev]').addEventListener('click', () => move(-1));
    viewer.querySelector('[data-art-next]').addEventListener('click', () => move(1));
    viewer.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        move(event.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    viewer.addEventListener('close', () => {
      document.documentElement.classList.remove('ab-modal-active');
      gesture = null;
      if (opener && opener.isConnected) opener.focus({preventScroll:true});
      opener = null;
    });
    stage.addEventListener('touchstart', (event) => {
      gesture = event.touches.length === 1
        ? {x:event.touches[0].clientX, y:event.touches[0].clientY}
        : null;
    }, {passive:true});
    stage.addEventListener('touchcancel', () => { gesture = null; }, {passive:true});
    stage.addEventListener('touchend', (event) => {
      if (!gesture || event.touches.length) return;
      const dx = event.changedTouches[0].clientX - gesture.x;
      const dy = event.changedTouches[0].clientY - gesture.y;
      gesture = null;
      if (window.visualViewport && window.visualViewport.scale > 1.05) return;
      if (Math.abs(dx) >= 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) move(dx < 0 ? 1 : -1);
    }, {passive:true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
