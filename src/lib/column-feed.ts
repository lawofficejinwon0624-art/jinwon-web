import {unified} from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeSanitize from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import {articleHeadings,sectionImages,columnCardAlt} from './column-media';
import {cardImage,type Column} from './columns';
import {site} from '@/data/site';

type HtmlNode={type:string;tagName?:string;properties?:Record<string,unknown>;children?:HtmlNode[]};
// Work on parsed HTML so markdown images and editorial photos share the alt
// guarantee, and feed readers get absolute links outside the article's URL.
function prepareFeedHtml({articleUrl,fallbackAlt}:{articleUrl:string;fallbackAlt:string}){
 return (tree:HtmlNode)=>{
  function visit(node:HtmlNode){
   if(node.type==='element'&&node.properties){
    if(node.tagName==='img'){
     const alt=node.properties.alt;
     node.properties.alt=typeof alt==='string'&&alt.trim()?alt.trim():fallbackAlt;
     const src=node.properties.src;
     if(typeof src==='string'&&src.startsWith('/'))node.properties.src=new URL(src,articleUrl).href;
    }
    const href=node.properties.href;
    if(typeof href==='string'&&(href.startsWith('/')||href.startsWith('#')))node.properties.href=new URL(href,articleUrl).href;
   }
   node.children?.forEach(visit);
  }
  visit(tree);
 };
}

export async function feedContent(a:Column){
 const headings=articleHeadings(a.body),photos=sectionImages(a,headings);
 const text=a.body.split('\n').map((line,i)=>{
  const n=headings.findIndex(h=>h.line===i+1)+1,photo=photos.find(p=>p.afterHeading===n);
  return photo?`${line}\n\n![${photo.alt.replace(/[\[\]\\]/g,'')}](${site.url}${photo.src})\n\n${photo.caption||'이해를 돕기 위해 제작한 이미지입니다.'}\n`:line;
 }).join('\n');
 const articleUrl=site.url+'/columns/'+encodeURIComponent(a.slug);
 const html=String(await unified().use(remarkParse).use(remarkGfm).use(remarkRehype).use(rehypeSanitize).use(prepareFeedHtml,{articleUrl,fallbackAlt:columnCardAlt(a)}).use(rehypeStringify).process(text));
 const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
 return `<p><img src="${esc(site.url+cardImage(a))}" alt="${esc(columnCardAlt(a))}" /></p><p>${esc(a.excerpt)}</p>${html}`;
}
