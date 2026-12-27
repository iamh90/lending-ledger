<p align="center"><img src="docs/logo.svg" alt="" width="68"></p>

<h1 align="center">빌려준 돈 관리 · Lending Ledger</h1>

<p align="center">안드로이드나 로컬 브라우저에서 빌려준 돈을 관리하세요. 건별로 받은 원금과 이자, 남은 금액, 상환 일정과 자금 출처를 확인할 수 있습니다.</p>

<p align="center"><a href="README.md">简体中文</a> · <a href="README.en.md">English</a> · <strong>한국어</strong></p>

<p align="center"><strong><a href="https://iamh90.github.io/lending-ledger/">온라인 체험</a></strong> · <a href="https://github.com/iamh90/lending-ledger/releases/download/v1.2.0/lending-ledger-v1.2.0.apk">안드로이드 APK</a> · <a href="#시작하기">시작하기</a> · <a href="https://github.com/iamh90/lending-ledger/issues">문제 신고</a></p>

<p align="center">체험판은 가상 거래 14건으로 구성되며 새로고침하면 초기화됩니다. 실제 개인정보를 입력하지 마세요.</p>

![거래 목록에서 云朵를 열어 원금 1,000위안을 받았다고 기록하면 잔액이 16,100위안에서 15,100위안으로 줄어듭니다.](docs/demo.webp)

<p align="center">화면 보기 · <a href="docs/screenshots/ledger.png">거래 목록</a> · <a href="docs/screenshots/loan.png">자금 출처와 입금 내역</a> · <a href="docs/screenshots/schedule.png">상환 일정</a></p>

## 시작하기

**입금 기록 연습**　[체험판](https://iamh90.github.io/lending-ledger/)에서 **云朵** → **登记回款**(입금 기록)을 선택하세요. **本次收回本金**(이번에 받은 원금)에 `1000`을 입력하고 **保存回款**(저장)을 누르면 잔액이 16,100위안에서 15,100위안으로 줄어듭니다. 목록으로 돌아가 **松果**를 열면 3회 상환 일정을 볼 수 있습니다. 체험판에서는 장부를 가져오거나 내보낼 수 없습니다.

**내 장부 만들기**　안드로이드 앱이나 [로컬 웹 버전](#컴퓨터에서-실행하기)을 사용하세요. 회원가입 없이 빈 장부로 시작합니다. 두 환경의 데이터는 따로 저장됩니다. v1.2.0의 화면은 중국어 간체입니다. 설치 전에 [릴리스 정보와 체크섬](https://github.com/iamh90/lending-ledger/releases/tag/v1.2.0)을 확인하세요.

## 한 건씩 기록하기

**出借明细**(목록)에서 **新增一笔**(새 거래)를 선택하세요. 빌린 사람과 원금만 입력해도 저장됩니다. 거래 조건은 상세 화면에서 수정할 수 있습니다.

- **이자**　월 이율과 날짜로 이자를 계산하거나 이자에서 월 이율을 역산합니다. 한 달 미만의 나머지 기간은 30일을 기준으로 계산합니다.
- **일정**　만기 정산, 매월 정산, 직접 입력 중에서 선택합니다. 월별 일정은 마지막 회차에 원금을 포함합니다.
- **입금**　실제로 받은 원금과 이자를 구분합니다. 기본적으로 가장 오래된 미납 이자부터 반영하며 조정할 수 있습니다. 모두 받은 뒤에도 직접 거래를 종료해야 합니다. 종료만으로 입금액이 늘어나지 않습니다.
- **자금 출처**　한 거래에 출처를 여러 개 등록할 수 있습니다. 빌린 사람에게서 받은 돈과 자금 제공자에게 갚은 돈을 따로 기록합니다.

## 컴퓨터에서 실행하기

Node.js 24 또는 26과 npm을 준비한 뒤 저장소 최상위 폴더에서 실행하세요.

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
