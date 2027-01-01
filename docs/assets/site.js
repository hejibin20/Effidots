'use strict';
const menu = document.querySelector('.lang');
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) menu.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});

// Offer the browser language first, leaving shared links in the language chosen by the sender.
const choices = Array.from(menu.querySelectorAll('a'));
const language = (navigator.languages || [navigator.language]).map(value => {
  const code = value.toLowerCase();
  if (/^zh-(hk|tw|mo|hant)/.test(code)) return 'zh-TW';
  return choices.find(a => a.lang.split('-')[0] === code.split('-')[0])?.lang;
}).find(Boolean);
const suggestion = choices.find(a => a.lang === language && !a.hasAttribute('aria-current'));
if (suggestion) {
  suggestion.classList.add('suggested');
  suggestion.parentElement.prepend(suggestion);
  if (document.documentElement.lang === 'en-US') {
    const quickLink = suggestion.cloneNode(true);
    quickLink.className = 'suggestion';
    menu.before(quickLink);
  }
}

// A cached page may outlive a particular thumbnail. The full screenshot
// remains a usable fallback even if a responsive candidate fails.
function restoreOriginal(image) {
  if (image?.srcset && !image.naturalWidth) image.removeAttribute('srcset');
}
document.addEventListener('error', event => {
  if (event.target instanceof HTMLImageElement) restoreOriginal(event.target);
}, true);
for (const image of document.querySelectorAll('img[srcset]')) {
  if (image.complete) restoreOriginal(image);
}

const gallery = document.querySelector('.gallery');
if (gallery) {
  const screens = Array.from(gallery.querySelectorAll('.slide'));
  const tabs = Array.from(gallery.querySelectorAll('.switches a'));
  const screenIndex = id => Math.max(0, screens.findIndex(s => s.id === id));
  let requested = 0;

  function prepare(i, priority) {
    const image = screens[i].querySelector('img');
    if (priority === 'high' || image.fetchPriority !== 'high') image.fetchPriority = priority;
    image.loading = 'eager';
    return image;
  }
  function setScreen(id, waitForImage = false) {
    const i = screenIndex(id);
    const request = ++requested;
    const image = prepare(i, waitForImage ? 'high' : 'auto');
    tabs.forEach(tab => tab.removeAttribute('data-pending'));
    function show() {
      if (request !== requested) return;
      gallery.removeAttribute('aria-busy');
      tabs[i].removeAttribute('data-pending');
      screens.forEach((s, n) => s.hidden = n !== i);
      tabs.forEach((link, n) => {
        if (n === i) link.setAttribute('aria-current','true');
        else link.removeAttribute('aria-current');
      });
    }
    // Keep the current screenshot visible during a cold switch. Never let a
    // late decode replace the visitor's more recent choice or block navigation.
    if (!waitForImage || image.complete || !image.decode) return show();
    gallery.setAttribute('aria-busy','true');
    tabs[i].setAttribute('data-pending','');
    const timeout = setTimeout(show, 2000);
    image.decode().catch(() => {}).then(() => { clearTimeout(timeout); show(); });
  }
  gallery.classList.add('enhanced');
  setScreen(location.hash.slice(1));

  if (!navigator.connection?.saveData && 'IntersectionObserver' in window) {
    const nearby = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      nearby.disconnect();
      screens.forEach((screen, i) => {
        if (screen.hidden) prepare(i, 'low').decode?.().catch(() => {});
      });
    }, {rootMargin: '600px 0px'});
    nearby.observe(gallery);
  }

  tabs.forEach((tab, i) => {
    function warm() {
      if (screens[i].hidden && !navigator.connection?.saveData) {
        prepare(i, 'high').decode?.().catch(() => {});
      }
    }
    for (const event of ['pointerenter','focus','pointerdown']) tab.addEventListener(event, warm);
    tab.addEventListener('click', event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const focusY = tab.getBoundingClientRect().top;
      setScreen(tab.hash.slice(1), true);
      history.replaceState(null,'',tab.hash);
      if (Math.abs(tab.getBoundingClientRect().top - focusY) > 1) window.scrollBy({top:tab.getBoundingClientRect().top-focusY,behavior:'instant'});
    });
  });
  document.querySelectorAll('a[href="#calendar"]').forEach(link => link.addEventListener('click', () => setScreen('home')));
  window.addEventListener('hashchange', () => {
    if (['#calendar','#home','#notes','#overview'].includes(location.hash)) {
      setScreen(location.hash.slice(1));
      gallery.scrollIntoView();
    }
  });
}
const lightbox = document.querySelector('dialog:not(#demo-player)');
if (lightbox?.showModal) {
  for (const link of document.querySelectorAll('.enlarge, .goal-preview')) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const preview = link.querySelector('img');
      const view = new Image();
      view.alt = preview?.alt || link.dataset.previewAlt || link.textContent.trim();
      const small = preview?.naturalWidth && preview.currentSrc;
      if (small && small !== link.href) {
        const ratio = preview.naturalWidth / preview.naturalHeight;
        view.style.width = 'min(94vw, ' + 92 * ratio + 'vh, 1750px)';
        view.style.aspectRatio = String(ratio);
        view.style.backgroundImage = 'url("' + small + '")';
        view.addEventListener('load', () => view.removeAttribute('style'), {once:true});
        view.addEventListener('error', () => { view.src = small; }, {once:true});
      }
      view.fetchPriority = 'high';
      view.src = link.href;
      lightbox.querySelector('img')?.remove();
      lightbox.append(view);
      lightbox.showModal();
    });
  }
  lightbox.addEventListener('click', event => {
    if (event.target === lightbox) lightbox.close();
  });
}
// The link still opens the MP4 when scripts or modal dialogs are unavailable.
const demo = document.querySelector('#demo-player');
const watch = document.querySelector('.demo-link');
// If the separate tour script failed to load, its noscript placeholder
// is still present after both deferred scripts have had a chance to run.
if (watch) document.addEventListener('DOMContentLoaded', () => {
  const pending = document.querySelector('#demo .sheet > noscript');
  if (!pending) return;
  const image = new Image();
  const link = pending.closest('a');
  image.alt = link.dataset.previewAlt || link.textContent.trim();
  image.sizes = link.dataset.previewSizes;
  image.srcset = link.dataset.previewSet;
  image.className = 'annual';
  image.src = link.href;
  pending.replaceWith(image);
});
if (demo?.showModal && watch) {
  const film = demo.querySelector('video');
  const subtitles = film.querySelector('track');
  watch.setAttribute('aria-haspopup', 'dialog');
  watch.addEventListener('click', event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    demo.showModal();
    film.poster = film.dataset.poster;
    if (!subtitles.hasAttribute('src')) subtitles.src = subtitles.dataset.src;
    film.src = watch.href;
    // Native controls remain available if the browser defers playback.
    film.play().catch(() => {});
  });
  demo.addEventListener('click', event => {
    if (event.target === demo) demo.close();
  });
  demo.addEventListener('close', () => {
    if (demo.open) return;
    film.pause();
    film.removeAttribute('src');
    film.load();
  });
}

