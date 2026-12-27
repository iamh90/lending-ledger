<p align="center"><img src="docs/logo.svg" alt="" width="68"></p>

<h1 align="center">빌려준 돈 관리 · Lending Ledger</h1>

<p align="center">빌려준 돈을 여러 번에 나눠 받으면 아직 얼마가 남았을까요? 약속한 상환 일정과 실제로 받은 원금과 이자를 한 건씩 대조해 볼 수 있는 장부입니다.</p>

<p align="center">
  <a href="https://github.com/iamh90/lending-ledger/releases/latest"><img alt="GitHub Release" src="https://img.shields.io/github/v/release/iamh90/lending-ledger?color=2563a4"></a>
  <a href="#안드로이드-앱-빌드"><img alt="Android 8.0+" src="https://img.shields.io/badge/Android-8.0%2B-197548"></a>
  <a href="https://github.com/iamh90/lending-ledger/actions/workflows/pages.yml"><img alt="GitHub Actions" src="https://img.shields.io/github/actions/workflow/status/iamh90/lending-ledger/pages.yml?branch=main&amp;label=tests"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-555c82"></a>
</p>

<p align="center"><a href="README.md">简体中文</a> · <a href="README.en.md">English</a> · <strong>한국어</strong></p>

<p align="center"><strong><a href="https://iamh90.github.io/lending-ledger/">온라인 체험</a></strong> · <a href="https://github.com/iamh90/lending-ledger/releases/download/v1.2.0/lending-ledger-v1.2.0.apk">안드로이드 APK</a> · <a href="#시작하기">시작하기</a> · <a href="https://github.com/iamh90/lending-ledger/issues">문제 신고</a></p>

<p align="center">체험판의 가상 거래 14건은 새로고침하면 초기화됩니다. 가져오기와 내보내기는 지원하지 않습니다. 실제 개인정보를 입력하지 마세요.</p>

## 거래별로 확인할 수 있는 세 가지

- **받을 돈**　회차별 날짜와 금액을 보고 다음에 얼마를 언제 받을지 확인하세요.
- **받은 돈**　입금될 때마다 원금과 이자를 나눠 기록하고 지금까지 받은 합계와 남은 금액을 확인하세요.
- **자금 출처**　한 건에 자금 출처를 여러 개 등록할 수 있습니다. 빌린 사람에게서 받은 돈과 자금 제공자에게 갚은 돈은 따로 기록합니다.

안드로이드 앱과 로컬 웹 버전은 가입 없이 사용할 수 있습니다. 장부는 각각 따로 저장되며 자동으로 동기화되지 않습니다. v1.2.0의 화면 언어는 중국어 간체입니다.

## 시작하기

### 원금 1,000위안을 받았다고 기록해 보기

