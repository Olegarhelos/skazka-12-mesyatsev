const fs=require('node:fs'),assert=require('node:assert/strict');
const {makeTracker,gray}=require('../../live/tracker.js');
const bytes=fs.readFileSync(0);
let offset=bytes.indexOf(10)+1;
const spec=JSON.parse(bytes.subarray(0,offset).toString());
function read(w,h){
 const a=gray(w,h);a.data.set(bytes.subarray(offset,offset+w*h));offset+=w*h;return a
}
const preview=read(960,540);
let track,failed=0,times=[];
for(const [label,w,h,corners,start] of spec){
 if(start)track=makeTracker(preview);
 const frame=read(w,h);
 let quad,n=0;
 const t=performance.now();
 do{quad=track(frame);n++}while(!quad&&start&&n<4);
 const ms=Math.round(performance.now()-t);
 if(!corners){assert.equal(quad,null);continue}
 const error=quad?Math.max(...quad.map(([x,y],i)=>Math.hypot(x*w-corners[i][0],y*h-corners[i][1]))):Infinity;
 if(!start)times.push(ms);
 if(start||error>3)console.log(label,'tries',n,'ms',ms,'max err',error.toFixed(2));
 if(error>5)failed++
}
console.log('tracking avg ms',times.reduce((a,b)=>a+b)/times.length,'failures',failed);
assert.equal(failed,0)
