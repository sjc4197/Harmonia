<p align="center">
  <a href="https://sjc4197.github.io/Harmonia/">
    <img src="docs/banner.gif" alt="Harmonia — Interactive Piano Learning Platform" width="900">
  </a>
</p>

<p align="center">
  <a href="https://sjc4197.github.io/Harmonia/"><b>사이트 열기</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/sjc4197/Harmonia/actions/workflows/deploy.yml"><img src="https://github.com/sjc4197/Harmonia/actions/workflows/deploy.yml/badge.svg" alt="배포 상태" valign="middle"></a>
</p>

피아노 코드를 고르면 구성음과 계이름, 음정 관계를 보여 주고, 가상 건반에서 각 음의 자리를 바로 확인할 수 있는 웹 기반 피아노 학습 도구입니다. 악보를 읽지 못해도 코드표만 보고 구성음을 파악해 반주할 수 있게 되는 것이 목표입니다.

## 코드 학습

루트와 코드 유형을 고르면 구성음이 영문 음이름과 한글 계이름으로 나오고, 건반에서 빛기둥이 솟습니다.

<p align="center"><img src="docs/learn.gif" alt="코드 학습 화면" width="800"></p>

- 루트 17개(C~B, ♯/♭ 포함) × 코드 유형 16개
- 기본 자리와 전위, 옥타브 이동
- 건반을 누르면 실제 피아노 소리
- 코드 이름으로 바로 열기: `F#m7`, `Bbmaj7`, `C/E`

## 코드 진행

코드를 담아 두고 하나씩 넘기면서 계이름과 건반 위치를 봅니다.

<p align="center"><img src="docs/progression.gif" alt="코드 진행 화면" width="800"></p>

- `C G Am F` 처럼 적어서 한 번에 담기
- 버튼이나 ← → 키로 넘기기, 끌어서 순서 바꾸기
- 여러 진행을 이름 붙여 저장 (브라우저에 저장)

## 연습

무작위로 나온 코드의 구성음을 건반에서 찾습니다.

<p align="center"><img src="docs/quiz.gif" alt="연습 화면" width="800"></p>

- 맞은 건반과 틀린 건반을 바로 표시
- 푼 문제, 정답, 연속 정답 기록
- 출제할 코드 유형 선택

## 지원하는 코드

| 유형 | 기호 | 구성 | | 유형 | 기호 | 구성 |
|---|---|---|---|---|---|---|
| 메이저 | `C` | 1 3 5 | | 서스 투 | `Csus2` | 1 2 5 |
| 마이너 | `Cm` | 1 ♭3 5 | | 식스 | `C6` | 1 3 5 6 |
| 디미니시 | `Cdim` | 1 ♭3 ♭5 | | 마이너 식스 | `Cm6` | 1 ♭3 5 6 |
| 어그먼트 | `Caug` | 1 3 ♯5 | | 디미니시 세븐 | `Cdim7` | 1 ♭3 ♭5 ♭♭7 |
| 세븐 | `C7` | 1 3 5 ♭7 | | 하프 디미니시 | `Cm7♭5` | 1 ♭3 ♭5 ♭7 |
| 메이저 세븐 | `Cmaj7` | 1 3 5 7 | | 마이너 메이저 세븐 | `CmM7` | 1 ♭3 5 7 |
| 마이너 세븐 | `Cm7` | 1 ♭3 5 ♭7 | | 애드 나인 | `Cadd9` | 1 3 5 9 |
| 서스 포 | `Csus4` | 1 4 5 | | 나인 | `C9` | 1 3 5 ♭7 9 |

슬래시 코드(`C/E`)도 읽습니다. 구성음은 코드 목록을 외워 둔 것이 아니라 음정으로 계산하며, `C♯`과 `D♭`처럼 같은 건반을 가리키는 이름을 구분합니다.

## 개발

```bash
npm install
npm run dev      # 개발 서버
npm test         # 음악 이론·샘플 테스트
npm run build    # 배포용 빌드
```

`main`에 푸시하면 GitHub Actions가 테스트와 빌드를 거쳐 GitHub Pages에 올립니다.

### 기술 스택

React · TypeScript · Vite · Tailwind CSS · Tone.js · Motion · Zustand · Vitest

### 구조

| 경로 | 내용 |
|---|---|
| `src/theory/` | 음이름, 음정, 코드 구성음, 전위, 건반 배치, 코드 기호 해석. 화면과 무관한 순수 계산 |
| `src/audio/` | 피아노 샘플 재생. 음높이는 MIDI 번호에서 계산한 주파수로 지정 |
| `src/input/` | 건반 입력 통로. 화면 건반과 앱 재생이 같은 길로 들어오며, MIDI 키보드도 여기로 연결할 예정 |
| `src/store/` | 화면 상태와 저장 (코드 학습, 코드 진행, 연습, 설정) |
| `src/components/` | 3D 건반, 패널, 헤더 등 공용 화면 요소 |
| `src/features/` | 코드 학습 · 코드 진행 · 연습 화면 |
| `design-drafts/` | 디자인 시안 (배포에 포함되지 않음) |

## 로드맵

- [x] **Phase 1** 코드 학습과 가상 피아노, 코드 담아 넘겨 보기, 연습
- [ ] **Phase 2** 코드 진행 재생, 왼손 근음 + 오른손 코드 반주, 손 이동을 줄이는 보이싱 안내, 리듬 패턴
- [ ] **Phase 3** MIDI · MusicXML 악보 불러오기와 코드 분석, 악보 진행과 건반 연동
- [ ] **Phase 4** MIDI 키보드 연결, 연주한 음 실시간 표시와 코드 추정, 연주 정확도 피드백

## 소리 출처

피아노 소리는 [Salamander Grand Piano V3](https://sfzinstruments.github.io/pianos/salamander/) (Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/))의 샘플을 사용합니다.
