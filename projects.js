const projects = [
  {
    id: 'hyanghae', group: 'featured', name: '향해',
    description: '사용자가 원하는 향을 탐색하고, 취향에 맞는 향수와 추천 이유를 확인하는 서비스입니다.',
    period: '2026.08.18 – 2026.09.28', team: '6명', role: 'DBA · 인프라 · 백엔드',
    contribution: '추천 이유를 계산하는 SQL을 최적화하고, 사용자별 추천 후보 재사용을 구현했습니다. CloudFront 설정을 수정해 진열대의 이미지 효과를 복구했습니다.',
    stack: ['Java', 'Spring Boot', 'PostgreSQL'],
    screens: [{
      ratio: 'wide', src: 'images/hyanghae.png', width: 1440, height: 900,
      alt: '향해 진열대와 오른쪽 추천 편지에 표시된 향수와 추천 이유',
      caption: '향수와 추천 이유가 보이는 개인화 추천 편지'
    }, {
      ratio: 'wide', src: 'images/hyanghae-explore.png', width: 1440, height: 900,
      alt: '향해 향수 검색 화면의 제품 사진과 브랜드별 향수 목록',
      caption: '향수와 브랜드 검색'
    }],
    cases: [
      {
        id: 'hyanghae-recommendation', category: '추천 성능 개선',
        title: '한 요청 안의 비용을 줄이고, 요청 사이의 반복을 줄였다',
        feature: {
          title: '나만의 향수 추천은 어떻게 동작하나요?',
          steps: [
            { label: '추천 요청' },
            { label: '향수별 점수 계산' },
            { label: '상위 후보 최대 10개 선정' },
            { label: '후보마다 추천 이유 하나 붙이기', note: '1차 개선' },
            { label: '그중 향수 1개를 골라 보여주기' }
          ],
          explanation: '상위 10개는 사용자에게 한꺼번에 보여주는 결과가 아니라, 매 요청에서 향수 한 개를 고르기 위한 후보 목록입니다. 최근 3일 안에 보여준 향수는 우선 제외하며, 남은 후보는 점수가 높을수록 선택될 확률이 높습니다. 모든 후보를 최근에 보여줬다면 가장 오래전에 보여준 향수를 다시 선택합니다.',
          figure: {
            ratio: 'portrait', src: 'images/hyanghae-recommendation.png', width: 334, height: 570,
            alt: '추천 편지에 표시된 어나더 13, 평점이 높은 향수와 머스키 어코드가 비슷하다는 추천 이유, 다른 향수 추천받기 버튼',
            caption: '진열대의 향수 추천 편지'
          }
        },
        paragraphs: ['최초 부하 테스트에서 가상 사용자 50명이 추천을 요청했을 때 p95가 약 49.6초였고 DB 연결 타임아웃이 발생했습니다.'],
        cases: [
          {
            id: 'hyanghae-sql', title: '한 요청 안의 비용을 줄였다',
            paragraphs: [
              '기존에도 상위 후보마다 이유를 하나씩 붙였습니다. 문제는 이유를 찾을 때마다 모든 향수의 점수 계산에 쓰인 공용 SQL 중간 결과를 반복해서 탐색했다는 점입니다.',
              '이미 선정된 후보의 데이터만으로 항목별 기여도를 다시 계산해, 점수에 가장 크게 기여한 항목을 이유로 골랐습니다. 후보 목록과 점수는 그대로 두고 이유를 구하는 단계만 바꿨습니다. 후보 순서·점수·이유가 같은지 테스트로 확인했습니다.'
            ]
          },
          {
            id: 'hyanghae-reuse', title: '요청 사이의 반복을 줄였다',
            paragraphs: [
              'SQL을 고친 뒤에도 추천 요청마다 후보 목록을 새로 계산했습니다. 당시 가상 사용자 50명 부하 테스트에서도 약 절반의 요청이 실패했습니다.',
              '사용자별 후보 최대 10개를 점수·추천 이유와 함께 PostgreSQL에 저장했습니다. 재사용할 수 있으면 저장 후보 중 1개를 고르고, 후보가 없거나 취향이 바뀌는 등 갱신이 필요한 경우에만 다시 계산해 저장합니다. 어느 경로든 화면에는 향수 1개만 표시합니다. 실제 화면에 표시됐다는 확인을 받으면 노출 이력을 기록해 다음 선택에 활용합니다.'
            ],
            flow: {
              steps: [{ label: '추천 요청' }, { label: '저장 후보 확인' }],
              branches: [
                {
                  label: '재사용 가능',
                  steps: ['저장 후보 중 향수 1개 선택'],
                  result: '저장 후보가 이미 준비된 재사용 경로의 후속 테스트',
                  metrics: '가상 사용자 50명 · p95 108ms · 오류율 0%'
                },
                { label: '갱신 필요', steps: ['후보·이유 다시 계산 및 저장', '향수 1개 선택'] }
              ]
            }
          }
        ]
      },
      {
        id: 'hyanghae-cors', category: '이미지 렌더링 장애', title: 'CloudFront CORS 누락으로 사라진 CSS mask 효과 복구',
        summary: '향수 이미지는 보였지만 진열대의 그림자와 종이 두께 효과가 사라졌습니다. CloudFront 응답 헤더를 수정해 두 효과를 복구했습니다.',
        disclosure: 'CORS 원인과 해결 과정 보기',
        sections: [
          {
            title: '문제와 원인',
            paragraphs: ['향수 이미지는 표시됐지만 CSS mask로 만든 그림자와 종이 두께 효과는 사라졌습니다. 이미지 응답이 `200 OK`여도 브라우저에서 CORS 오류가 발생했고, 실제 요청이 일치하는 `perfumes/*` 경로의 응답에 `Access-Control-Allow-Origin`이 빠져 있음을 확인했습니다.'],
            figure: {
              ratio: 'wide', src: 'images/hyanghae-shelf-effects.png', width: 550, height: 322,
              alt: '향수 사진 가장자리의 종이 테두리와 진열대에 드리운 그림자',
              caption: '향해 진열대의 종이 테두리와 그림자 효과'
            }
          },
          {
            title: '대안과 해결',
            paragraphs: ['`crossOrigin` 속성 추가로 해결되지 않아 해당 변경을 되돌리고 CloudFront의 `perfumes/*` 동작에 다음 설정을 적용했습니다.'],
            settings: [
              ['Allowed methods', 'GET, HEAD, OPTIONS'],
              ['Cache policy', 'Managed-CachingOptimized'],
              ['Response headers policy', 'Managed-CORS-With-Preflight'],
              ['Origin request policy', 'Managed-CORS-S3Origin']
            ]
          },
          {
            title: '결과와 개인 역할',
            paragraphs: ['응답 헤더와 요청 경로를 분석하고 CloudFront 설정을 변경했습니다. CORS 오류가 사라지고 그림자와 종이 두께 효과가 모두 복구된 것을 확인했습니다. S3 버킷의 CORS 설정을 제거한 상태에서도 동일하게 동작했고, 버킷은 비공개로 유지했습니다.']
          }
        ]
      }
    ]
  },
  {
    id: 'mopl', group: 'featured', name: '모두의 플리',
    description: '영화·드라마·스포츠 콘텐츠를 플레이리스트로 공유하고 실시간으로 함께 시청하는 서비스입니다.',
    period: '2025.06.23 – 2025.07.31', team: '5명', role: '인프라·DevOps 전담 · 콘텐츠 데이터 관리',
    contribution: '경기 영상 수집 배치와 GitHub Actions CI/CD를 설계·구현하고, AWS 리소스 산정과 ECS 배포 장애 진단을 맡았습니다.',
    stack: ['Spring Batch', 'PostgreSQL', 'GitHub Actions', 'Docker', 'AWS ECS · ECR'],
    screens: [{
      ratio: 'wide', src: 'images/mopl.png', width: 1440, height: 900,
      alt: '모두의 플리 월드시리즈 5차전 소개, 영상 썸네일과 재생 버튼',
      caption: '경기 정보와 재생 버튼이 보이는 스포츠 콘텐츠 상세'
    }, {
      ratio: 'wide', src: 'images/mopl-playlist.png', width: 1440, height: 900,
      alt: '모두의 플리 공개 플레이리스트에 담긴 월드시리즈 경기 영상 목록',
      caption: '경기 하이라이트를 모아 공유하는 공개 플레이리스트'
    }],
    cases: [
      {
        id: 'mopl-batch', category: '데이터 수집', title: '경기 영상이 공개되는 시점에 맞춰 수집하다',
        summary: '경기 정보는 저장되는데 영상 URL만 자주 비었습니다. 유튜브 영상과 TheSportsDB 응답을 확인해 경기 종료부터 영상 공개까지, 그리고 영상 공개부터 API에 링크가 반영되기까지 두 번의 시차가 있음을 확인했습니다.',
        sequence: ['경기 종료', '유튜브 영상 공개', 'TheSportsDB 링크 반영', '배치에서 링크 수집'],
        paragraphs: [
          '링크 반영 시점이 일정하지 않아 전날 경기를 다음 날 14시부터 17시까지 30분 간격으로 조회하도록 Spring Batch 작업을 구성했습니다. 영화·드라마는 TMDB에서 매주 금요일에 갱신했습니다.',
          '외부 API를 여러 차례 읽는 작업에는 중단 후 이어갈 수 있도록 읽기 상태를 저장했습니다.'
        ],
        links: [{ label: 'Spring Batch 구현 기록', href: 'https://j00d.tistory.com/73' }]
      },
      {
        id: 'mopl-cicd', category: '배포 자동화', title: 'GitHub Actions 기반 CI/CD 설계와 구현',
        paragraphs: ['테스트부터 AWS 배포까지 GitHub Actions 워크플로를 직접 설계하고 작성했습니다.'],
        sections: [
          {
            title: 'CI · test.yml',
            paragraphs: ['실패 원인을 빠르게 좁힐 수 있도록 마지막 커밋과 변경 파일을 로그에 남겼습니다. 통합 테스트는 별도 PostgreSQL 서비스 컨테이너에서 실행해 DB 환경을 맞췄고, JaCoCo와 Codecov를 연결해 팀이 테스트 커버리지를 확인할 수 있게 했습니다.']
          },
          {
            title: 'CD · deploy.yml',
            paragraphs: ['애플리케이션을 빌드하고 Docker 이미지를 ECR에 올린 뒤 ECS에 배포하도록 구성했습니다. GitHub Actions가 OIDC로 AWS IAM 역할을 사용하도록 연결해 장기 AWS 액세스 키를 GitHub Secrets에 보관할 필요를 없앴습니다.'],
            figure: {
              ratio: 'wide', src: 'images/mopl-deploy-pipeline.png', width: 2048, height: 743,
              alt: 'GitHub 푸시로 Actions가 Docker 이미지를 빌드해 ECR에 올리면 ECS가 이미지를 가져와 롤링 배포하는 흐름. GitHub Actions의 AWS 인증에는 IAM OIDC를 사용합니다.',
              caption: 'GitHub Actions에서 ECR과 ECS로 이어지는 배포 흐름'
            }
          }
        ],
        links: [
          { label: 'CI 워크플로', href: 'https://github.com/sb01-mopl-team03/sb01-mopl-team03/blob/e06ecf021720792ed26841bc9b32c47233f3b5fc/.github/workflows/test.yml' },
          { label: 'CD 워크플로', href: 'https://github.com/sb01-mopl-team03/sb01-mopl-team03/blob/e06ecf021720792ed26841bc9b32c47233f3b5fc/.github/workflows/deploy.yml' }
        ]
      },
      {
        id: 'mopl-resources', category: '인프라 설계', title: 'AWS 리소스 사양과 비용 산정',
        paragraphs: ['예상 비용과 필요한 사양을 함께 비교할 수 있도록 EC2와 Redis 후보의 비교표를 작성해 팀에 공유하고 리소스 결정을 주도했습니다. Redis는 사양과 비용을 비교하는 단계까지만 검토했습니다.'],
        links: [{ label: 'AWS 리소스 산정표', href: 'https://docs.google.com/spreadsheets/d/1BasXtWlrxwhjiU4x43ktuZ6oLE0BF_7A7g-xqC4eLTU/edit?gid=1189976659#gid=1189976659' }]
      },
      {
        id: 'mopl-ecs', category: '배포 장애', title: 'ECS 태스크 배치 장애 진단',
        summary: '인스턴스의 가용 메모리가 부족해 멈춰 있던 ECS 태스크를 인스턴스 사양 조정으로 배포했습니다.',
        disclosure: '메모리 진단과 조치 과정 보기',
        paragraphs: ['태스크가 프로비저닝에 머물렀을 때 요구 메모리 2GB와 인스턴스의 가용 메모리 약 1.5GB를 대조했습니다. 운영체제와 에이전트가 쓰는 메모리를 고려해 인스턴스 사양을 조정한 뒤 태스크 생성과 배포를 확인했습니다.']
      }
    ],
    links: [
      { label: '모두의 플리 GitHub', href: 'https://github.com/sb01-mopl-team03/sb01-mopl-team03' },
      { label: '관련 기록 · ALB 헬스체크 오류 분석', href: 'https://j00d.tistory.com/77' }
    ]
  },
  {
    id: 'yamu', group: 'design', name: '야무',
    description: '카드 혜택과 소비 패턴을 바탕으로 결제에 유리한 카드를 추천하고, 실적과 예상 잔액을 관리하는 금융 서비스입니다.',
    period: '2026.10.06 – 2026.11.18', team: '6명', role: '카드 혜택 데이터 모델링 · 모의 결제 정책 설계',
    contribution: '선행 혜택 소진 후 다음 혜택으로 넘어가는 규칙과 여러 혜택이 한도를 공유하는 경우를 데이터 모델에 반영했습니다.',
    stack: ['데이터 모델링', 'SQL', 'MySQL'],
    screens: [
      {
        ratio: 'desktop', src: 'images/yamu-order.png', width: 1333, height: 800,
        alt: '야무 POS의 상품 메뉴와 품목 세 개, 15,000원 주문 내역',
        caption: 'POS 상품 선택과 주문 내역'
      },
      {
        ratio: 'desktop', src: 'images/yamu-pos.png', width: 1333, height: 800,
        alt: '야무 POS 스타벅스 역삼점 15,000원 결제 승인 대기 화면',
        caption: 'POS 승인 대기 · 스타벅스 역삼점 15,000원'
      },
      {
        ratio: 'phone', src: 'images/yamu-app.png', width: 1080, height: 2400,
        alt: '야무 안드로이드 앱의 스타벅스 역삼점 15,000원 카드 추천 결과와 예상 할인',
        caption: '앱 카드 추천 · 스타벅스 역삼점 15,000원'
      }
    ],
    cases: [{
      id: 'yamu-benefit', category: '데이터 모델링', title: '카드 혜택의 예외를 데이터로 표현하다',
      cases: [
        {
          id: 'yamu-fallback', title: '다음 혜택을 컬럼으로 참조',
          paragraphs: ['현대 M카드의 첫 혜택이 소진된 뒤 적용할 대상을 모의 결제에 표현했습니다. 모의 범위에서 전환 사례가 제한적이어서 `fallback_benefit_id`가 다음 혜택을 가리키도록 설계했습니다.']
        },
        {
          id: 'yamu-shared-limit', title: '공유 한도와 차감액 표현',
          paragraphs: ['노리2 카드의 중복 할인 여부는 전화로 확인했습니다. 공유 한도 때문에 개별 혜택의 차감액을 확정할 수 없는 경우, 확인 가능한 총액을 제공하고 개별 금액은 `null`로 보존했습니다.']
        }
      ]
    }]
  },
  {
    id: 'zipdaum', group: 'other', name: '집다움',
    description: '선호 조건에 맞는 부동산 매물을 추천하고, 적합한 이유를 AI 요약으로 설명하는 서비스입니다.',
    period: '2026.06.08 – 2026.06.24', team: '3명', role: 'AI 적합도 요약·캐시 · 관심 지역 · 프론트엔드 참여',
    contribution: '같은 입력의 매물 적합도 요약을 재사용할 수 있도록 Redis 캐시 키를 설계하고 캐시를 적용했습니다.',
    stack: ['Spring Boot', 'MySQL', 'Redis', 'Vue 3 · Vite'],
    screens: [{
      ratio: 'wide', src: 'images/zipdaum.png', width: 1350, height: 850,
      alt: '집다움 적합도 상세의 매물 요약, AI 설명, 87점 점수와 조건 비교',
      caption: '매물 정보와 AI 적합도 요약'
    }, {
      ratio: 'wide', src: 'images/zipdaum-compare.png', width: 1440, height: 900,
      alt: '집다움이 두 매물의 가격, 교통과 준공 연도를 비교해 장단점을 보여주는 화면',
      caption: '두 매물의 조건별 AI 비교 결과'
    }],
    cases: [{
      id: 'zipdaum-cache', category: '캐시', title: '같은 입력의 AI 요약을 재사용',
      paragraphs: ['요약 입력을 정렬·직렬화한 뒤 SHA-256 해시를 Redis 키로 사용했습니다. 같은 내용이 다른 순서로 들어와도 만료 전에는 요약을 재사용합니다. Redis를 사용할 수 없을 때는 기존 요약 생성 경로로 진행하도록 구성했습니다.']
    }]
  },
  {
    id: 'deokhugam', group: 'other', name: '덕후감',
    description: '책 리뷰를 나누고 기간별로 인기 도서·리뷰·사용자를 살펴보는 독서 커뮤니티입니다.',
    period: '2025.04.16 – 2025.05.13', team: '5명', role: '알림·대시보드 전담',
    contribution: '인기 도서·리뷰와 파워 유저 순위를 미리 집계하는 작업과 조회 조건을 조합하는 순위 API를 구현했습니다.',
    stack: ['Spring Boot', 'Spring Data JPA', 'QueryDSL', 'PostgreSQL', 'Spring Scheduler'],
    screens: [{
      ratio: 'wide', src: 'images/deokhugam.png', width: 800, height: 611,
      alt: '덕후감 대시보드의 인기 도서, 인기 리뷰와 파워 유저 순위 및 기간 필터',
      caption: '기간 필터와 인기 도서·리뷰 순위'
    }, {
      ratio: 'wide', src: 'images/deokhugam-reviews.png', width: 720, height: 675,
      alt: '덕후감 리뷰 목록과 검색창, 오름차순·내림차순 선택 메뉴',
      caption: '도서 리뷰 목록의 검색과 정렬'
    }],
    cases: [{
      id: 'deokhugam-ranking', category: '순위 집계', title: '새벽에 집계하고, 조회 시 조건을 적용',
      paragraphs: ['Spring Scheduler로 인기 도서·리뷰와 파워 유저 순위를 매일 새벽 3시에 미리 계산했습니다. 조회 시 기간·정렬 방향·커서 조건을 QueryDSL로 조합했습니다. 오래된 알림은 새벽 4시에 정리합니다.']
    }],
    links: [{ label: '덕후감 GitHub', href: 'https://github.com/SB01-Team07/sb01-deokhugam-team07' }]
  },
  {
    id: 'melly', group: 'other', name: '멜리',
    description: '팬이 대기 순번을 확인하고 차례가 되면 인플루언서와 1:1 영상통화에 입장하는 온라인 팬미팅 플랫폼입니다.',
    period: '2026.07.13 – 2026.08.07', team: '6명', role: '프론트엔드 · 팬 대기실 및 API 연동',
    contribution: '팬 대기실에서 팬미팅 상세와 대기 상태의 조회 주기를 분리해 주기당 API 호출을 2회에서 1회로 줄였습니다.',
    stack: ['React', 'TypeScript', 'Fetch API'],
    screens: [{
      ratio: 'wide', src: 'images/melly.png', width: 1440, height: 900,
      alt: '멜리 팬 대기실의 대기 순번 3번, 예상 대기시간 약 5분, 호출 대기 상태',
      caption: '대기 순번·예상 대기시간·호출 상태가 보이는 팬 대기실'
    }, {
      ratio: 'wide', src: 'images/melly-call.png', width: 1440, height: 900,
      alt: '멜리 1:1 영상통화에서 상대 화면과 내 카메라, 자막과 남은 시간이 보이는 장면',
      caption: '자막과 남은 시간이 표시되는 1:1 영상통화'
    }],
    cases: [{
      id: 'melly-polling', category: 'API 호출 최적화', title: '대기실의 주기당 API 호출 2개 → 1개',
      paragraphs: ['팬미팅 상세는 화면 진입 시 한 번 조회하고, 순번·예상 대기시간·입장 가능 여부만 3초마다 갱신하도록 분리했습니다. 화면을 나가면 진행 중인 요청을 취소하고 타이머를 해제했습니다.']
    }]
  }
];
