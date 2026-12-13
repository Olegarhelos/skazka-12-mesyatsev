const fs=require('node:fs'),path=require('node:path'),es=require('esbuild');
const dist=path.resolve(__dirname,'../../radar');
fs.mkdirSync(dist,{recursive:true});
const js=es.buildSync({
 entryPoints:[path.join(__dirname,'app.js')],bundle:true,write:false,
 target:'es2019',format:'iife',minify:true
}).outputFiles[0].text;
const page=fs.readFileSync(path.join(__dirname,'index.html'),'utf8')
 .replace('/*CODE*/',()=>js.replace(/<\/script/gi,'<\\/script'));
fs.writeFileSync(path.join(dist,'index.html'),page);
