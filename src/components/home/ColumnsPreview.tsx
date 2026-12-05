import Image from 'next/image';
import {columnCardAlt} from '@/lib/column-media';
import Link from 'next/link';
import {categories,columnDate,coverImage,getHomepageColumns,type Column} from '@/lib/columns';

export default async function ColumnsPreview(){
  let articles:Column[];
  try { articles=await getHomepageColumns(); }
  catch { return null; } // A temporary HQ outage must not hide the homepage.
  if(!articles.length)return null;

  return <div className="mx-auto max-w-[1200px] px-5 pb-20 md:px-8 md:pb-28">
    <div className="grid gap-8 md:grid-cols-3" aria-label="최근 발행한 진원 칼럼">
      {articles.map(article=><article key={article.id} className="border-t border-hairline pt-6">
        <Link href={'/columns/'+article.slug} className="group block">
          <div className="mb-5 aspect-[16/9] overflow-hidden rounded-sm bg-canvas-deep">
            <Image src={coverImage(article)} alt={columnCardAlt(article)} width={640} height={360} sizes="(max-width:767px) 100vw, 370px" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"/>
          </div>
          <div className="mb-3 flex items-center justify-between gap-3 text-[11px] text-mute">
            <span>{categories[article.category]}</span><time dateTime={article.publishedAt}>{columnDate(article.publishedAt)}</time>
          </div>
          <h3 className="text-[18px] leading-[1.6] tracking-[-0.03em] text-ink">{article.title}</h3>
          <p className="mt-3 text-[13px] leading-[1.8] text-body">{article.excerpt}</p>
          <span className="mt-5 inline-flex gap-6 text-[12px] text-body-strong">칼럼 읽기 <span aria-hidden>↗</span></span>
        </Link>
      </article>)}
    </div>
    <nav aria-label="분야별 진원 칼럼" className="mt-9 flex flex-wrap gap-x-7 gap-y-4 border-t border-hairline pt-6 text-[13px] text-body">
      {(['traffic','industrial','insurance'] as const).map(category=><Link key={category} href={'/columns?category='+category}>{categories[category]} 칼럼 ↗</Link>)}
    </nav>
  </div>;
}
