<p align="center"><img src="docs/logo.svg" alt="" width="68"></p>

<h1 align="center">Lending Ledger</h1>

<p align="center">Track money you lend, even when it comes back in stages. Compare the agreed schedule with the principal and interest you’ve received to see what’s still owed on each loan.</p>

<p align="center">
  <a href="https://github.com/iamh90/lending-ledger/releases/latest"><img alt="GitHub Release" src="https://img.shields.io/github/v/release/iamh90/lending-ledger?color=2563a4"></a>
  <a href="#build-for-android"><img alt="Android 8.0+" src="https://img.shields.io/badge/Android-8.0%2B-197548"></a>
  <a href="https://github.com/iamh90/lending-ledger/actions/workflows/pages.yml"><img alt="GitHub Actions" src="https://img.shields.io/github/actions/workflow/status/iamh90/lending-ledger/pages.yml?branch=main&amp;label=tests"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-555c82"></a>
</p>

<p align="center"><a href="README.md">简体中文</a> · <strong>English</strong> · <a href="README.ko.md">한국어</a></p>

<p align="center"><strong><a href="https://iamh90.github.io/lending-ledger/">Live&nbsp;demo</a></strong> · <a href="https://github.com/iamh90/lending-ledger/releases/download/v1.2.0/lending-ledger-v1.2.0.apk">Android&nbsp;APK</a> · <a href="#quick-start">Quick&nbsp;start</a> · <a href="https://github.com/iamh90/lending-ledger/issues">Issues</a></p>

<p align="center">The demo has 14 fictional loans, resets on refresh and disables imports and exports. Please use fictional data only.</p>

## What you can track

- **What’s due** — Check the date and amount of each installment to see when the next payment is due.
- **What you’ve received** — Record principal and interest separately and compare total payments with the outstanding balance.
- **Where the money came from** — Track multiple funding sources for a loan. Keep payments from the borrower separate from money you return to a funding source.

No account is required. The Android app and the local web app store separate ledgers and don’t sync automatically. The v1.2.0 interface is in Simplified Chinese.

## Quick start

### Record a ¥1,000 payment

1. In the [live demo](https://iamh90.github.io/lending-ledger/), open **云朵** and choose **登记回款** (Record payment).
2. Enter `1000` in **本次收回本金** (Principal received). Leave the other fields unchanged and choose **保存回款** (Save).
3. Check both amounts on the loan details screen.

| 云朵 | Before | After |
| --- | ---: | ---: |
| Total received (累计回款) | ¥2,585 | **¥3,585** |
| Outstanding balance (应收余额) | ¥16,100 | **¥15,100** |

For a monthly schedule, return to the list and open **松果**. The plan calls for three interest payments of ¥120 each, with the ¥24,000 principal due in the final installment.

![Loan list, payment entry and monthly schedule. A payment of ¥1,000 reduces the balance for 云朵 from ¥16,100 to ¥15,100.](docs/demo.webp)

<p align="center">Screenshots · <a href="docs/screenshots/ledger.png">Loans</a> · <a href="docs/screenshots/loan.png">Funding and receipts</a> · <a href="docs/screenshots/schedule.png">Schedule</a></p>

### Start your own ledger

Install the Android app or [run the web app locally](#run-locally). Both start with an empty ledger on first use. [Export an encrypted backup](#backups-and-privacy) before switching devices. See the [v1.2.0 release notes and checksum](https://github.com/iamh90/lending-ledger/releases/tag/v1.2.0).

## Record a loan

Select **新增一笔** (New entry) on the ledger. A borrower and principal are enough to save a record. Edit the terms later and add one or more categories. Find an entry by borrower, category, source of funds, date or amount.

- **Terms** — Enter a monthly rate and dates to calculate interest, or work backwards from an interest amount. Full months count as months and remaining days use a 30-day divisor. Keep the original rate alongside a negotiated total.
- **Schedule** — Choose interest at maturity, monthly payments or a custom schedule. Monthly payments include principal in the final period. A missing calendar day rolls back to month-end, then returns to the chosen day when available.
- **Payments** — Record principal and interest actually received. Interest goes to the earliest unpaid period unless you reassign it. Even a fully paid loan stays open until you close it manually. Closing never adds a payment.
- **Funding** — Track multiple funding sources per loan. Money received from the borrower and money returned to a funding source are recorded separately.

Open a loan to see its terms, receipts, remaining balance and edit history. The totals on the main screen cover loans that have not been closed.

## Run locally

Use Node.js 24 or 26 and npm. Download the full source tree and keep `web` and `docs` side by side. The build reads the changelog from `docs`. Run these commands from the repository root.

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

Open the [local demo](http://127.0.0.1:5192/) to see the fictional loans.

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
