async (page) => {
  let checks=0, requests=0, fail=false;
  const assert=(ok,label)=>{if(!ok)throw new Error(label);checks++;};
  const data=Array.from({length:53},(_,i)=>({id:`fixture-${i}`,name:{first:i===0?'John':`Student${i}`,last:'Smith'},major:i%2?'Biology':'Computer Science',numCredits:i%19,fromWisconsin:i%2===0,interests:i%3===0?['Coffee','Programming']:i%3===1?['Bowling']:[]}));
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',msg=>{if(msg.type()==='error' && /unique.*key|same key/i.test(msg.text()))errors.push(msg.text());});
  await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({path:'/tmp/bootstrap-fixture/node_modules/bootstrap/dist/css/bootstrap.min.css',contentType:'text/css'}));
  await page.route('https://cs571api.cs.wisc.edu/**',async route=>{
    if(route.request().url().endsWith('badgerguard.js'))await route.fulfill({contentType:'application/javascript',body:'window.CS571={getBadgerId:()=>"fixture-only"};'});
    else {
      requests++;
      assert(route.request().headers()['x-cs571-id']==='fixture-only','ID header');
      await route.fulfill({status:fail?503:200,contentType:'application/json',body:JSON.stringify(data)});
    }
  });
  await page.goto('http://127.0.0.1:8765');
  await page.waitForFunction(()=>document.querySelectorAll('#students h2').length===24);
  const count=async n=>assert((await page.locator('#num-results').innerText()).includes(`There are ${n} student(s)`),'total matching count');
  const names=async expected=>assert(JSON.stringify(await page.locator('#students h2').allTextContents())===JSON.stringify(expected.map(s=>`${s.name.first} ${s.name.last}`)),'exact visible students');
  const prev=page.locator('.pagination li').filter({hasText:/^Previous$/});
  const next=page.locator('.pagination li').filter({hasText:/^Next$/});
  await count(53);await names(data.slice(0,24));
  assert((await prev.getAttribute('class')).includes('disabled'),'first page previous disabled');
  assert((await page.locator('.pagination .active').innerText()).trim().startsWith('1'),'page one active');
  await next.click();await names(data.slice(24,48));
  assert(!(await prev.getAttribute('class')).includes('disabled'),'middle previous enabled');
  await next.click();await names(data.slice(48));
  assert((await next.getAttribute('class')).includes('disabled'),'last page next disabled');
  await prev.click();await names(data.slice(24,48));
  await page.locator('.pagination li').filter({hasText:/^1$/}).click();await names(data.slice(0,24));
  for(const [width,columns] of [[400,1],[640,1],[800,2],[1024,3],[1280,4]]){
    await page.setViewportSize({width,height:1000});
    const tops=await page.locator('#students > div').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().top));
    assert(tops.filter(t=>Math.abs(t-tops[0])<1).length===columns,`columns at ${width}`);
    if(width===400||width===1280)await page.screenshot({path:`output/playwright/layout-${width}.png`,fullPage:true});
  }
  const search=async(name,major,interest)=>{
    await page.locator('#searchName').fill(name);await page.locator('#searchMajor').fill(major);await page.locator('#searchInterest').fill(interest);
    const filtered=data.filter(s=>`${s.name.first} ${s.name.last}`.toLowerCase().includes(name.trim().toLowerCase())&&s.major.toLowerCase().includes(major.trim().toLowerCase())&&(!interest.trim()||s.interests.some(v=>v.toLowerCase().includes(interest.trim().toLowerCase()))));
    await count(filtered.length);await names(filtered.slice(0,24));
    assert(await page.locator('.pagination li').count()===Math.ceil(filtered.length/24)+2,'dynamic numbered items');
    return filtered;
  };
  await next.click();await search(' OHN SMI ',' COMPUTER ',' PROGRAM ');
  assert((await page.locator('.pagination .active').innerText()).trim().startsWith('1'),'search resets page');
  const first=page.locator('#students > div').first();
  const text=await first.innerText();assert(text.includes('Credits: 0')&&text.includes('From Wisconsin')&&text.includes('2 interest(s)'),'all remaining fields');
  assert(JSON.stringify(await first.locator('ul li').allTextContents())===JSON.stringify(['Coffee','Programming']),'unordered interest list');
  assert(!text.includes('fixture-'),'ID not displayed');
  await search('','biology','bow');
  await search('','','not-an-interest');
  assert((await prev.getAttribute('class')).includes('disabled')&&(await next.getAttribute('class')).includes('disabled'),'empty disables both');
  await page.getByRole('button',{name:'Reset Search',exact:true}).click();
  await count(53);await names(data.slice(0,24));
  assert(await page.locator('#searchName').inputValue()===''&&await page.locator('#searchMajor').inputValue()===''&&await page.locator('#searchInterest').inputValue()==='','reset clears all fields');
  assert(requests===1,'one fetch through all search and pagination actions');
  fail=true;await page.reload();await page.getByRole('alert').waitFor();
  assert(errors.length===0,'no uncaught exceptions or React key errors');
  return {marker:'HW4_BROWSER_CHECKS_PASSED',checks,api:'explicit fixture; real ID/API/Gradescope pending'};
}
