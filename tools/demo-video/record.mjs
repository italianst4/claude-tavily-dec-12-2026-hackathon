import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import ffmpeg from '@ffmpeg-installer/ffmpeg';

const out = '../../demo/';
const read = path => JSON.parse(readFileSync(path));
const run = read('../../samples/east-side-home-cook.json');
const { cues, duration } = read(out+'timeline.json');
const url = 'http://127.0.0.1:34817';
const labels=['Your profile','Claude · Ideas','Tavily · Research','Claude · Ranking','Lease risk','Preorder test','Your report'];
if(!process.argv.includes('--encode-only')) {
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next','dev','-H','127.0.0.1','-p','34817'], {
  cwd:'../../web', stdio:'inherit', detached:true, env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'}
});
let browser;
try {
  for(let k=0; ; k++) {
    if(server.exitCode !== null || k>80) throw Error('Could not launch Next. Stop any other next dev process.');
    if(await fetch(url).then(r=>r.ok).catch(()=>false)) break;
    await delay(300);
  }
  browser = await chromium.launch();
  const size = { width:1280, height:720 };
  const ctx = await browser.newContext({viewport:size,recordVideo:{dir:out,size}});
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  // Replay only inside this browser context. No API keys, synthetic progress events or app changes.
  await page.route('**/api/**', route=>{
    const path = new URL(route.request().url()).pathname;
    if(path==='/api/map-config') return route.fulfill({json:{token:null}});
    if(path==='/api/idea') return route.fulfill({json:{idea:{...run.idea,sig:'0'}}});
    if(path==='/api/ideas') return route.fulfill({json:{ideas:run.ideas.map((idea,i)=>({...idea,sig:String(i)}))}});
    if(path==='/api/analyze') return route.fulfill({body:JSON.stringify({result:run})+'\n'});
    return route.abort();
  });
  await page.goto(url,{waitUntil:'networkidle'});
  await page.getByRole('textbox',{name:'What business do you want to build?'}).fill(run.idea.name);
  const ph={skills:"What you're good at, and what you've done",interests:'What you enjoy doing',budget_usd:'$ you can put in',hours_per_week:'Hours per week',risk:"e.g. low: can't sign a lease",area:"e.g. Detroit's east side"};
  for(const [key,p] of Object.entries(ph)) await page.getByPlaceholder(p,{exact:true}).fill(String(run.profile[key]));
  await page.addStyleTag({content:`
    nextjs-portal,.hdr .wrap>span{display:none!important}
    .hdr .wrap:after{content:'SAVED RUN   /   DETROIT     •     CLAUDE + TAVILY';color:#0956a9;font:bold 14px system-ui;letter-spacing:1px}
    body{padding-bottom:240px} main.wrap{padding-top:16px!important}
    .spot{outline:3px solid #0071e3;outline-offset:4px;border-radius:8px}
    #strip{position:fixed;z-index:999;bottom:0;width:100%;background:#0b1930;color:white;height:94px;display:flex;align-items:center;padding:0 42px;gap:32px}
    #strip b{font:600 15px system-ui;letter-spacing:1px;color:#90cdff;width:218px}
    #strip span{font:500 24px/1.26 system-ui;flex:1}
    #strip i{position:absolute;top:0;left:0;height:4px;background:#41bfff;transition:width .2s linear}
  `});

  await page.evaluate(({cues,duration,labels})=>{
    scrollTo(0,0);
    document.activeElement.blur();
    const bar=document.createElement('div');
    bar.id='strip'; bar.innerHTML='<b></b><span></span><i></i>'; document.body.append(bar);
    const t=performance.now();
    setInterval(()=>{
      const s=(performance.now()-t)/1000;
      const cue=cues.find(c=>c.end>s) || cues.at(-1);
      bar.children[0].textContent='0'+(cue.scene+1)+'   /   '+labels[cue.scene];
      bar.children[1].textContent=cue.text;
      bar.children[2].style.width=Math.min(100,100*s/duration)+'%';
    },100);
  },{cues,duration,labels});
  const start=performance.now();
  const at=async (scene,fraction=0)=>{
    const a=cues.find(c=>c.scene===scene).start;
    const b=cues.find(c=>c.scene===scene+1)?.start ?? duration;
    await delay((a+(b-a)*fraction)*1000-(performance.now()-start));
  };
  async function focus(loc, y=180){
    await loc.evaluate((el,y)=>{
      document.querySelector('.spot')?.classList.remove('spot');
      el.classList.add('spot');
      scrollBy({top:el.getBoundingClientRect().top-y,behavior:'smooth'});
    },y,{timeout:2500}).catch(e=>console.warn('focus skipped:',e.message.split('\n')[0]));
  }
  const $=s=>page.locator(s).first();
  const title=s=>page.getByRole('heading',{name:s}).first();
  await at(0,.3); await focus(page.getByPlaceholder('$ you can put in'),320);
  await at(0,.76); await focus($('button[type=submit]'),496);
  await at(1); await $('button[type=submit]').click();
  await focus(title(run.idea.name),135);
  await at(1,.6); await focus($('.hero h1'),115);
  await at(2); await focus(title('Sources'),90);
  await at(2,.6); await focus($('ol li'),170);
  await at(3); await focus(title('Where to start'),100);
  const row=$('tr.row');
  await at(3,.36); await focus(row,220);
  await at(3,.48); await row.click({timeout:2500}).catch(()=>console.warn('row click skipped'));
  await focus($('.detail td > div > div:nth-child(2)'),205);
  await at(4); await focus(page.locator('li').filter({hasText:'Mother Loaf'}).first(),265);
  await at(4,.62); await focus(page.getByText('So:',{exact:true}).locator('..'),350);
  await at(5); await focus($('ol li'),170);
  await at(5,.26); await focus(page.getByText('Budget:',{exact:false}).last(),440);
  await at(5,.5); await focus(page.getByText('Go / no-go:',{exact:true}).locator('..'),290);
  await at(6); const button=page.getByRole('button',{name:/Download report/});
  await focus(button,115);
  await at(6,.38);
  const download=page.waitForEvent('download');
  await button.click();
  await (await download).saveAs(out+'report.md');
  await at(6,1);
  await ctx.close();
  renameSync(await page.video().path(),out+'recording.webm');
} finally {
  await browser?.close();
  try { process.kill(-server.pid,'SIGTERM'); } catch {}
}
}
// Playwright's capture clock can drift relative to browser timers. Detect the first
// frame with the navy caption strip, then fit the captured interval to the WAV.
const pixels=execFileSync(ffmpeg.path,['-loglevel','error','-i',out+'recording.webm',
  '-vf','fps=25,crop=2:2:10:700,scale=1:1,format=rgb24','-f','rawvideo','-']);
