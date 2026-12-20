const body = document.body;
const audio = document.getElementById('bgm');
const musicBtn = document.querySelector('.music');

// ---- marigold toran: strands of varying length
const toran = document.querySelector('.toran');
const lens = [7, 5, 9, 4, 8, 6, 10, 6, 8, 4, 9, 5, 7];
lens.forEach((n, k) => {
  const s = document.createElement('div');
  s.className = 'strand';
  s.style.animationDelay = -k * 0.4 + 's';
  s.innerHTML = '<i></i>'.repeat(n) + '<b></b>';
  toran.appendChild(s);
});

// ---- mandala: petals and rings drawn once
const m = document.querySelector('.mandala');
let svg = '<circle cx="0" cy="0" r="58" fill="none" stroke="currentColor"/><circle cx="0" cy="0" r="196" fill="none" stroke="currentColor"/><circle cx="0" cy="0" r="204" fill="none" stroke="currentColor" stroke-dasharray="2 6"/>';
for (let i = 0; i < 24; i++) svg += `<path transform="rotate(${i * 15})" d="M0 -60 C18 -100 14 -150 0 -190 C-14 -150 -18 -100 0 -60Z" fill="none" stroke="currentColor"/>`;
for (let i = 0; i < 12; i++) svg += `<path transform="rotate(${i * 30 + 7.5})" d="M0 -62 C30 -90 30 -120 0 -140 C-30 -120 -30 -90 0 -62Z" fill="none" stroke="currentColor" stroke-opacity=".7"/>`;
m.innerHTML = svg;

// ---- falling petals
for (let i = 0; i < 9; i++) {
  const p = document.createElement('i');
  p.className = 'petal';
  p.style.left = Math.random() * 100 + 'vw';
  p.style.setProperty('--x', (Math.random() * 120 - 60) + 'px');
  p.style.animationDuration = 9 + Math.random() * 9 + 's';
  p.style.animationDelay = -Math.random() * 18 + 's';
  body.appendChild(p);
}

// ---- music: assets/music.mp3; button hides itself if the file is missing
let playing = false;
audio.addEventListener('error', () => (musicBtn.hidden = true));
function play() { audio.play().then(() => { playing = true; musicBtn.classList.add('on'); }).catch(() => {}); }
function pause() { audio.pause(); playing = false; musicBtn.classList.remove('on'); }
musicBtn.addEventListener('click', () => (playing ? pause() : play()));

// ---- open the palace doors
const gate = document.querySelector('.gate');
gate.addEventListener('keydown', e => (e.key === 'Enter' || e.key === ' ') && gate.click());
gate.addEventListener('click', () => {
  body.classList.add('open');
  play();
  setTimeout(() => { body.classList.remove('locked'); body.classList.add('done'); }, 2300);
}, { once: true });

// ---- scroll reveal
const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add('in')), { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

// ---- countdown to the first event on this page
const target = new Date(body.dataset.date).getTime();
const cd = document.querySelector('.countdown');
function tick() {
  const ms = Math.max(0, target - Date.now());
  const v = [ms / 864e5, ms / 36e5 % 24, ms / 6e4 % 60, ms / 1e3 % 60].map(n => String(Math.floor(n)).padStart(2, '0'));
  cd.querySelectorAll('b').forEach((b, i) => (b.textContent = v[i]));
}
tick(); setInterval(tick, 1000);
