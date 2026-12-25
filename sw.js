const C='tthcm-v3';
const FILES=['./','index.html','style.css','3d.css','data.js','app.js','install.js','logo.png','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
// Có mạng thì lấy bản mới, mất mạng thì dùng bản đã lưu
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  e.respondWith(fetch(e.request).then(r=>{
    if(r.ok||r.type==='opaque'){const x=r.clone();caches.open(C).then(c=>c.put(e.request,x));}
    return r;
  }).catch(()=>caches.match(e.request,{ignoreSearch:false})));
});
