import {categories,getAllPublishedColumns} from './columns';
import {feedContent} from './column-feed';
import {site} from '@/data/site';

const xml=(value:string)=>value.replace(/[<>&"']/g,char=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[char]!));

/** Both the new root feed and the previously submitted feed stay available. */
export async function columnRssResponse(path:'/rss.xml'|'/columns/feed.xml'){
 try{
  const articles=await getAllPublishedColumns();
  const items:string[]=[];
  let lastModified=0;
  for(const article of articles){
   const url=site.url+'/columns/'+encodeURIComponent(article.slug);
   const published=new Date(article.publishedAt);
   const modified=new Date(article.modifiedAt);
   if(!Number.isFinite(published.getTime())||!Number.isFinite(modified.getTime()))throw new Error('Invalid column date');
   lastModified=Math.max(lastModified,modified.getTime());
   const html=xml(await feedContent(article));
   // Keep publication time stable; atom:updated and lastBuildDate carry edits.
   items.push(`<item><title>${xml(article.title)}</title><link>${xml(url)}</link><guid isPermaLink="true">${xml(url)}</guid><description>${html}</description><content:encoded>${html}</content:encoded><pubDate>${published.toUTCString()}</pubDate><atom:updated>${modified.toISOString()}</atom:updated><category>${xml(categories[article.category])}</category></item>`);
  }
  const updated=lastModified?`<lastBuildDate>${new Date(lastModified).toUTCString()}</lastBuildDate>`:'';
  const body=`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><title>진원 칼럼 | 법률사무소 진원</title><link>${xml(site.url+'/columns')}</link><description>교통사고, 산재사고, 질병·진단금에 관한 진원의 법률 이야기</description><language>ko</language><atom:link href="${xml(site.url+path)}" rel="self" type="application/rss+xml"/>${updated}${items.join('')}</channel></rss>`;
  return new Response(body,{headers:{'Content-Type':'application/rss+xml; charset=utf-8','Cache-Control':'no-store'}});
 }catch{
  // Don't advertise a partial/empty success when HQ is temporarily unavailable.
  return new Response('Feed temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store','Retry-After':'60'}});
 }
}
