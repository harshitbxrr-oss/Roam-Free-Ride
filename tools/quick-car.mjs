// Second half of making a car's quick copy: node tools/quick-car.mjs <file from packOwn in carload.js> <copy to write>
// The same triangles, with each repeated corner kept once; checks that every corner reads back bit for bit.
import fs from 'fs';import zlib from 'zlib';
const b=zlib.gunzipSync(fs.readFileSync(process.argv[2]));const n=b.readUInt32LE(0),h=JSON.parse(b.subarray(4,4+n)),from=(4+n+3)&~3;
const parts=[];let len=0;const put=(x)=>{const gap=(4-(len&3))&3,at=len+gap;parts.push(Buffer.alloc(gap),Buffer.from(x.buffer,x.byteOffset,x.byteLength));len=at+x.byteLength;return{at,n:x.length,type:x.constructor.name}};
let c0=0,c1=0,bad=0;
for(const g of h.car.geos){if(g.index)throw 1;const names=Object.keys(g.attrs),A=names.map(k=>{const a=g.attrs[k].a;if(a.type!=='Float32Array')throw a.type;const s=from+a.at;return{k:g.attrs[k].n,u:new Uint32Array(b.buffer.slice(b.byteOffset+s,b.byteOffset+s+a.n*4))}});
 const cnt=A[0].u.length/A[0].k,W=A.reduce((s,a)=>s+a.k,0),size=1<<Math.ceil(Math.log2(cnt*2+2)),T=new Int32Array(size).fill(-1),ix=new Uint32Array(cnt),src=new Uint32Array(cnt);let m=0;
 for(let i=0;i<cnt;i++){let q=2166136261;for(const a of A)for(let j=0;j<a.k;j++)q=Math.imul(q^a.u[i*a.k+j],16777619)^(q>>>13);q=(q^(q>>>16))&(size-1);
  for(;;){const v=T[q];if(v<0){T[q]=m;src[m]=i;ix[i]=m++;break}const s=src[v];let ok=true;for(const a of A){for(let j=0;j<a.k;j++)if(a.u[i*a.k+j]!==a.u[s*a.k+j]){ok=false;break}if(!ok)break}if(ok){ix[i]=v;break}q=(q+1)&(size-1)}}
 names.forEach((k,x)=>{const a=A[x],o=new Uint32Array(m*a.k);for(let v=0;v<m;v++)for(let j=0;j<a.k;j++)o[v*a.k+j]=a.u[src[v]*a.k+j];for(let i=0;i<cnt;i++)for(let j=0;j<a.k;j++)if(o[ix[i]*a.k+j]!==a.u[i*a.k+j])bad++;g.attrs[k].a=put(new Float32Array(o.buffer))});
 g.index={a:put(m<65536?Uint16Array.from(ix):ix),n:1};c0+=cnt;c1+=m}
const head=Buffer.from(JSON.stringify(h)),l=Buffer.alloc(4);l.writeUInt32LE(head.length);const raw=Buffer.concat([l,head,Buffer.alloc((4-(head.length&3))&3),...parts]);
if(bad)throw new Error('corners differ');const t=performance.now(),z=zlib.gzipSync(raw,{level:9});fs.writeFileSync(process.argv[3],z);const t2=performance.now();zlib.gunzipSync(z);
console.log('corners',c0,'kept',c1,'wrong',bad,'raw MB',(raw.length/1e6).toFixed(1),'gz MB',(z.length/1e6).toFixed(1),'unzip ms',Math.round(performance.now()-t2));
