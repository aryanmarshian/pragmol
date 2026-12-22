const body = document.body, $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const scenes = $$('.scene'), layers = scenes.map(s => $$('.layer', s));
$$('.words').forEach(w => $$(':scope > *', w).forEach((el, i) => el.style.setProperty('--i', i)));

// ---- music: assets/music.mp3; the button hides itself if the file is missing
const audio = $('#bgm'), musicBtn = $('.music'), noMusic = () => (musicBtn.hidden = true);
audio.addEventListener('error', noMusic);
if (audio.error) noMusic();
audio.addEventListener('play', () => musicBtn.classList.add('on'));
audio.addEventListener('pause', () => musicBtn.classList.remove('on'));
const play = () => audio.play().catch(() => {});
musicBtn.addEventListener('click', () => (audio.paused ? play() : audio.pause()));

// ---- camera: scroll position flies through the layers of one scene into the next
let intro = body.classList.contains('locked') ? -1 : 0, current = -1;
const step = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
function draw() {
  const pos = scrollY / innerHeight;
  scenes.forEach((s, i) => {
    let t = pos - i;
    if (i === 0 && intro < 0) t = intro;
    const hidden = t <= -1 && !(i === 0) || t >= 0.98;
    s.classList.toggle('off', hidden);
    if (hidden) return;
    s.style.opacity = 1 - step(0.4, 0.92, t);
    if (!calm) layers[i].forEach(l => {
      const z = +l.dataset.z;
      l.style.transform = `scale(${1 + z * 0.09 * Math.min(1, 1 + t) + (t > 0 ? t * t * z * 2.6 : 0)})`;
    });
  });
  const now = intro < -0.35 ? -1 : Math.round(pos);
  if (now !== current) {
    current = now;
    scenes.forEach((s, i) => { s.classList.toggle('on', i === now); s.classList.toggle('far', Math.abs(i - Math.max(0, now)) > 1); });
    const cols = scenes[Math.max(0, now)].dataset.petals.split(' ');
    petals.hidden = !cols[0];
    if (cols[0]) cols.forEach((c, i) => petals.style.setProperty('--c' + i, c));
    if (now > 0) body.classList.add('moved');
  }
}
let queued = false;
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
// layers are only promoted to the GPU while they move; sixteen idle full-screen layers cost far too much per frame
let rest;
const moving = () => { body.classList.add('flying'); clearTimeout(rest); rest = setTimeout(() => body.classList.remove('flying'), 250); };
addEventListener('scroll', () => { moving(); queue(); }, { passive: true });
addEventListener('resize', queue);
const go = i => scrollTo({ top: i * innerHeight, behavior: calm ? 'auto' : 'smooth' });
$('.swipe').addEventListener('click', () => go(1));
scenes.forEach((s, i) => s.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && i !== current) go(i); }));

// ---- walk through the arch
$('.enter').addEventListener('click', () => {
  scrollTo(0, 0);
  body.classList.add('open');
  play();
  const t0 = performance.now(), dur = calm ? 1 : 2700;
  (function fly(now) {
    const k = Math.min(1, Math.max(0, (now - t0) / dur));
    moving();
    intro = k < 1 ? -(1 - k) * (1 - k) : 0;
    draw();
    if (k < 1) return requestAnimationFrame(fly);
    body.classList.remove('locked');
    body.classList.add('done');
  })(t0);
}, { once: true });

// ---- petals drift in the colours of whichever scene is showing
const petals = $('.petals'), R = (a, b) => a + Math.random() * (b - a);
if (!calm) for (let i = 0; i < 16; i++) {
  const p = document.createElement('i'), d = R(11, 20);
  p.style.cssText = `left:${R(0, 100)}%;--d:${d}s;--w8:${-R(0, d)}s;--m:${R(-60, 60)}px;--r:${R(200, 700)}deg;--k:${R(7, 14)};background:var(--c${i % 3})`;
  petals.append(p);
}

// ---- tap the lake to float a diya
const lake = $('.lake');
lake.addEventListener('click', e => {
  const box = lake.getBoundingClientRect(), d = new Image();
  d.src = '../assets/art/diya.webp'; d.alt = '';
  // keyboard presses have no pointer position, so pick a spot
  d.style.left = (e.detail ? e.clientX - box.left : box.width * (0.2 + Math.random() * 0.6)) + 'px';
  d.style.top = (e.detail ? e.clientY - box.top : box.height * 0.7) + 'px';
  d.style.setProperty('--m', Math.random() * 70 - 35 + 'px');
  d.addEventListener('animationend', () => d.remove());
  lake.append(d);
});

// ---- countdown to the first event on this page
const target = new Date(body.dataset.date).getTime(), nums = $$('.countdown b');
function tick() {
  const s = Math.max(0, Math.floor((target - Date.now()) / 1000));
  [s / 86400, s / 3600 % 24, s / 60 % 60, s % 60].forEach((v, i) => (nums[i].textContent = Math.floor(v)));
}
tick(); setInterval(tick, 1000);
draw();
