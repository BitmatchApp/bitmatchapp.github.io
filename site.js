// Without JavaScript, all five views remain ordinary linked screenshots.
const gallery = document.querySelector('.gallery');
const phone = matchMedia('(max-width: 640px)');

// Each control owns its own selection. Changing devices leaves the other
// device's workflow intact, even when only one of its screenshots loads.
function bindChoices(group, initial) {
  const buttons = [...group.querySelectorAll('button')];
  let selected;
  const available = () => buttons.filter(b => !b.hidden);

  function show(button) {
    const choices = available();
    selected = choices.includes(button) ? button : choices[0];
    buttons.forEach(b => {
      const active = b === selected;
      b.setAttribute('aria-pressed', String(active));
      document.getElementById(b.getAttribute('aria-controls')).hidden = !active;
    });
    group.hidden = choices.length < 2;
  }

  buttons.forEach(button => {
    button.addEventListener('click', () => show(button));
    button.addEventListener('keydown', event => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const choices = available();
      const next = choices[(choices.indexOf(button) + step + choices.length) % choices.length];
      next.focus();
      next.click();
    });
  });
  show(initial);
  return {
    show,
    remove(id) {
      buttons.find(b => b.getAttribute('aria-controls') === id).hidden = true;
      show(selected);
      return Boolean(selected);
    }
  };
}

const switcher = gallery.querySelector('.switcher');
const defaultDevice = () => switcher.querySelector(phone.matches ? '[data-device=iphone]' : '[data-device=mac]');
const devices = bindChoices(switcher, defaultDevice());
// Once someone interacts with the gallery, keep that device on rotation.
const adapt = () => devices.show(defaultDevice());
phone.addEventListener('change', adapt);
gallery.addEventListener('click', () => phone.removeEventListener('change', adapt), { once: true });

const modes = new Map();
for (const group of gallery.querySelectorAll('.modes')) {
  modes.set(group.parentElement, bindChoices(group, group.querySelector('button')));
}
gallery.classList.add('enhanced');

const viewer = document.createElement('dialog');
const large = new Image();
const closeViewer = document.createElement('button');
closeViewer.type = 'button';
closeViewer.textContent = 'Close';
viewer.append(closeViewer);
document.body.append(viewer);
viewer.addEventListener('click', () => viewer.close());
viewer.addEventListener('close', () => large.remove());

for (const link of gallery.querySelectorAll('.shot')) {
  const shot = link.querySelector('img');
  function hideMissing() {
    const figure = link.closest('figure');
    const device = figure.parentElement;
    const choices = modes.get(device);
    if (choices && choices.remove(figure.id)) return;
    gallery.hidden = !devices.remove(choices ? device.id : figure.id);
  }
  shot.addEventListener('error', hideMissing, { once: true });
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
}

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
