import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';

// Resolve the project's TS aliases when running with Node's native type stripping.
const sourceRoot=new URL('../src/',import.meta.url);
registerHooks({resolve(specifier,context,nextResolve){
 const candidate=specifier.startsWith('@/')?new URL(specifier.slice(2)+'.ts',sourceRoot):
  specifier.startsWith('.')&&context.parentURL?.startsWith(sourceRoot.href)&&!specifier.endsWith('.ts')?new URL(specifier+'.ts',context.parentURL):null;
 if(candidate&&existsSync(fileURLToPath(candidate)))return {url:candidate.href,shortCircuit:true};
 return nextResolve(specifier,context);
}});

process.env.NEXT_PUBLIC_SITE_URL='https://www.jinwonlaw.co.kr/';
const {sectionImages,articleHeadings,columnCardAlt}=await import('../src/lib/column-media.ts');
const {getAllPublishedColumns}=await import('../src/lib/columns.ts');
const {feedContent}=await import('../src/lib/column-feed.ts');
const {columnRssResponse}=await import('../src/lib/column-rss.ts');
const {site}=await import('../src/data/site.ts');

function article(number=0){return {
 id:String(number),slug:'article-'+number,title:'진단금 & 약관 <확인> '+number,excerpt:'진단금의 확인 순서',
 body:'## 약관 확인\n\n본문 전체 내용입니다. [관련 글](/columns/example?a=1&b=2)\n\n## 자료 확인\n\n[목차](#section-1)',
 category:'insurance',author:'법률사무소 진원',seoTitle:'',seoDescription:'',keywords:'진단금',cover:'insurance',
 publishedAt:new Date(Date.UTC(2026,10,number+1)).toISOString(),modifiedAt:new Date(Date.UTC(2026,11,number+1)).toISOString(),
};}

function mockHq(t,articles,{failSlug}={}){
 const original=globalThis.fetch;
 let active=0,maxActive=0;
 const manifest=[...articles.map(a=>({slug:a.slug,modifiedAt:a.modifiedAt})),{slug:articles[0].slug},{slug:'unpublished-between-requests'}];
 globalThis.fetch=async input=>{
  const path=new URL(String(input)).pathname;
  if(path==='/api/columns/sitemap')return Response.json(manifest);
  assert.ok(path.startsWith('/api/columns/public/'),'Only public article API may be used');
  const slug=decodeURIComponent(path.split('/').at(-1));
  active++;maxActive=Math.max(maxActive,active);
  await delay(2);active--;
  if(slug===failSlug)return new Response('temporary outage',{status:503});
  const found=articles.find(a=>a.slug===slug);
  return found?Response.json(found):new Response('not public',{status:404});
 };
 t.after(()=>{globalThis.fetch=original;});
 return {maxActive:()=>maxActive};
}

test('image alt uses valid input, specific caption, known illustration, then title/heading without changing visible data',()=>{
 const a=article();
 a.cardTitle='   ';
 assert.equal(columnCardAlt(a),a.title);
 assert.equal(site.url,'https://www.jinwonlaw.co.kr');
 a.bodyImages=[
  {afterHeading:1,src:'/custom-1.jpg',alt:'  약관 표지  ',caption:'유지할 캡션'},
  {afterHeading:1,src:'/custom-2.jpg',alt:null,caption:'보험 약관을 읽는 사람'},
  {afterHeading:2,src:'/images/columns/medical-records.webp',caption:'이해를 돕기 위해 제작한 이미지입니다.'},
  {afterHeading:2,src:'/custom-3.jpg',alt:'   ',caption:''},
 ];
 const before=structuredClone(a.bodyImages);
 const images=sectionImages(a,articleHeadings(a.body));
 assert.equal(images[0].alt,'약관 표지');
 assert.equal(images[1].alt,'보험 약관을 읽는 사람');
 assert.match(images[2].alt,/진료실/);
 assert.equal(images[3].alt,a.title+' · 자료 확인');
 assert.deepEqual(a.bodyImages,before,'Do not mutate CMS data');
 assert.deepEqual(images.map(({alt,...rest})=>rest),before.map(({alt,...rest})=>rest));
});

