const recommendationReasonStep = '최종 후보별 추천 이유 계산';

const projects = [
  {
    id: 'hyanghae', group: 'featured', name: '향해',
    description: '향 지도에서 향의 계열을 둘러보거나 원하는 향을 문장으로 설명해 향수를 찾는 서비스입니다. 나만의 진열대에 향수를 모아 평가와 메모를 남길 수 있습니다. 개인화 추천에서는 취향과 활동 기록을 바탕으로 고른 향수와 추천 이유를 보여줍니다.',
    overview: {
      description: '향을 탐색하고 나만의 진열대에서 취향에 맞는 향수와 추천 이유를 확인하는 서비스입니다.',
      points: [
        '진열대 개인화 추천 API와 추천 후보 재사용을 구현했습니다.',
        '운영 5 VU 시험에서 SQL 변경 전후 응답 시간 p95를 22.34초에서 6.96초로 약 68.8% 줄였습니다.',
        'EC2 운영 환경, Jenkins 배포, 이미지 제공, 로그·메트릭 수집을 전담했습니다.'
      ],
      stack: ['Java', 'Spring Boot', 'PostgreSQL', 'Docker Compose', 'Jenkins']
    },
    demos: [
      { label: '향해 데모 체험', href: '/demo/hyanghae/#/', sourceLabel: '향해 데모 원본', source: 'https://moonmung.github.io/demo/hyanghae/#/' }
    ],
    period: '2026.08.18 – 2026.09.28', team: '6명', role: '백엔드 · DBA · 인프라 전담',
    contribution: [
      { area: '백엔드', description: '인증·진열대·메모·컬렉션 API와 개인화 추천·노출 기록 기능을 구현했습니다.' },
      { area: 'DBA', description: '서비스 요구사항에 맞춰 테이블과 테이블 간 관계를 설계하고, 향수 관련 기준 데이터를 PostgreSQL에 적재해 관리했습니다.' },
      { area: '인프라 전담', description: 'EC2 서비스 환경, Jenkins 배포, S3·CloudFront 이미지 제공, 운영 로그·메트릭 수집을 구축했습니다.' }
    ],
    stackGroups: [
      ['백엔드', 'Java · Spring Boot'],
      ['인증', 'Spring Security · JWT'],
      ['데이터 저장', 'PostgreSQL · Redis'],
      ['데이터 접근', 'Spring Data JPA · JDBC'],
      ['서버 운영', 'EC2 · Docker Compose · Nginx'],
      ['배포', 'GitLab · Jenkins'],
      ['이미지 제공', 'S3 · CloudFront'],
      ['관측', 'Grafana Cloud · Alloy · Loki'],
      ['부하 시험', 'k6']
    ],
    screens: [
      {
        ratio: 'wide', src: 'images/service/hyanghae-map.png', width: 1280, height: 800,
        alt: '향의 계열을 해역으로 펼쳐 보여주는 향해 향 지도',
        caption: '향 지도에서 향의 계열 둘러보기'
      },
      {
        ratio: 'wide', src: 'images/service/hyanghae-natural.png', width: 1280, height: 800,
        alt: '입력한 향의 느낌을 바탕으로 샘플 향수 추천 결과가 표시된 화면',
        caption: '원하는 느낌과 상황을 문장으로 설명하고 탐색 결과 확인하기'
      },
      {
        ratio: 'wide', src: 'images/service/hyanghae-shelf.png', width: 1280, height: 800,
        alt: '향해의 선반에 향수를 모아둔 개인 진열대',
        caption: '나만의 진열대에 향수 모으기'
      },
      {
        ratio: 'phone', src: 'images/hyanghae-recommendation.png', width: 334, height: 570,
        alt: '향해 추천 편지에 표시된 어나더 13 향수와 추천 이유',
        caption: '추천 편지에서 향수 한 가지와 추천 이유 확인하기'
      }
    ],
    features: [
      {
        id: 'hyanghae-feature',
        title: '나만의 향수 추천은 어떻게 동작하나요?',
        feature: {
          steps: [
            { label: '추천 요청' },
            { label: '향수별 점수 계산' },
            { label: '상위 후보 최대 10개 선정' },
            { label: recommendationReasonStep, note: '1차 개선' },
            { label: '그중 향수 1개를 골라 보여주기' }
          ],
          explanation: '사용자별로 향수의 점수를 계산해 상위 후보 최대 10개를 선정하고, 각 후보의 추천 이유를 구합니다. 이후 최근 노출 이력과 점수를 고려해 향수 한 개를 추천합니다.'
        }
      }
    ],
    troubleshooting: [
      {
        id: 'hyanghae-recommendation',
        title: '개인화 추천 API 성능 개선',
        summary: '사용자의 취향과 활동 기록을 기반으로 향수를 추천하는 API에서 동시 요청이 증가할 때 응답 지연과 DB 연결 타임아웃이 발생했습니다. 부하 테스트와 SQL 실행 계획을 통해 병목을 분석하고 두 단계에 걸쳐 개선했습니다.',
        cases: [
          {
            id: 'hyanghae-sql', title: '01. SQL 연산 범위 축소',
            sections: [
              {
                title: '문제 분석',
                highlight: recommendationReasonStep,
                paragraphs: [`SQL 실행 계획을 확인한 결과, ${recommendationReasonStep} 과정에서 약 122만 행의 데이터를 반복 탐색하고 있었습니다.`]
              },
              {
                title: '개선 방법',
                paragraphs: ['전체 향수의 점수 계산과 순위 선정 방식은 유지하면서, 최종 후보 10개에 필요한 데이터만 조회해 추천 이유를 계산하도록 변경했습니다. 로컬에서 비교한 후보의 순서·점수·추천 이유가 변경 전후 일치했고, 관련 단위·통합 테스트 14개가 통과했습니다.']
              },
              {
                title: '개선 결과',
                metric: { condition: '운영 환경 · 5 VU · 응답 시간 p95', value: '22.34초 → 6.96초', detail: '약 68.8% 단축' }
              },
              {
                title: '고부하 환경에서의 한계',
                table: {
                  caption: '운영 환경 · 50 VU · SQL 개선 전후',
                  columns: ['측정 지표', '변경 전', '변경 후'],
                  rows: [
                    ['응답 시간 p95', '49.56초', '38.11초'],
                    ['요청 오류율', '84.52%', '48.89%']
                  ]
                },
                paragraphsAfter: ['SQL 개선 이후에도 고부하 환경에서는 절반에 가까운 요청이 실패했습니다. 매 요청마다 전체 향수의 점수를 다시 계산하는 구조가 여전히 남아 있었습니다.']
              }
            ]
          },
          {
            id: 'hyanghae-reuse', title: '02. 사용자별 추천 후보 재사용',
            sections: [
              {
                title: '개선 방법',
                paragraphs: ['사용자의 취향이나 활동 기록에 유의미한 변화가 없다면 기존 추천 후보를 다시 활용할 수 있다고 판단했습니다. 사용자별 추천 후보 최대 10개를 점수 및 추천 이유와 함께 PostgreSQL에 저장하고, 갱신이 필요한 경우에만 다시 계산하도록 변경했습니다.']
              },
              {
                title: '추천 처리 과정',
                flow: {
                  steps: [{ label: '추천 요청' }, { label: '저장 후보 확인' }],
                  branches: [
                    { label: '재사용 가능', action: '기존 후보 활용' },
                    { label: '갱신 필요', action: '후보 재계산 및 저장' }
                  ],
                  outcome: '향수 1개 추천'
                }
              },
              {
                title: '개선 결과',
                metric: { condition: '후보 재사용 전용 · 50 VU · 응답 시간 p95', value: '108.44ms', detail: 'API 오류율 0% · DB 연결 획득 타임아웃 0건' }
              },
              {
                title: '재사용과 재계산이 동시에 발생한다면?',
                paragraphs: ['45명이 60초 동안 재사용 요청을 반복하는 동안 별도 사용자 5명이 각각 한 번씩 재계산을 요청한 혼합 시험입니다.'],
                table: {
                  caption: '혼합 시험 결과',
                  columns: ['처리 경로', '요청 수', '응답 시간'],
                  rows: [
                    ['후보 재사용', '41,791건', 'p95 112.21ms'],
                    ['후보 재계산', '5건', '개별 응답 11.4~16.5초']
                  ]
                },
                paragraphsAfter: [
                  '두 경로 모두 오류 없이 처리됐고, 5명 모두 후보가 실제로 갱신됐는지 DB에서 확인했습니다.',
                  '최초 추천과 후보 갱신 시의 응답 시간 단축을 후속 개선 과제로 남겼습니다.'
                ]
              }
            ]
          }
        ],
        links: [{ label: '개인화 추천 API 성능 개선 보고서 보기 ↗', href: 'https://www.notion.so/42eea008b61c8163ac14d383338223ee' }]
      },
      {
        id: 'hyanghae-cors', title: 'CloudFront CORS 문제 해결',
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
    id: 'yamu', group: 'featured', name: '야무',
    anchorAliases: ['design-project', 'design-title'],
    description: '결제할 때 어떤 카드가 유리한지 확인하고, 카드 이용 실적과 앞으로의 예상 잔액을 살펴볼 수 있는 금융 서비스입니다.',
    overview: {
      description: '결제 전에 유리한 카드를 찾고 카드 이용 실적과 예상 잔액을 확인하는 서비스입니다.',
      points: [
        '카드 상품 정책과 사용자별 실적·한도 사용량을 분리해 모델링했습니다.',
        '결제 금액과 가맹점에 따른 예상 순혜택을 비교하는 카드 추천 엔진을 구현했습니다.',
        '모의 결제와 가상 구매를 연결하고 업종·브랜드 조회 API를 구현했습니다.'
      ],
      stack: ['데이터 모델링', 'SQL', 'MySQL']
    },
    demos: [
      { label: '야무 앱 데모 체험', href: '/demo/yamu/', sourceLabel: '야무 앱 데모 원본', source: 'https://moonmung.github.io/demo/yamu-app/' },
      { label: '야무 POS 데모 체험', href: '/demo/yamu-pos/' }
    ],
    demoCredit: { label: 'POS 데모·화면 출처', href: 'https://moonmung.github.io/work/yamu.html' },
    period: '2026.10.06 – 2026.11.18', team: '6명', role: '백엔드',
    contribution: 'DB 스키마와 초기 데이터를 구성하고 카드 혜택 계산·추천 엔진을 구현했습니다. 모의 결제와 가상 구매를 연동하고 업종·브랜드 조회 API를 만들었습니다.',
    stack: ['데이터 모델링', 'SQL', 'MySQL'],
    screens: [
      {
        ratio: 'phone', src: 'images/service/yamu-h-01.webp', width: 720, height: 1600,
        alt: '야무 앱 홈의 카드 혜택 정보와 주요 메뉴',
        caption: '홈에서 카드 혜택과 주요 메뉴 확인하기'
      },
      {
        ratio: 'phone', src: 'images/service/yamu-f-01.webp', width: 720, height: 1600,
        alt: '야무 잔고예보의 날짜별 예상 잔액과 예정된 지출',
        caption: '잔고예보에서 앞으로의 잔액과 예정 지출 살펴보기'
      },
      {
        ratio: 'phone', src: 'images/service/yamu-r-01.webp', width: 720, height: 1600,
        alt: '야무 앱에 표시된 카드별 이용 실적',
        caption: '실적 관리에서 카드별 이용 실적 확인하기'
      },
      {
        ratio: 'phone', src: 'images/service/yamu-i-02.webp', width: 720, height: 1600,
        alt: '야무 가상 구매 결과의 날짜별 예상 잔액 변화',
        caption: '가상 구매로 구매 뒤 예상 잔액 미리 계산하기'
      }
    ],
    features: [
      {
        id: 'yamu-recommendation-flow', title: '결제 요청에서 카드 추천까지',
        paragraphs: ['POS의 주문 금액과 가맹점 정보를 기준으로 적용 가능한 혜택과 남은 한도를 계산하고, 앱에서 결제에 유리한 카드를 보여주는 흐름입니다. 저는 이 중 카드 혜택 계산과 추천 엔진을 구현했습니다.'],
        sequence: ['POS 주문 및 결제 요청', '카드 혜택 계산·추천 엔진 (본인 담당)', '앱의 카드 추천 결과'],
        screens: [
          {
            ratio: 'desktop', src: 'images/yamu-order.png', width: 1333, height: 800,
            alt: '야무 POS의 상품 메뉴와 품목 세 개, 15,000원 주문 내역',
            caption: 'POS에서 상품을 선택하고 주문 금액 확인'
          },
          {
            ratio: 'desktop', src: 'images/yamu-pos.png', width: 1333, height: 800,
            alt: '야무 POS 스타벅스 역삼점 15,000원 결제 승인 대기 화면',
            caption: 'POS 결제 요청 뒤 승인 대기'
          },
          {
            ratio: 'phone', src: 'images/yamu-app.png', width: 1080, height: 2400,
            alt: '야무 안드로이드 앱의 스타벅스 역삼점 15,000원 카드 추천 결과와 예상 할인',
            caption: '앱에서 추천 카드와 예상 할인 확인'
          }
        ]
      },
      {
        id: 'yamu-benefit', title: '카드 혜택 계산 및 추천 엔진',
        paragraphs: [
          '같은 카드도 사용자의 실적과 남은 한도에 따라 혜택이 달라집니다. 카드 상품의 공통 정책과 사용자별 이용 상태를 분리해 관리했습니다.',
          '이번 거래의 예상 순혜택이 가장 큰 카드를 추천했습니다. 동률이면 기본 카드, 이번 결제로 실적 조건을 새로 충족하는 카드, 사용자 지정 순서로 우선순위를 정했습니다.'
        ],
        concept: {
          caption: '추천 엔진 개념도',
          inputs: [
            ['카드 정책', '적용 대상 · 실적 조건 · 개별/공유 한도'],
            ['사용자 상태', '실적 · 한도 사용량'],
            ['결제 조건', '금액 · 가맹점']
          ],
          outcomes: ['카드별 예상 순혜택', '카드 추천']
        }
      },
      {
        id: 'yamu-fallback', title: '현대 M · 한도 소진 후 다음 혜택 적용',
        paragraphs: [
          '현대 M카드의 모의 결제에서는 먼저 적용할 혜택의 한도를 다 썼을 때 다음에 적용할 혜택을 정해야 했습니다.',
          '모의 결제 범위에서 전환 사례가 제한적이어서, `fallback_benefit_id`로 다음 혜택을 직접 참조하도록 설계했습니다.'
        ]
      }
    ],
    troubleshooting: [{
      id: 'yamu-shared-limit', title: '노리2 · 중복 적용과 공유 한도',
      paragraphs: [
        '한 결제가 여러 할인 조건에 해당할 때 함께 적용할 수 있는지, 한도를 공유한다면 각 혜택에 얼마를 차감액으로 표시할지 따로 판단해야 했습니다.',
        '중복 적용 여부는 카드사에 전화로 확인했습니다. 공유 한도에서 개별 차감액을 확정할 수 없는 경우에는 확인 가능한 총 차감액을 표시하고, 개별 차감액은 `null`로 저장했습니다.'
      ]
    }]
  },
  {
    id: 'mopl', group: 'featured', name: '모두의 플리',
    description: '영화·드라마·스포츠 콘텐츠를 찾아 플레이리스트에 모아 공유하고, 다른 사용자와 실시간으로 함께 시청할 수 있는 서비스입니다.',
    overview: {
      description: '영화·드라마·스포츠 콘텐츠를 모아 공유하고 실시간으로 함께 시청하는 서비스입니다.',
      points: [
        '콘텐츠 종류별 갱신 주기에 맞춰 TMDB·TheSportsDB 수집 배치를 구성했습니다.',
        'GitHub Actions로 테스트와 Docker 이미지 빌드, ECS 배포를 자동화했습니다.',
        'NLP 모델 로딩 중 OOM과 ECS 태스크 배치 실패를 분리해 메모리 제약을 진단했습니다.'
      ],
      stack: ['Spring Batch', 'PostgreSQL', 'GitHub Actions', 'Docker', 'AWS ECS']
    },
    period: '2025.06.23 – 2025.07.31', team: '5명', role: '백엔드 · 인프라 및 DevOps 전담',
    contribution: '콘텐츠 수집·적재 배치와 테스트·배포 자동화를 구현했습니다. AWS 리소스의 사양과 비용을 비교해 인프라를 설계했습니다.',
    stackGroups: [
      ['백엔드', 'Java · Spring Boot'],
      ['수집 배치', 'Spring Batch · 스케줄링'],
      ['데이터 적재', 'PostgreSQL · Spring Data JPA'],
      ['콘텐츠 API', 'TMDB · TheSportsDB'],
      ['빌드·배포 자동화', 'GitHub Actions · Docker'],
      ['서버·컨테이너 운영', 'EC2 · ECR · ECS'],
      ['AWS 인증', 'IAM OIDC'],
      ['테스트 커버리지', 'JaCoCo · Codecov']
    ],
    screens: [{
      ratio: 'wide', src: 'images/mopl.png', width: 1440, height: 900,
      alt: '모두의 플리 월드시리즈 5차전 소개, 영상 썸네일과 재생 버튼',
      caption: '경기 정보와 재생 버튼이 보이는 스포츠 콘텐츠 상세'
    }, {
      ratio: 'wide', src: 'images/mopl-playlist.png', width: 1440, height: 900,
      alt: '모두의 플리 공개 플레이리스트에 담긴 월드시리즈 경기 영상 목록',
      caption: '경기 하이라이트를 모아 공유하는 공개 플레이리스트'
    }],
    features: [
      {
        id: 'mopl-batch', title: '경기 영상이 공개되는 시점에 맞춰 수집하다',
        summary: '콘텐츠가 갱신되는 주기에 맞춰 영화·드라마와 스포츠의 수집 일정을 다르게 구성했습니다.',
        sequence: ['경기 종료', '유튜브 영상 공개', 'TheSportsDB 링크 반영', '배치에서 링크 수집'],
        sections: [
          {
            title: '영화·드라마 · TMDB',
            paragraphs: ['주 단위 갱신으로 충분하다고 판단해 매주 금요일에 수집했습니다.']
          },
          {
            title: '스포츠 · TheSportsDB',
            paragraphs: ['경기 종료 후 유튜브에 영상이 올라오고 API에 링크로 반영되기까지 시차가 있었습니다. 전날 경기는 다음 날 14~17시에 30분 간격으로 다시 조회했습니다. 외부 API를 여러 차례 읽는 배치는 중단 지점부터 이어갈 수 있도록 읽기 상태를 저장했습니다.']
          }
        ],
        links: [{ label: 'Spring Batch 구현 기록', href: 'https://j00d.tistory.com/73' }]
      },
      {
        id: 'mopl-cicd', title: 'GitHub Actions 기반 CI/CD 설계와 구현',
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
        id: 'mopl-resources', title: 'AWS 리소스 사양과 비용 산정',
        paragraphs: ['예상 비용과 필요한 사양을 함께 비교할 수 있도록 EC2와 Redis 후보의 비교표를 작성해 팀에 공유하고 리소스 결정을 주도했습니다. Redis는 사양과 비용을 비교하는 단계까지만 검토했습니다.'],
        links: [{ label: 'AWS 리소스 산정표', href: 'https://docs.google.com/spreadsheets/d/1BasXtWlrxwhjiU4x43ktuZ6oLE0BF_7A7g-xqC4eLTU/edit?gid=1189976659#gid=1189976659' }]
      }
    ],
    troubleshooting: [
      {
        id: 'mopl-oom', title: 'NLP 모델 로딩 중 OOM을 자원별로 확인',
        summary: [
          '애플리케이션 로그에서 Stanford NLP 모델을 불러오다 메모리 부족으로 종료되는 것을 확인했습니다. EC2 사양을 높여도 ECS 태스크와 컨테이너에 할당된 메모리가 부족하면 종료가 반복됐습니다.',
          '담당 팀원이 2.4GB 모델을 약 900MB 모델로 교체했고, 저는 EC2와 ECS 태스크·컨테이너의 자원을 조정해 기동 여부와 사용률을 다시 확인했습니다. 경량 모델에서 같은 CPU 설정으로 메모리만 높이자 기동에 성공했습니다.'
        ],
        disclosure: '자원별 실험과 검증 과정 보기',
        sections: [
          {
            title: 'EC2와 ECS 할당량을 구분해 확인',
            paragraphs: ['EC2 호스트의 용량과 태스크·컨테이너에 할당된 자원을 각각 확인했습니다. 호스트를 키운 뒤에도 할당량이 충분하지 않을 때는 모델 로딩 중 종료됐습니다.']
          },
          {
            title: 'CPU를 고정하고 메모리만 변경',
            paragraphs: ['경량 모델을 사용한 비교에서는 CPU 설정을 고정하고 메모리 할당량만 바꿔 기동 여부를 비교했습니다. 메모리를 높인 조건에서 기동 실패가 성공으로 바뀌었고, 기동 중 CPU·메모리 사용률도 확인했습니다.']
          }
        ]
      },
      {
        id: 'mopl-ecs', title: 'ECS 태스크 배치 장애 진단',
        summary: '애플리케이션이 실행되기 전, 인스턴스의 가용 메모리가 부족해 ECS 태스크가 배치되지 않았습니다. 인스턴스 사양을 조정해 배포를 확인했습니다.',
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
    id: 'zipdaum', group: 'other', name: '집다움',
    description: '선호 조건에 맞는 부동산 매물을 추천하고, 적합한 이유를 AI 요약으로 설명하는 서비스입니다.',
    period: '2026.06.08 – 2026.06.24', team: '3명', role: '풀스택',
    contribution: 'Spring Security·JWT 인증과 관심 지역·주택 API 및 Vue 화면을 구현했습니다. AI 매물 적합도 요약과 Redis 캐시를 구성했습니다.',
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
      id: 'zipdaum-cache', title: '같은 입력의 AI 요약을 재사용',
      paragraphs: ['요약 입력을 정렬·직렬화한 뒤 SHA-256 해시를 Redis 키로 사용했습니다. 같은 내용이 다른 순서로 들어와도 만료 전에는 요약을 재사용합니다. Redis를 사용할 수 없을 때는 기존 요약 생성 경로로 진행하도록 구성했습니다.']
    }]
  },
  {
    id: 'deokhugam', group: 'other', name: '덕후감',
    description: '책 리뷰를 나누고 기간별로 인기 도서·리뷰·사용자를 살펴보는 독서 커뮤니티입니다.',
    period: '2025.04.16 – 2025.05.13', team: '5명', role: '백엔드',
    contribution: '알림 기능과 순위 대시보드를 담당하고, 인기 도서·리뷰와 파워 유저 순위의 사전 집계 및 조회 API를 구현했습니다.',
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
      id: 'deokhugam-ranking', title: '새벽에 집계하고, 조회 시 조건을 적용',
      paragraphs: ['Spring Scheduler로 인기 도서·리뷰와 파워 유저 순위를 매일 새벽 3시에 미리 계산했습니다. 기간·정렬 방향·커서처럼 요청마다 달라지는 조회 조건을 Java 코드에서 조합하기 위해 QueryDSL을 사용했습니다. 오래된 알림은 새벽 4시에 정리합니다.']
    }],
    links: [{ label: '덕후감 GitHub', href: 'https://github.com/SB01-Team07/sb01-deokhugam-team07' }]
  },
  {
    id: 'melly', group: 'other', name: '멜리',
    description: '팬이 대기 순번을 확인하고 차례가 되면 인플루언서와 1:1 영상통화에 입장하는 온라인 팬미팅 플랫폼입니다.',
    period: '2026.07.13 – 2026.08.07', team: '6명', role: '프론트엔드',
    contribution: '공통 API 클라이언트와 팬 대기열 입장·상태 조회 화면을 구현하고 관련 API를 연동했습니다.',
    stack: ['React', 'TypeScript'],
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
      id: 'melly-polling', title: '대기실의 주기당 API 호출 2개 → 1개',
      paragraphs: ['팬미팅 상세는 화면 진입 시 한 번 조회하고, 순번·예상 대기시간·입장 가능 여부만 3초마다 갱신하도록 분리했습니다. 화면을 나가면 진행 중인 요청을 취소하고 타이머를 해제했습니다.']
    }]
  }
];
