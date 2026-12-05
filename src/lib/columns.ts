import {cache} from 'react';
export const categories={traffic:'교통사고',industrial:'산재사고',insurance:'질병·진단금',general:'법률 이야기'} as const;
export type Column={id:string;slug:string;title:string;excerpt:string;body:string;category:keyof typeof categories;author:string;seoTitle:string;seoDescription:string;keywords:string;cover:string;publishedAt:string;modifiedAt:string;cardTitle?:string;cardSubtitle?:string;coverImage?:string;bodyImages?:{afterHeading:number;src:string;alt:string;caption:string}[]};
export type ColumnList={items:Column[];total:number;page:number;pageSize:number};
const origin=process.env.HQ_CONTENT_ORIGIN||'https://jinwon-marketing-hq.vercel.app';
async function read(path:string){const res=await fetch(`${origin}/api/columns${path}`,{cache:'no-store',signal:AbortSignal.timeout(12000)});if(res.status===404)return null;if(!res.ok)throw new Error('COLUMN_SERVICE_UNAVAILABLE');return res.json();}
export const getColumn=cache(async(slug:string):Promise<Column|null>=>read('/public/'+encodeURIComponent(slug)));
export async function getColumns(page=1,category=''):Promise<ColumnList>{return read(`/public?page=${page}&category=${encodeURIComponent(category)}`);}
// Keep the homepage statically cached; article and listing requests remain live.
export async function getHomepageColumns():Promise<Column[]>{
 const res=await fetch(`${origin}/api/columns/public?page=1&category=`,{next:{revalidate:300},signal:AbortSignal.timeout(5000)});
 if(!res.ok)throw new Error('COLUMN_SERVICE_UNAVAILABLE');
 return ((await res.json()) as ColumnList).items.slice(0,3);
}
export async function getColumnSitemap():Promise<{slug:string;modifiedAt:string}[]>{return read('/sitemap');}
// Use the same published-only manifest as the sitemap, not the 12-item UI page.
// Limit concurrent HQ requests; a transient error must not yield a partial feed.
export async function getAllPublishedColumns():Promise<Column[]>{
 const manifest=await getColumnSitemap();
 const slugs=[...new Set(manifest.map(column=>column.slug))];
 const articles:Column[]=[];
 for(let offset=0;offset<slugs.length;offset+=5){
  const batch=await Promise.all(slugs.slice(offset,offset+5).map(slug=>getColumn(slug)));
  // A column can be unpublished between the manifest and detail requests.
  articles.push(...batch.filter((article):article is Column=>article!==null));
 }
 return articles.sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)||a.slug.localeCompare(b.slug));
}
export function coverImage(a:Pick<Column,'cover'|'category'|'coverImage'>){if(a.coverImage&&/^\/images\/columns\/[a-z0-9][a-z0-9-]{0,100}\.(?:webp|png|jpg)$/.test(a.coverImage))return a.coverImage;const kind=a.cover||a.category;return kind==='traffic'?'/images/columns/traffic-road.webp':kind==='industrial'?'/images/columns/industrial-worker.webp':kind==='insurance'?'/images/columns/medical-records.webp':'/images/columns/consultation-documents.webp';}
export function cardImage(a:Pick<Column,'slug'|'modifiedAt'>){return '/columns/'+encodeURIComponent(a.slug)+'/card.png?v='+encodeURIComponent(a.modifiedAt);}
export function columnDate(value:string){return new Date(value).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});}