test('RSS HTML fills markdown/editorial alt, escapes titles, sanitizes scripts and resolves links',async()=>{
 const a=article();a.cardTitle=' ';
 a.body+='\n\n![](/images/columns/medical-records.webp)\n\n<script>alert(1)</script>';
 a.bodyImages=[{afterHeading:1,src:'/images/columns/medical-records.webp',alt:undefined,caption:''}];
 const html=await feedContent(a);
 assert.doesNotMatch(html,/<script|href="(?:\/|#)|src="\//);
 const images=[...html.matchAll(/<img\b(?:[^"'>]|"[^"]*"|'[^']*')*>/g)].map(m=>m[0]);
 assert.equal(images.length,3);
 for(const image of images)assert.match(image,/alt="[^\"]*\S[^\"]*"/);
 assert.ok(html.includes('진단금 &amp; 약관 &lt;확인&gt; 0'));
 assert.ok(html.includes('https://www.jinwonlaw.co.kr/columns/example?a=1&#x26;b=2'));
 assert.ok(html.includes('https://www.jinwonlaw.co.kr/columns/article-0#section-1'));
});

test('all published articles beyond page one are included once, with at most five concurrent requests',async t=>{
 const articles=Array.from({length:27},(_,i)=>article(i));
 const service=mockHq(t,articles);
 const result=await getAllPublishedColumns();
 assert.equal(result.length,27);
 assert.equal(new Set(result.map(a=>a.slug)).size,27);
 assert.equal(result[0].slug,'article-26');
 assert.ok(service.maxActive()<=5);
 assert.ok(service.maxActive()>1);
});

test('both RSS addresses include full content and preserve publication dates while reflecting edits',async t=>{
 const articles=Array.from({length:15},(_,i)=>article(i));
 mockHq(t,articles);
 for(const path of ['/rss.xml','/columns/feed.xml']){
  const response=await columnRssResponse(path),xml=await response.text();
  assert.equal(response.status,200);
  assert.match(response.headers.get('content-type'),/^application\/rss\+xml/);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal((xml.match(/<item>/g)||[]).length,15);
  assert.ok(xml.includes(`href="${site.url}${path}" rel="self"`));
  assert.ok(xml.includes(`<pubDate>${new Date(articles[0].publishedAt).toUTCString()}</pubDate>`));
  assert.ok(xml.includes(`<atom:updated>${articles[0].modifiedAt}</atom:updated>`));
  assert.ok(xml.includes(`<lastBuildDate>${new Date(articles[14].modifiedAt).toUTCString()}</lastBuildDate>`));
  assert.match(xml,/<title>진단금 &amp; 약관 &lt;확인&gt; 14<\/title>/);
  assert.ok(xml.includes('본문 전체 내용입니다.'));
 }
 articles[0].title='수정된 칼럼';articles[0].modifiedAt='2026-12-31T00:00:00.000Z';
 const changed=await (await columnRssResponse('/rss.xml')).text();
 assert.match(changed,/<title>수정된 칼럼<\/title>/);
 assert.match(changed,/<lastBuildDate>Thu, 31 Dec 2026 00:00:00 GMT<\/lastBuildDate>/);
});

test('an HQ failure returns retryable 503 instead of an incomplete success',async t=>{
 mockHq(t,[article(0),article(1)],{failSlug:'article-1'});
 const response=await columnRssResponse('/rss.xml');
 assert.equal(response.status,503);
 assert.equal(response.headers.get('retry-after'),'60');
 assert.equal(response.headers.get('cache-control'),'no-store');
 assert.doesNotMatch(await response.text(),/<rss/);
});
