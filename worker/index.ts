import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import home from "../content/home.html?raw";
import adminPage from "../content/admin.html?raw";
import { reservationsAPI, isAdmin } from "./reservations";
import { renderHome, robotsTxt, sitemapXml, llmsTxt } from "./site-seo.mjs";
import optimizedAssets from "./optimized-assets.json";
const optimized=(body:string)=>body.replace(/(href|src)="\/(style\.css|script\.js|admin\.js)"/g,(_match,attribute,file:keyof typeof optimizedAssets)=>`${attribute}="${optimizedAssets[file]}"`);
const pages={hu:optimized(renderHome(home,"hu")),en:optimized(renderHome(home,"en"))};
const ownerPanel=optimized(adminPage);
const resource=(body:string,type:string)=>new Response(body,{headers:{"Content-Type":type,"Cache-Control":"public, max-age=3600","X-Content-Type-Options":"nosniff"}});
const html=(body:string,status=200,noindex=false)=>new Response(body,{status,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-cache","X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin","Permissions-Policy":"camera=(), microphone=(), geolocation=()",...(noindex?{"X-Robots-Tag":"noindex, nofollow","Cache-Control":"no-store"}:{})}});
export default {
 fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
  const url=new URL(request.url);
  const dev=import.meta.env.DEV;
  if(url.pathname.startsWith('/api/booking/')||url.pathname.startsWith('/api/admin/'))return reservationsAPI(request,env,dev,ctx);
  if(url.pathname==='/admin'||url.pathname==='/admin/'){
   if(!isAdmin(request,env,dev)){
    if(!request.headers.get('oai-authenticated-user-id'))return html('<!doctype html><title>Owner sign-in</title><p><a href="/signin-with-chatgpt?return_to=%2Fadmin" target="_top">Sign in with ChatGPT to access the owner panel</a></p>',401,true);
    return html('<!doctype html><title>Owner sign-in</title><p>Access is restricted to the property owner.</p><p><a href="/">Return to the site</a></p>',403,true);
   }
   return html(ownerPanel,200,true)
  }
  if(url.pathname==='/robots.txt')return resource(robotsTxt,'text/plain; charset=utf-8');
  if(url.pathname==='/sitemap.xml')return resource(sitemapXml,'application/xml; charset=utf-8');
  if(url.pathname==='/llms.txt')return resource(llmsTxt,'text/plain; charset=utf-8');
  if(url.pathname==='/en/')return new Response(null,{status:301,headers:{Location:'/en'}});
  if(url.pathname==='/index.html'||url.pathname==='/hu'||url.pathname==='/hu/')return new Response(null,{status:301,headers:{Location:'/'}});
  if(url.pathname==='/'||url.pathname==='/en')return html(pages[url.pathname==='/en'?'en':'hu']);
  let binding = ctx.props?.CONNECTORS;
  if (dev && !binding && env.CONNECTORS) {
    const preview = env.CONNECTORS;
    const expiresAt = Date.now() + 60_000;
    binding = {
      async getContext() {
        if (Date.now() >= expiresAt) return { status: "request_context_expired" };
        return preview.getContext?.() ?? { status: "binding_unavailable" };
      },
      async invoke(connectorId, actionName, args) {
        if (Date.now() >= expiresAt) return { status: "request_context_expired", message: "This request has expired. Please try again." };
        return preview.invoke(connectorId, actionName, args);
      },
    };
  }
  return runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
 },
};
