// Example entry point ONLY for an existing assets-only Cloudflare Worker.
// If the app already has a Worker entry point, import handlePortalBranding
// into that existing entry point instead of replacing its other logic.
import {handlePortalBranding} from './portal-branding.mjs';
export default {
  async fetch(request,env) {
    const branding=await handlePortalBranding(request);
    if(branding)return branding;
    return env.ASSETS.fetch(request);
  }
};
