const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
  const out=path.resolve('.preview');await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXE||undefined});
  const page=await browser.newPage({viewport:{width:1560,height:940},deviceScaleFactor:1});
  const errors=[],badRequests=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)badRequests.push(`${r.status()} ${r.url()}`);});
  const base='http://127.0.0.1:4173/EduGraph/';
  const fractionsKey='mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions';

  // 1. Default route: Unified Hierarchy Atlas (#/overview)
  await page.goto(base);
  await page.locator('#atlas-stage .tm-canvas').waitFor({state:'visible'});
  assert.equal(await page.locator('#atlas-stage').isVisible(),true);
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'light');
  assert.ok(await page.locator('.tm-subject').count()>=10);
  await page.screenshot({path:path.join(out,'overview-desktop.png')});

  const manifest=await (await page.request.get(base+'data/manifest.json')).json();
  const graph=await (await page.request.get(base+'data/graph.json')).json();

  // 2. Drill down to subject/stage and open concept explorer
  await page.goto(base+'#/subject/mathematics/primary');
  await page.locator('#atlas-stage .tm-canvas').waitFor({state:'visible'});
  await page.goto(base+'#/concept/'+encodeURIComponent(fractionsKey));
  await page.locator('#detail-heading h2').filter({hasText:'分数'}).waitFor();
  await page.getByRole('heading',{name:'分数的含义',exact:true}).waitFor();
  assert.ok(await page.locator('.graph-node').count()>8);
  assert.equal(await page.locator('#explorer').isVisible(),true);
  assert.ok(await page.locator('.graph-node.selected .node-ring').count());
  assert.equal(await page.locator('.graph-node.selected .node-label').textContent(),'分数');

  // 3. Reduced motion + graph node click + detail tabs
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('#open-path').evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.screenshot({path:path.join(out,'explorer-desktop.png'),fullPage:true});
  await page.locator('.graph-node[aria-label="查看分数四则运算"] .node-dot').click();
  await page.locator('#detail-heading h2').filter({hasText:'分数四则运算'}).waitFor();

  await page.goto(base+'#/concept/'+encodeURIComponent(fractionsKey));
  await page.getByRole('heading',{name:'分数的含义',exact:true}).waitFor();
  await page.locator('[data-tab="exercises"]').click();
  await page.locator('.exercise-solution summary').click();
  assert.match(await page.locator('.exercise-solution').innerText(),/10\/16/);
  await page.locator('[data-tab="standards"]').click();
  await page.locator('.standard-card').first().waitFor();
  assert.ok(await page.locator('.standard-card').count()>=1);
  await page.locator('[data-tab="textbooks"]').click();
  await page.locator('[data-book]').first().waitFor();
  await page.locator('#detail-content .textbook-cover').first().waitFor({state:'visible'});
  await page.waitForFunction(()=>{const image=document.querySelector('#detail-content .textbook-cover');return image?.complete&&image.naturalWidth>0;});
  assert.match(await page.locator('#detail-content .cover-link[href]').first().getAttribute('href'),/^https:\/\/github\.com\/TapXWorld\/ChinaTextbook\/blob\//);
  await page.screenshot({path:path.join(out,'cover-details.png'),fullPage:true});

  // 4. Multi-publisher textbook shelf view
  await page.locator('[data-book]').first().click();
  await page.locator('.publisher-group').first().waitFor();
  assert.ok(await page.locator('.publisher-group').count()>=6);
  assert.ok((await page.locator('.publisher-header h3').allTextContents()).some(s=>s.includes('人民教育')));
  await page.screenshot({path:path.join(out,'textbook-views.png'),fullPage:true});

  // 5. Unified zoom-bar search + learning path dialog
  await page.locator('#view-network').click();
  await page.locator('#zb-search-input').fill('小数与分数的互化');
  await page.locator('.ov-drop-item').first().filter({hasText:'小数与分数的互化'}).waitFor();
  await page.locator('.ov-drop-item').first().click();
  await page.locator('#detail-heading h2').filter({hasText:'小数与分数的互化'}).waitFor();
  await page.locator('#open-path').click();
  await page.locator('#path-dialog[open]').waitFor();
  assert.match(await page.locator('#path-content').innerText(),/分数/);
  assert.match(await page.locator('#path-content').innerText(),/小数/);
  assert.ok(await page.locator('.path-step').count()>=3);
  await page.screenshot({path:path.join(out,'learning-path.png'),fullPage:true});
  await page.locator('#close-path').click();

  // 6. About page (hero interactive graph + stats + verified download, no legacy paper figures)
  await page.locator('#nav-about').click();
  await page.locator('#about').waitFor({state:'visible'});
  await page.locator('#hero-network').getByText('人教版 · 三年级上册',{exact:true}).waitFor();
  assert.equal(await page.locator('[data-hero-node]').count(),7);
  assert.equal(await page.locator('[data-hero-edge]').count(),9);
  assert.ok((await page.locator('#hero-stats').innerText()).includes(manifest.counts.knowledge_points.toLocaleString('en-US')));
  assert.equal(await page.locator('#about img').count(),0);
  await page.screenshot({path:path.join(out,'homepage.png')});
  const dl=await page.locator('#download-about').getAttribute('href');
  assert.equal((await page.request.get(new URL(dl,base).href)).status(),200);
  await page.locator('[data-hero-tab="textbooks"]').click();
  await page.locator('#explorer').waitFor({state:'visible'});
  await page.locator('#detail-content .textbook-cover').first().waitFor();
  assert.equal(await page.locator('[data-tab="textbooks"]').getAttribute('aria-selected'),'true');

  // 7. Expanded subject deep-link check
  const itNode=graph.nodes.find(n=>n.subject==='information-technology'&&n.stage==='senior'&&n.name==='数据编码');
  assert.ok(itNode);
  await page.goto(base+'#/concept/'+encodeURIComponent(itNode.key));
  await page.locator('#detail-heading h2').filter({hasText:'数据编码'}).waitFor();
  await page.locator('[data-tab="keypoints"]').click();
  await page.locator('#detail-content .resource-card').first().waitFor();
  await page.locator('[data-tab="textbooks"]').click();
  await page.locator('#detail-content [data-book]').first().waitFor();
  assert.doesNotMatch(await page.locator('#detail-content').innerText(),/null|undefined/);

  // 8. Student simulator smoke check
  await page.goto(base+'student-demo.html');
  await page.locator('#stu-graph-stage').waitFor({state:'visible'});
  await page.locator('#live-student-card').waitFor({state:'visible'});
  await page.locator('#live-q-input').fill('比较 3/4 和 5/8 的大小');
  await page.locator('#live-q-go').click();
  await page.locator('#live-result').waitFor({state:'visible'});

  // 9. Mobile responsive check
  await page.goto(base+'#/concept/'+encodeURIComponent(fractionsKey));
  await page.locator('#detail-heading h2').filter({hasText:'分数'}).waitFor();
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('#open-path').evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  await page.waitForFunction(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
  await page.screenshot({path:path.join(out,'explorer-mobile.png'),fullPage:true});
  assert.equal(await page.locator('#network').isVisible(),true);
  assert.equal(await page.locator('#detail-heading h2').isVisible(),true);

  assert.deepEqual(errors,[]);
  assert.deepEqual(badRequests,[]);
  const report={passed:true,features:['overview-atlas','stage-drilldown','graph-neighborhood','graph-node-navigation','exercise-answer','standards','six-publisher-views','matched-textbook-covers-and-sources','zoombar-search','learning-path','about-hero-and-download','expanded-subject-deep-link','student-simulator','mobile-width','reduced-motion'],pageErrors:errors,failedRequests:badRequests};
  await fs.writeFile(path.join(out,'browser-report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
