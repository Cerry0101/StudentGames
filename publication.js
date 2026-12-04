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

  async function gameMetric(name,body) {
    const result=await fetch(endpoint+'/rest/v1/rpc/arcade_game_'+name,{
      method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(body),
    });
    if(!result.ok) throw Error('Não foi possível atualizar o jogo.');
    return result.json();
  }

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
    const names = new Map();
    let entrypoint;
    const archive = unzipSync(new Uint8Array(await file.arrayBuffer()),{filter(entry){
      const path = entry.name.replaceAll('\\','/').replace(/^(\.\/)+/,'');
      if(path.endsWith('/')) return false;
      const parts = path.split('/');
      if(parts[0]==='__MACOSX' || ['.DS_Store','Thumbs.db','desktop.ini'].includes(parts.at(-1))) return false;
      const valid = parts.every(part=>/^[A-Za-z0-9_.,'!*$&@=;+() -]+$/.test(part)
        && part!=='.' && part!=='..' && !/[ .]$/.test(part));
      if(!valid) throw Error('Caminho inválido no ZIP: “'+entry.name+'”. Confira o nome do arquivo e das pastas no projeto.');
      if(names.has(path)) throw Error('Caminho duplicado no ZIP: “'+path+'”. Exporte o projeto novamente sem mesclar arquivos.');
      names.set(path,entry.name);
      expanded += entry.originalSize;
      entries += 1;
      if(entries>2500) throw Error('O ZIP contém mais de 2.500 arquivos.');
      if(expanded>200*1024*1024) throw Error('O ZIP ocupa mais de 200 MB depois de descompactado.');
      if(entry.originalSize>50*1024*1024) throw Error('O arquivo '+path+' ocupa mais de 50 MB dentro do ZIP descompactado.');
      if(parts.at(-1).toLowerCase()==='index.html') {
        if(entry.originalSize>1024*1024) throw Error('O index.html ocupa mais de 1 MB dentro do ZIP.');
        if(!entrypoint || parts.length<entrypoint.split('/').length) entrypoint=path;
      } else if(!Object.hasOwn(mime,path.split('.').pop().toLowerCase())) {
        throw Error('Arquivo não suportado no ZIP: '+path);
      }
      return true;
    }});
    if(!entrypoint) throw Error('O ZIP precisa ter o index.html da exportação Web do Construct 3.');
    const base=entrypoint.slice(0,entrypoint.lastIndexOf('/')+1);
    if([...names.keys()].some(path=>!path.startsWith(base))) throw Error('O ZIP contém arquivos fora da pasta do index.html. Exporte apenas um projeto.');
    const html = strFromU8(archive[names.get(entrypoint)]).replace(/^\uFEFF/,'');
    if(!html.trim()) throw Error('O index.html está vazio.');
    names.delete(entrypoint);
    const files = [...names].map(([path,zipPath])=>{
      const name=path.slice(base.length);
      if(/^(index\.json|cover\.(png|jpg|webp))$/i.test(name)) throw Error('O nome “'+path+'” está reservado pelo Arcade.');
      if(/\.html$/i.test(name)) throw Error('O ZIP contém mais de um index.html. Exporte apenas um projeto.');
      return [name,new Blob([archive[zipPath]],{type:mime[name.split('.').pop().toLowerCase()]})];
    });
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

  window.arcadePublication = {endpoint,key,baseFor,readCatalog,publish,gameMetric};
})();
