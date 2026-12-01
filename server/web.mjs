import { readFile } from 'node:fs/promises';

const assets={
  '/':['index.html','text/html; charset=utf-8'],
  '/assets/app.mjs':['assets/app.mjs','text/javascript; charset=utf-8'],
  '/assets/styles.css':['assets/styles.css','text/css; charset=utf-8'],
  '/assets/favicon.svg':['assets/favicon.svg','image/svg+xml'],
};

export async function registerWeb(app,{config,repository,verifyToken}) {
  const csp=["default-src 'none'","script-src 'self'","style-src 'self'","img-src 'self'",`connect-src 'self'${config.supabaseUrl?' '+new URL(config.supabaseUrl).origin:''}`,"form-action 'self'","base-uri 'none'","frame-ancestors 'none'","object-src 'none'"].join('; ');
  for(const [route,[file,type]] of Object.entries(assets)) {
    app.get(route,async(_req,reply)=>{
      let content;
      try {content=await readFile(new URL(`../dist/web/${file}`,import.meta.url));}
      catch {return reply.code(503).type('text/plain; charset=utf-8').send('Web build required: run pnpm build:web.');}
      return reply.header('Content-Security-Policy',csp).header('Referrer-Policy','no-referrer').type(type).send(content);
    });
  }
  app.get('/client-config',async()=>{
    let enabled=false;
    if(config.configured && config.supabaseUrl && config.publishableKey && repository && verifyToken) {
      try {enabled=await repository.ready();}catch{}
    }
    return {enabled,liveDelivery:false,auth:enabled?{url:config.supabaseUrl,publishableKey:config.publishableKey}:null};
  });
}
