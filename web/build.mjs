import { mkdir, copyFile } from 'node:fs/promises';
const output = new URL('./dist/',import.meta.url);
await mkdir(output,{recursive:true});
for (const file of ['index.html','styles.css','app.mjs','language.mjs','i18n.mjs'])
  await copyFile(new URL(file,import.meta.url),new URL(file,output));
