import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
for (const folder of ['server','scripts','tests','web']) {
  for (const name of await readdir(new URL(`../${folder}/`,import.meta.url))) {
    if (!name.endsWith('.mjs')) continue;
    const result = spawnSync(process.execPath,['--check',fileURLToPath(new URL(`../${folder}/${name}`,import.meta.url))],{stdio:'inherit'});
    if (result.status) process.exit(result.status);
  }
}
process.stdout.write('JavaScript syntax checks passed.\n');
