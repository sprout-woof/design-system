<!-- Read when: deciding repository boundaries or ownership between design-system and app. -->
# 프로젝트 구조

`sprout-woof`는 공개 UI 라이브러리와 비공개 서비스 앱을 별도 저장소로 관리한다.

```mermaid
flowchart LR
  D["design-system<br/>공개 UI 저장소"] -->|"디자인 데이터 · 렌더러"| A["app<br/>비공개 서비스 저장소"]
```

| 저장소 | 책임 |
| --- | --- |
| `sprout-woof/design-system` | 디자인 토큰·컴포넌트 정의 JSON, 공통 React 렌더러와 CSS, 컴포넌트 미리보기 |
| `sprout-woof/app` | React 서비스·관리자 화면, Axum API, MySQL, 권한과 비즈니스 로직 |

## 로컬 폴더와 에이전트 문서

```text
sprout/
├── design-system/          # 별도 Git 저장소
│   ├── AGENTS.md
│   └── .agents/
│       ├── rules/GIT.md
│       ├── docs/             # 디자인·Figma 관련 문서
│       └── hooks/
└── app/                    # 별도 Git 저장소
    ├── AGENTS.md
    ├── .agents/
    │   ├── rules/GIT.md
    │   ├── docs/             # 앱·SDUI 관련 문서
    │   └── hooks/
    ├── frontend/
    └── server/
```

각 저장소의 `AGENTS.md`는 그 저장소에 실제로 있는 문서만 가리킨다. 

## 상세 문서

- [FIGMA_SYNC.md](./FIGMA_SYNC.md): Figma 추출, 공개 레포 데이터, 미리보기, DB 동기화
- [GIT.md](../rules/GIT.md): Issue, 브랜치, 커밋, PR, 릴리즈
