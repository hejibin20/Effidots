// Aggregate site actions only. No cookies, visitor IDs or persistent state.
(() => {
  'use strict';
  const endpoint = document.currentScript?.dataset.endpoint;
  if (location.protocol !== 'https:' || location.hostname !== 'effidots.com' ||
      !/^https:\/\/effidots-metrics\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.workers\.dev\/v1\/count$/.test(endpoint)) return;

  function optedOut() {
    return navigator.globalPrivacyControl ||
      [navigator.doNotTrack, window.doNotTrack, navigator.msDoNotTrack].some(v => /^(1|yes)$/i.test(v));
  }
  if (optedOut()) return;

  const languages = ['en-US', 'zh-CN', 'zh-TW', 'ja-JP', 'ko-KR', 'fr-FR', 'es-ES', 'pt-BR'];
  const lang = document.documentElement.lang;
  if (!languages.includes(lang)) return;
  const root = lang === 'en-US' ? '/' : '/' + lang + '/';
  const path = location.pathname.replace(/index\.html$/, '');
  if (path !== root && path !== root + 'ubuntu-focus/') return;
  const page = path === root ? 'home' : 'ubuntu-focus';

  // The only value that leaves this function is a fixed category.
  function sourceForPage() {
    const channels = [
      ['youtube', 'yt ytshorts youtubeshorts shorts', 'youtube.com youtu.be youtube-nocookie.com'],
      ['bilibili', 'bili b站 哔哩哔哩', 'bilibili.com b23.tv'],
      ['xiaohongshu', 'xhs red rednote 小红书 小紅書', 'xiaohongshu.com xhslink.com rednote.com'],
      ['douyin', 'dy 抖音', 'douyin.com iesdouyin.com'],
      ['pinterest', 'pin', 'pinterest.com pin.it pinterest.jp pinterest.co.kr'],
      ['reddit', 'rd', 'reddit.com redd.it'],
      ['github', 'gh', 'github.com'],
      ['gitee', '码云', 'gitee.com'],
      ['google', 'goog', 'google.com'],
      ['bing', 'msbing', 'bing.com'],
      ['baidu', '百度', 'baidu.com'],
      ['alternativeto', 'alternativetonet', 'alternativeto.net'],
      ['x', 'twitter', 'twitter.com x.com t.co'],
      ['facebook', 'fb', 'facebook.com fb.com fb.me'],
      ['instagram', 'ig insta', 'instagram.com'],
      ['tiktok', 'tt', 'tiktok.com']
    ];
    const params = new URLSearchParams(location.search);
    for (const field of ['src', 'utm_source']) {
      const raw = params.get(field)?.trim().toLowerCase();
      if (!raw) continue;
      const alias = raw.replace(/[-_ ]/g, '');
      for (const [name, aliases, domains] of channels) {
        if (name === alias || aliases.split(' ').includes(alias) || domains.split(' ').includes(raw)) return name;
      }
    }
    if (!document.referrer) return 'direct';
    let host;
    try { host = new URL(document.referrer).hostname; } catch { return 'other'; }
    if (host === 'effidots.com' || host === 'www.effidots.com') return 'internal';
    if (/(^|\.)google\.(?:com?\.)?[a-z]{2}$/.test(host)) return 'google';
    for (const [name, , domains] of channels) {
      if (domains.split(' ').some(domain => host === domain || host.endsWith('.' + domain))) return name;
    }
    return 'other';
  }
  const source = sourceForPage();

  let viewed = false;
  function count(event, os = 'none', mirror = 'none') {
    if (!viewed || optedOut()) return;
    try {
      fetch(endpoint, {
        method: 'POST', headers: {'Content-Type': 'text/plain'},
        body: JSON.stringify({event, source, lang, page, os, mirror}),
        credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', keepalive: true
      }).catch(() => {});
    } catch { /* Analytics never blocks a link or retries. */ }
  }

  function onVisible() {
    if (viewed || document.prerendering || document.visibilityState !== 'visible') return;
    viewed = true;
    document.removeEventListener('visibilitychange', onVisible);
    document.removeEventListener('prerenderingchange', onVisible);
    count('view');
  }
  document.addEventListener('visibilitychange', onVisible);
  document.addEventListener('prerenderingchange', onVisible);
  onVisible();

  // Count the full demo, never the looping preview or a blocked play request.
  const film = document.querySelector('#demo-player video');
  if (film && page === 'home') {
    let started = false;
    let ended = false;
    film.addEventListener('playing', event => {
      if (!event.isTrusted || !viewed || started || film.paused || !film.closest('dialog[open]')) return;
      started = true;
      count('demo_start');
    });
    film.addEventListener('ended', event => {
      if (!event.isTrusted || !started || ended || !film.ended) return;
      ended = true;
      count('demo_end');
    });
  }

  function onLink(event) {
    if (!event.isTrusted || event.defaultPrevented || !viewed || optedOut() ||
        event.button !== (event.type === 'click' ? 0 : 1)) return;
    const link = event.target.closest?.('a[href]');
    if (!link) return;

    // Preserve the known external channel only across an actual page change.
    // Never rewrite canonical/alternate URLs, fragment links or external links.
    if (link.origin === location.origin) {
      if (source === 'direct' || source === 'internal' || source === 'other' ||
          link.pathname === location.pathname || link.search ||
          !/^\/(?:[a-z]{2}-[A-Z]{2}\/)?(?:ubuntu-focus\/)?$/.test(link.pathname)) return;
      const original = link.getAttribute('href');
      link.search = '?src=' + source;
      setTimeout(() => link.setAttribute('href', original), 0);
      return;
    }

    // Validate the live destination after mirror switches and release refreshes.
    if (!link.matches('#download a.installer[data-os]')) return;
    const hit = /^https:\/\/(github\.com\/hejibin20\/Effidots|gitee\.com\/hejibin20\/look_at_me-releases)\/releases\/download\/v(\d+\.\d+\.\d+)\/Effidots(?:_\2_x64-setup\.exe|-\2-linux-amd64\.deb)$/.exec(link.href);
    if (!hit) return;
    const os = link.href.endsWith('.exe') ? 'windows' : 'ubuntu';
    if (link.dataset.os !== os || (page === 'ubuntu-focus' && os !== 'ubuntu')) return;
    count('download', os, hit[1].startsWith('github.') ? 'github' : 'gitee');
  }
  document.addEventListener('click', onLink);
  document.addEventListener('auxclick', onLink);
})();
