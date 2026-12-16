// Build immutable, minified public resources without changing the editable originals.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { transformSync } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const output=join(root,'public','optimized');
mkdirSync(output,{recursive:true});
const manifest={};
for(const name of ['style.css','script.js','admin.js']){
 const type=name.split('.').pop();
 const src=readFileSync(join(root,'public',name),'utf8');
 const input=type==='css'?src.replace(/url\((['"]?)assets\//g,'url($1/assets/'):src;
 const built=transformSync(input,{loader:type,minify:true,target:'es2022',legalComments:'inline'}).code;
 const hash=createHash('sha256').update(built).digest('hex').slice(0,16);
 const file=name.replace('.'+type,'-'+hash+'.'+type);
 writeFileSync(join(output,file),built);
 manifest[name]='/optimized/'+file;
 console.log(`${name}: ${Buffer.byteLength(src)} → ${Buffer.byteLength(built)} bytes`);
}
const active=new Set(Object.values(manifest).map(s=>s.split('/').pop()));
for(const file of readdirSync(output)) if(/^(style|script|admin)-[a-f0-9]{16}\.(css|js)$/.test(file)&&!active.has(file)) unlinkSync(join(output,file));
writeFileSync(join(root,'worker','optimized-assets.json'),JSON.stringify(manifest)+'\n');
