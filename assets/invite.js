const body = document.body, $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const petals = $('.petals');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const scenes = $$('.scene'), layers = scenes.map(s => $$('.layer', s));
// one scene per scroll stop; phones change the window height as the address bar hides, so measure a stop instead
const stopH = () => $('.stop').offsetHeight || innerHeight;
$$('.words').forEach(w => $$(':scope > *', w).forEach((el, i) => el.style.setProperty('--i', i)));

// ---- music: the file named in each page's <audio>; the button hides itself if the file is missing
const audio = $('#bgm'), musicBtn = $('.music'), noMusic = () => (musicBtn.hidden = true);
audio.addEventListener('error', noMusic);
if (audio.error) noMusic();
audio.addEventListener('play', () => musicBtn.classList.add('on'));
audio.addEventListener('pause', () => musicBtn.classList.remove('on'));
const play = () => audio.play().catch(() => {});
musicBtn.addEventListener('click', () => (audio.paused ? play() : audio.pause()));
// go quiet while the guest is in another app, and carry on when they come back
let resume = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { resume = !audio.paused; audio.pause(); }
  else if (resume) play();
});

// ---- camera: a soft spring follows the scroll position, flying through one scene's layers into the next
const hanging = layers.map(ls => ls.map(l => !!$('.top', l)));
const words = scenes.map(s => $('.words', s));
let intro = body.classList.contains('locked') ? -1 : 0, current = null, cam = scrollY / stopH(), speed = 0;
const step = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
function draw() {
  scenes.forEach((s, i) => {
    const t = i === 0 && intro < 0 ? intro : cam - i;
    const hidden = (t <= -1 && i > 0) || t >= 0.98;
    s.classList.toggle('off', hidden);
    if (hidden) return;
    // nearest things pass first, the sky dissolves last, so two scenes are never drawn over each other
    s.style.opacity = 1 - step(0.45, 0.95, t);
    words[i].style.opacity = t < 0 && i > 0 ? 1 - step(0.14, 0.4, -t) : 1 - step(0.06, 0.34, t);
    if (calm) return;
    words[i].style.transform = t > 0 ? `translateY(${-t * 14}%)` : '';
    layers[i].forEach((l, k) => {
      const z = +l.dataset.z, a = Math.max(0.06, 0.42 - 0.25 * z);
      const rise = t < 0 && i > 0 ? t * t * z * 9 * (hanging[i][k] ? -1 : 1) : 0;
      l.style.opacity = 1 - step(a, a + 0.34, t);
      l.style.transform = `translateY(${rise}%) scale(${1 + z * 0.09 * Math.min(1, 1 + t) + (t > 0 ? t * t * z * 1.7 : 0)})`;
    });
  });
  const near = intro < -0.35 ? -1 : Math.round(cam);
  // a scene's words and walk-ons start only once it has nearly arrived
  scenes.forEach((s, i) => s.classList.toggle('on', i === near && (s.classList.contains('on') || Math.abs(cam - i) < 0.3)));
  if (near !== current) {
    current = near;
    const cols = scenes[Math.max(0, near)].dataset.petals.split(' ');
    petals.style.opacity = cols[0] ? 1 : 0;
    if (cols[0]) cols.forEach((c, i) => petals.style.setProperty('--c' + i, c));
    if (near > 0) body.classList.add('moved');
    markNext(Math.max(0, near));
  }
}
let ticking = false, last;
const STIFF = 5; // higher = camera catches up with the finger faster
function glide(now) {
  const to = scrollY / stopH();
  let dt = Math.min(0.3, (now - last) / 1000); last = now;
  for (; dt > 0; dt -= 0.01) {
    const h = Math.min(0.01, dt);
    speed += (STIFF * STIFF * (to - cam) - 2 * STIFF * speed) * h;
    cam += speed * h;
  }
  const still = Math.abs(to - cam) < 0.0005 && Math.abs(speed) < 0.002;
  if (still || calm) { cam = to; speed = 0; }
  draw();
  if (still || calm) ticking = false;
  else requestAnimationFrame(glide);
}
const queue = () => { if (!ticking) { ticking = true; last = performance.now(); requestAnimationFrame(glide); } };
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
const go = i => scrollTo({ top: Math.min(scenes.length - 1, Math.max(0, i)) * stopH(), behavior: 'instant' }); // the spring does the easing

// mouse and trackpad: one scroll gesture moves one scene (a single wheel notch is too short to pass a snap point)
let wheelAt = 0, wheelSize = 0, steppedAt = 0;
addEventListener('wheel', e => {
  if (e.ctrlKey) return; // pinch zoom
  e.preventDefault();
  if (body.classList.contains('locked')) return;
  const now = performance.now(), size = Math.abs(e.deltaY);
  const fresh = now - wheelAt > 150 || size > wheelSize * 1.5; // otherwise it is the trackpad coasting
  wheelAt = now; wheelSize = size;
  if (!size || !fresh || now - steppedAt < 700) return;
  steppedAt = now;
  go(Math.round(scrollY / stopH()) + Math.sign(e.deltaY));
}, { passive: false });
// the Next button moves one scene on, shows where you are, and hides on the last one
const nextBtn = $('.swipe'), dots = $('.dots', nextBtn);
scenes.forEach(() => dots.append(document.createElement('i')));
function markNext(i) {
  $$('i', dots).forEach((d, k) => d.classList.toggle('on', k === i));
  nextBtn.dataset.tone = scenes[i].classList[1];
  nextBtn.classList.toggle('last', i >= scenes.length - 1);
}
nextBtn.addEventListener('click', () => {
  const i = Math.min(scenes.length - 1, Math.round(scrollY / stopH()) + 1);
  markNext(i);
  nextBtn.classList.add('busy'); // one scene per tap, even on a quick double tap
  setTimeout(() => nextBtn.classList.remove('busy'), 900);
  go(i);
});
scenes.forEach((s, i) => s.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && i !== current) go(i); }));

// ---- walk through the arch
$('.enter').addEventListener('click', () => {
  scrollTo(0, 0);
  body.classList.add('open');
  play();
  const t0 = performance.now(), dur = calm ? 1 : 2700;
  (function fly(now) {
    const k = Math.min(1, Math.max(0, (now - t0) / dur));
    intro = k < 1 ? -(1 - k) * (1 - k) : 0;
    draw();
    if (k < 1) return requestAnimationFrame(fly);
    body.classList.remove('locked');
    body.classList.add('done');
  })(t0);
}, { once: true });

// ---- petals drift in the colours of whichever scene is showing
const R = (a, b) => a + Math.random() * (b - a);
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
