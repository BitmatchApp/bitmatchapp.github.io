// Without JavaScript the three previews are ordinary linked figures.
const gallery = document.querySelector('.gallery');
const switcher = gallery.querySelector('.switcher');
const buttons = [...switcher.querySelectorAll('button')];
const figures = buttons.map(button => document.getElementById(button.dataset.device));
const phone = matchMedia('(max-width: 640px)');
let chosen = false;
let selected = -1;

function select(index) {
  if (buttons[index].hidden) index = buttons.findIndex(button => !button.hidden);
  selected = index;
  buttons.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === index));
    figures[i].hidden = i !== index;
  });
  switcher.hidden = buttons.filter(button => !button.hidden).length < 2;
  gallery.hidden = index < 0;
}

const viewer = document.createElement('dialog');
const large = new Image();
const closeViewer = document.createElement('button');
closeViewer.type = 'button';
closeViewer.textContent = 'Close';
viewer.append(closeViewer);
document.body.append(viewer);
viewer.addEventListener('click', () => viewer.close());
viewer.addEventListener('close', () => large.remove());

buttons.forEach((button, i) => {
  button.addEventListener('click', () => {
    chosen = true;
    select(i);
  });
  button.addEventListener('keydown', event => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const available = buttons.filter(b => !b.hidden);
    const next = available[(available.indexOf(button) + step + available.length) % available.length];
    next.focus();
    next.click();
  });
  const link = figures[i].querySelector('.shot');
  const shot = link.querySelector('img');
  function hideMissing() {
    button.hidden = true;
    select(selected < 0 ? 0 : selected);
  }
  shot.addEventListener('error', hideMissing);
  if (shot.complete && !shot.naturalWidth) hideMissing();
  link.addEventListener('click', event => {
    if (!viewer.showModal || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    large.alt = shot.alt;
    viewer.prepend(large);
    large.src = shot.currentSrc || shot.src;
    viewer.setAttribute('aria-label', shot.alt);
    viewer.showModal();
  });
});
function chooseDefault() {
  if (!chosen) select(phone.matches ? 2 : 0);
}
chooseDefault();
gallery.classList.add('enhanced');
phone.addEventListener('change', chooseDefault);

// Keep bookmarks to the mobile section and Homebrew command useful.
function revealSection() {
  const target = document.getElementById(location.hash.slice(1));
  const section = target?.closest('details');
  if (section) {
    section.open = true;
    section.scrollIntoView();
  }
}
window.addEventListener('hashchange', revealSection);
revealSection();

const command = document.querySelector('#brew');
const copy = document.querySelector('#copy');
const message = document.querySelector('#status');
copy.hidden = false;
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(command.textContent);
    message.textContent = 'Command copied.';
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren(command);
    message.textContent = 'Use your device’s Copy command to copy the selected text.';
  }
});

// Sparkle prepends the latest Mac release. Leave the working HTML link in
// place if the feed is absent, outdated or doesn't match our release naming.
async function updateDownload() {
  const response = await fetch('appcast.xml', { mode: 'same-origin' });
  if (!response.ok) return;

  const xml = new DOMParser().parseFromString(await response.text(), 'application/xml');
  const release = xml.querySelector('rss > channel > item');
  if (!release || xml.querySelector('parsererror')) return;

  const sparkle = 'http://www.andymatuschak.org/xml-namespaces/sparkle';
  const field = name => release.getElementsByTagNameNS(sparkle, name)[0]?.textContent.trim();
  const version = field('shortVersionString');
  const minimum = field('minimumSystemVersion');
  if (!/^\d+\.\d+\.\d+$/.test(version) || !/^\d+\.\d+(\.\d+)?$/.test(minimum)) return;

  const link = document.querySelector('.download');
  if (version.localeCompare(link.dataset.version, 'en', { numeric: true }) <= 0) return;
  const url = 'https://github.com/BitmatchApp/Bitmatch/releases/download/v' +
    version + '/BitMatch-' + version + '.dmg';
  if (release.querySelector('enclosure')?.getAttribute('url') !== url) return;

  link.href = url;
  link.dataset.version = version;
  document.querySelectorAll('.minimum').forEach(el => { el.textContent = minimum; });
}

if (location.protocol === 'https:' || location.protocol === 'http:') {
  updateDownload().catch(() => { /* Offline or invalid feed. Use the static release. */ });
}
