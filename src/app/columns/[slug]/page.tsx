import type {Metadata} from 'next';
import Link from 'next/link';
import Image from 'next/image';
import {columnCardAlt} from '@/lib/column-media';
import {notFound} from 'next/navigation';
import {getColumn,getColumns,cardImage,categories,columnDate} from '@/lib/columns';
import {site} from '@/data/site';
import ColumnAside from '@/components/ColumnAside';
import ColumnBody from '@/components/ColumnBody';
export const dynamic='force-dynamic';
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const article=await getColumn((await params).slug);
 if(!article)return {title:'칼럼을 찾을 수 없습니다',robots:{index:false,follow:true}};
 const title=article.seoTitle?.trim()||article.title.trim();
 const description=article.seoDescription?.trim()||article.excerpt.trim()||title;
 const url=site.url+'/columns/'+encodeURIComponent(article.slug);
 const image=site.url+cardImage(article);
 return {
  title,description,
  keywords:article.keywords?article.keywords.split(',').map(keyword=>keyword.trim()).filter(Boolean):undefined,
  authors:[{name:article.author}],
  alternates:{canonical:url,types:{'application/rss+xml':'/rss.xml'}},
  openGraph:{type:'article',title,description,url,publishedTime:article.publishedAt,modifiedTime:article.modifiedAt,authors:[article.author],images:[{url:image,width:1200,height:630,alt:columnCardAlt(article)}],locale:'ko_KR',siteName:site.name},
  twitter:{card:'summary_large_image',title,description,images:[image]},
 };
}
export default async function ColumnPage({params}:Props){const a=await getColumn((await params).slug);if(!a)notFound();const related=(await getColumns(1,a.category)).items.filter(r=>r.id!==a.id).slice(0,2),url=site.url+'/columns/'+encodeURIComponent(a.slug);const jsonLd=[{'@context':'https://schema.org','@type':'Article',headline:a.title,description:a.excerpt,image:site.url+cardImage(a),datePublished:a.publishedAt,dateModified:a.modifiedAt,author:{'@type':'Organization',name:a.author},publisher:{'@type':'Organization',name:site.name,url:site.url,logo:{'@type':'ImageObject',url:site.url+'/images/logo-emblem.webp'}},mainEntityOfPage:url,inLanguage:'ko-KR',articleSection:categories[a.category]},{'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'홈',item:site.url},{'@type':'ListItem',position:2,name:'진원 칼럼',item:site.url+'/columns'},{'@type':'ListItem',position:3,name:a.title,item:url}]}];
 return <div className="journal journal-redesign"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(jsonLd).replace(/</g,'\\u003c')}}/><header className="article-heading-shell"><div className="article-header"><nav aria-label="현재 위치"><Link href="/">홈</Link><span>/</span><Link href="/columns">진원 칼럼</Link><span>/</span><span>{categories[a.category]}</span></nav><span className="journal-tag">{categories[a.category]} · JINWON JOURNAL</span><h1>{a.title}</h1><p className="article-deck">{a.excerpt}</p><div className="article-meta"><span>{a.author}</span><time dateTime={a.publishedAt}>발행 {columnDate(a.publishedAt)}</time>{a.publishedAt!==a.modifiedAt&&<time dateTime={a.modifiedAt}>수정 {columnDate(a.modifiedAt)}</time>}</div></div></header><div className="journal-shell article-shell"><article className="article-paper"><div className="article-card-image"><Image src={cardImage(a)} alt={columnCardAlt(a)} width={1200} height={630} unoptimized priority/></div><ColumnBody article={a}/><div className="article-note"><span>JINWON, BY YOUR SIDE</span><strong>당신의 상황에는,<br/>당신만의 답이 필요합니다.</strong><p>이 글은 일반적인 법률 정보를 제공하며 개별 사건의 결론을 보장하지 않습니다. 구체적인 사실관계와 적용 법령에 따라 판단이 달라질 수 있습니다.</p><Link href="/consult">내 사건 상담하기 ↗</Link></div><div className="article-bottom"><Link href="/columns">← 칼럼 목록으로</Link><a href={cardImage(a)} download={'jinwon-'+a.slug+'.png'}>카드 이미지 저장 ↓</a></div>{related.length>0&&<section className="article-related"><span>CONTINUE READING</span><h2>함께 읽으면 좋은 이야기</h2><div className="journal-grid">{related.map(r=><Link key={r.id} href={'/columns/'+encodeURIComponent(r.slug)}><Image src={cardImage(r)} alt={columnCardAlt(r)} width={1200} height={630} unoptimized/><strong>{r.title}</strong></Link>)}</div></section>}</article><ColumnAside category={a.category}/></div></div>;
}