1. [체험판](https://iamh90.github.io/lending-ledger/)에서 **云朵**를 열고 **登记回款**(입금 기록)을 선택하세요.
2. **本次收回本金**(이번에 받은 원금)에 `1000` 입력 후 다른 항목은 그대로 두고 **保存回款**(저장)을 누르세요.
3. 거래 상세 화면에서 아래 두 금액을 확인하세요.

| 云朵 | 기록 전 | 기록 후 |
| --- | ---: | ---: |
| 누적 입금액(累计回款) | 2,585위안 | **3,585위안** |
| 남은 금액(应收余额) | 16,100위안 | **15,100위안** |

목록으로 돌아가 **松果**를 열면 3회 상환 일정을 볼 수 있습니다. 매회 이자 120위안을 받고 마지막 회차에 원금 24,000위안을 함께 받는 일정입니다.

![거래 목록에서 云朵를 열어 원금 1,000위안을 받았다고 기록하면 잔액이 16,100위안에서 15,100위안으로 줄어듭니다.](docs/demo.webp)

<p align="center">화면 보기 · <a href="docs/screenshots/ledger.png">거래 목록</a> · <a href="docs/screenshots/loan.png">자금 출처와 입금 내역</a> · <a href="docs/screenshots/schedule.png">상환 일정</a></p>

### 내 장부 만들기

안드로이드 앱을 설치하거나 [컴퓨터에서 로컬 웹 버전을 실행](#컴퓨터에서-실행하기)하세요. 처음에는 빈 장부로 시작합니다. 기기를 바꾸기 전에 [암호화된 백업을 내보내세요](#백업과-개인정보). 설치 전에는 [v1.2.0 릴리스 정보와 체크섬](https://github.com/iamh90/lending-ledger/releases/tag/v1.2.0)을 확인하세요.

## 한 건씩 기록하기

**出借明细**(목록)에서 **新增一笔**(새 거래)를 선택하세요. 빌린 사람과 원금만 입력해도 저장됩니다. 거래 조건은 상세 화면에서 수정할 수 있습니다. 거래 하나에 여러 분류를 지정하고 이름, 분류, 자금 출처, 날짜, 금액으로 검색할 수 있습니다.

- **이자**　월 이율과 날짜로 이자를 계산하거나 이자에서 월 이율을 역산합니다. 한 달 미만의 나머지 기간은 30일을 기준으로 계산합니다.
- **일정**　만기 정산, 매월 정산, 직접 입력 중에서 선택합니다. 월별 일정은 마지막 회차에 원금을 포함합니다.
- **입금**　실제로 받은 원금과 이자를 구분합니다. 기본적으로 가장 오래된 미납 이자부터 반영하며 조정할 수 있습니다. 모두 받은 뒤에도 직접 거래를 종료해야 합니다. 종료만으로 입금액이 늘어나지 않습니다.
- **자금 출처**　한 거래에 출처를 여러 개 등록할 수 있습니다. 빌린 사람에게서 받은 돈과 자금 제공자에게 갚은 돈을 따로 기록합니다.

상세 화면에서 약정, 입금 내역, 남은 금액과 수정 이력을 함께 확인할 수 있습니다. 첫 화면의 합계에는 종료하지 않은 거래만 포함됩니다.

## 컴퓨터에서 실행하기

Node.js 24 또는 26과 npm을 준비하세요. 빌드할 때 변경 기록을 읽으므로 소스 전체를 내려받고 `web` 폴더와 `docs` 폴더를 같은 상위 폴더에 두세요. 저장소 최상위 폴더에서 다음 명령을 실행하세요.

```sh
cd web
npm ci
npm run build
npm test
npm run preview -- --host 127.0.0.1 --port 5190 --strictPort
```

[로컬 장부](http://127.0.0.1:5190/)를 엽니다. 체험판을 따로 확인하려면 의존성을 설치한 뒤 다른 터미널에서 `web` 폴더로 이동해 실행하세요.

```sh
npm run build:demo
npm run preview:demo -- --host 127.0.0.1 --port 5192 --strictPort
```

[로컬 체험판](http://127.0.0.1:5192/)에서 가상 거래를 확인할 수 있습니다.

[GitHub Actions](https://github.com/iamh90/lending-ledger/actions/workflows/pages.yml)에서 두 버전을 모두 검사합니다. 기본 브랜치에서 테스트를 통과하면 `web/demo-dist` 만 GitHub Pages에 배포합니다.

## 안드로이드 앱 빌드

Android 8.0 이상을 지원합니다. JDK 17, Android SDK 35, Gradle 8.13을 설치하고 JAVA_HOME, ANDROID_HOME 및 Gradle 실행 경로를 설정하세요. 위 단계에서 `web/dist`를 만든 뒤 저장소 최상위 폴더에서 실행하세요.

```sh
gradle -p mobile :app:assembleDebug
```

공개 버전의 패키지 이름은 `cn.journal.jiechu.publicapp`입니다. 디버그 버전에는 `.debug`가 붙고 장부도 분리됩니다. 배포하려면 `assembleRelease`로 빌드하고 직접 서명하세요. 저장소에는 서명 키가 없습니다.

## 백업과 개인정보

- 브라우저 프로필과 사이트 주소에 따라 저장 공간이 달라집니다. 안드로이드 앱과 자동으로 동기화되지 않습니다.
- **设置 → 数据管理**(설정 → 데이터 관리)에서 암호화된 백업을 내보내고 비밀번호를 따로 보관하세요. 브라우저 데이터 삭제, 앱 삭제, 장부 교체 전에 별도 환경에서 복원할 수 있는지 확인하세요.
- 장부 형식 1~4를 지원합니다. 여러 분류나 새 이자 계산 항목이 담긴 형식 4 백업은 호환되는 버전에서 열어야 합니다. 금액 숨기기는 화면 표시만 바꿉니다.
- [문제 신고](https://github.com/iamh90/lending-ledger/issues)에는 가상 예시만 사용하세요. 실제 화면, 장부, 백업, 비밀번호, 서명 파일은 공개하지 마세요.

[변경 기록(중국어)](docs/CHANGELOG.md) · [MIT 라이선스](LICENSE)
