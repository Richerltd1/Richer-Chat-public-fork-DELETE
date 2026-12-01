import { build } from 'esbuild';
import { copyFile,mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
await mkdir(new URL('../dist/web/assets/',import.meta.url),{recursive:true});
await build({absWorkingDir:fileURLToPath(new URL('../',import.meta.url)),tsconfigRaw:{},entryPoints:['web/app.mjs'],outfile:'dist/web/assets/app.mjs',bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,sourcemap:false,legalComments:'eof'});
for(const [from,to] of [['web/index.html','dist/web/index.html'],['web/styles.css','dist/web/assets/styles.css'],['prototype/favicon.svg','dist/web/assets/favicon.svg']])await copyFile(new URL('../'+from,import.meta.url),new URL('../'+to,import.meta.url));
process.stdout.write('Private-app web build complete. No deployment or live connection was made.\n');
