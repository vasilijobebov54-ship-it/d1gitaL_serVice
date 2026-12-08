const asset = (path) => new URL(path, document.baseURI).href;

export function mountPlayer(player, tracks, translate, reducedMotion) {
  const audio = player.querySelector('audio');
  const button = player.querySelector('#play');
  const stage = player.querySelector('.record-stage');
  const slot = player.querySelector('.record-slot');
  const disc = player.querySelector('.record-disc');
  const cover = player.querySelector('#track-cover');
  const name = player.querySelector('#track-name');
  const artist = player.querySelector('#track-artist');
  const label = player.querySelector('#record-label');
  const time = player.querySelector('#playback-time');
  const hint = player.querySelector('#gesture-hint');

  let index = 0;
  let exposed = false;
  let busy = false;
  let failed = false;
  let gesture;
  let rotation = 0;
  let speed = 0;
  let frame = 0;
  let lastTime = 0;
  let visible = false;

  function render() {
    const track = tracks[index];
    name.textContent = track?.title || translate('empty');
    artist.textContent = track?.artist || '';
    label.textContent = track?.title || '';
    hint.textContent = failed ? translate('audioError') : track ? (tracks.length > 1 ? translate('gesture') : '') : translate('emptyDetail');
    player.setAttribute('aria-label', translate('player'));
    button.setAttribute('aria-label', translate(audio.paused ? 'play' : 'pause'));
    button.classList.toggle('is-playing', !audio.paused);
  }

  function formatTime(seconds) {
    const whole = Math.floor(seconds || 0);
    return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
  }

  function updateTime() {
    if (!tracks.length) return;
    time.textContent = formatTime(audio.currentTime) +
      (Number.isFinite(audio.duration) ? ' / ' + formatTime(audio.duration) : '');
  }

  function select() {
    const track = tracks[index];
    if (!track) return;
    cover.hidden = !track.cover;
    if (track.cover) cover.src = asset(track.cover);
    else cover.removeAttribute('src');
    audio.src = asset(track.audio);
    failed = false;
    updateTime();
    render();
  }

  function syncSpin() {
    if (!visible || document.hidden || reducedMotion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      speed = 0;
      return;
    }
    if (!frame && (!audio.paused || speed > 0.003)) frame = requestAnimationFrame(spin);
  }

  function spin(now) {
    frame = 0;
    const elapsed = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0;
    lastTime = now;
    speed += ((audio.paused ? 0 : 1) - speed) * (1 - Math.exp(-elapsed * 5));
    rotation = (rotation + elapsed * speed * 198) % 360;
    disc.style.rotate = rotation + 'deg';
    if (audio.paused && speed <= 0.003) lastTime = 0;
    syncSpin();
  }

  function reveal() {
    exposed = true;
    player.classList.add('exposed');
  }

  async function start() {
    failed = false;
    try {
      await audio.play();
      reveal();
    } catch (error) {
      if (error.name !== 'AbortError') failed = true;
    }
    render();
  }

  async function change(step) {
    if (busy || tracks.length < 2) return;
    busy = true;
    const resume = !audio.paused;
    audio.pause();
    const width = slot.offsetWidth;
    const effect = reducedMotion.matches ? 0 : 310;
    const current = new DOMMatrixReadOnly(getComputedStyle(slot).transform).m41;

    // Forward motion inserts the old record. In reverse it leaves to the left.
    const leftExit = -width * 1.08;
    const first = slot.animate([{ transform: 'translateX(' + current + 'px)' }, {
      transform: 'translateX(' + (step > 0 ? 0 : leftExit) + 'px)',
      opacity: step > 0 ? 1 : 0,
    }], { duration: effect, easing: 'cubic-bezier(.47,0,.39,1)', fill: 'forwards' });

    try {
      await first.finished;
      slot.style.removeProperty('--drag');
      index = (index + step + tracks.length) % tracks.length;
      rotation = 0;
      disc.style.rotate = '0deg';
      select();
      reveal();
      first.cancel();

      const second = slot.animate([{
        transform: 'translateX(0px)',
      }, { transform: getComputedStyle(slot).transform }], {
        duration: effect ? 470 : 0, easing: 'cubic-bezier(.19,.8,.24,1)',
      });
      if (resume) void start();
      await second.finished;
    } finally {
      busy = false;
      first.cancel();
    }
  }

  function release(event, cancelled = false) {
    if (gesture?.id !== event.pointerId) return;
    const { x, y } = gesture;
    gesture = undefined;
    player.classList.remove('dragging');
    const move = event.clientX - x;
    if (!cancelled && Math.abs(move) >= 38 && Math.abs(move) > Math.abs(event.clientY - y) * 1.2) {
      void change(Math.sign(move));
    } else {
      slot.style.removeProperty('--drag');
    }
  }

  if (tracks.length) {
    button.hidden = false;
    player.tabIndex = 0;
    select();
    button.addEventListener('click', () => {
      if (busy) return;
      if (audio.paused) void start();
      else audio.pause();
    });
    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', updateTime);
    audio.addEventListener('error', () => { failed = true; render(); });
    cover.addEventListener('error', () => { cover.hidden = true; });
    for (const event of ['play', 'pause', 'ended']) {
      audio.addEventListener(event, () => { render(); syncSpin(); });
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncSpin();
    }).observe(player);
    document.addEventListener('visibilitychange', syncSpin);
    reducedMotion.addEventListener('change', syncSpin);
  }

  if (tracks.length > 1) {
    stage.classList.add('swipeable');
    stage.addEventListener('pointerdown', (event) => {
      if (busy || !event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
      stage.setPointerCapture(event.pointerId);
    });
    stage.addEventListener('pointermove', (event) => {
      if (gesture?.id !== event.pointerId) return;
      const diff = event.clientX - gesture.x;
      if (Math.abs(diff) < 6 || Math.abs(diff) < Math.abs(event.clientY - gesture.y)) return;
      player.classList.add('dragging');
      if (!reducedMotion.matches) {
        const max = slot.offsetWidth * (exposed ? 0.38 : 0.065);
        slot.style.setProperty('--drag', Math.max(-120, Math.min(diff, max)) + 'px');
      }
    });
    stage.addEventListener('pointerup', (event) => release(event));
    stage.addEventListener('lostpointercapture', (event) => release(event, true));
    stage.addEventListener('pointercancel', (event) => release(event, true));
    player.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      void change(event.key === 'ArrowRight' ? 1 : -1);
    });
  }

  render();
  return render;
}