// The two mirrors can publish at different times. Only use an exact, complete installer pair.
function installersFor(source, release) {
  if (!release || release.draft || release.prerelease ||
      typeof release.tag_name !== 'string' || !/^v\d+\.\d+\.\d+$/.test(release.tag_name) ||
      !Array.isArray(release.assets)) return null;
  const tag = release.tag_name;
  const version = tag.slice(1);
  const files = {windows:'Effidots_'+version+'_x64-setup.exe', ubuntu:'Effidots-'+version+'-linux-amd64.deb'};
  const links = {tag, notes:source.repo+'/releases/tag/'+tag};
  for (const [platform, name] of Object.entries(files)) {
    const href = source.repo+'/releases/download/'+tag+'/'+name;
    const found = release.assets.some(a => a && a.name === name && a.browser_download_url === href &&
      (a.state === undefined || a.state === 'uploaded') && (a.size === undefined || a.size > 0));
    if (!found) return null;
    links[platform] = href;
  }
  return links;
}

const downloads = document.getElementById('download');
const sources = {
  github:{ repo:'https://github.com/hejibin20/Effidots', api:'https://api.github.com/repos/hejibin20/Effidots/releases/latest' },
  gitee:{ repo:'https://gitee.com/hejibin20/look_at_me-releases', api:'https://gitee.com/api/v5/repos/hejibin20/look_at_me-releases/releases/latest' }
};

function setupDownloads(section) {
  const picker = section.querySelector('.source-picker');
  const choices = picker.querySelector('.sources');
  const installers = Array.from(section.querySelectorAll('a[data-os]'));
  let active = section.dataset.default;

  function showSource(key) {
    active = key;
    const src = sources[key];
    for (const a of installers) {
      a.href = src.links[a.dataset.os];
      a.setAttribute('aria-label', a.textContent.trim()+' · '+src.name+' '+src.links.tag);
    }
    for (const [id, item] of Object.entries(sources)) {
      item.button.setAttribute('aria-pressed', String(id === key));
    }
  }

  // Each source has its own verified release snapshot, including when an API is unavailable.
  for (const [key, src] of Object.entries(sources)) {
    src.notes = section.querySelector('[data-source='+key+']');
    src.name = src.notes.firstChild.textContent.trim();
    const tag = src.notes.querySelector('span').textContent;
    const version = tag.slice(1);
    const base = src.repo+'/releases/download/'+tag+'/Effidots';
    src.links = {tag,windows:base+'_'+version+'_x64-setup.exe',ubuntu:base+'-'+version+'-linux-amd64.deb'};
    src.button = document.createElement('button');
    src.button.type = 'button';
    src.button.textContent = src.name;
    src.button.addEventListener('click', () => showSource(key));
    choices.append(src.button);
  }
  showSource(active);
  picker.hidden = false;

  async function refresh(key) {
    const src = sources[key];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch(src.api, {
        credentials:'omit', referrerPolicy:'no-referrer', signal:controller.signal, redirect:'error'
      });
      if (!response.ok) return;
      const next = installersFor(src, await response.json());
      if (!next) return;
      src.links = next;
      src.notes.href = next.notes;
      src.notes.querySelector('span').textContent = next.tag;
      if (active === key) showSource(key);
    } catch { /* Keep this mirror's last confirmed direct links and release notes. */ }
    finally { clearTimeout(timer); }
  }
  let requested = false;
  function prepareDownload() {
    if (requested) return;
    requested = true;
    Object.keys(sources).forEach(refresh);
  }
  document.querySelectorAll('a[href="#download"]').forEach(a => a.addEventListener('click',prepareDownload));
  if ('IntersectionObserver' in window) {
    const watch = new IntersectionObserver(items => {
      if (items.some(item => item.isIntersecting)) {
        watch.disconnect();
        prepareDownload();
      }
    },{rootMargin:'200px'});
    watch.observe(section);
  } else prepareDownload();
}
if (downloads && downloads.querySelector('.source-picker')) setupDownloads(downloads);
