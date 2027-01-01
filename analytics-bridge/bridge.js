// Only the public Pages site can dispatch messages. Never forward raw URLs.
const site = 'https://bitmatchapp.github.io';
if (parent !== window) {
  let viewed = false;
  addEventListener('message', ({origin, source, data}) => {
    if (origin !== site || source !== parent || !data ||
        typeof data.path !== 'string' || !/^\/(?:iphone-ipad\/|guides\/(?:[a-z0-9-]+\.html)?|index\.html)?$/.test(data.path)) return;
    const body = {o:location.origin + data.path, sv:'0.1.3'};
    if (data.name) {
      if (!['Download','App Store','TestFlight click'].includes(data.name)) return;
      body.en = data.name;
    } else {
      if (viewed) return;
      viewed = true;
      if (typeof data.host === 'string' && /^[a-z0-9.-]{1,253}$/.test(data.host))
        body.r = 'https://' + data.host + '/';
    }
    fetch('/_vercel/insights/' + (body.en ? 'event' : 'view'), {
      method:'POST', credentials:'omit', referrerPolicy:'no-referrer', keepalive:true,
      headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
    }).catch(()=>{});
  });
  parent.postMessage('ready', site);
}
