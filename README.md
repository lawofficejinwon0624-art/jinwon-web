# 법률사무소 진원 — 웹사이트

법률사무소 진원 홈페이지 (https://www.jinwonlaw.co.kr).
Next.js 16 (App Router) + Tailwind CSS v4. 일반 페이지는 정적 생성하고, 칼럼·목록·사이트맵·RSS는 HQ의 공개 API를 이용해 서버에서 생성합니다. 홈페이지 최신 칼럼은 5분 간격으로 갱신됩니다. 이 저장소는 자체 DB를 갖지 않습니다.

```bash
npm install
npm run dev    # 개발 서버 http://localhost:3000
npm run build  # 프로덕션 빌드
```

Node.js 20 이상.

## 환경 변수

`.env.example`을 `.env`로 복사해 값을 채웁니다.

| 이름 | 용도 | 비어 있으면 |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | 사이트 주소 (sitemap · robots · OG · 구조화 데이터) | `https://www.jinwonlaw.co.kr` |
| `NAVER_SITE_VERIFICATION` | 네이버 서치어드바이저 소유 확인 메타 태그 | 태그 생략 |
| `GOOGLE_SITE_VERIFICATION` | 구글 서치 콘솔 소유 확인 메타 태그 | 태그 생략 |
| `HQ_CONTENT_ORIGIN` | 공개된 칼럼을 제공하는 HQ API 주소 | `https://jinwon-marketing-hq.vercel.app` |

환경변수 변경 후 다시 빌드·배포합니다. 네이버 확인 코드는 메타 태그 전체가 아닌 `content` 값만 입력합니다. Vercel 운영 배포에서는 로컬 `.env` 대신 프로젝트의 Production 환경변수에도 설정해야 합니다.

## 칼럼 SEO

- 칼럼별 `generateMetadata`가 고유 제목·설명·OG·canonical을 서버에서 생성합니다. `htmlLimitedBots: /.*/`로 metadata streaming을 끄므로 모든 User-Agent의 최초 HTML `<head>`에 포함됩니다. 메타데이터를 기다리므로 HQ 응답 시간은 초기 응답 시간에 영향을 줄 수 있습니다.
- `/sitemap.xml`은 HQ의 공개 칼럼 전체와 실제 `modifiedAt`을 매 요청 반영합니다. 공개 전 초안·예약글은 HQ의 공개 API에 포함되지 않아야 합니다.
- `/rss.xml`은 같은 공개 목록 전체를 RSS 2.0으로 제공합니다. 이미 등록된 `/columns/feed.xml`도 동일 생성기를 사용하여 계속 200으로 제공합니다. 본문은 전체 공개하며 상세 요청은 최대 5개씩 처리합니다.
- RSS `pubDate`는 실제 발행일, `atom:updated`와 `lastBuildDate`는 실제 수정일입니다. HTTP 요청/빌드 시각으로 게시일을 바꾸지 않습니다. HQ 장애는 불완전한 200 피드 대신 재시도 가능한 503으로 응답합니다.
- `/robots.txt`에 `*`와 `Yeti`의 `Allow: /`, 사이트맵 주소를 제공합니다. 정보성 이미지 alt는 입력값 → 구체적 캡션/기존 이미지 설명 → 글 제목·소제목으로 보완하며 장식용 이미지는 빈 alt를 유지합니다.
- 네이버에 제출할 주소: `https://www.jinwonlaw.co.kr/sitemap.xml`, `https://www.jinwonlaw.co.kr/rss.xml`. robots는 별도 피드 제출 대상이 아니라 `https://www.jinwonlaw.co.kr/robots.txt`에서 검증/수집합니다. 기존 RSS 등록은 그대로 유효합니다.
- 네이버는 RSS 전체 본문과 10MB 미만 크기를 요구합니다. 글이 크게 늘면 RSS 용량·응답 시간을 재점검하고 피드 분리 정책을 정합니다. 전체 URL 발견은 사이트맵이 담당합니다. 수집 가능 여부와 실제 색인·순위는 구분합니다.

[초기 감사 결과](docs/seo-audit-2026-12-05.md)와 `npm run check:seo -- https://www.jinwonlaw.co.kr`로 기본 응답 검증을 확인할 수 있습니다.

개발 회귀 검증: `npm run test:seo` (Node.js 22.18+ 또는 24). 빈 이미지 설명, RSS 전체 목록·중복·동시 요청 제한, 수정 반영, HQ 장애 응답을 네트워크 호출 없이 검사합니다.

## 페이지

| 경로 | 내용 |
|---|---|
| `/` | 홈 — 히어로 영상, 승소사례 티커, 사건 챕터 3개(교통사고 · 산재·근재 · 보험분쟁), 실시간 상담 피드, 구성원 미리보기 |
| `/members` | 구성원 소개 |
| `/members/[slug]` | 구성원 개별 프로필 |
| `/activities` | 진원의 활동 (사진 슬라이더) |
| `/practice` | 업무분야 |
| `/legal` | 법률가이드 (FAQ) |
| `/location` | 찾아오시는 길 |
| `/consult` | 상담 안내 (전화 · 카카오톡) |
| `/columns`, `/columns/[slug]` | 칼럼 목록·상세 (서버 렌더링) |
| `/rss.xml`, `/columns/feed.xml` | 전체 공개 칼럼 RSS 2.0 |
| `/sitemap.xml`, `/robots.txt` | 검색 로봇용 경로 |

## 구조

```
src/
├─ app/          페이지, 메타데이터(layout.tsx), sitemap · robots, 폰트, 디자인 토큰(globals.css)
├─ components/   공통 컴포넌트와 페이지별 컴포넌트 (home · activities · consult · legal · members)
└─ data/         사이트 내용 — 연락처, 구성원, 활동, 업무분야, FAQ, 상담 피드
public/
├─ images/       로고, 구성원 사진(members/), 활동 사진(activities/), 장면 이미지
├─ videos/       히어로 배경 영상
└─ og-v*.jpg     공유용 OG 이미지
```

| 내용 | 파일 |
|---|---|
| 전화번호 · 이메일 · 주소 · 사업자정보 · SNS · 지도 링크 | `src/data/site.ts` |
| 구성원 (배열 순서 = 화면 순서) | `src/data/members.ts` |
| 진원의 활동 | `src/data/activities.ts` |
| 업무분야 | `src/data/practices.ts` |
| 법률가이드 FAQ | `src/data/legal.ts` |
| 실시간 상담 피드 | `src/data/consultations.ts` |
| 승소사례 티커 | `src/components/home/Ticker.tsx` |
| 홈 사건 챕터 문구 · 순서 · 연결 링크 | `src/app/page.tsx` |
| 홈 사건 챕터 공통 레이아웃 | `src/components/home/Chapter.tsx` |
| 검색 결과 제목 · 설명 · OG 이미지 | `src/app/layout.tsx` |

- **실시간 상담 피드**는 날짜를 시드로 한 난수로 그날의 목록을 만들고, 현재 시각 이전 항목만 보여줍니다. 실제 접수 데이터와 연결되어 있지 않습니다.
- **상담 신청 폼은 없고** 전화와 카카오톡 채널로만 받습니다.
- 폰트: Pretendard(자체 호스팅, `src/app/fonts/`), Noto Serif KR · DM Mono(`next/font/google`).
