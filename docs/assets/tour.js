// The report and the full demo link also work without this enhancement.
(() => {
  const report = document.querySelector('#demo .report');
  const watch = document.querySelector('#demo .demo-link');
  const link = report?.querySelector('.enlarge');
  const sheet = link?.querySelector('.sheet');
  if (!sheet) return;

  // The HTML provides the report inside noscript. Only fetch it here if
  // playback is unavailable, never as an overlay while the clip loads.
  function showReport() {
    const image = new Image();
    image.className = 'annual';
    image.alt = link.dataset.previewAlt || link.textContent.trim();
    image.sizes = link.dataset.previewSizes;
    image.srcset = link.dataset.previewSet;
    image.src = link.href;
    sheet.replaceChildren(image);
  }
  if (!watch || !('IntersectionObserver' in window)) return showReport();

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const skipPreview = () => motion.matches || connection?.saveData || /2g/.test(connection?.effectiveType || '');
  if (skipPreview()) return showReport();

  const labels = {
    'zh-CN': ['暂停演示','继续播放','点击今天的格子加分','右键写下心得笔记','完成的任务自动收起'],
    'zh-TW': ['暫停示範','繼續播放','點選今天的格子加分','按右鍵寫下心得筆記','完成的任務自動收起'],
    'en-US': ['Pause demo','Resume demo','Click to log a score','Right-click to add a note','Check off tasks'],
    'fr-FR': ['Pause','Reprendre','Noter la journée','Ajouter une note','Cocher une tâche'],
    'es-ES': ['Pausar','Continuar','Puntúa el día','Añade una nota','Completa tareas'],
    'pt-BR': ['Pausar','Continuar','Dê uma nota ao dia','Adicione uma anotação','Conclua tarefas'],
    'ja-JP': ['一時停止','再生を続ける','今日のスコアを記録','右クリックでメモ','タスクを完了'],
    'ko-KR': ['일시 정지','계속 재생','오늘 점수 기록','오른쪽 클릭으로 메모','할 일 완료']
  }[document.documentElement.lang];
  if (!labels) return showReport();

  const frame = document.createElement('a');
  frame.className = 'demo-frame';
  frame.href = watch.href;
  frame.setAttribute('aria-label', watch.textContent.trim());
  if (watch.hasAttribute('aria-haspopup')) frame.setAttribute('aria-haspopup','dialog');
  frame.innerHTML = '<video width="1456" height="856" preload="none" autoplay muted playsinline loop aria-hidden="true"></video><span class="time-line"><i></i></span>';
  frame.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    watch.click();
  });
  const clip = frame.querySelector('video');
  const progress = frame.querySelector('i');
  clip.muted = true;

  const info = document.createElement('div');
  info.className = 'tour-info';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.hidden = true;
  toggle.className = 'tour-state';
  toggle.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor"/></svg><span></span>';
  const shape = toggle.querySelector('path');
  const description = toggle.querySelector('span');
  report.classList.add('tour');
  report.prepend(sheet);
  sheet.replaceChildren(frame);
  info.append(toggle, link);
  report.append(info);

  let visible = false;
  let pausedByUser = false;
  let disabled = false;

  // Restore the original link and layout if autoplay is blocked or fails.
  function disablePreview() {
    if (disabled) return;
    disabled = true;
    const focused = report.contains(document.activeElement);
    viewport.disconnect();
    modalChanged.disconnect();
    document.removeEventListener('visibilitychange', sync);
    motion.removeEventListener?.('change', sync);
    connection?.removeEventListener?.('change', sync);
    clip.autoplay = false;
    clip.pause();
    clip.removeAttribute('src');
    clip.load();
    showReport();
    link.prepend(sheet);
    report.classList.remove('tour');
    report.replaceChildren(link);
    if (focused) link.focus({preventScroll:true});
  }

  function paint() {
    if (toggle.hidden) return;
    const cue = clip.currentTime < 3.5 ? 2 : clip.currentTime < 7.28 ? 3 : 4;
    const text = labels[pausedByUser ? 1 : cue];
    if (description.textContent !== text) description.textContent = text;
    shape.setAttribute('d', pausedByUser ? 'M6 3L17 10 6 17z' : 'M5 3h3.5v14H5zm6.5 0H15v14h-3.5z');
    toggle.setAttribute('aria-label', pausedByUser ? text : labels[0] + ' · ' + text);
    progress.style.transform = 'scaleX(' + Math.min(1, clip.currentTime / 10) + ')';
  }

  function canRun() {
    return !disabled && !pausedByUser && visible && !document.hidden && !document.querySelector('dialog[open]');
  }

  function sync() {
    if (disabled) return;
    if (skipPreview()) return disablePreview();
    clip.autoplay = canRun();
    if (!clip.autoplay) {
      clip.pause();
      return;
    }
    if (!clip.hasAttribute('src')) clip.src = new URL('quick.mp4', watch.href).href;
    if (clip.paused) clip.play().catch(error => {
      // Scrolling away or opening the full demo can interrupt a pending play().
      if (error.name !== 'AbortError' && canRun()) disablePreview();
    });
  }

  clip.addEventListener('loadeddata', () => frame.classList.add('ready'), {once:true});
  clip.addEventListener('playing', () => {
    if (!canRun()) return clip.pause();
    frame.classList.add('ready');
    toggle.hidden = false;
    paint();
  });
  clip.addEventListener('timeupdate', paint);
  clip.addEventListener('error', disablePreview);
  toggle.addEventListener('click', () => {
    pausedByUser = !pausedByUser;
    paint();
    sync();
  });

  const viewport = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  });
  viewport.observe(sheet);
  document.addEventListener('visibilitychange', sync);
  const modalChanged = new MutationObserver(sync);
  for (const dialog of document.querySelectorAll('dialog')) {
    modalChanged.observe(dialog, {attributes:true, attributeFilter:['open']});
  }
  motion.addEventListener?.('change', sync);
  connection?.addEventListener?.('change', sync);
})();
