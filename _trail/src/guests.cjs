const fs=require('fs'),path=require('path'),es=require('esbuild'),crypto=require('crypto');
process.chdir(path.join(__dirname,'..'));
const home='../trail/',folder='test/trail/';
const read=file=>fs.readFileSync(file,'utf8'),write=(file,src)=>fs.writeFileSync(file,src);
const codes=require('../../qr.js'),route=require('./route.json');
async function build(){
 const {address}=await import('./pass.mjs');
 fs.mkdirSync(folder,{recursive:true});
 const bundle=testing=>es.buildSync({entryPoints:[path.resolve('src/go.js')],write:false,bundle:true,format:'iife',minify:true,legalComments:'inline',define:{'TEST_GUEST_SCANNER':String(testing)},target:'es2019'}).outputFiles[0].text;
 const game=bundle(false),hash=crypto.createHash('sha256').update(game).digest('hex').slice(0,9);
 const html=read('src/go.html').replace('/*STYLE*/',()=>read('src/go.css'));
 write(home+'go.js',game);write(home+'go.html',html.replace('/*GAME*/','go.js?v='+hash));
 write(home+'jsQR-LICENSE.txt',read(path.resolve(path.dirname(require.resolve('jsqr')),'../LICENSE')).trimEnd()+'\n');
 write(home+'codes.html',read('src/codes.html').replace('/*ROUTE*/',()=>JSON.stringify(route)).replace('/*ADDRESS*/',()=>JSON.stringify(address)));
 write('test/matrices.json',JSON.stringify(route.map(z=>codes.buildQrMatrix(address+'?q='+z.key).map(row=>Array.from(row)))));
 fs.cpSync(home,folder,{recursive:true});fs.copyFileSync('../qr.js','test/qr.js');
 write(folder+'simulate.js',bundle(true));
 write(folder+'sim.html',html.replace('/*GAME*/','simulate.js').replace('<script src=',()=>'<script>'+read('src/sim.js')+'</script><script src='));
 console.log('Guest quest',hash,game.length);
}
build().catch(e=>{console.error(e);process.exitCode=1});
