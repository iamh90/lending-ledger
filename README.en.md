<p align="center"><img src="docs/logo.svg" alt="" width="68"></p>

<h1 align="center">Lending Ledger</h1>

<p align="center">Track money you lend on Android or in a local browser. See what has been repaid, what is still due and where the funds came from.</p>

<p align="center">
  <a href="https://github.com/iamh90/lending-ledger/releases/latest"><img alt="GitHub Release" src="https://img.shields.io/github/v/release/iamh90/lending-ledger?color=2563a4"></a>
  <a href="#build-for-android"><img alt="Android 8.0+" src="https://img.shields.io/badge/Android-8.0%2B-197548"></a>
  <a href="https://github.com/iamh90/lending-ledger/actions/workflows/pages.yml"><img alt="GitHub Actions" src="https://img.shields.io/github/actions/workflow/status/iamh90/lending-ledger/pages.yml?branch=main&amp;label=tests"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-555c82"></a>
</p>

<p align="center"><a href="README.md">简体中文</a> · <strong>English</strong> · <a href="README.ko.md">한국어</a></p>

<p align="center"><strong><a href="https://iamh90.github.io/lending-ledger/">Live&nbsp;demo</a></strong> · <a href="https://github.com/iamh90/lending-ledger/releases/download/v1.2.0/lending-ledger-v1.2.0.apk">Android&nbsp;APK</a> · <a href="#quick-start">Quick&nbsp;start</a> · <a href="https://github.com/iamh90/lending-ledger/issues">Issues</a></p>

<p align="center">The demo uses 14 fictional loans and resets on refresh. Please do not enter personal data.</p>

![Loan list, payment entry and monthly schedule. A payment of ¥1,000 reduces the balance for 云朵 from ¥16,100 to ¥15,100.](docs/demo.webp)

<p align="center">Screenshots · <a href="docs/screenshots/ledger.png">Loans</a> · <a href="docs/screenshots/loan.png">Funding and receipts</a> · <a href="docs/screenshots/schedule.png">Schedule</a></p>

## Quick start

**Try a payment.** In the [live demo](https://iamh90.github.io/lending-ledger/), open **云朵** and choose **登记回款** (Record payment). Enter `1000` in **本次收回本金** (Principal received) and select **保存回款** (Save). The balance drops from ¥16,100 to ¥15,100. Return to the list and open **松果** for a three-payment schedule. The demo disables imports and exports.

**Keep your own records.** Install the Android app or [run the web app locally](#run-locally). Each starts with an empty ledger, uses separate storage and needs no account. [Back up your data](#backups-and-privacy) before switching devices. The v1.2.0 interface is in Simplified Chinese. See the [release notes and checksum](https://github.com/iamh90/lending-ledger/releases/tag/v1.2.0).

## Record a loan

Select **新增一笔** (New entry) on the ledger. A borrower and principal are enough to save a record. Edit the terms later and add one or more categories. Find an entry by borrower, category, source of funds, date or amount.

- **Terms** — Enter a monthly rate and dates to calculate interest, or work backwards from an interest amount. Full months count as months and remaining days use a 30-day divisor. Keep the original rate alongside a negotiated total.
- **Schedule** — Choose interest at maturity, monthly payments or a custom schedule. Monthly payments include principal in the final period. A missing calendar day rolls back to month-end, then returns to the chosen day when available.
- **Payments** — Record principal and interest actually received. Interest goes to the earliest unpaid period unless you reassign it. Even a fully paid loan stays open until you close it manually. Closing never adds a payment.
- **Funding** — Track multiple funding sources per loan. Money received from the borrower and money returned to a funding source are recorded separately.

Open a loan to see its terms, receipts, remaining balance and edit history. The totals on the main screen cover loans that have not been closed.

## Run locally

Use Node.js 24 or 26 and npm. From the repository root, run

```sh
cd web
npm ci
npm run build
npm test
npm run preview -- --host 127.0.0.1 --port 5190 --strictPort
```

Open the [local ledger](http://127.0.0.1:5190/) while the server is running. A new browser profile starts with an empty ledger. The tests use isolated data to check interest calculations, monthly schedules, history, encrypted backup round trips and demo isolation.

To preview the fictional ledger locally, run these commands in a separate terminal in the web directory after installing dependencies.

```sh
npm run build:demo
npm run preview:demo -- --host 127.0.0.1 --port 5192 --strictPort
```

[GitHub Actions](https://github.com/iamh90/lending-ledger/actions/workflows/pages.yml) checks both builds. After tests pass on main, it publishes only web/demo-dist to GitHub Pages.

## Build for Android

The app uses Vue 3, TypeScript and Capacitor and runs on Android 8.0 or later. Install JDK 17, Android SDK 35 and Gradle 8.13. Configure JAVA_HOME and ANDROID_HOME and put Gradle on PATH. Build web/dist as shown above, then run this from the repository root.

```sh
gradle -p mobile :app:assembleDebug
```

The public package is cn.journal.jiechu.publicapp. The debug package adds .debug and keeps a separate ledger. Use assembleRelease and your own signing key for release builds. Signing keys are excluded from this repository.

## Backups and privacy

- The local web build stores data per browser profile and origin. Android uses separate app storage. There is no automatic sync.
- Go to **设置 → 数据管理** (Settings → Data management) to export an encrypted backup. Keep the password separately. Test restoration in an isolated environment before clearing data, uninstalling the app or replacing the ledger.
- Ledger formats 1 through 4 are supported. Format 4 backups with multiple categories or the new interest fields require a compatible client. Masking amounts only changes what appears on screen.
- Use synthetic examples when [reporting an issue](https://github.com/iamh90/lending-ledger/issues). Keep real screenshots, ledger files, backups, passwords and signing materials private.

[Change history in Chinese](docs/CHANGELOG.md) · [MIT license](LICENSE)
