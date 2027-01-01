// GitHub Pages stays the public origin. Send only the public path, referring
// hostname, and a fixed click category to the isolated analytics frame.
(() => {
  if (location.origin !== 'https://bitmatchapp.github.io' || top !== window ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1' || navigator.webdriver) return;
  const origin = 'https://bitmatch-web-insights.vercel.app';
  const path = location.pathname.replace(/\/index\.html$/, '/');
  let host = '';
  try {
    const ref = new URL(document.referrer);
    if (/^https?:$/.test(ref.protocol) && ref.hostname !== location.hostname) host = ref.hostname;
  } catch {}
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.tabIndex = -1;
  frame.referrerPolicy = 'no-referrer';
  frame.title = 'Website analytics';
  const queue = [{path, host}];
  let ready = false;
  function send(data) {
    if (ready) frame.contentWindow.postMessage(data, origin);
    else queue.push(data);
  }
  addEventListener('message', event => {
    if (event.origin !== origin || event.source !== frame.contentWindow || event.data !== 'ready') return;
    ready = true;
    queue.splice(0).forEach(send);
  });
  frame.src = origin + '/';
  document.body.append(frame);
  function click(e) {
    if (!e.isTrusted || e.defaultPrevented || e.button !== (e.type === 'auxclick' ? 1 : 0)) return;
    const link = e.target.closest?.('a[href]');
    if (!link || link.protocol !== 'https:') return;
    if (link.hostname === 'testflight.apple.com') send({path,name:'TestFlight click'});
    else if (link.hostname === 'apps.apple.com') send({path,name:'App Store'});
    else if (link.hostname === 'github.com' && /\.dmg$/i.test(link.pathname)) send({path,name:'Download'});
  }
  document.addEventListener('click',click);
  document.addEventListener('auxclick',click);
})();
