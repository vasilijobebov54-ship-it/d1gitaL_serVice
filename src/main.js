import './style.css';
import { site } from './config/site.js';
import { tracks } from './config/tracks.js';
import { translations } from './config/translations.js';
import { mountPlayer } from './player.js';

const byId = (id) => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let language = 'en';
try {
  if (localStorage.getItem('morb1d.language') === 'ru') language = 'ru';
} catch {
  // The site can still switch languages if browser storage is unavailable.
}
const t = (key) => translations[language][key];
const sections = Array.from(document.querySelectorAll('main > section'));
const nav = byId('navigation');
const rail = document.querySelector('.section-rail');
const menu = document.querySelector('.menu-button');
const links = [];
const progress = document.querySelector('.page-progress');
for (const section of sections) {
  const primary = document.createElement('a');
  const indicator = document.createElement('a');
  primary.href = indicator.href = '#' + section.id;
  primary.dataset.text = section.id;
  indicator.dataset.label = section.id;
  const label = document.createElement('span');
  label.dataset.text = section.id;
  label.setAttribute('aria-hidden', 'true');
  indicator.append(label);
  nav.append(primary);
  rail.append(indicator);
  links.push(primary, indicator);
  const flare = document.createElement('div');
  flare.className = 'scene-flare';
  flare.setAttribute('aria-hidden', 'true');
  section.append(flare);
}

function showMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.dataset.label = open ? 'closeMenu' : 'openMenu';
  menu.setAttribute('aria-label', t(menu.dataset.label));
}
menu.addEventListener('click', () => showMenu(!nav.classList.contains('open')));
nav.addEventListener('click', (event) => {
  if (event.target.closest('a')) showMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    showMenu(false);
    menu.focus();
  }
});
matchMedia('(max-width: 760px)').addEventListener('change', () => showMenu(false));

