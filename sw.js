// SBS 4.0.0. No private records, HTML, tokens, or API responses are cached.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 let n={};try{n=e.data?.json()||{}}catch{}
 const u=new URL(n.url||'/',self.location.origin);
 if(u.origin!==self.location.origin)return;
 e.waitUntil(self.registration.showNotification('Sawoo Business Solutions',{body:'You have a new SBS update.',icon:'/sbs-icon-192.png',badge:'/sbs-icon-192.png',tag:String(n.tag||'sbs-update'),data:{url:u.href}}));
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 const url=new URL(e.notification.data?.url||'/',self.location.origin);
 if(url.origin!==self.location.origin)return;
 e.waitUntil((async()=>{const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});const existing=clients.find(c=>c.url===url.href);if(existing)return existing.focus();return self.clients.openWindow(url.href)})());
});
