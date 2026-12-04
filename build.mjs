import {copyFile, mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const categories = ['Aventura', 'Ação', 'Raciocínio', 'Outros'];
const tracks = ['games', 'robotica', 'designer', 'aplicativos'];
const demos = ['orbita', 'ilhas', 'circuito', 'dunas'];
const maxGame = 8 * 1024 * 1024;
const maxConstructZip = 12 * 1024 * 1024;
const maxCover = 2 * 1024 * 1024;
const output = new URL('./dist/', import.meta.url);
const source = new URL('./', import.meta.url);

await Promise.all(['play/', 'demos/', 'covers/'].map(dir => mkdir(new URL(dir, output), {recursive:true})));
await Promise.all(['index.html', 'style.css', 'app.js', 'teacher.js', 'publication.js', 'logo.png'].map(name => copyFile(new URL(name, source), new URL(name, output))));
await copyFile(new URL('node_modules/fflate/esm/browser.js',source),new URL('fflate.js',output));
await copyFile(new URL('node_modules/fflate/LICENSE',source),new URL('fflate-LICENSE.txt',output));

const demo = await readFile(new URL('demo.html',source),'utf8');
await Promise.all(demos.map((id,index) => writeFile(new URL('demos/'+id+'.json',output), JSON.stringify(demo.replace('DATA_THEME', String(index))))));

const catalog = [];
for (const filename of (await readdir(new URL('games/',source))).filter(name=>name.endsWith('.json')).sort()) {
  const id = filename.slice(0,-5);
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)) throw Error(filename+' tem um nome inválido.');
  const game = JSON.parse(await readFile(new URL('games/'+filename,source),'utf8'));
  const track = game.track ?? 'games';
  const format = game.format ?? 'html';
  if(
    typeof game.title !== 'string' || !game.title.trim() || game.title.length > 70 ||
    typeof game.author !== 'string' || !game.author.trim() || game.author.length > 70 ||
    !tracks.includes(track) || !categories.includes(game.category) || typeof game.featured!=='boolean' ||
    typeof game.date !== 'string' || !Number.isFinite(Date.parse(game.date)) ||
    !['html','construct3'].includes(format)
  ) throw Error(filename+' tem dados inválidos.');

  let html = game.html;
  if(format==='construct3'){
    const zip = game.zip;
    if(typeof zip!=='string' || !zip || zip.length>Math.ceil(maxConstructZip/3)*4) throw Error(filename+' tem um ZIP inválido.');
    const unpack = spawnSync(process.platform==='win32'?'py':'python3',[
      fileURLToPath(new URL('unpack_construct.py',source)),fileURLToPath(new URL('play/'+id+'/',output)),
    ],{input:zip,encoding:'utf8',maxBuffer:2*1024*1024});
    if(unpack.error) throw unpack.error;
    if(unpack.status!==0) throw Error(filename+': '+unpack.stderr);
    html = unpack.stdout;
  }
  if(typeof html!=='string' || !html.trim() || Buffer.byteLength(html)>maxGame) throw Error(filename+' tem um HTML inválido.');

  let cover = null;
  if (game.cover != null) {
    const image = typeof game.cover === 'string' && game.cover.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
    if(!image) throw Error(filename+' tem uma capa inválida.');
    const bytes = Buffer.from(image[2],'base64');
    const extensions = {png:'png',jpeg:'jpg',webp:'webp'};
    const valid = {
      png:bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),
      jpeg:bytes.subarray(0,3).equals(Buffer.from([255,216,255])),
      webp:bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP',
    };
    if(bytes.length>maxCover || !valid[image[1]]) throw Error(filename+' tem uma capa inválida.');
    cover = './covers/'+id+'.'+extensions[image[1]];
    await writeFile(new URL(cover,output),bytes);
  }

  await writeFile(new URL('play/'+filename,output),JSON.stringify(html));
  catalog.push({id,title:game.title.trim(),author:game.author.trim(),track,category:game.category,theme:categories.indexOf(game.category),date:game.date,featured:game.featured,cover,format});
}
catalog.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
await writeFile(new URL('catalog.json',output),JSON.stringify(catalog,null,2)+'\n');
