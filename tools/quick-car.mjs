// Second half of making a car's quick copy: node tools/quick-car.mjs <file from packOwn in carload.js, or an older copy> <copy to write>
// The same triangles, with each repeated corner kept once. Each number is written as its difference from the one before, the four bytes of all of
// them apart: that makes the file a third smaller and is undone exactly (quick in carload.js). Checks that everything reads back bit for bit.
import fs from 'fs';import zlib from 'zlib';
const b=zlib.gunzipSync(fs.readFileSync(process.argv[2]));const n=b.readUInt32LE(0),h=JSON.parse(b.subarray(4,4+n)),from=(4+n+3)&~3;
const parts=[];let len=0;const put=(x)=>{const gap=(4-(len&3))&3,at=len+gap;parts.push(Buffer.alloc(gap),Buffer.from(x.buffer,x.byteOffset,x.byteLength));len=at+x.byteLength;return{at,n:x.length,type:x.constructor.name}};
let c0=0,c1=0,bad=0;
for(const g of h.car.geos){if(g.index)continue;const names=Object.keys(g.attrs),A=names.map(k=>{const a=g.attrs[k].a;if(a.type!=='Float32Array')throw a.type;const s=from+a.at;return{k:g.attrs[k].n,u:new Uint32Array(b.buffer.slice(b.byteOffset+s,b.byteOffset+s+a.n*4))}});
 const cnt=A[0].u.length/A[0].k,W=A.reduce((s,a)=>s+a.k,0),size=1<<Math.ceil(Math.log2(cnt*2+2)),T=new Int32Array(size).fill(-1),ix=new Uint32Array(cnt),src=new Uint32Array(cnt);let m=0;
 for(let i=0;i<cnt;i++){let q=2166136261;for(const a of A)for(let j=0;j<a.k;j++)q=Math.imul(q^a.u[i*a.k+j],16777619)^(q>>>13);q=(q^(q>>>16))&(size-1);
  for(;;){const v=T[q];if(v<0){T[q]=m;src[m]=i;ix[i]=m++;break}const s=src[v];let ok=true;for(const a of A){for(let j=0;j<a.k;j++)if(a.u[i*a.k+j]!==a.u[s*a.k+j]){ok=false;break}if(!ok)break}if(ok){ix[i]=v;break}q=(q+1)&(size-1)}}
 names.forEach((k,x)=>{const a=A[x],o=new Uint32Array(m*a.k);for(let v=0;v<m;v++)for(let j=0;j<a.k;j++)o[v*a.k+j]=a.u[src[v]*a.k+j];for(let i=0;i<cnt;i++)for(let j=0;j<a.k;j++)if(o[ix[i]*a.k+j]!==a.u[i*a.k+j])bad++;g.attrs[k].a=put(new Float32Array(o.buffer))});
 g.index={a:put(m<65536?Uint16Array.from(ix):ix),n:1};c0+=cnt;c1+=m}
const V={Float32Array:4,Uint32Array:4,Uint16Array:2},all=[b,Buffer.concat(parts)],out=[];len=0;let moved=0;
for(const g of h.car.geos){const old=g.index.a.type&&g.index.a.at!==undefined&&!parts.length,from0=old?from:0,B=old?all[0]:all[1];
 for(const [k,a] of [...Object.entries(g.attrs),['index',g.index]]){const x=a.a,w=V[x.type],sz=k==='index'?1:a.n;if(!w)throw x.type;const raw=Buffer.from(B.subarray(from0+x.at,from0+x.at+x.n*w)),u=w===4?new Uint32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)):new Uint16Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
  let bytes=raw;const plain=k==='uv';if(!plain){const cnt=x.n/sz;bytes=Buffer.alloc(raw.length);for(let c=0;c<sz;c++){let last=0;for(let i=0;i<cnt;i++){const v=u[i*sz+c];let d=w===4?(v-last)|0:((v-last)<<16)>>16;last=v;d=((d<<1)^(d>>31))>>>0;for(let q=0;q<w;q++)bytes[(c*w+q)*cnt+i]=(d>>>(8*q))&255}}
   const y=new (w===4?Uint32Array:Uint16Array)(x.n);for(let c=0;c<sz;c++){let last=0;for(let i=0;i<cnt;i++){let d=0;for(let q=0;q<w;q++)d|=bytes[(c*w+q)*cnt+i]<<(8*q);d=(d>>>1)^-(d&1);last=(last+d)|0;y[i*sz+c]=last}}for(let i=0;i<x.n;i++)if(y[i]!==u[i])bad++;moved+=x.n}
  const gap=(4-(len&3))&3;out.push(Buffer.alloc(gap),bytes);a.a={at:len+gap,n:x.n,type:x.type,...(plain?{}:{by:sz})};len+=gap+bytes.length}}
parts.splice(0,parts.length,...out);h.made=JSON.stringify([2,JSON.parse(h.made)[1]]);console.log('numbers written as differences',moved);
const head=Buffer.from(JSON.stringify(h)),l=Buffer.alloc(4);l.writeUInt32LE(head.length);const raw=Buffer.concat([l,head,Buffer.alloc((4-(head.length&3))&3),...parts]);
if(bad)throw new Error('corners differ');const t=performance.now(),z=zlib.gzipSync(raw,{level:9});fs.writeFileSync(process.argv[3],z);const t2=performance.now();zlib.gunzipSync(z);
console.log('corners',c0,'kept',c1,'wrong',bad,'raw MB',(raw.length/1e6).toFixed(1),'gz MB',(z.length/1e6).toFixed(1),'unzip ms',Math.round(performance.now()-t2));
