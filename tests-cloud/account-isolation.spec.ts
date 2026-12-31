import { test, expect, Page } from '@playwright/test';
async function mockSignIn(page:Page, username:string){
  await page.evaluate(async name=>{const path='/tests-cloud/fixture.ts'; await (await import(path)).signInMock(name)},username);
  await expect(page.getByRole('heading',{name:'Signed in with Google'})).toBeVisible({timeout:45000});
}
async function profile(page:Page) {
 await page.getByRole('button',{name:'Account & settings',exact:true}).click();
}
async function plan(page:Page) {
 await page.getByRole('button',{name:'Planner',exact:true}).click();
}
async function goal(page:Page,label:string){
 await page.getByRole('button',{name:'Set a resolution'}).click();
 await page.getByRole('button',{name:'Read 12 books in 2027',exact:true}).click();
 await page.getByLabel('Resolution title').fill(label);
 await page.getByRole('button',{name:'Add goal',exact:true}).click();
 await expect(page.getByRole('slider',{name:'Progress for '+label})).toBeVisible();
}
test('guest and two Google accounts remain isolated on one browser and reload',async({page})=>{
 const id=Date.now().toString();
 await page.goto('/?view=Profile');
 await expect(page.getByRole('button',{name:'Sign in with Google'})).toBeVisible();
 await plan(page); await goal(page,'Guest only resolution');
 await profile(page); await mockSignIn(page,'alice-'+id);
 await page.getByRole('combobox',{name:'Appearance'}).selectOption('amoled');
 await expect(page.locator('html')).toHaveClass(/dark.*amoled/);
 await plan(page);
 await expect(page.getByRole('slider',{name:'Progress for Guest only resolution'})).toHaveCount(0);
 await goal(page,'Alice private resolution');
 // Read it back from the emulator after a full reload (not browser-only state).
 await page.waitForTimeout(1200);
 await page.reload();
 await expect(page.getByRole('heading',{name:'Signed in with Google'})).toBeVisible({timeout:45000});
 await expect(page.getByRole('combobox',{name:'Appearance'})).toHaveValue('amoled');
 await plan(page);
 await expect(page.getByRole('slider',{name:'Progress for Alice private resolution'})).toBeVisible();
 await profile(page); await page.getByRole('button',{name:'Sign out',exact:true}).click();
 await expect(page.getByRole('button',{name:'Sign in with Google'})).toBeVisible();
 await expect(page.getByRole('combobox',{name:'Appearance'})).toHaveValue('light');
 await plan(page);
 await expect(page.getByRole('slider',{name:'Progress for Guest only resolution'})).toBeVisible();
 await expect(page.getByRole('slider',{name:'Progress for Alice private resolution'})).toHaveCount(0);
 await profile(page); await mockSignIn(page,'bob-'+id);
 await expect(page.getByRole('combobox',{name:'Appearance'})).toHaveValue('light');
 await plan(page);
 await expect(page.getByRole('slider',{name:'Progress for Alice private resolution'})).toHaveCount(0);
 await expect(page.getByRole('slider',{name:'Progress for Guest only resolution'})).toHaveCount(0);
 await goal(page,'Bob private resolution');
 await profile(page); await page.getByRole('button',{name:'Sign out',exact:true}).click();
 await expect(page.getByRole('button',{name:'Sign in with Google'})).toBeVisible();
 await mockSignIn(page,'alice-'+id);
 await plan(page);
 await expect(page.getByRole('slider',{name:'Progress for Alice private resolution'})).toBeVisible();
 await expect(page.getByRole('slider',{name:'Progress for Bob private resolution'})).toHaveCount(0);
});
