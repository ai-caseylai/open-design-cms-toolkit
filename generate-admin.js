#!/usr/bin/env node
/**
 * Open Design CMS — Admin Page Generator
 *
 * Reads an Open Design HTML file and generates a CMS admin page
 * with form-based editor + live preview.
 *
 * Usage:
 *   node generate-admin.js index.html > admin/index.html
 *
 * The generator:
 *   1. Extracts the `var translations = {...}` object from the HTML
 *   2. Creates a CMS admin that edits content via JSON files
 *   3. Generates a live preview that matches the website style
 */

const fs = require("fs");

const ADMIN_HTML = (projectName, allSections, previewCSS, previewSections) => `<!DOCTYPE html>
<html lang="zh-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${projectName} CMS</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,sans-serif;background:#1a1a2e;color:#eee;display:flex;height:100vh;overflow:hidden}
#editorPanel{width:480px;min-width:480px;height:100vh;overflow-y:auto;background:#16213e;display:flex;flex-direction:column}
#editorPanel header{background:#0f3460;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;flex-shrink:0}
#editorPanel header h1{font-size:.9rem;color:#fff}
.btn{padding:6px 12px;border:0;border-radius:4px;cursor:pointer;font-size:.78rem;font-weight:600}
.btn-save{background:#1a936f;color:#fff}
.btn-logout{background:#e94560;color:#fff}
.tabs{display:flex;gap:2px;flex-wrap:wrap;padding:8px 12px 0;flex-shrink:0;overflow-y:auto;max-height:120px}
.tab{padding:5px 10px;border:0;border-radius:4px 4px 0 0;cursor:pointer;background:#1a1a3e;color:#aaa;font-size:.7rem}
.tab.active{background:#1a1a2e;color:#fff;font-weight:700}
#formArea{flex:1;overflow-y:auto;padding:0 12px 12px;background:#1a1a2e}
.panel{display:none}
.panel.active{display:block}
.row{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}
.fld{margin-bottom:8px}
.fld label{display:block;font-size:.7rem;font-weight:600;color:#999;margin-bottom:2px}
.fld input,.fld textarea{width:100%;padding:6px 8px;border:1px solid #333;border-radius:4px;font-size:.78rem;font-family:inherit;background:#0a0a1e;color:#ddd}
.fld textarea{min-height:50px;resize:vertical}
.status{padding:6px 12px;border-radius:4px;margin:8px 12px;display:none;font-size:.75rem;flex-shrink:0}
.status.show{display:block}
.status.ok{background:#1a3a2a;color:#8fdf8f}
.status.err{background:#3a1a1a;color:#df8f8f}
.login-box{max-width:400px;margin:80px auto;background:#16213e;padding:32px;border-radius:12px;text-align:center}
.login-box h2{margin-bottom:20px}
.login-box input{width:100%;padding:12px;border:1px solid #444;border-radius:6px;font-size:1rem;margin-bottom:12px;background:#0a0a1e;color:#ddd;text-align:center;letter-spacing:4px}
#previewFrame{flex:1;height:100vh;border:0;background:#fff}
</style>
</head>
<body>
<div id="loginScreen" style="position:fixed;inset:0;background:#1a1a2e;display:flex;align-items:center;justify-content:center;z-index:100">
  <div class="login-box">
    <h2>${projectName} 內容管理</h2>
    <input type="password" id="pwd" placeholder="請輸入管理密碼" onkeydown="if(event.key==='Enter')login()">
    <div style="display:flex;align-items:center;justify-content:center;gap:4px;margin:8px 0;font-size:.85rem;color:#aaa;white-space:nowrap"><input type="checkbox" id="rememberPwd" onchange="toggleRemember()" style="flex-shrink:0"><span style="flex-shrink:0">記住密碼</span></div>
    <button class="btn btn-save" style="width:100%;padding:10px" onclick="login()">登入</button>
    <div id="loginErr" style="color:#e94560;margin-top:10px;display:none;font-size:.85rem">密碼錯誤</div>
  </div>
</div>
<div id="app" style="display:none;width:100%;height:100vh">
  <div id="editorPanel">
    <header><h1>${projectName} CMS</h1><div style="display:flex;gap:6px"><button class="btn btn-save" onclick="collectData();saveAll()">儲存</button><button class="btn btn-logout" onclick="logout()">登出</button></div></header>
    <div id="statusBar" class="status"></div>
    <div class="tabs" id="tabBar"></div>
    <div id="formArea"><form id="form"></form></div>
  </div>
  <iframe id="previewFrame"></iframe>
</div>
<script>
var API='__API_URL__',PASS='__PASSWORD__',sha={},data={'zh-TW':{},'en':{}},previewLang='zh-TW',tabMap={};
var SECTIONS=__SECTIONS__;
var PREVIEW_CSS=__PREVIEW_CSS__;
var PREVIEW_HTML=__PREVIEW_HTML__;

function esc(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function login(){
  if(document.getElementById('pwd').value===PASS){
    document.getElementById('loginScreen').style.display='none';
    document.getElementById('app').style.display='flex';
    if(document.getElementById('rememberPwd').checked)localStorage.setItem('odcms_pwd',PASS);
    loadAll();
  }else{document.getElementById('loginErr').style.display='block'}
}
function logout(){localStorage.removeItem('odcms_pwd');document.getElementById('loginScreen').style.display='flex';document.getElementById('app').style.display='none';document.getElementById('pwd').value=''}
function toggleRemember(){if(!document.getElementById('rememberPwd').checked)localStorage.removeItem('odcms_pwd')}
(function(){if(localStorage.getItem('odcms_pwd')===PASS){document.getElementById('pwd').value=PASS;document.getElementById('rememberPwd').checked=true;login()}})();

function status(msg,err){var s=document.getElementById('statusBar');s.textContent=msg;s.className='status show '+(err?'err':'ok');if(!err)setTimeout(function(){s.className='status'},3000)}

async function loadAll(){
  try{
    for(var l of['zh-TW','en']){
      var r=await fetch(API+'/content/'+l+'.json');
      var d=await r.json();
      if(d.sha)sha[l]=d.sha;
      data[l]=JSON.parse(d.content);
    }
    buildForm();updatePreview();status('已載入')
  }catch(e){status('載入失敗: '+e.message,true)}
}

async function saveAll(){
  try{
    for(var l of['zh-TW','en']){
      var c=JSON.stringify(data[l],null,2);
      var b=JSON.stringify({content:c,sha:sha[l],message:'Update via CMS',branch:'main'});
      var r=await fetch(API+'/content/'+l+'.json',{method:'PUT',headers:{'Content-Type':'application/json'},body:b});
      var d=await r.json();
      if(d.content)sha[l]=d.content.sha;
    }
    status('已儲存到 GitHub ✓')
  }catch(e){status('儲存失敗: '+e.message,true)}
}

function buildForm(){
  var tabBar=document.getElementById('tabBar'),form=document.getElementById('form');
  tabBar.innerHTML='';form.innerHTML='';
  var first=true;
  SECTIONS.forEach(function(sec){
    var btn=document.createElement('button');
    btn.className='tab'+(first?' active':'');
    btn.textContent=sec.label;
    btn.onclick=function(){switchTab(sec.id)};
    tabMap[sec.id]=btn;
    tabBar.appendChild(btn);
    var panel=document.createElement('div');
    panel.className='panel'+(first?' active':'');
    panel.id='panel-'+sec.id;
    panel.style.display=sec.label==='__HIDDEN__'?'none':'';

    if(sec.sub){sec.sub.forEach(function(sub){var t=document.createElement('div');t.style.cssText='font-size:.75rem;color:#e94560;margin:10px 0 6px';t.textContent=sub.label;panel.appendChild(t);renderFields(panel,sec.id,sub.keys,sub.id)})}
    else if(sec.path){renderFields(panel,sec.path,sec.keys)}
    else if(sec.keys){renderFields(panel,sec.id,sec.keys)}
    else{var obj=data['zh-TW'][sec.id];if(obj&&typeof obj==='object'){var keys=Object.keys(obj).filter(function(k){return typeof obj[k]==='string'});renderFields(panel,sec.id,keys)}}
    form.appendChild(panel);
    if(first)first=false;
  });
}

function renderFields(panel,section,keys,subId){
  keys.forEach(function(key){
    var realSub=(subId&&subId!=='_')?subId:null;
    var valZh,valEn;
    if(realSub){valZh=(data['zh-TW'][section]||{})[realSub]||{}[key]||'';valEn=(data['en'][section]||{})[realSub]||{}[key]||''}
    else if(section.indexOf('.')>-1){var p=section.split('.');valZh=((data['zh-TW'][p[0]]||{})[p[1]]||{})[key]||'';valEn=((data['en'][p[0]]||{})[p[1]]||{})[key]||''}
    else{valZh=(data['zh-TW'][section]||{})[key]||'';valEn=(data['en'][section]||{})[key]||''}
    var isLong=valZh.length>50||key.endsWith('d')||key.indexOf('desc')>-1||key.indexOf('subtitle')>-1;
    var prefix=realSub?section+'.'+realSub+'.':(section+'.');
    var zhTag=isLong?'<textarea data-lang="zh" data-key="'+prefix+key+'" oninput="collectData();updatePreview()">'+esc(valZh)+'</textarea>':'<input data-lang="zh" data-key="'+prefix+key+'" value="'+esc(valZh)+'" oninput="collectData();updatePreview()">';
    var enTag=isLong?'<textarea data-lang="en" data-key="'+prefix+key+'" oninput="collectData();updatePreview()">'+esc(valEn)+'</textarea>':'<input data-lang="en" data-key="'+prefix+key+'" value="'+esc(valEn)+'" oninput="collectData();updatePreview()">';
    var fld=document.createElement('div');fld.className='fld';
    fld.innerHTML='<label>'+key+'</label><div class="row"><div><span style="font-size:.6rem;color:#555">中文</span>'+zhTag+'</div><div><span style="font-size:.6rem;color:#555">EN</span>'+enTag+'</div></div>';
    panel.appendChild(fld);
  });
}

function switchTab(id){
  document.querySelectorAll('.tab').forEach(function(t){t.classList.remove('active')});
  document.querySelectorAll('.panel').forEach(function(p){p.classList.remove('active')});
  var b=tabMap[id];if(b)b.classList.add('active');
  var p=document.getElementById('panel-'+id);if(p)p.classList.add('active');
}

function collectData(){
  document.querySelectorAll('[data-lang]').forEach(function(el){
    var lang=el.dataset.lang,key=el.dataset.key,value=el.value;
    var parts=key.split('.'),obj=data[lang==='zh'?'zh-TW':'en'];
    for(var i=0;i<parts.length-1;i++){if(!obj[parts[i]])obj[parts[i]]={};obj=obj[parts[i]]}
    obj[parts[parts.length-1]]=value;
  });
  updatePreview();
}

var previewTimer;
window.addEventListener('message',function(e){
  if(e.data&&e.data.type==='switchPreviewLang'){previewLang=e.data.lang==='en'?'en':'zh-TW';updatePreview()}
  if(e.data&&e.data.type==='switchTab'){var t=tabMap[e.data.tab];if(t)t.click()}
});

function updatePreview(){
  clearTimeout(previewTimer);
  previewTimer=setTimeout(function(){
    var d=previewLang==='en'?data['en']:data['zh-TW'];
    var isZh=previewLang==='zh-TW';
    var html='<!DOCTYPE html><html lang="'+previewLang+'"><head><base href="__SITE_URL__"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+PREVIEW_CSS+'</style></head><body>';
    html+=PREVIEW_HTML.replace(/\\$\\{d\\.([^}]+)\\}/g,function(m,path){var parts=path.split('?.');var val=d;for(var i=0;i<parts.length;i++){val=val&&val[parts[i]];if(!val)break}return esc(val||'')});
    document.getElementById('previewFrame').srcdoc=html;
  },300);
}
</script>
</body>
</html>`;

