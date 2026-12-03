(() => {
  const endpoint = 'https://cayvwmufzacarbewwgak.supabase.co';
  const key = 'sb_publishable_i1BpVjQTZmxJ1Xu2LzMa-w_P3sDFX0j';
  const bucket = 'arcade-publications';
  const publicRoot = endpoint+'/storage/v1/object/public/'+bucket+'/';
  const mime = {
    js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',
    wasm:'application/wasm',bin:'application/octet-stream',data:'application/octet-stream',
    png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',avif:'image/avif',ico:'image/x-icon',
    webm:'video/webm',mp4:'video/mp4',ogg:'audio/ogg',oga:'audio/ogg',opus:'audio/ogg',m4a:'audio/mp4',mp3:'audio/mpeg',wav:'audio/wav',aac:'audio/aac',
    woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',otf:'font/otf',txt:'text/plain',csv:'text/csv',map:'application/json',webmanifest:'application/manifest+json',
  };

  function baseFor(id) { return publicRoot + id + '/'; }

  async function readCatalog() {
    const result = [];
    for(let offset=0;;offset+=500) {
      const response = await fetch(endpoint+'/rest/v1/arcade_publications?select=*&order=published_at.desc,id.desc&limit=500&offset='+offset,{
        headers:{apikey:key},cache:'no-store',
      });
      if(!response.ok) throw Error('Não foi possível consultar as publicações recentes.');
      const page = await response.json();
      result.push(...page.map(row=>({
        ...row,date:row.published_at,format:'construct3',source:'supabase',
        cover:row.cover ? baseFor(row.id)+row.cover : null,
      })));
      if(page.length<500) return result;
    }
  }

  async function prepareArchive(file, cover) {
    const {unzipSync,strFromU8} = await import('./fflate.js');
    let expanded = 0;
    let entries = 0;
    const names = new Set();
    const archive = unzipSync(new Uint8Array(await file.arrayBuffer()),{filter(entry){
      const path = entry.name;
      if(path.endsWith('/')) return false;
      const valid = path.split('/').every(part=>/^[\p{L}\p{N}_ .-]+$/u.test(part)
        && part!=='.' && part!=='..' && !/[ .]$/.test(part));
      if(!valid || names.has(path.toLowerCase())) throw Error('O ZIP contém um caminho inválido ou duplicado.');
      names.add(path.toLowerCase());
      expanded += entry.originalSize;
      entries += 1;
      if(entries>2500) throw Error('O ZIP contém mais de 2.500 arquivos.');
      if(expanded>200*1024*1024) throw Error('O ZIP ocupa mais de 200 MB depois de descompactado.');
      if(entry.originalSize>50*1024*1024) throw Error('O arquivo '+path+' ocupa mais de 50 MB dentro do ZIP descompactado.');
      if(path==='index.html') {
        if(entry.originalSize>1024*1024) throw Error('O index.html ocupa mais de 1 MB dentro do ZIP.');
      } else if(!Object.hasOwn(mime,path.split('.').pop().toLowerCase()) || /^cover\.(png|jpg|webp)$/i.test(path)) {
        throw Error('Arquivo não suportado no ZIP: '+path);
      }
      return true;
    }});
    if(!Object.hasOwn(archive,'index.html')) throw Error('O ZIP precisa ter um index.html na raiz.');
    const html = strFromU8(archive['index.html']).replace(/^\uFEFF/,'');
    if(!html.trim()) throw Error('O index.html está vazio.');
    delete archive['index.html'];
    if(Object.hasOwn(archive,'index.json')) throw Error('O arquivo index.json da raiz está reservado pelo Arcade.');
    const files = Object.entries(archive).map(([path,bytes])=>[path,new Blob([bytes],{type:mime[path.split('.').pop().toLowerCase()]})]);
    let coverName = null;
    if(cover.size) {
      const extension = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[cover.type];
      if(!extension) throw Error('Use uma capa PNG, JPEG ou WebP.');
      coverName = 'cover.'+extension;
      files.push([coverName,cover]);
    }
    files.push(['index.json',new Blob([JSON.stringify(html)],{type:'application/json'})]);
    return {files,coverName};
  }

  async function publish(metadata, file, cover, token, progress) {
    const id = crypto.randomUUID();
    const headers = {apikey:key,Authorization:'Bearer '+token};
    const {files,coverName} = await prepareArchive(file,cover);
    const objectUrl = endpoint+'/storage/v1/object/'+bucket;
    const stored = [];
    let catalogAttempted = false;
    try {
      for(let offset=0;offset<files.length;offset+=4) {
        const results = await Promise.allSettled(files.slice(offset,offset+4).map(async ([path,blob])=>{
          const key = id+'/'+path;
          const encodedPath = key.split('/').map(encodeURIComponent).join('/');
          const response = await fetch(objectUrl+'/'+encodedPath,{
            method:'POST',headers:{...headers,'Content-Type':blob.type},body:blob,
          });
          if(!response.ok) throw Error('Não foi possível enviar '+path+'.');
          stored.push(key);
        }));
        const failed = results.find(result=>result.status==='rejected');
        if(failed) throw failed.reason;
        progress(stored.length,files.length);
      }
      catalogAttempted = true;
      const response = await fetch(endpoint+'/rest/v1/arcade_publications',{
        method:'POST',headers:{...headers,'Content-Type':'application/json'},
        body:JSON.stringify({...metadata,id,cover:coverName}),
      });
      if(!response.ok) {
        catalogAttempted = false;
        throw Error('O arquivo foi enviado, mas o catálogo recusou a publicação.');
      }
      return {...metadata,id,format:'construct3',source:'supabase',date:new Date().toISOString(),cover:coverName ? baseFor(id)+coverName : null};
    } catch(error) {
      if(!catalogAttempted && stored.length) {
        await fetch(objectUrl,{method:'DELETE',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({prefixes:stored})}).catch(()=>{});
      }
      throw error;
    }
  }

  window.arcadePublication = {endpoint,key,baseFor,readCatalog,publish};
})();