let currentSection = -1;
let sectionFrame = 0;
function highlight(index) {
  if (index === currentSection) return;
  const section = sections[index];
  if (currentSection !== -1) {
    delete sections[currentSection].dataset.arrival;
    if (!reducedMotion.matches) section.dataset.arrival = index > currentSection ? 'forward' : 'reverse';
  }
  currentSection = index;
  for (const link of links) {
    if (link.hash === '#' + section.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
function updateActiveSection() {
  if (sectionFrame) return;
  sectionFrame = requestAnimationFrame(() => {
    sectionFrame = 0;
    const readingLine = window.innerHeight * 0.36;
    const active = sections.findLastIndex((section) => section.getBoundingClientRect().top <= readingLine);
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const completion = scrollable > 0 ? Math.max(0, Math.min(1, window.scrollY / scrollable)) : 0;
    progress.style.setProperty('--completion', completion);
    const atBottom = scrollable > 0 && window.scrollY >= scrollable - 2;
    highlight(atBottom ? sections.length - 1 : Math.max(active, 0));
  });
}
window.addEventListener('scroll', updateActiveSection, { passive: true });
window.addEventListener('resize', updateActiveSection);
reducedMotion.addEventListener('change', () => {
  for (const section of sections) delete section.dataset.arrival;
});
updateActiveSection();

for (const element of document.querySelectorAll('[data-brand]')) element.textContent = site.name;
byId('personality-type').textContent = site.personality;

const socialIcons = {
  discord: '<path d="M19.7 5.3a18 18 0 0 0-4.3-1.4l-.5 1a17 17 0 0 0-5.8 0l-.5-1a17 17 0 0 0-4.3 1.4C1.6 9.3.8 13.2 1.2 17a18 18 0 0 0 5.3 2.7l1.2-2a11 11 0 0 1-1.8-.9l.4-.3a13.6 13.6 0 0 0 11.4 0l.4.3a11 11 0 0 1-1.8.9l1.2 2a18 18 0 0 0 5.3-2.7c.5-4.4-.8-8.2-3.1-11.7zM8.5 14.5c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.9.9 1.8 2c0 1.1-.8 2-1.8 2zm7 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.9.9 1.8 2c0 1.1-.8 2-1.8 2z"/>',
  email: '<rect x="2.5" y="5" width="19" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m3.3 6 8.7 7 8.7-7" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  tiktok: '<path d="M15.4 2h3c.4 2.4 1.7 3.8 4 4.1v3.1a8.6 8.6 0 0 1-4-1.3v7.4a6.4 6.4 0 1 1-6.4-6.4c.4 0 .7 0 1 .1v3.2a3.3 3.3 0 1 0 2.4 3.1z"/>',
  soundcloud: '<path d="M1 12h1v5H1zm2-1h1v7H3zm2 0h1v7H5zm2-3h1v10H7zm2-2h1v12H9zm2 0a6 6 0 0 1 8 4.7 3.7 3.7 0 1 1 .7 7.3H11z"/>',
};
const socialNames = { discord: 'Discord', tiktok: 'TikTok', soundcloud: 'SoundCloud' };
const socials = document.querySelector('.socials');
for (const [service, icon] of Object.entries(socialIcons)) {
  const item = document.createElement('li');
  const destination = site.socials[service];
  const control = document.createElement(destination ? 'a' : 'span');
  control.className = 'social';
  if (destination) {
    control.href = service === 'email' && !destination.startsWith('mailto:') ? 'mailto:' + destination : destination;
  } else {
    control.setAttribute('role', 'link');
    control.setAttribute('aria-disabled', 'true');
  }
  control.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24">' + icon + '</svg>';
  const label = document.createElement('span');
  if (service === 'email') label.dataset.text = service;
  else label.textContent = socialNames[service];
  control.append(label);
  item.append(control);
  socials.append(item);
}

if (site.socials.soundcloud) {
  byId('own-music').href = site.socials.soundcloud;
  byId('own-music').hidden = false;
  byId('own-music-empty').hidden = true;
}

function setOptional(element, value) {
  element.textContent = value;
  element.hidden = !value;
}

const refreshPlayer = mountPlayer(document.querySelector('.player'), tracks, t, reducedMotion);
function applyLanguage() {
  document.documentElement.lang = language;
  document.title = site.name + ' — ' + t('pageTitle');
  document.querySelector('meta[name=description]').content = site.name + ' · ' + t('pageDescription');
  for (const element of document.querySelectorAll('[data-text]')) element.textContent = t(element.dataset.text);
  for (const element of document.querySelectorAll('[data-label]')) element.setAttribute('aria-label', t(element.dataset.label));
  for (const button of document.querySelectorAll('[data-lang]')) button.setAttribute('aria-pressed', String(button.dataset.lang === language));
  setOptional(byId('personal-statement'), site.personalStatement[language]);
  setOptional(byId('latin-quote'), site.latinQuote);
  setOptional(document.querySelector('.closing-line'), site.closingLine[language]);
  refreshPlayer();
}
for (const button of document.querySelectorAll('[data-lang]')) {
  button.addEventListener('click', () => {
    language = button.dataset.lang;
    try {
      localStorage.setItem('morb1d.language', language);
    } catch {
      // The language stays selected for this visit.
    }
    applyLanguage();
  });
}
applyLanguage();

const terminal = byId('terminal');
const trigger = document.querySelector('.terminal-trigger');
const terminalInput = byId('terminal-input');
const output = document.querySelector('.terminal-output');

trigger.addEventListener('click', () => {
  terminal.showModal();
  terminalInput.focus();
});
terminal.addEventListener('close', () => trigger.focus());
document.querySelector('.terminal-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const command = terminalInput.value.trim().toLowerCase();
  terminalInput.value = '';
  if (!command) return;
  if (command === 'clear') {
    output.replaceChildren();
    return;
  }
  const commands = {
    help: t('commandHelp'),
    whoami: site.name,
    neofetch: site.name + '@linux\n' + t('terminalSystem') + ': Arch Linux\n' +
      t('terminalInterface') + ': ' + t('terminalSimulated') + '\n\ni use arch btw',
  };
  const entry = document.createElement('div');
  entry.textContent = '❯ ' + command + '\n' +
    (Object.hasOwn(commands, command) ? commands[command] : t('unknownCommand')) + '\n';
  output.append(entry);
  output.scrollTop = output.scrollHeight;
});

const cursor = document.querySelector('.cursor');
const desktopMotion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
let cursorFrame = 0;
let targetX = 0;
let targetY = 0;
let x = 0;
let y = 0;
function followPointer() {
  cursorFrame = 0;
  x += (targetX - x) * 0.33;
  y += (targetY - y) * 0.33;
  cursor.style.transform = 'translate(' + (x - 15) + 'px,' + (y - 15) + 'px)';
  if (Math.abs(targetX - x) + Math.abs(targetY - y) > 0.3) cursorFrame = requestAnimationFrame(followPointer);
}
function hidePointer() {
  cursor.classList.remove('visible', 'pressed');
  document.documentElement.classList.remove('custom-cursor');
  cancelAnimationFrame(cursorFrame);
  cursorFrame = 0;
}
document.addEventListener('pointermove', (event) => {
  if (!desktopMotion.matches || event.pointerType !== 'mouse' || terminal.open || event.target.closest('input')) {
    hidePointer();
    return;
  }
  targetX = event.clientX;
  targetY = event.clientY;
  if (!cursor.classList.contains('visible')) {
    x = targetX;
    y = targetY;
  }
  cursor.classList.add('visible');
  document.documentElement.classList.add('custom-cursor');
  cursor.classList.toggle('interactive', Boolean(event.target.closest('a, button, .swipeable')));
  if (!cursorFrame) cursorFrame = requestAnimationFrame(followPointer);
});
document.documentElement.addEventListener('pointerleave', hidePointer);
window.addEventListener('blur', hidePointer);
desktopMotion.addEventListener('change', hidePointer);
document.addEventListener('pointerdown', () => cursor.classList.add('pressed'));
document.addEventListener('pointerup', () => cursor.classList.remove('pressed'));
trigger.addEventListener('click', hidePointer);

if (!reducedMotion.matches) {
  const reveal = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove('pending');
      reveal.unobserve(entry.target);
    }
  }, { threshold: 0.1 });
  for (const element of document.querySelectorAll('.reveal')) {
    if (element.getBoundingClientRect().top < window.innerHeight) continue;
    element.classList.add('pending');
    reveal.observe(element);
  }
  document.addEventListener('focusin', (event) => event.target.closest('.reveal')?.classList.remove('pending'));
}

const sculpture = document.querySelector('.sculpture-canvas');
import('./sculpture.js')
  .then(({ mountSculpture }) => mountSculpture(sculpture, reducedMotion))
  .catch(() => { /* The still image remains visible if initialization fails. */ });
