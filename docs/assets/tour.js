// The report and the full demo link also work without this enhancement.
(() => {
  const report = document.querySelector('#demo .report');
  const watch = document.querySelector('#demo .demo-link');
  const link = report?.querySelector('.enlarge');
  const sheet = link?.querySelector('.sheet');
  const image = sheet?.querySelector('.annual');
  if (!watch || !image || !('IntersectionObserver' in window)) return;

  const labels = {
    'zh-CN': ['播放 10 秒演示','暂停演示','继续播放','重播 10 秒演示','点击今天的格子加分','右键写下心得笔记','完成的任务自动收起'],
    'zh-TW': ['播放 10 秒示範','暫停示範','繼續播放','重播 10 秒示範','點選今天的格子加分','按右鍵寫下心得筆記','完成的任務自動收起'],
    'en-US': ['Play 10-second demo','Pause demo','Resume demo','Replay 10-second demo','Click to log a score','Right-click to add a note','Check off tasks'],
    'fr-FR': ['Démo de 10 s','Pause','Reprendre','Revoir la démo','Noter la journée','Ajouter une note','Cocher une tâche'],
    'es-ES': ['Ver demo de 10 s','Pausar','Continuar','Repetir demo','Puntúa el día','Añade una nota','Completa tareas'],
    'pt-BR': ['Ver demo de 10 s','Pausar','Continuar','Rever a demo','Dê uma nota ao dia','Adicione uma anotação','Conclua tarefas'],
    'ja-JP': ['10秒デモを見る','一時停止','再生を続ける','もう一度見る','今日のスコアを記録','右クリックでメモ','タスクを完了'],
    'ko-KR': ['10초 시연 보기','일시 정지','계속 재생','다시 보기','오늘 점수 기록','오른쪽 클릭으로 메모','할 일 완료']
  }[document.documentElement.lang];
  if (!labels) return;

  // Keep both links available while loading. The short silent video sits
  // behind the report until the browser has actually started playback.
  const poster = document.createElement('a');
  poster.className = 'still';
  poster.href = link.href;
  poster.append(image);
  poster.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    link.click();
  });
  const frame = document.createElement('a');
  frame.className = 'demo-frame';
  frame.href = watch.href;
  frame.setAttribute('aria-label', watch.textContent.trim());
  if (watch.hasAttribute('aria-haspopup')) frame.setAttribute('aria-haspopup','dialog');
  frame.innerHTML = '<video width="1456" height="856" preload="none" muted playsinline aria-hidden="true"></video><span class="time-line"><i></i></span>';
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
  toggle.className = 'tour-state';
  toggle.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor"/></svg><span></span>';
  const shape = toggle.querySelector('path');
  const description = toggle.querySelector('span');
  report.classList.add('tour');
  report.prepend(sheet);
  sheet.append(frame, poster);
  info.append(toggle, link);
  report.append(info);

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const saveData = () => connection?.saveData || /2g/.test(connection?.effectiveType || '');
  let requested = !motion.matches && !saveData();
  let visible = false;
  let failed = false;

  function showReport(show) {
    poster.hidden = !show;
    frame.tabIndex = show ? -1 : 0;
    frame.setAttribute('aria-hidden', String(show));
    if (show && document.activeElement === frame) toggle.focus({preventScroll:true});
  }

  function paint() {
    const running = !clip.paused && !clip.ended;
    const cue = clip.currentTime < 3.5 ? 4 : clip.currentTime < 7.28 ? 5 : 6;
    const label = running ? 1 : clip.ended ? 3 : clip.currentTime > 0 ? 2 : 0;
    const text = labels[running ? cue : label];
    if (description.textContent !== text) description.textContent = text;
    shape.setAttribute('d', running ? 'M5 3h3.5v14H5zm6.5 0H15v14h-3.5z' : 'M6 3L17 10 6 17z');
    toggle.setAttribute('aria-label', running ? labels[1] + ' · ' + text : text);
    progress.style.transform = 'scaleX(' + Math.min(1, clip.currentTime / 10) + ')';
  }

  function sync() {
    if (failed || !requested || !visible || document.hidden || document.querySelector('dialog[open]')) {
      clip.pause();
      paint();
      return;
    }
    if (!clip.hasAttribute('src')) clip.src = new URL('quick.mp4', watch.href).href;
    if (clip.paused) clip.play().catch(error => {
      if (error.name === 'AbortError') return;
      requested = false;
      paint();
    });
  }

  clip.addEventListener('playing', () => {
    showReport(false);
    paint();
  });
  clip.addEventListener('pause', paint);
  clip.addEventListener('timeupdate', paint);
  clip.addEventListener('ended', () => {
    requested = false;
    showReport(true);
    paint();
  });
  clip.addEventListener('error', () => {
    failed = true;
    showReport(true);
    toggle.hidden = true;
  });
  toggle.addEventListener('click', () => {
    requested = clip.paused || clip.ended;
    if (clip.ended) clip.currentTime = 0;
    sync();
  });

  new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].intersectionRatio >= 0.45;
    sync();
  }, {threshold:[0,0.45]}).observe(sheet);
  document.addEventListener('visibilitychange', sync);
  const modalChanged = new MutationObserver(sync);
  for (const dialog of document.querySelectorAll('dialog')) {
    modalChanged.observe(dialog, {attributes:true, attributeFilter:['open']});
  }
  function respectPreferences() {
    if (motion.matches || saveData()) {
      requested = false;
      sync();
    }
  }
  motion.addEventListener?.('change', respectPreferences);
  connection?.addEventListener?.('change', respectPreferences);
  showReport(true);
  paint();
})();
