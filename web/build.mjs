import { mkdir, copyFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
execFileSync(process.execPath,['node_modules/typescript/bin/tsc','-p','tsconfig.json'],{stdio:'inherit'});
const output=new URL('./dist/',import.meta.url);
const runtime=new URL('./.compiled/',import.meta.url);
await mkdir(output,{recursive:true});
for(const file of ['index.html','styles.css','app.mjs']) {
  await copyFile(new URL(file,import.meta.url),new URL(file,output));
  await copyFile(new URL(file,import.meta.url),new URL(file,runtime));
}
for(const file of ['language.mjs','i18n.mjs'])
  await copyFile(new URL(file,runtime),new URL(file,output));
