import {expect,test} from '@playwright/test';
const views=['90-day plan','Today','Track','Progress','Field guide','Profile'] as const;
const names:Record<typeof views[number],string>={'90-day plan':'2027 planner',Today:'Daily journal',Track:'Track & wellness',Progress:'Progress & calculators','Field guide':'Field guide',Profile:'Account & settings'};
for(const width of [320,390,480,768,1024,1440,1920]){
  test(`six views fit ${width}px in all three themes`,async({page},info)=>{
    await page.setViewportSize({width,height:900});
    await page.clock.setFixedTime(new Date('2027-01-01T06:30:00Z'));
    const errors:string[]=[];const external:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/fonts\.googleapis|fonts\.gstatic|firestore|identitytoolkit|securetoken|\/api\/library/.test(r.url()))external.push(r.url())});
    for(const theme of ['light','dark','amoled']){
      for(const view of views){
        await page.goto('/?view='+encodeURIComponent(view));
        await expect(page.locator('header.tempo-page-header').getByRole('heading',{name:names[view],exact:true,level:1})).toBeVisible();
        await expect(page.getByRole('heading',{level:1})).toHaveCount(1);
        if(view==='Track'||view==='90-day plan') await expect(page.locator('header.tempo-page-header').getByRole('tablist')).toHaveCount(1);
        await page.getByRole('combobox',{name:'Appearance'}).selectOption(theme);
        await expect(page.locator('html')).toHaveClass(theme==='amoled'?/dark.*amoled/:theme==='dark'?/^dark$/:/^$/);
        await expect(page.getByRole('navigation',{name:'Main navigation'})).toHaveCount(1);
        await expect(page.getByRole('button',{name:'Account & settings',exact:true})).toHaveCount(1);
        await expect(page.getByRole('combobox',{name:'Appearance'})).toHaveCount(1);
        const contrast=await page.evaluate(()=>{
          const style=getComputedStyle(document.documentElement);
          const pairs=[['--ink','--bg'],['--ink','--card'],['--sub','--card'],['--nav-sub','--nav'],['--blue','--nav-active'],['--accent-ink','--blue'],['--hero-ink','--hero-bg'],['--hero-sub','--hero-bg-end'],['--hero-cta-ink','--hero-cta'],['--mint-ink','--mint'],['--warn','--warn-bg']];
          const luminance=(color:string)=>{const n=color.trim().replace('#','');const rgb=n.length===3?n.split('').map(c=>parseInt(c+c,16)):n.match(/.{2}/g)!.map(c=>parseInt(c,16));return rgb.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0)};
          return pairs.map(([a,b])=>({pair:a+'/'+b,ratio:(Math.max(luminance(style.getPropertyValue(a)),luminance(style.getPropertyValue(b)))+.05)/(Math.min(luminance(style.getPropertyValue(a)),luminance(style.getPropertyValue(b)))+.05)}));
        });
        for(const pair of contrast)expect(pair.ratio,theme+' '+pair.pair).toBeGreaterThanOrEqual(4.5);
        await page.evaluate(()=>document.fonts.ready);
        const layout=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
        expect(layout.scroll,`${view} ${theme} overflow`).toBeLessThanOrEqual(layout.client+1);
        if(process.env.TEMPO_SCREENSHOTS && [390,1440].includes(width))await page.screenshot({path:info.outputPath(`${theme}-${view.replaceAll(' ','-')}.png`),animations:'disabled'});
      }
    }
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });
}
test('desktop collapse stays usable and the guide expands real content',async({page})=>{
  await page.setViewportSize({width:1024,height:800});await page.goto('/');
  await page.getByRole('button',{name:'Collapse sidebar'}).click();
  await expect(page.locator('.tempo-shell')).toHaveAttribute('data-rail','collapsed');
  await page.getByRole('button',{name:'Field guide',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Field guide',exact:true,level:1})).toBeVisible();
  const first=page.locator('.tempo-guide-card').first();
  await expect(first).toBeVisible();await first.locator('summary').click();await expect(first).toHaveAttribute('open','');
  await page.getByRole('button',{name:'Expand sidebar'}).click();
  await expect(page.locator('.tempo-shell')).toHaveAttribute('data-rail','expanded');
});
test('tracking sections remain accessible on a narrow phone',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/?view=Track');
  await expect(page.getByRole('heading',{name:'Track & wellness'})).toBeVisible();
  const tabs=page.getByRole('tablist',{name:'Tracking sections'}).getByRole('tab');
  await expect(tabs).toHaveCount(4);
  for(let i=0;i<4;i++){await tabs.nth(i).click();await expect(tabs.nth(i)).toHaveAttribute('aria-selected','true');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);}
});
test('capture generic social share preview',async({page})=>{
  test.skip(!process.env.TEMPO_CAPTURE_PREVIEW,'only used to refresh public share artwork');
  await page.setViewportSize({width:1200,height:630});
  const months=Array.from({length:12},(_,m)=>{
    const start=new Date(2027,m,1,12), days=new Date(2027,m+1,0).getDate(), offset=(start.getDay()+6)%7;
    const cells=Array.from({length:42},(_,i)=>i>=offset&&i<offset+days?String(i-offset+1):'');
    return `<div class="month"><strong>${start.toLocaleDateString('en-GB',{month:'short'})}</strong><div class="dates">${cells.map((n,i)=>`<span class="${m===0&&n==='1'?'selected':''}">${n}</span>`).join('')}</div></div>`;
  }).join('');
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
  *{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f2f5fa;color:#18243a;font-family:Arial,sans-serif;display:grid;grid-template-columns:390px 1fr;gap:28px;padding:40px}
  .brand{display:flex;align-items:center;gap:10px;font-size:25px;font-weight:800;letter-spacing:-1px}
  .mark{width:42px;height:42px;background:#2853b8;border-radius:11px;display:grid;place-items:center}
  h1{font-size:67px;line-height:1.01;letter-spacing:-2.5px;margin:38px 0 20px;font-weight:800}
  .lead{font-size:21px;line-height:1.48;color:#4b5c73;max-width:340px}
  .chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:23px}
  .chips span{font-size:13px;font-weight:700;padding:8px 12px;border:1px solid #c8d7f1;border-radius:8px;color:#2853b8;background:#fff}
  .calendar{background:#fff;border:1px solid #d8e1ee;border-radius:18px;padding:23px}
  .calendar-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;font-size:23px;font-weight:750}
  .calendar-top small{color:#4b5c73;font-size:14px;font-weight:500}
  .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}
  .month{background:#f8faff;border:1px solid #d8e1ee;border-radius:10px;padding:9px}
  .month strong{font-size:14px}.dates{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-top:5px;text-align:center;color:#4b5c73;font-size:10px;line-height:15px}
  .dates .selected{background:#2853b8;color:white;font-weight:bold;border-radius:4px}
  footer{font-size:12px;color:#4b5c73;margin-top:13px}
  </style></head><body>
  <div><div class="brand"><div class="mark"><svg viewBox="0 0 28 28" width="29" height="29" fill="white"><path d="M2 20 12 5h6L8 20z M11 20l8-12h6l-8 12z M19 20l5-7h4l-5 7z"/></svg></div>Tempo</div>
  <h1>Make 2027<br>yours.</h1><p class="lead">365 days. One small habit at a time.</p><div class="chips"><span>Resolutions</span><span>Habits</span><span>Daily planning</span><span>Fitness</span></div><footer>No account required · saved on your device</footer></div>
  <div class="calendar"><div class="calendar-top">2027 calendar <small>Jan – Dec</small></div><div class="grid">${months}</div><footer>Plan the whole year. Start with one day.</footer></div>
  </body></html>`);
  await page.screenshot({path:'public/tempo-social.png',animations:'disabled'});
});

test('appearance is singular, device-local, and persists after reload',async({page})=>{
 await page.goto('/');
 const appearance=page.getByRole('combobox',{name:'Appearance'});
 await appearance.selectOption('dark');
 await expect(page.locator('html')).toHaveClass('dark');
 const graphite=await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
 expect(graphite).toBe('rgb(24, 25, 27)');
 await appearance.selectOption('amoled');
 await expect(page.locator('html')).toHaveClass(/dark.*amoled/);
 expect(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor)).toBe('rgb(0, 0, 0)');
 await page.reload();
 await expect(appearance).toHaveValue('amoled');
 await page.getByRole('button',{name:'Account & settings'}).click();
 await expect(appearance).toHaveCount(1);
 await expect(page.getByRole('navigation',{name:'Main navigation'})).toHaveCount(1);
 await appearance.selectOption('light');
 await expect(page.locator('html')).toHaveClass(/^$/);
});

test('wide desktop presents the entire year without scrolling',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/');
 const december=page.getByRole('button',{name:/December 2027,/});
 const box=await december.boundingBox();
 expect(box).not.toBeNull();
 expect(box!.y+box!.height).toBeLessThanOrEqual(900);
});

test('desktop contextual navigation shares a single compact header; mobile wraps',async({page})=>{
 for(const width of [390,1024,1440,1686]){
  await page.setViewportSize({width,height:900});
  await page.goto('/?view=Track');
  const header=page.locator('header.tempo-page-header');
  await expect(header.getByRole('heading',{name:'Track & wellness',level:1})).toBeVisible();
  const tabs=header.getByRole('tablist',{name:'Tracking sections'});
  const h=await header.boundingBox(),t=await tabs.boundingBox(),title=await header.getByRole('heading',{level:1}).boundingBox();
  expect(h&&t&&title).toBeTruthy();
  if(width>=1024){expect(h!.height).toBeLessThanOrEqual(60);expect(Math.abs(t!.y-title!.y)).toBeLessThan(20);expect(t!.x).toBeGreaterThanOrEqual(title!.x+title!.width-1);const themeBox=await header.getByRole('combobox',{name:'Appearance'}).boundingBox();expect(t!.x+t!.width).toBeLessThanOrEqual(themeBox!.x+1)}
  else {expect(t!.y).toBeGreaterThan(title!.y+title!.height);const coords=await tabs.getByRole('tab').evaluateAll(items=>items.map(i=>i.getBoundingClientRect().top));expect(new Set(coords).size).toBe(1)}
  expect(await page.getByRole('heading',{level:1}).count()).toBe(1);
 }
 await page.setViewportSize({width:1440,height:900});await page.goto('/');
 await page.getByRole('tab',{name:'Day Focus'}).click();
 await expect(page.getByLabel('Selected schedule date')).toBeVisible();
 expect((await page.locator('header.tempo-page-header').boundingBox())!.height).toBeLessThanOrEqual(60);
 await page.getByRole('tab',{name:'90-Day Fitness'}).click();
 await expect(page.getByLabel('Selected plan day')).toBeVisible();
});

test('desktop sticky header and rail occupy separate grid columns; tabs support arrows',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.goto('/');
 const header=page.locator('header.tempo-page-header');
 const rail=page.locator('.tempo-workspace-nav');
 const before=await rail.boundingBox(),bar=await header.boundingBox();
 expect(before!.x+before!.width).toBeLessThanOrEqual(bar!.x+1);
 const year=page.getByRole('tab',{name:'2027 Calendar'});
 await year.focus();await year.press('ArrowLeft');
 await expect(page.getByRole('tab',{name:'Day Focus'})).toHaveAttribute('aria-selected','true');
 await expect(page.getByLabel('Selected schedule date',{exact:true})).toBeVisible();
 await page.getByRole('tab',{name:'2027 Calendar'}).click();
 await page.evaluate(()=>window.scrollTo(0,450));
 expect((await header.boundingBox())!.y).toBeGreaterThanOrEqual(0);
 expect((await header.boundingBox())!.y).toBeLessThanOrEqual(2);
 expect((await rail.boundingBox())!.x+(await rail.boundingBox())!.width).toBeLessThanOrEqual((await header.boundingBox())!.x+1);
});
