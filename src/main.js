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
const main = byId('main');
const terminal = byId('terminal');

const links = sections.map((section) => {
  const link = document.createElement('a');
  link.href = '#' + section.id;
  link.dataset.text = section.id;
  nav.append(link);
  return link;
});

function positionNavHighlight() {
  const active = nav.querySelector('[aria-current="page"]');
  if (!active) return;
  nav.style.setProperty('--active-x', active.offsetLeft + 'px');
  nav.style.setProperty('--active-y', active.offsetTop + 'px');
  nav.style.setProperty('--active-width', active.offsetWidth + 'px');
  nav.style.setProperty('--active-height', active.offsetHeight + 'px');
  nav.classList.add('has-highlight');
}

const navSize = new ResizeObserver(positionNavHighlight);
navSize.observe(nav);
for (const link of links) navSize.observe(link);

let currentSection;
let pendingSection;
let screenTransition;

function focusHeading(section) {
  const heading = byId(section.getAttribute('aria-labelledby'));
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

function showSection({ focus = false } = {}) {
  const section = sections.find(({ id }) => '#' + id === location.hash) ?? sections[0];
  if (section === pendingSection) return;
  if (section === currentSection && !pendingSection) {
    if (focus) focusHeading(section);
    return;
  }

  screenTransition?.skipTransition();
  screenTransition = undefined;
  pendingSection = undefined;
  if (section === currentSection) {
    if (focus) focusHeading(section);
    return;
  }

  const backwards = sections.indexOf(section) < sections.indexOf(currentSection);
  main.dataset.direction = backwards ? 'backward' : 'forward';

  function update() {
    if (terminal.open) terminal.close();
    for (const screen of sections) screen.hidden = screen !== section;
    section.scrollTop = 0;
    main.dataset.activeSection = section.id;
    currentSection = section;
    for (const link of links) {
      if (link.hash === '#' + section.id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    positionNavHighlight();
    if (focus) focusHeading(section);
  }

  if (!currentSection || reducedMotion.matches || terminal.open || document.hidden || !document.startViewTransition) {
    main.dataset.transition = 'fade';
    update();
    return;
  }

  main.dataset.transition = 'crossfade';
  pendingSection = section;
  const transition = document.startViewTransition(() => {
    if (screenTransition !== transition) return;
    pendingSection = undefined;
    update();
  });
  screenTransition = transition;
  // A capture can be skipped when a newer navigation arrives or the tab is hidden.
  void transition.ready.catch(() => {});
  function finish() {
    if (screenTransition === transition) screenTransition = undefined;
  }
  void transition.finished.then(finish, finish);
}

reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) screenTransition?.skipTransition();
});

function handleNavigation(event) {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  if (link.hash === '#main') {
    event.preventDefault();
    showSection({ focus: true });
  } else if (sections.some(({ id }) => '#' + id === link.hash)) {
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    showSection({ focus: true });
  }
}

document.addEventListener('click', handleNavigation);
window.addEventListener('popstate', () => showSection({ focus: true }));
window.addEventListener('hashchange', () => showSection());
showSection();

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

const trigger = document.querySelector('.terminal-trigger');
const terminalInput = byId('terminal-input');
const output = document.querySelector('.terminal-output');

trigger.addEventListener('click', () => {
  terminal.showModal();
  terminalInput.focus();
});
terminal.addEventListener('close', () => {
  if (currentSection.id === 'interests') trigger.focus();
});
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

const sculpture = document.querySelector('.sculpture-canvas');
import('./sculpture.js')
  .then(({ mountSculpture }) => mountSculpture(sculpture, reducedMotion))
  .catch(() => { /* The still image remains visible if initialization fails. */ });