// ----- Main -----
const htmlPath = process.argv[2];
if (!htmlPath) { console.error("Usage: node generate-admin.js index.html [project-name] [api-url] [site-url]"); process.exit(1); }

const html = fs.readFileSync(htmlPath, "utf-8");
const projectName = process.argv[3] || "My Site";

// Extract translations by finding the JSON-like structure
const transStart = html.indexOf("var translations = {");
const transEnd = html.indexOf("var currentLang", transStart);
if (transStart === -1 || transEnd === -1) {
  // Fallback: try to find by matching the translations block end
  const match = html.match(/var translations\s*=\s*(\{[\s\S]*?\});\s*var currentLang/);
  if (!match) { console.error("Could not find translations object in HTML"); process.exit(1); }
  var transStr = match[1];
} else {
  var transStr = html.substring(transStart + 21, transEnd).trim().replace(/;\s*$/, "");
}

// Parse the translations object using a safer approach
let zh = {}, en = {};
try {
  // Extract zh-TW and en blocks using regex
  const zhMatch = transStr.match(/'zh-TW'\s*:\s*(\{[\s\S]*?\}),\s*'en'\s*:/);
  const enMatch = transStr.match(/'en'\s*:\s*(\{[\s\S]*?\})\s*\}/);
  if (zhMatch) zh = JSON.parse(zhMatch[1].replace(/'/g, '"').replace(/,(\s*[}\]])/g, "$1"));
  if (enMatch) en = JSON.parse(enMatch[1].replace(/'/g, '"').replace(/,(\s*[}\]])/g, "$1"));
} catch(e) {
  console.error("Could not parse translations fully, using extracted keys only");
  // Fallback: extract keys from data-i18n attributes
  const i18nKeys = [...new Set([...html.matchAll(/data-i18n="([^"]+)"/g)].map(m => m[1]))];
  for (const key of i18nKeys) {
    const parts = key.split(".");
    let z = zh, e = en;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!z[parts[i]]) z[parts[i]] = {};
      if (!e[parts[i]]) e[parts[i]] = {};
      z = z[parts[i]]; e = e[parts[i]];
    }
    z[parts[parts.length-1]] = "";
    e[parts[parts.length-1]] = "";
  }
  console.error("Extracted " + i18nKeys.length + " i18n keys from HTML");
}

// Build sections array from translations structure
function buildSections(obj, prefix) {
  const sections = [];
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (typeof val === "string") continue;
    if (typeof val === "object" && !Array.isArray(val)) {
      const id = prefix ? prefix + "_" + key : key;
      const hasNestedObj = Object.values(val).some(v => typeof v === "object" && !Array.isArray(v));
      if (hasNestedObj) {
        // Has sub-objects - create sub-sections
        const subs = [];
        for (const subKey of Object.keys(val)) {
          if (typeof val[subKey] === "object" && !Array.isArray(val[subKey])) {
            const strKeys = Object.keys(val[subKey]).filter(k => typeof val[subKey][k] === "string");
            if (strKeys.length > 0) subs.push({ id: subKey, label: subKey, keys: strKeys });
          }
        }
        const strKeys = Object.keys(val).filter(k => typeof val[k] === "string");
        if (subs.length > 0) {
          sections.push({ id, label: key, sub: subs });
        } else if (strKeys.length > 0) {
          sections.push({ id, label: key, keys: strKeys });
        }
      } else {
        const strKeys = Object.keys(val).filter(k => typeof val[k] === "string");
        if (strKeys.length > 0) sections.push({ id, label: key, keys: strKeys });
      }
    }
  }
  return sections;
}

const sections = buildSections(zh, "");

// Extract CSS from HTML for preview
const cssMatch = html.match(/<style>([\s\S]*?)<\/style>/);
const previewCSS = cssMatch ? cssMatch[1]
  .replace(/`/g, "\\`").replace(/\$/g, "\\$")
  .replace(/\.site-nav\s*\{[^}]*position:\s*sticky[^}]*\}/g, '.nav{position:sticky;top:0;z-index:100;background:rgba(255,255,255,0.92);backdrop-filter:blur(16px);border-bottom:1px solid #e8e8e8;height:60px}')
  : "";

// Build preview HTML skeleton with data-binding
const previewHTML = `
<nav class="nav"><div class="container">
  <a href="#s-top" class="nav-brand" onclick="document.getElementById('s-top').scrollIntoView({behavior:'smooth'});return false"><img src="\${d.images?.logo_img}" style="width:32px;height:32px;object-fit:contain" onerror="this.style.display='none'"> \${d.nav?.home}</a>
  <ul class="nav-links">
    <li><a href="#s-top" onclick="document.getElementById('s-top').scrollIntoView({behavior:'smooth'});return false">\${d.nav?.home}</a></li>
    <li><a href="#s-products" onclick="document.getElementById('s-products').scrollIntoView({behavior:'smooth'});return false">\${d.nav?.product}</a></li>
    <li><a href="#s-features" onclick="document.getElementById('s-features').scrollIntoView({behavior:'smooth'});return false">\${d.nav?.cases}</a></li>
    <li><a href="#s-about" onclick="document.getElementById('s-about').scrollIntoView({behavior:'smooth'});return false">\${d.nav?.about}</a></li>
    <li><a href="#s-contact" class="nav-cta" onclick="document.getElementById('s-contact').scrollIntoView({behavior:'smooth'});return false">\${d.nav?.contact}</a></li>
    <li><div class="lang-switch"><button class="lang-btn active" onclick="parent.postMessage({type:'switchPreviewLang',lang:'zh'},'*')">中文</button><button class="lang-btn" onclick="parent.postMessage({type:'switchPreviewLang',lang:'en'},'*')">EN</button></div></li>
  </ul>
</div></nav>
<div id="s-top" onclick="parent.postMessage({type:'switchTab',tab:'hero'},'*')" style="cursor:pointer"><div class="container">
  <span class="tag">\${d.hero?.tag}</span>
  <h1>\${d.hero?.headline}</h1>
  <p>\${d.hero?.subtitle}</p>
  <div class="btn-group"><button class="btn btn-primary" onclick="document.getElementById('s-products').scrollIntoView({behavior:'smooth'})">\${d.hero?.cta1}</button><button class="btn btn-outline" onclick="document.getElementById('s-features').scrollIntoView({behavior:'smooth'})">\${d.hero?.cta2}</button></div>
  <img src="\${d.images?.hero_img}" style="margin-top:28px;max-width:100%;max-height:300px;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,0.12)" onerror="this.style.display='none'">
</div></div>
<div class="section" id="s-products" style="cursor:pointer" onclick="parent.postMessage({type:'switchTab',tab:'product'},'*')"><div class="container">
  <h2>\${d.product?.title}</h2><p class="subtitle">\${d.product?.subtitle}</p>
  <div class="card-grid">\${d.product?.basic?.name?'<div class="card"><img src="'+esc(d.product?.basic?.img||'')+'" style="max-width:100%;max-height:160px;border-radius:8px;margin-bottom:12px" onerror="this.style.display=\\'none\\'"><span class="p-tag">'+esc(d.product?.basic?.tag||'')+'</span><h3>'+esc(d.product?.basic?.name||'')+'</h3><p>'+esc(d.product?.basic?.desc||'')+'</p><div class="p-price">'+esc(d.product?.basic?.price||'')+'</div></div>':''}\${d.product?.smart?.name?'<div class="card"><img src="'+esc(d.product?.smart?.img||'')+'" style="max-width:100%;max-height:160px;border-radius:8px;margin-bottom:12px" onerror="this.style.display=\\'none\\'"><span class="p-tag">'+esc(d.product?.smart?.tag||'')+'</span><h3>'+esc(d.product?.smart?.name||'')+'</h3><p>'+esc(d.product?.smart?.desc||'')+'</p><div class="p-price">'+esc(d.product?.smart?.price||'')+'</div></div>':''}\${d.product?.comp?.name?'<div class="card"><img src="'+esc(d.product?.comp?.img||'')+'" style="max-width:100%;max-height:160px;border-radius:8px;margin-bottom:12px" onerror="this.style.display=\\'none\\'"><span class="p-tag">'+esc(d.product?.comp?.tag||'')+'</span><h3>'+esc(d.product?.comp?.name||'')+'</h3><p>'+esc(d.product?.comp?.desc||'')+'</p><div class="p-price">'+esc(d.product?.comp?.price||'')+'</div></div>':''}</div>
</div></div>
<div class="section" id="s-features" style="cursor:pointer" onclick="parent.postMessage({type:'switchTab',tab:'features'},'*')"><div class="container"><h2>\${d.features?.title}</h2><p class="subtitle">\${d.features?.subtitle}</p><div class="card-grid">\${d.features?.f1t?'<div class="card"><h3>'+esc(d.features.f1t)+'</h3><p>'+esc(d.features.f1d)+'</p></div><div class="card"><h3>'+esc(d.features.f2t)+'</h3><p>'+esc(d.features.f2d)+'</p></div><div class="card"><h3>'+esc(d.features.f3t)+'</h3><p>'+esc(d.features.f3d)+'</p></div><div class="card"><h3>'+esc(d.features.f4t)+'</h3><p>'+esc(d.features.f4d)+'</p></div><div class="card"><h3>'+esc(d.features.f5t)+'</h3><p>'+esc(d.features.f5d)+'</p></div><div class="card"><h3>'+esc(d.features.f6t)+'</h3><p>'+esc(d.features.f6d)+'</p></div>':''}</div></div></div>
<div class="section" id="s-about" style="cursor:pointer" onclick="parent.postMessage({type:'switchTab',tab:'about'},'*')"><div class="container"><h2>\${d.about?.title}</h2><p class="subtitle">\${d.about?.subtitle}</p><p>\${d.about?.mission1}</p></div></div>
<div class="cta-banner" id="s-cta" style="cursor:pointer" onclick="parent.postMessage({type:'switchTab',tab:'cta'},'*')"><div class="container"><h2>\${d.cta?.title}</h2><p>\${d.cta?.subtitle}</p><button class="btn" style="background:#fff;color:#1a936f" onclick="document.getElementById('s-contact').scrollIntoView({behavior:'smooth'})">\${d.cta?.btn}</button></div></div>
<div class="section" id="s-contact" style="cursor:pointer" onclick="parent.postMessage({type:'switchTab',tab:'contact'},'*')"><div class="container"><h2>\${d.contact?.title}</h2><p class="subtitle">\${d.contact?.subtitle}</p><p>Email: \${d.contact?.email} | Tel: \${d.contact?.phone}</p></div></div>
<footer class="footer" style="cursor:pointer" onclick="parent.postMessage({type:'switchTab',tab:'footer'},'*')"><div class="container"><div class="footer-grid"><div><p>\${d.footer?.tagline}</p></div><div><h4>\${d.footer?.products}</h4><p>\${d.footer?.p1} | \${d.footer?.p2} | \${d.footer?.p3}</p></div></div></div></footer>
`;

// Output
const apiUrl = process.argv[4] || "https://cms-proxy.REPLACE_ME.com";
const siteUrl = process.argv[5] || "https://REPLACE_ME.pages.dev";
const password = process.argv[6] || "admin123";

const output = ADMIN_HTML(projectName, JSON.stringify(sections), previewCSS, previewHTML)
  .replace(/__API_URL__/g, apiUrl)
  .replace(/__SITE_URL__/g, siteUrl)
  .replace(/__PASSWORD__/g, password)
  .replace(/__SECTIONS__/g, JSON.stringify(sections))
  .replace(/__PREVIEW_CSS__/g, JSON.stringify(previewCSS))
  .replace(/__PREVIEW_HTML__/g, JSON.stringify(previewHTML));

console.log(output);

// Also output content JSONs to stderr
const zhJSON = {};
const enJSON = {};
for (const sec of sections) {
  if (sec.keys && !sec.sub && !sec.path) {
    zhJSON[sec.id] = {}; enJSON[sec.id] = {};
    for (const k of sec.keys) { zhJSON[sec.id][k] = (zh[sec.id]||{})[k] || ""; enJSON[sec.id][k] = (en[sec.id]||{})[k] || ""; }
  }
}
// Add images
zhJSON.images = { hero_img: "", logo_img: "" };
enJSON.images = { hero_img: "", logo_img: "" };

require("fs").writeFileSync("content-zh-TW.json", JSON.stringify(zhJSON, null, 2));
require("fs").writeFileSync("content-en.json", JSON.stringify(enJSON, null, 2));
console.error("Generated: admin.html, content-zh-TW.json, content-en.json");
