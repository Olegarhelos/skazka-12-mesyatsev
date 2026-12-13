const fs=require('fs'),path=require('path'),es=require('esbuild');
process.chdir(path.join(__dirname,'..'));
const home='../trail/',folder='test/';
const read=file=>fs.readFileSync(file,'utf8'),write=(file,src)=>fs.writeFileSync(file,src);
const b64=file=>fs.readFileSync(file).toString('base64');
const assets=Object.fromEntries(fs.readdirSync(home+'assets').map(n=>[n,b64(home+'assets/'+n)]));
const build=file=>es.buildSync({entryPoints:[path.resolve('src/'+file)],write:false,bundle:true,format:'iife',minify:true,legalComments:'inline',target:'es2019'}).outputFiles[0].text;
const sc=a=>a.replace(/<\/script/gi,'<\\/script');
const template=read('src/quest.html'),look=read('src/look.css'),planStyle=read('src/layout.css');
const web=template.replace('/*CSS*/',()=>look+'\n'+planStyle.split('#atlas{')[0])
  .replace('/*FILES*/',()=> 'window.getTracker=()=>window.MINDAR?.IMAGE||new Promise((res,rej)=>{const el=document.createElement("script");el.src="tracker.js";el.onload=()=>res(window.MINDAR.IMAGE);el.onerror=rej;document.head.append(el)})')
  .replace('<script>/*SCRIPT*/</script>','<script src="quest.js"></script>');
write(home+'index.html',web);write(home+'quest.js',build('main.js'));
const posters=read('src/posters.html').replace('/*ART*/',()=>JSON.stringify([0,1,2,3].map(i=>'data:image/png;base64,'+assets[i+'.png'])));
write(home+'posters.html',posters);
fs.mkdirSync(folder,{recursive:true});
if(fs.existsSync('class.png')){
  const init='window.pack='+JSON.stringify(assets)+';window.classReference="data:image/png;base64,'+b64('class.png')+'";window.getTracker=async()=>{if(!window.MINDAR?.IMAGE){'+read(home+'tracker.js')+'}return window.MINDAR.IMAGE}';
  const demo=template.replace('/*CSS*/',()=>look+'\n'+planStyle)
    .replace('<main id="game">',()=>read('src/plan.html')+'\n<main id="game" hidden>')
    .replace('/*FILES*/',()=>sc(init)).replace('/*SCRIPT*/',()=>sc(build('both.js')))+'\n<!-- '+read(home+'LICENSES.txt').replaceAll('--','- -')+' -->';
  write(home+'Classroom.html',demo);
  console.log('Local preview',demo.length);
}
fs.cpSync(home,folder+'trail/',{recursive:true});
write(folder+'trail/test.html',web.replace('window.getTracker=',()=>read('src/test.js')+'\nwindow.getTracker='));
console.log('Game and test assembled.');
