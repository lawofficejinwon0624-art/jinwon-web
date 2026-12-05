import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

// HTTP acceptance checks against a running production build or the live site.
// These assert crawlability, not actual search-engine indexing or rankings.
const origin=new URL(process.argv[2]||'https://www.jinwonlaw.co.kr').origin;
const canonicalOrigin=new URL(process.env.SEO_CANONICAL_ORIGIN||'https://www.jinwonlaw.co.kr').origin;
const yeti='Mozilla/5.0 (compatible; Yeti/1.1; +http://naver.me/spd)';
const browser='Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36';
const report={checkedAt:new Date().toISOString(),origin,canonicalOrigin,articles:[],feeds:[]};
const decode=text=>text.replace(/&(amp|lt|gt|quot|apos|#x[\da-f]+|#\d+);/gi,(_,entity)=>entity[0]==='#'?String.fromCodePoint(entity[1].toLowerCase()==='x'?parseInt(entity.slice(2),16):Number(entity.slice(1))):({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[entity]));
const tags=(html,name)=>[...html.matchAll(new RegExp('<'+name+'\\b(?:[^"\'>]|"[^"]*"|\'[^\']*\')*>','g'))].map(match=>match[0]);
const attribute=(tag,name)=>{const value=tag.match(new RegExp('(?:^|\\s)'+name+'="([^"]*)"'))?.[1];return value===undefined?undefined:decode(value);};
const elements=(xml,name)=>[...xml.matchAll(new RegExp('<'+name+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+name+'>','g'))].map(match=>match[1]);
const value=(xml,name)=>decode(elements(xml,name)[0]||'');

async function read(path,userAgent=yeti){
 const start=Date.now();
 const response=await fetch(new URL(path,origin),{headers:{'User-Agent':userAgent},signal:AbortSignal.timeout(60000)});
 const text=await response.text();
 assert.equal(response.status,200,`${path}: HTTP ${response.status}`);
 assert.doesNotMatch(response.headers.get('x-robots-tag')||'',/noindex/i,`${path}: excluded by HTTP header`);
 return {text,headers:response.headers,ms:Date.now()-start};
}

const robots=await read('/robots.txt');
for(const agent of ['*','Yeti']){
 const group=robots.text.split(/\r?\n\s*\r?\n/).find(group=>group.split(/\r?\n/).some(line=>line.toLowerCase()==='user-agent: '+agent.toLowerCase()));
 assert.ok(group,`Missing explicit robots group: ${agent}`);
 assert.match(group,/^Allow: \/\s*$/m);
}
assert.ok(robots.text.includes('Sitemap: '+canonicalOrigin+'/sitemap.xml'));

const sitemap=await read('/sitemap.xml');
const entries=elements(sitemap.text,'url').map(xml=>({url:value(xml,'loc'),modifiedAt:value(xml,'lastmod')}));
assert.equal(new Set(entries.map(entry=>entry.url)).size,entries.length,'Duplicate sitemap URLs');
for(const entry of entries)assert.equal(new URL(entry.url).origin,canonicalOrigin,'Sitemap host mismatch');
const columns=entries.filter(entry=>/^\/columns\/[^/]+$/.test(new URL(entry.url).pathname));
assert.ok(columns.length>0,'No public columns discovered');
report.sitemap={urls:entries.length,columns:columns.length,bytes:Buffer.byteLength(sitemap.text)};

const index=await read('/columns');
assert.ok(tags(index.text,'link').some(tag=>attribute(tag,'type')==='application/rss+xml'&&attribute(tag,'href')===canonicalOrigin+'/rss.xml'),'RSS discovery link missing');
const home=await read('/');
const homepageHead=home.text.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1]||'';
const naver=tags(homepageHead,'meta').find(tag=>attribute(tag,'name')==='naver-site-verification');
const naverCode=naver?attribute(naver,'content'):undefined;
report.naverVerificationPresent=Boolean(naverCode?.trim());
if(process.env.SEO_EXPECT_NAVER==='present')assert.ok(report.naverVerificationPresent,'Naver verification absent');
if(process.env.SEO_EXPECT_NAVER==='absent')assert.equal(naverCode,undefined,'Empty/unset verification should emit no tag');

const titles=new Set(),descriptions=new Set();
for(const entry of columns){
 let pageData;
 for(const [name,userAgent] of [['Yeti',yeti],['browser',browser]]){
  const page=await read(new URL(entry.url).pathname,userAgent);
  const head=page.text.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1]||'';
  const meta=key=>tags(head,'meta').filter(tag=>attribute(tag,'name')===key||attribute(tag,'property')===key).map(tag=>attribute(tag,'content'));
  const title=value(head,'title');
  assert.ok(title.trim(),`${entry.url} ${name}: title missing from head`);
  for(const key of ['description','og:title','og:description','og:image','og:url']){
   assert.equal(meta(key).length,1,`${entry.url} ${name}: expected one ${key} in head`);
   assert.ok(meta(key)[0]?.trim(),`${key} empty`);
  }
  const canonicals=tags(head,'link').filter(tag=>attribute(tag,'rel')==='canonical');
  assert.equal(canonicals.length,1,'Expected one canonical');
  assert.equal(attribute(canonicals[0],'href'),entry.url);
  assert.equal(meta('og:url')[0],entry.url);
  assert.equal(new URL(meta('og:image')[0]).origin,canonicalOrigin);
  assert.doesNotMatch(meta('robots').join(','),/noindex/i);
  assert.equal(tags(page.text,'h1').length,1,'Expected one H1');
  assert.ok(page.text.includes('article-body'),'Server-rendered article body missing');
  for(const img of tags(page.text,'img'))assert.ok(attribute(img,'alt')!==undefined,'Missing image alt attribute');
  const jsonLd=[...page.text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(match=>{const data=JSON.parse(match[1]);return Array.isArray(data)?data:[data];});
  const article=jsonLd.find(item=>item['@type']==='Article');
  assert.ok(article,'Article schema missing');
  assert.equal(Date.parse(article.dateModified),Date.parse(entry.modifiedAt),'Sitemap lastmod differs from article');
  const current={url:entry.url,title,description:meta('description')[0],publishedAt:article.datePublished,modifiedAt:article.dateModified};
  if(pageData)assert.deepEqual(current,pageData,'Browser and Yeti metadata differ');
  pageData=current;
 }
 assert.ok(!titles.has(pageData.title),'Duplicate column title');titles.add(pageData.title);
 assert.ok(!descriptions.has(pageData.description),'Duplicate column description');descriptions.add(pageData.description);
 report.articles.push(pageData);
}

for(const path of ['/rss.xml','/columns/feed.xml']){
 const feed=await read(path);
 assert.match(feed.headers.get('content-type')||'',/^application\/rss\+xml/);
 assert.match(feed.text,/<rss version="2\.0"/);
 const bytes=Buffer.byteLength(feed.text);
 assert.ok(bytes<10_000_000,'RSS exceeds Naver 10MB limit; split feeds before further growth');
 const items=elements(feed.text,'item');
 assert.deepEqual(items.map(xml=>value(xml,'link')).sort(),columns.map(column=>column.url).sort(),'RSS must contain the complete published-column URL set');
 const self=tags(feed.text,'atom:link').find(tag=>attribute(tag,'rel')==='self');
 assert.equal(attribute(self||'','href'),canonicalOrigin+path);
 for(const item of items){
  const url=value(item,'link'),article=report.articles.find(article=>article.url===url);
  assert.equal(value(item,'guid'),url);
  assert.equal(Date.parse(value(item,'pubDate')),Math.floor(Date.parse(article.publishedAt)/1000)*1000,'RSS publication time changed');
  assert.equal(Date.parse(value(item,'atom:updated')),Date.parse(article.modifiedAt),'RSS update time not reflected');
  const content=value(item,'description');
  assert.equal(content,value(item,'content:encoded'));
  assert.ok(content.length>200,'Full article content missing');
  for(const image of tags(content,'img')){
   assert.ok(attribute(image,'alt')?.trim(),'RSS image alt empty');
   assert.match(attribute(image,'src')||'',/^https?:\/\//,'RSS image URL must be absolute');
  }
  for(const anchor of tags(content,'a'))assert.doesNotMatch(attribute(anchor,'href')||'',/^(?:\/|#)/,'Relative RSS link');
 }
 const latest=Math.max(...report.articles.map(article=>Date.parse(article.modifiedAt)));
 assert.equal(Date.parse(value(feed.text,'lastBuildDate')),Math.floor(latest/1000)*1000);
 report.feeds.push({path,items:items.length,bytes,ms:feed.ms});
}

if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(report,null,2));
console.log(JSON.stringify({result:'PASS',checkedAt:report.checkedAt,origin,sitemap:report.sitemap,uniqueColumnTitles:titles.size,uniqueColumnDescriptions:descriptions.size,headMetadataUserAgents:['Yeti','browser'],naverVerificationPresent:report.naverVerificationPresent,feeds:report.feeds},null,2));
