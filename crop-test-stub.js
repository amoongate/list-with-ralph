// Test-only stand-in for Supabase: nothing here talks to the real database.
window.__uploads = [];
function __q(){
  const p = Promise.resolve({data:[], error:null, count:0});
  const h = { get(t,k){
    if(k==='then') return p.then.bind(p);
    if(k==='catch') return p.catch.bind(p);
    if(k==='maybeSingle'||k==='single') return () => Promise.resolve({data:null,error:null});
    return () => new Proxy({}, h);
  }};
  return new Proxy({}, h);
}
window.supabase = { createClient(){ return {
  auth: {
    getSession: async () => ({data:{session:{user:{email:'test@example.com'}}}, error:null}),
    getUser: async () => ({data:{user:{email:'test@example.com'}}, error:null}),
    onAuthStateChange(){ return {data:{subscription:{unsubscribe(){}}}}; },
    signInWithPassword: async () => ({error:null}), signOut: async () => ({})
  },
  from: () => __q(), rpc: () => __q(),
  storage: { from: () => ({
    upload: async (path, blob) => {
      const url = URL.createObjectURL(blob);
      const rec = {path, type:blob.type, size:blob.size, url};
      window.__uploads.push(rec);
      const im = new Image(); im.onload = () => { rec.w = im.naturalWidth; rec.h = im.naturalHeight; window.__show && __show(); }; im.src = url;
      return {data:{path}, error:null};
    },
    getPublicUrl: path => ({data:{publicUrl:(window.__uploads.find(u => u.path===path)||{}).url}})
  })}
};}};
