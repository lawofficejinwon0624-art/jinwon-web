import {columnRssResponse} from '@/lib/column-rss';
export const dynamic='force-dynamic';
export async function GET(){return columnRssResponse('/columns/feed.xml');}
