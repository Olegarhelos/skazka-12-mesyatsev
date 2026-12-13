const path=require('path'),fs=require('fs'),es=require('esbuild');
const root=path.resolve(__dirname,'..');
const bundle=test=>es.buildSync({entryPoints:[path.join(__dirname,'app.js')],bundle:true,write:false,format:'iife',minify:true,target:'es2019',legalComments:'inline',define:{SIMULATOR:String(test)}}).outputFiles[0].text;
fs.writeFileSync(path.join(root,'winter/hunt.js'),bundle(false));
if(process.argv[2]){
 const out=path.resolve(process.argv[2]);fs.mkdirSync(out,{recursive:true});
 for(const name of ['index.html','winter','marks.html','sheep.pdf'])fs.cpSync(path.join(root,name),path.join(out,name),{recursive:true});
 fs.writeFileSync(path.join(out,'test.js'),bundle(true));
 const template=fs.readFileSync(path.join(root,'index.html'),'utf8');
 fs.writeFileSync(path.join(out,'test.html'),template.replace('<script src="winter/hunt.js">','<script src="mock.js"></script><script src="test.js">'));
}
