// SBS V4.8.4 — preserve existing static assets and inject install metadata
// before a browser learns a generic Employee / Administrator application name.
import {handlePortalBranding} from './portal-branding.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
export function getPortalBrand(request){
 const url=new URL(request.url),p=url.searchParams;
 if(!['/','/index.html'].includes(url.pathname)||request.method!=='GET')return null;
 const role=p.get('portal');if(!['admin','employee'].includes(role)||(p.has('business')&&!UUID.test(p.get('business')||'')))return null;
 const short=(p.get('short')||String(p.get('company')||'').trim().split(/\s+/u).slice(0,2).map(x=>Array.from(x)[0]||'').join('').toUpperCase()).trim();
 if(!short||Array.from(short).length>30||/[\u0000-\u001f\u007f]/u.test(short))return null;
 const title=short+(role==='admin'?' Admin':'');
 const manifest='/portal-branding/manifest.webmanifest?'+new URLSearchParams({short,role,v:'2'});
 const icon='/portal-branding/icon.png?'+new URLSearchParams({short,size:'192',v:'2'});
 const markup='<meta name="application-name" content="'+esc(title)+'"><meta name="apple-mobile-web-app-title" content="'+esc(title)+'"><link rel="manifest" href="'+esc(manifest)+'"><link rel="icon" sizes="192x192" href="'+esc(icon)+'"><link rel="apple-touch-icon" sizes="192x192" href="'+esc(icon)+'">';
 return {title,markup};
}
export default {
 async fetch(request,env){
  const branding=await handlePortalBranding(request);if(branding)return branding;
  const brand=getPortalBrand(request);
  if(!brand)return env.ASSETS.fetch(request);
  // Always obtain the complete HTML for correct per-link metadata.
  const headers=new Headers(request.headers);headers.delete('if-none-match');headers.delete('if-modified-since');
  const asset=await env.ASSETS.fetch(new Request(request,{headers}));
  if(asset.status!==200||!(asset.headers.get('content-type')||'').includes('text/html'))return asset;
  const response=new Response(asset.body,asset);
  response.headers.set('Cache-Control','private, no-store');
  response.headers.delete('etag');response.headers.delete('content-length');
  return new HTMLRewriter()
    .on('head',{element(e){e.prepend(brand.markup,{html:true});}})
    .on('title',{element(e){e.setInnerContent(brand.title);}})
    .transform(response);
 }
};
