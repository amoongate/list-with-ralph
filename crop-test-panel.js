(function(){
  const REAL = "https://emguqhnftdvhbufcddtz.supabase.co/storage/v1/object/public/listings/89-country-club-dr/3749f8ce-1230-49c3-a74e-9cf5790bd9fa.webp";
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:200;background:#ffe;border:2px solid #c00;padding:8px;font:12px monospace;max-width:420px';
  p.innerHTML = '<b>TEST PANEL</b><br>' +
    '<button id="t1">1 New post</button> <button id="t2">2 Sample to cover</button> <button id="t3">3 Sample to before</button> <button id="t4">4 Real photo as cover</button>' +
    '<div id="tout"></div>';
  document.body.appendChild(p);
  function sample(){
    return new Promise(r => {
      const c = document.createElement('canvas'); c.width = 3000; c.height = 2000;
      const x = c.getContext('2d');
      for(let i=0;i<6;i++) for(let j=0;j<4;j++){ x.fillStyle = `hsl(${(i*60+j*20)%360},60%,${40+j*8}%)`; x.fillRect(i*500,j*500,500,500); x.fillStyle='#fff'; x.font='bold 120px sans-serif'; x.fillText(i+','+j, i*500+120, j*500+300); }
      c.toBlob(b => r(new File([b], 'sample.jpg', {type:'image/jpeg'})), 'image/jpeg', 0.9);
    });
  }
  window.__show = () => { document.getElementById('tout').innerHTML = window.__uploads.map((u,i) => `#${i+1} ${u.type} ${u.w}x${u.h} ${Math.round(u.size/1024)}KB`).join('<br>') + '<br>cover=' + (bpImgs.cover_image||'').slice(0,40) + ' before=' + (bpImgs.before_image||'').slice(0,30); };
  document.getElementById('t1').onclick = () => { setView('blog'); openPost(null, 'story'); __show(); };
  document.getElementById('t2').onclick = async () => { bpUploadTarget = 'cover_image'; await bpUploadPicked([await sample()]); __show(); };
  document.getElementById('t3').onclick = async () => { bpUploadTarget = 'before_image'; await bpUploadPicked([await sample()]); __show(); };
  document.getElementById('t4').onclick = () => { bpImgs.cover_image = REAL; bpRenderImg('cover_image'); __show(); };
})();
