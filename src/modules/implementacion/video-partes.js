// Los enlaces firmados se usan únicamente en memoria. El archivo conserva sus bytes originales.
async function vlPlayParts(el,urls,mime,report){
 const blobs=[];
 for(const url of urls){
  if(!el.isConnected)return;
  const res=await fetch(url,{cache:'no-store'});
  if(!res.ok)throw Error('No se pudo descargar el video. Actualiza la página e inténtalo de nuevo.');
  blobs.push(await res.blob());
  report(Math.floor(blobs.length*100/urls.length));
 }
 if(el.isConnected)vlPlayBlob(el,new Blob(blobs,{type:mime}));
}
function vlPlayBlob(el,blob){
 const url=URL.createObjectURL(blob);
 const observer=new MutationObserver(()=>{
  if(!el.isConnected){URL.revokeObjectURL(url);observer.disconnect();}
 });
 observer.observe(document.body,{childList:true,subtree:true});
 el.src=url;
}
