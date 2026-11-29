// Preserve bookmarks made before the art resume became the home page.
(() => {
  if (!['/', '/index.html'].includes(location.pathname)) return;
  const gameAnchors = {
    dark: 'dark', ghost: 'ghost', backpack: 'backpack',
    'dark-film': 'dark-film', 'ghost-film': 'ghost',
    'pick-dark': 'dark', 'pick-ghost': 'ghost', 'pick-backpack': 'backpack',
    'case-dark-heading': 'dark', 'case-ghost-heading': 'ghost', 'case-backpack-heading': 'backpack',
    'folio-game': 'dark-film', 'games-title': 'games'
  };
  const oldDetails = new Set(['ab-north','ab-fantasy','ab-sanctuaries','ab-daycity','ab-nightcity','ab-models',
    'career-independent','career-happy-elements','career-xd','career-cloud-toad','career-youmi']);
  function followLegacyAnchor() {
    const fragment = location.hash.slice(1);
    const panel = Object.hasOwn(gameAnchors, fragment) ? gameAnchors[fragment] : null;
    if (panel || oldDetails.has(fragment)) location.replace('/games/#' + (panel || fragment));
  }
  followLegacyAnchor();
  window.addEventListener('hashchange', followLegacyAnchor);
})();

(() => {
  const picks = document.querySelector('.scene-picks');
  if (!picks) return;
  const photo = document.getElementById('scene-large');
  const frame = document.querySelector('.photo-full');
  const original = document.getElementById('scene-original');
  const title = document.getElementById('scene-title');
  let latest = 0;
  picks.addEventListener('click', async event => {
    const link = event.target.closest('a[data-scene]');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const request = ++latest;
    if (link.getAttribute('aria-current') === 'true') return;
    const preview = new Image();
    preview.sizes = photo.sizes;
    preview.srcset = link.dataset.small + ' 740w, ' + link.href + ' 1700w';
    preview.src = link.href;
    try {
      await preview.decode();
    } catch {
      if (request === latest) location.assign(link.href);
      return;
    }
    if (request !== latest) return;
    const label = link.dataset.title;
    photo.alt = link.dataset.alt;
    photo.srcset = preview.srcset;
    photo.src = link.href;
    frame.href = original.href = link.href;
    frame.setAttribute('aria-label', '打开' + label + '原图');
    title.textContent = label;
    for (const pick of picks.querySelectorAll('a[data-scene]')) {
      if (pick === link) pick.setAttribute('aria-current', 'true');
      else pick.removeAttribute('aria-current');
    }
  });
})();

(() => {
  function initializeGallery() {
    const gallery = document.getElementById('works');
    if (!gallery || gallery.hasAttribute('data-gallery-ready')) return;

    const items = [...gallery.querySelectorAll('.work-item[data-group]')];
    const filters = [...gallery.querySelectorAll('button[data-filter]')];
    const results = gallery.querySelector('[data-results]');
    const dialog = document.getElementById('art-dialog');
    let visibleLinks = [];

    function filterWorks(group) {
      visibleLinks = [];
      for (const item of items) {
        item.hidden = group !== 'all' && item.dataset.group !== group;
        const link = item.querySelector('a[data-art][href]');
        if (!item.hidden && link) visibleLinks.push(link);
      }
      for (const filter of filters) {
        filter.setAttribute('aria-pressed', String(filter.dataset.filter === group));
      }
      if (results) results.textContent = visibleLinks.length + ' 幅作品';
      if (dialog?.open) dialog.close();
    }

    for (const filter of filters) {
      filter.hidden = false;
      filter.addEventListener('click', () => filterWorks(filter.dataset.filter));
    }
    const filterBar = gallery.querySelector('[data-filters]');
    if (filterBar) filterBar.hidden = false;
    filterWorks('all');
    gallery.setAttribute('data-gallery-ready', '');

    if (!dialog || typeof dialog.showModal !== 'function') return;
    const image = dialog.querySelector('img[data-full]');
    const title = dialog.querySelector('[data-art-title]');
    const count = dialog.querySelector('[data-count]');
    const close = dialog.querySelector('[data-close]');
    const previous = dialog.querySelector('[data-prev]');
    const next = dialog.querySelector('[data-next]');
    const original = dialog.querySelector('a[data-original]');
    if (!image || !title || !count || !close || !previous || !next || !original) return;

    let notice = dialog.querySelector('[data-image-error]');
    if (!notice) {
      notice = document.createElement('p');
      notice.setAttribute('data-image-error', '');
      notice.setAttribute('role', 'status');
      image.insertAdjacentElement('afterend', notice);
    }
    notice.hidden = true;

    let opener = null;
    let currentIndex = 0;
    let scrollLock = null;
    let pointerStartedOnContent = false;

    function display(index) {
      currentIndex = index;
      const link = visibleLinks[index];
      const preview = link.querySelector('img');
      const name = link.dataset.title || link.closest('.work-item')?.dataset.title || preview?.alt || '';
      title.textContent = name;
      count.textContent = (index + 1) + ' / ' + visibleLinks.length;
      original.href = link.href;
      previous.disabled = next.disabled = visibleLinks.length < 2;
      notice.hidden = true;
      notice.textContent = '';
      image.hidden = false;
      image.alt = preview?.alt || name;
      image.src = link.href;
    }

    function move(step) {
      if (visibleLinks.length > 1) display((currentIndex + step + visibleLinks.length) % visibleLinks.length);
    }

    gallery.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
          event.shiftKey || event.altKey) return;
      const link = event.target.closest('a[data-art][href]');
      const index = visibleLinks.indexOf(link);
      if (index < 0) return;

      dialog.showModal();
      event.preventDefault();
      opener = link;
      if (scrollLock === null) {
        const rootStyle = document.documentElement.style;
        scrollLock = [rootStyle.getPropertyValue('overflow'), rootStyle.getPropertyPriority('overflow')];
        rootStyle.setProperty('overflow', 'hidden');
      }
      display(index);
      close.focus({preventScroll: true});
    });

    image.addEventListener('error', () => {
      const link = visibleLinks[currentIndex];
      if (!dialog.open || !link) return;
      const preview = link.querySelector('img');
      const previewUrl = preview?.currentSrc || preview?.src;
      notice.hidden = false;
      if (image.src === link.href && previewUrl && previewUrl !== link.href) {
        notice.textContent = '大图暂未加载，当前显示预览图。';
        image.src = previewUrl;
      } else {
        notice.textContent = '图片暂未加载，可以打开原图重试。';
        image.hidden = true;
      }
    });

    close.addEventListener('click', () => dialog.close());
    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    dialog.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        move(event.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    dialog.addEventListener('pointerdown', event => {
      pointerStartedOnContent = event.target !== dialog;
    });
    dialog.addEventListener('click', event => {
      if (event.target === dialog && !pointerStartedOnContent) dialog.close();
      pointerStartedOnContent = false;
    });
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      image.removeAttribute('src');
      image.alt = '';
      image.hidden = false;
      original.removeAttribute('href');
      notice.hidden = true;
      notice.textContent = '';
      pointerStartedOnContent = false;
      if (scrollLock !== null) {
        document.documentElement.style.setProperty('overflow', ...scrollLock);
        scrollLock = null;
      }
      const returnTo = opener?.isConnected && !opener.closest('[hidden]')
        ? opener : filters.find(filter => filter.getAttribute('aria-pressed') === 'true');
      returnTo?.focus({preventScroll: true});
      opener = null;
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeGallery, {once: true});
  } else {
    initializeGallery();
  }
})();