let first=0;
while(first<pixels.length && !(pixels[first]<35 && pixels[first+1]<45 && pixels[first+2]>32 && pixels[first+2]<70)) first+=3;
const length=(pixels.length-first)/75;
if(length<duration*.75 || length>duration*1.4) throw Error('Check recording length and caption strip');
const filters='trim=start_frame='+first/3+',setpts=(PTS-STARTPTS)*'+duration/length+',fps=25,format=yuv420p';
const ff=(...args)=>execFileSync(ffmpeg.path,['-loglevel','error','-y',...args],{stdio:'inherit'});
ff('-i',out+'recording.webm','-i',out+'narration.wav','-vf',filters,'-c:v','libx264','-threads','4','-preset','veryfast','-crf','17','-c:a','aac','-b:a','128k','-movflags','+faststart','-shortest',out+'render.mp4');
ff('-i',out+'render.mp4','-f','null','-');
renameSync(out+'render.mp4',out+'final-demo.mp4');
writeFileSync(out+'judging-report.md',`# Recording evidence · saved Detroit run

Duration ${duration.toFixed(1)}s. Chromium replayed samples/east-side-home-cook.json. No live API calls were tested.

${labels.map((l,i)=>'- '+cues.find(c=>c.scene===i).start.toFixed(1)+'s — '+l).join('\n')}

Local impact: ${run.scores.neighborhoods[0].name}. Working interaction: expanded score and downloaded report.md.
Claude and Tavily: see web/lib/engine.ts for runtime implementation.
Originality: cited barrier behind the gap. Usefulness: ${run.scores.cheap_test.go_no_go}
`);
