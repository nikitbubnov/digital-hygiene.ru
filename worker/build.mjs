import fs from 'node:fs';
const publicScripts=new Set(['emergency.js','learning.js','home-shared.js','refinement.js','upgrade-emergency.js','polish.js','access.js']);
const assets=Object.fromEntries(fs.readdirSync('assets').map(n=>[n,fs.readFileSync('assets/'+n).toString('base64')]));
// The root page uses assets/ when opened directly. The Worker serves those files beside the page.
const html=fs.readFileSync('index.html','utf8').replace(/(\b(?:src|href)=")assets\//g,'$1');
assets['index.html']=Buffer.from(html).toString('base64');
const landing=html.replace(/<script\b[^>]*\bsrc="([^"?]+)(?:\?[^"]*)?"[^>]*><\/script>/g,(tag,name)=>{
 if(name==='home-shared.js')return tag+'<script src="landing.js" defer></script>';
 return publicScripts.has(name)?tag:'';
});
assets['landing.html']=Buffer.from(landing).toString('base64');
const publicAssets=[...publicScripts,'landing.js','guide-font.ttf',...Object.keys(assets).filter(n=>n.endsWith('.css'))];
const release=JSON.parse(fs.readFileSync('worker/release-codes.json','utf8'));
if(new Set(release).size!==release.length||!release.every(h=>/^[a-f0-9]{64}$/.test(h)))throw Error('Invalid release batch');
fs.mkdirSync('dist/server',{recursive:true});
fs.writeFileSync('dist/server/index.js','const RELEASE_CODE_HASHES='+JSON.stringify(release)+';\nconst ASSETS='+JSON.stringify(assets)+';\nconst PUBLIC_ASSETS=new Set('+JSON.stringify(publicAssets)+');\n'+fs.readFileSync('worker/index.js','utf8'));
