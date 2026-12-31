import { expect, test } from '@playwright/test';
import fs from 'node:fs/promises';

test.beforeEach(async ({page}) => {
  await page.clock.setFixedTime(new Date('2027-12-31T06:30:00.000Z'));
});
test('all 365 dates are visible and progress persists across reload',async({page})=>{
  const errors: string[]=[];page.on('pageerror',err=>errors.push(err.message));
  const cloudRequests:string[]=[];page.on('request',r=>{if(/firestore|identitytoolkit|securetoken|firebaseio/i.test(r.url()))cloudRequests.push(r.url());});
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Make this year yours.'})).toBeVisible();
  await expect(page.locator('.tempo-mini-month')).toHaveCount(12);
  expect(await page.locator('.tempo-mini-date').evaluateAll(els=>els.filter(e=>e.textContent?.trim()).length)).toBe(365);
  await page.getByRole('button',{name:/January 2027,/}).click();
  await page.getByRole('button',{name:'Select 2027-01-01'}).click();
  await page.getByRole('button',{name:'Take a short walk',exact:true}).click();
  await expect(page.getByRole('button',{name:'Take a short walk',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:/December 2027,/}).click();
  await page.getByRole('button',{name:'Select 2027-12-31, today'}).click();
  await page.getByRole('button',{name:'Break up sitting',exact:true}).click();
  await expect(page.getByRole('button',{name:'Break up sitting',exact:true})).toHaveAttribute('aria-pressed','true');

  await page.getByRole('button',{name:'Open day planner'}).click();
  await expect(page.getByLabel('Selected schedule date')).toHaveValue('2027-12-31');
  await page.getByPlaceholder('e.g. Ship project draft, protect 2h focus, take a 30-min walk').fill('Review the year');
  await page.getByPlaceholder('e.g. Ship project draft, protect 2h focus, take a 30-min walk').blur();
  await page.getByRole('tab',{name:'2027 Calendar'}).click();
  await page.getByRole('button',{name:'Set a resolution'}).click();
  await page.getByRole('button',{name:'Read 12 books in 2027',exact:true}).click();
  await expect(page.getByLabel('Resolution title')).toHaveValue('Read 12 books in 2027');
  await page.getByRole('button',{name:'Add goal',exact:true}).click();
  await expect(page.getByRole('slider',{name:'Progress for Read 12 books in 2027'})).toBeVisible();
  await page.getByRole('slider',{name:'Progress for Read 12 books in 2027'}).fill('75');
  await page.getByRole('button',{name:'Edit goal Read 12 books in 2027'}).click();
  await page.getByLabel('Resolution title').fill('Read 10 books in 2027');
  await page.getByRole('button',{name:'Save edit'}).click();
  await expect(page.getByRole('slider',{name:'Progress for Read 10 books in 2027'})).toHaveValue('75');

  await page.reload();
  await expect(page.getByRole('slider',{name:'Progress for Read 10 books in 2027'})).toHaveValue('75');
  await page.getByRole('button',{name:/December 2027,/}).click();
  await page.getByRole('button',{name:'Select 2027-12-31, today'}).click();
  await expect(page.getByRole('button',{name:'Break up sitting',exact:true})).toHaveAttribute('aria-pressed','true');

  await page.getByRole('button',{name:'Account & settings',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Your data, your device'})).toBeVisible();
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export JSON',exact:true}).click();
  const download=await downloadPromise;
  const path=await download.path();
  expect(path).not.toBeNull();
  const payload=JSON.parse(await fs.readFile(path!,'utf8'));
  expect(payload.profile.logs['2027-12-31'].habits['Break up sitting']).toBe(true);
  expect(payload.planner2027.days['2027-12-31'].intention).toBe('Review the year');
  expect(payload.planner2027.goals[0].progress).toBe(75);
  await page.locator('input[type=file][accept]').setInputFiles({name:'tempo-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(payload))});
  await expect(page.getByRole('heading',{name:'Import as a new dashboard'})).toBeVisible();
  await page.getByRole('button',{name:/Import.*dashboard|^Import$/i}).last().click();
  await expect(page.getByRole('slider',{name:'Progress for Read 10 books in 2027'})).toHaveValue('75');
  expect(errors).toEqual([]);
  expect(cloudRequests).toEqual([]);
});
test('new year countdown boundary prevents future completion, but allows planning',async({page})=>{
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00.000Z'));
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Take a short walk',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Open day planner'}).click();
  await expect(page.getByLabel('Selected schedule date')).toHaveValue('2027-01-01');
});
for(const width of [320,390,768,1440]){
  test(`calendar fits ${width}px in light and dark mode`, async({page},info)=>{
    await page.setViewportSize({width,height:900});
    await page.goto('/');
    await expect(page.getByRole('heading',{name:'Make this year yours.'})).toBeVisible();
    await page.getByRole('button',{name:/January 2027,/}).click();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    if(process.env.TEMPO_SCREENSHOTS) await page.screenshot({path:info.outputPath('light.png'),fullPage:true});
    await page.getByRole('combobox',{name:'Appearance'}).selectOption('dark');
    await expect(page.locator('html')).toHaveClass(/dark/);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    if(process.env.TEMPO_SCREENSHOTS) await page.screenshot({path:info.outputPath('dark.png'),fullPage:true});
    await page.getByRole('button',{name:/December 2027,/}).click();
    await expect(page.getByRole('button',{name:'Select 2027-12-31, today'})).toBeVisible();
  });
}

test('installed web shell opens offline after initial cache and keeps year data',async({page,context})=>{
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Make this year yours.'})).toBeVisible();
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  // The worker must control the document before going offline.
  await page.reload();
  await expect(page.getByRole('heading',{name:'Make this year yours.'})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  await page.getByRole('button',{name:/December 2027,/}).click();
  await page.getByRole('button',{name:'Select 2027-12-31, today'}).click();
  await page.getByRole('button',{name:'Take a short walk',exact:true}).click();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading',{name:'Make this year yours.'})).toBeVisible();
  await page.getByRole('button',{name:/December 2027,/}).click();
  await page.getByRole('button',{name:'Select 2027-12-31, today'}).click();
  await expect(page.getByRole('button',{name:'Take a short walk',exact:true})).toHaveAttribute('aria-pressed','true');
});
test('static build excludes old prototype asset', async()=>{
  const entries=await fs.readdir('dist',{recursive:true,withFileTypes:true});
  expect(entries.some(p=>p.isFile()&&(p.name.includes('90-Days-Strong')||p.parentPath?.includes('aistudio')))).toBe(false);
});
test('capture generic launch screenshot', async({page})=>{
  test.skip(!process.env.TEMPO_CAPTURE_PREVIEW,'only used to refresh launch artwork');
  await page.clock.setFixedTime(new Date('2027-01-01T06:30:00.000Z'));
  await page.setViewportSize({width:1440,height:1230});
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Make this year yours.'})).toBeVisible();
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:'docs/tempo-2027-preview.png',animations:'disabled'});
});
