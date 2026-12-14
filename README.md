# SpinForGood

スロットゲームで社会貢献への関心を高める、iOS 向けの卒業制作アプリです。仮想コインだけを使用し、決済・実際の寄付・送金は行いません。

今後の実装候補と優先順位は [機能追加メモ](./SpinForGood_機能追加メモ.md) にまとめています。

## 技術と仕様

- Expo SDK 58 / React Native 0.88 / React 19 / TypeScript
- React Navigation による支援先選択・ゲーム・レポート・プロジェクト画面
- React Context と AsyncStorage による端末内の状態管理・保存
- Node.js 22.13 以降 / NestJS / TypeORM / MySQL 8.4 によるバックエンド API と Web 管理画面
- 初期残高 1,000 コイン。標準ベットは 10 / 25 / 50 / 100 / 250 / 500 / 1,000。オンラインでは管理者が1〜1,000の範囲で最大10種類まで設定できます。
- 初期の支援先は6件。管理画面で支援先や寄付率・当選率を編集できます。

基本要件は [SpinForGood_仕様.md](./SpinForGood_仕様.md)、当初の構想は [Instruction.md](./Instruction.md) を参照してください。現時点の実装状況は本 README の記載を優先します。

## 追加機能を試す

- 「マイページ」から、受取箱・実績・プロフィール・フレンド・ショップ・設定・遊び方を開けます。ログイン報酬は100枚。「プロジェクト」で詳細を開いて読了を記録すると50枚を受け取れます。更新は日本時間の午前0時です。
- ショップは無料で補充できるデモ用の1,500 Ptから始まります。会員特典は買い切りのデモです。決済、請求、自動更新、広告ネットワークとの通信はありません。
- 通常スピンで3個揃ったら宝箱を選びます。最小ベット相当の無料スピンを1〜3回獲得し、次回から優先して消費します。無料スピンで再度宝箱は発生しません。
- 「設定」の時間制限はこの端末でゲーム画面を開いている時間が対象です。コイン上限は有料スピンで消費する仮想コインの1日合計です。どちらも0で解除できます。
- 「レポート」で累計、今週（月曜始まり）、今月を切り替えられます。iOSでは支援カードをPNGで共有、WebではSVGで保存します。活動報告や効果換算はシミュレーションです。
- オンラインではフレンドの招待コードを交換し、双方で登録すると互いの支援額を確認できます。コードを再発行しても既存の登録は残ります。

### 管理画面とデータベース

1. アプリ側はプロジェクト直下で `npm.cmd ci` を実行します。Expo Goプレビューのワークフローでは依存関係のインストールは自動です。
2. 既存サーバーには新しいマイグレーションが必要です。ローカルでは `npm.cmd run backend:setup` を実行してから `npm.cmd run backend:serve` で起動します。付属のDockerfileでは起動時にマイグレーションが走ります。
3. `/admin/console` で集計、支援先の写真URL・活動報告・当選率、共同イベント、協賛表示、お知らせ、全員へのプレゼント、スピン停止を管理できます。現在のプレゼントは1件で、新規配布すると以前の配布は終了します。
4. `/admin/slots` で重み・倍率・ベット額を編集し、ベット1回の平均還元・支援額を試算できます。アプリでは「マイページ → 受取箱 → 最新情報に更新」で再取得します。

### ログインと復旧

メール登録した一般ユーザーは「マイページ → プロフィール」で事前に復旧コードを発行・保管します。「パスワードを忘れた場合」から使えます。使うと全端末がログアウトし、コードは失効します。メール送信は行いません。

外部ログインは任意です。サーバーの `PUBLIC_API_URL` に公開HTTPS URL（末尾は `/api/v1`）を設定し、以下のサービスでコールバックURLを登録します。認証情報はサーバーにだけ保存します。

| サービス | サーバー環境変数 | PUBLIC_API_URL に続くパス |
| --- | --- | --- |
| [Google](https://developers.google.com/identity/openid-connect/openid-connect) | GOOGLE_CLIENT_ID、GOOGLE_CLIENT_SECRET | /auth/browser/google/callback |
| [Apple](https://developer.apple.com/documentation/signinwithapple/incorporating-sign-in-with-apple-into-other-platforms) | APPLE_CLIENT_ID（Services ID）、APPLE_CLIENT_SECRET（期限付き署名済みJWT） | /auth/browser/apple/callback |

設定したサービスのみログイン画面に表示します。ブラウザの認証後、3分間有効な使い切りコードをアプリに貼り付けます。既存のメールアカウントとは自動統合しません。

## NestJS バックエンドを起動する（Windows）

NestJS のコードは `server/src/`、Web 管理画面のテンプレートは `server/views/` にあります。

### GitHub から取得した PC で起動する

GitHub から取得したプロジェクトを展開し、[Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/) を Linux コンテナモードで起動します。プロジェクト直下の PowerShell で実行します。

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\local-backend.ps1
```

初回は MySQL 8.4 と Node.js のイメージを取得し、依存関係のインストールとデータベースの初期化を実行します。`SpinForGood API is running` が表示されたら、ブラウザーで [API の起動状態](http://localhost:8000/api/v1/health) を確認できます。DB のパスワードは Windows ユーザーのローカル設定に自動生成し、アカウントとプレイ履歴はこの PC の Docker ボリュームに保存します。

同じ Wi-Fi 上の iPhone で試す場合は、PC で `ipconfig` を実行して Wi-Fi の IPv4 アドレスを確認し、次の手順で Expo を起動します。

1. Node.js 24 を用意し、プロジェクト直下で初回のみ `npm.cmd ci` を実行します。
2. ルートの `.env.local` に `EXPO_PUBLIC_API_URL=http://PCのIPv4アドレス:8000/api/v1` を設定します。
3. `npm.cmd start` を実行し、表示された QR コードを iPhone の Expo Go で開きます。

停止する場合は同じ PowerShell で以下を実行します。保存済みデータは次回起動時にも利用できます。

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\local-backend.ps1 -Stop
```

### 既存のローカル MySQL を使う

この PC で移行済みのデータを使う場合は、停止している MySQL を先に起動します。

```powershell
npm.cmd run backend:mysql:local
```

既存のポータブル MySQL は PC 内のポート 33307 で待ち受けます。別のターミナルで API を起動します。

```powershell
npm.cmd run backend:serve
```

初めてセットアップする PC では `server/.env.example` を `server/.env` にコピーし、MySQL のパスワードを設定します。別途インストールした MySQL の空の DB も使用できます。Docker を使う場合は以下の順で実行してください。

```powershell
docker compose --env-file server/.env -f server/compose.yaml up -d --wait
npm.cmd run backend:setup
npm.cmd run backend:serve
```

`backend:setup` は依存関係を入れ、TypeORM のマイグレーションと初期支援先の登録を行います。MySQL の設定変更後は API を再起動してください。

iPhone から接続する場合、ルートの `.env.local` に `EXPO_PUBLIC_API_URL=http://PCのLANアドレス:8000/api/v1` を設定します。

APIを起動したまま、別のターミナルでアプリを起動します。環境変数を変更したらExpoを再起動してください。

```powershell
npm.cmd start
```

iPhone と PC を同じ LAN に接続します。接続できなければ、Windows ファイアウォールの Node.js のプライベートネットワーク許可を確認してください。`http://PCのLANアドレス:8000/api/v1/health` が `{"status":"ok"}` を返せば API は起動しています。

### 保存とアカウント

- API接続時の初回起動で、メールアドレスとパスワードによるログイン・新規登録・ゲスト利用を選べます。登録には表示名と10文字以上のパスワード・確認用パスワードを入力します。認証情報はiPhoneではSecureStoreで保持し、ブラウザーの検証ではタブのセッションに保存します。有効な認証情報があれば起動時に自動ログインします。
- プレイ画面上部またはレポートのアカウント欄からアカウント管理を開けます。ゲストのデータをそのまま登録でき、同じメールアドレスとパスワードで別端末にログインすると、そのアカウントのデータに切り替わります。別アカウントとのデータ統合は行いません。
- アカウント管理からログアウトすると、現在の端末のトークンを失効し、ログイン画面に戻ります。他端末のログインは維持します。未登録のゲストをログアウトすると元のデータに戻れないため、先に登録してください。パスワード再設定メール・メールアドレス確認は未実装です。
- スピンの要求IDは送信前に保存します。タイムアウト時に同じ操作を再試行、またはレポートの「プレイデータを更新」を押すと、二重消費せず確定結果を回収します。再起動時も未確定操作を先に確認します。
- サーバー側の無料補充は、残高が設定した最小ベット未満になったときだけ1,000コインを付与します。残高が最小ベット以上ある場合はベットを下げてプレイできます。
- 日別グラフは日本時間で区切る14日分の累計です。初期表示用の直近100件とは別に全履歴から集計し、APIでページ単位の履歴も取得できます。
- API接続を有効にしても、従来のAsyncStorageデータは上書き・削除しません。端末内デモからサーバーへのデータ移行は行わず、サーバー側で新しい1,000コインから始めます。
- `EXPO_PUBLIC_API_URL` が空なら従来の端末内デモです。API設定時に接続できなくても、端末内の抽選へ自動で切り替えることはありません。

### 旧 Laravel データを移行する場合

旧 API を停止し、移行先 MySQL を設定して `backend:setup` を実行します。旧 SQLite からの移行は、新規ユーザーを作る前に実行します。下のパスは `server/` からの相対パスです。

```powershell
npm.cmd run backend:import -- ../backend/database/database.sqlite
```

取り込み元の SQLite は読み取り専用で開き、ユーザー ID、パスワードハッシュ、トークン、支援先、プレイ履歴、コイン履歴、操作記録を一括で取り込みます。移行先にユーザーデータがある場合は実行を中止します。旧 MySQL を使っていた場合は、バックアップから復元した別の DB に TypeORM の初回マイグレーションを適用できます。移行後は管理画面にログインし直してください。旧 PHP ファイルと元の DB は `backend/` にあります。

### Web管理画面

NestJS の `/admin` でアプリと同じ DB のユーザーを管理できます。初めて利用する場合は、プロジェクトのルートで管理者を設定します。

```powershell
npm.cmd run backend:admin
npm.cmd run backend:serve
```

`backend:admin` でメールアドレス・表示名・パスワードを対話形式で設定します。パスワードは10文字以上で、入力は非表示です。登録済みのメールアドレスを指定した場合は、確認後にそのアカウントへ管理者権限を付与します。移行した管理者は従来のパスワードでログインできます。

起動後、PCのブラウザーで [管理画面](http://localhost:8000/admin) を開き、設定した管理者でログインします。通常のアプリ利用者には管理画面へのアクセス権はありません。

- ユーザー一覧：名前・メールアドレス・IDで検索、登録／ゲスト／管理者、利用中／停止中の絞り込み、残高・寄付・プレイ数での並び替え、ページ分割
- ユーザー詳細：プロフィール・残高・統計・プレイ履歴・コイン台帳・管理者による変更履歴
- プロフィール編集：表示名・登録メールアドレスと変更理由。ゲストのメール・パスワード設定はアプリの新規登録を使用
- コイン調整：増減枚数・理由・確認を指定し、台帳と変更履歴へ一括記録。同じ送信の再試行で二重加算せず、マイナス残高も拒否
- 利用停止／再開：理由を記録し、アプリのログイン・既存トークンによるAPI操作も制限。データは保持。管理者自身・他の管理者の停止はこの画面では不可
- ユーザー削除：一般ユーザーの詳細画面下部で、削除理由・確認用ユーザーID・管理者パスワード・確認欄を入力すると完全削除。本人のプレイ履歴・コイン履歴・認証トークンも削除し、集計値に反映。管理者の操作記録は「操作履歴」に保持し、削除済みユーザーのIDを表示。管理者と過去に管理者操作を行ったアカウントは削除不可
- 管理者設定：ログイン中の管理者の表示名・メールアドレス・パスワードを再設定。現在のパスワードと変更理由が必要。再設定後はその管理者の全端末のログイン・APIトークンを無効化。他の管理者や一般ユーザーのデータは維持

変更はアプリの「プレイデータを更新」または次のデータ取得時に反映します。表示後に対象データが更新された場合は、そのまま上書きせずページの再読み込みを求めます。すべての編集は管理者専用のセッション認証・CSRF保護の対象です。管理画面のログインはアプリのAPI認証と分離しています。

管理者のパスワードを忘れた場合は、プロジェクトのルートで次を実行します。一般ユーザーのパスワード変更はこのコマンドの対象外です。

```powershell
npm.cmd run backend:admin:reset
```

管理者一覧を表示し、再設定対象の現在のメールアドレス、新しい表示名・メールアドレス・パスワードを対話形式で指定します。表示名とメールアドレスはEnterで現在の値を維持できます。パスワードは非表示で2回入力します。最終確認後に再設定し、利用停止中の管理者も復旧します。管理者がまだいない場合は `npm.cmd run backend:admin` で作成してください。

公開運用では HTTPS と `NODE_ENV=production` を設定してください。管理画面の Cookie は本番環境で HTTPS 専用になります。

### API一覧

基点は `/api/v1` です。ゲスト作成・新規登録・ログイン・ヘルスチェック以外は `Authorization: Bearer <token>` が必要です。

| メソッド | パス | 内容 |
|---|---|---|
| POST | `/auth/guest` | UUIDの `installationKey` でゲストを作成・復元し、トークンを発行 |
| POST | `/auth/signup` | `name`・`email`・`password`・`password_confirmation` で新規アカウントと初期コインを作成 |
| POST | `/auth/register` | `name`・`email`・`password`・`password_confirmation` でゲストを登録アカウントへ変更 |
| POST | `/auth/login` | `email`・`password` からトークンを発行 |
| POST | `/auth/logout` | 使用中のトークンを失効 |
| GET | `/me` | 本人の残高・統計・直近100件・支援先・ランキング・グラフ |
| GET | `/projects` | 公開中の支援先と全プレイヤーの貢献を含む達成額 |
| POST | `/spins` | `requestId`（UUID）・`projectId`・`bet` で抽選。結果と更新後データを返す |
| POST | `/me/refills` | `requestId`（UUID）で無料補充 |
| GET | `/me/spins?perPage=30&page=1` | 本人のプレイ履歴（1ページ最大100件） |
| GET | `/me/report?timezone=Asia/Tokyo` | 本人の統計・14日分の累計 |
| GET | `/rankings` | 上位10人と本人の順位 |
| GET | `/health` | 起動確認 |

配当・残高・ユーザーIDはアプリの入力を採用せず、認証情報とサーバーの設定から決定します。同じ要求IDでベット・支援先・操作種別が異なる場合は409、入力不正や残高不足は422、未認証は401、レート制限は429を返します。

### 検証と公開時の設定

```powershell
npm.cmd run backend:test
npm.cmd test
npm.cmd run typecheck
```

バックエンド結合テストを実行するには、空のテスト専用 DB `spinforgood_nest_test`（または `spinforgood_nest_test_任意の英数字`）を作成します。接続先を `DB_*` の環境変数で指定し、`SPINFORGOOD_MYSQL_TEST=1` を設定して `npm.cmd run backend:test` を実行します。テストデータは専用 DB に書き込みます。

公開 API には HTTPS、専用 DB、バックアップと `CORS_ORIGINS` を設定します。リモート MySQL の TLS に使用する CA ファイルは `DB_TLS_CA` で指定できます。

IPAをPCや自宅LANの外でも使うには、公開HTTPSのAPIが必要です。EASの `preview` 環境に `EXPO_PUBLIC_API_URL` を設定します。`.env.local`、`backend/`、`server/` は EAS Build のアップロード対象から除外しています。API URLは公開設定であり、秘密鍵やDBパスワードを `EXPO_PUBLIC_*` に入れないでください。

## Expo Go で iPhone 実機検証

App Store の **Expo Go（SDK 58 対応版）** を使用します。PC と iPhone を同じルーターのネットワークに接続してください。PC は有線 LAN でも構いません。

```powershell
npm.cmd ci
npx.cmd expo login
npm.cmd start
```

1. Expo Go を開き、PC の CLI と同じ Expo アカウントでログインします。CLI のアカウントは `npx.cmd expo whoami` で確認できます。
2. 起動したターミナルの QR コードを iPhone の標準カメラで読み取り、「Expo Go で開く」をタップします。
3. iOS がローカルネットワークへのアクセスを求めたら許可します。
4. 支援先選択画面が表示されたら、支援先を選んでスピン・レポート・再起動後の保存を確認します。

`npm.cmd start` は `expo start --go --lan` を実行します。音声・AsyncStorage・SVG を含め、使用中のネイティブ機能は Expo Go に含まれるものです。実機検証に開発ビルドの作成は必要ありません。

接続できない場合:

- **SDK 不一致:** Expo Go を App Store で SDK 58 対応版へ更新します。プロジェクト側の対応確認は `npm.cmd run check:expo`。
- **ログインエラー:** PC と Expo Go のアカウントを揃えます。PC 側は `npx.cmd expo login`。
- **接続タイムアウト:** 同じルーターに接続し、Expo Go のローカルネットワーク権限と、Windows ファイアウォールの Node.js のプライベートネットワーク許可を確認します。ゲスト Wi-Fi や VPN では端末間通信が遮断されることがあります。
- **LAN 接続を使えない:** `npm.cmd run start:tunnel` で起動し直し、新しい QR コードを読み取ります。トンネルにはインターネット接続が必要です。
- **更新前のコードが残る:** サーバーを `Ctrl+C` で停止し、`npm.cmd run start:clear` でキャッシュを消して起動します。

公式資料: [Expo Go のインストール](https://expo.dev/go)、[実機での起動・ログイン・ネットワーク接続](https://docs.expo.dev/get-started/start-developing/)。

Windows では iOS シミュレーターを実行できません。Mac と Xcode がある場合は `npm run ios` を使用できます。PowerShell の実行ポリシーで npm が起動できない場合は、上記のように `npm.cmd` / `npx.cmd` を使用してください。

## WindowsからIPAを作成してiPhoneにインストール

### 有料のApple Developer Programに加入しない場合

EAS Buildのクラウド上のMacで**未署名のIPA**を作り、Windows版の[Sideloadly](https://sideloadly.io/)で無料のApple Accountを使って署名・インストールします。自分でMacを用意する必要はありません。無料アカウントの署名は**7日間**有効で、期限前の再署名が必要です。Sideloadlyの自動更新も、PCの稼働・iPhoneとの接続が必要です。無料アカウントでは同時に使える開発用アプリなどにも制限があります。

プロジェクトのフォルダーで実行します。Appleの証明書作成や `device:create` は不要です。

```powershell
npx.cmd eas-cli@latest login
npx.cmd eas-cli@latest build --platform ios --profile sideload
```

このコマンドはソースをExpoへアップロードしてクラウドビルドを実行します。EASの利用枠を消費するため、Expoアカウントの無料枠と残量を確認してください。有料のApple登録は不要ですが、クラウドビルドが無制限に無料になるわけではありません。

1. ビルド完了後、EASのビルド詳細画面から `SpinForGood-unsigned.ipa` をWindowsへダウンロードします。**未署名なのでSafariから直接インストールはできません。**
2. Sideloadly公式サイトの案内に従ってWindows版をインストールします。WindowsではApple配布版のiTunes・iCloudも必要です（Microsoft Store版との違いは同サイトを参照）。
3. iPhoneをUSB接続し、「このコンピュータを信頼」を許可します。Sideloadlyで端末とIPAを選び、自分の無料Apple Accountで署名・インストールします。パスワードや確認コードはこのチャットに入力しないでください。
4. iPhoneの「設定 → 一般 → VPNとデバイス管理」で開発元を信頼します。iOS 16以降で求められた場合は「設定 → プライバシーとセキュリティ → デベロッパモード」を有効にして再起動します。
5. ホーム画面のSpinForGoodを起動します。ReleaseビルドにはJavaScript・画像・音声が含まれるため、Expo GoやMetroサーバーは不要です。

期限前に同じApple Accountとアプリ識別子で再署名します。更新のためにアプリを削除すると、端末内の保存データが失われるので、削除せず更新してください。

`sideload` は `.eas/build/ios-unsigned.yml` と `scripts/build-unsigned-ios.sh` を使います。設定・構文はローカルで検証していますが、クラウドでのXcodeビルドとiPhoneへのインストールは未検証です。設定を追加しただけでIPAが生成されるわけではありません。

参考: [EASのカスタムビルド](https://docs.expo.dev/custom-builds/get-started/)、[資格情報なしのビルド設定](https://docs.expo.dev/eas/json/)、[Sideloadly公式](https://sideloadly.io/)、[Apple無料アカウントの制限](https://developer.apple.com/help/account/basics/about-your-developer-account)、[Windowsでの端末信頼・デベロッパモードの案内](https://faq.altstore.io/altstore-classic/how-to-install-altstore-windows)

### 有料メンバーシップでAd Hoc配布する場合

以下は別の配布方法です。EASで実機用の署名済みIPAまで作るには、Apple Developer Programの有効なメンバーシップ、または署名権限のあるチームへのアクセスが必要です。

`eas.json` の `preview` は、登録した実機に直接インストールできるAd Hoc配布用のReleaseビルドです。Expo GoやMetroサーバーを起動せずに使えます。`.easignore` ではローカルの検証出力・ツール設定・署名ファイル等をアップロード対象から除外しています。

Apple Developer Programへの加入後、プロジェクトのフォルダーで実行します。

```powershell
npx.cmd eas-cli@latest login
npx.cmd eas-cli@latest device:create
npx.cmd eas-cli@latest build --platform ios --profile preview
```

1. `login` で、このExpoプロジェクトにアクセスできるExpoアカウントにログインします。
2. `device:create` の登録URLをiPhoneのSafariで開き、案内に沿って端末のUDIDを登録します。
3. `build` の対話画面でApple Accountにログインし、チーム・登録したiPhoneを選択して、証明書とプロビジョニングプロファイルを設定します。EASに作成を任せることもできます。
4. ビルドが完了したら、表示されたインストールURLを登録済みのiPhoneのSafariで開いてインストールします。ビルド詳細画面からIPAファイルもダウンロードできます。

このIPAをインストールできるのは、ビルド時のプロビジョニングプロファイルに含まれる端末です。端末を追加した場合は再ビルドまたは再署名が必要です。新規加入直後はApple側の端末登録処理に時間がかかる場合があります。

この設定の追加だけでは、署名済みIPAの生成や実機インストールは完了しません。`expo export --platform ios` の出力もIPAとは異なります。

公式資料: [EAS Buildのセットアップ](https://docs.expo.dev/build/setup/)、[実機への内部配布](https://docs.expo.dev/build/internal-distribution/)、[Apple Developer Programへの登録](https://developer.apple.com/jp/programs/enroll/)

## 実装済み

### デザイン

[design.md](./design.md) の「CABINET 07 — TILT」を画面全体とスロットマシンのデザイン基準としています。指定の紫5色（`#2a2140` / `#171226` / `#0b0913` / `#3a2b5e` / `#241a40`）を基調に、ミント・黄・ピンクの発光アクセント、グラデーション、走査線、コードで描画したピクセル絵柄を組み合わせています。

- 共通の配色・角丸・文字サイズは `src/constants/theme.ts`、ボタン・見出し・パネルは `src/components/ArcadeUI.tsx` に集約
- 支援先選択・スロット・レポート・プロジェクト一覧・下部タブへ適用
- `src/components/AppText.tsx` でシステムフォントを統一。ステータスや当選ランプには緩やかな発光アニメーションを使用し、OS の「視差効果を減らす」に応じて点滅を停止・リール演出を短縮
- ブラウザでの表示確認は `npm.cmd run web`。iOS 実機確認は上記の Expo Go の手順を使用

スロットマシンは以前の参照写真に基づく実機風の形に戻しています。縦長の筐体、白いリール、上部の当選ランプ、配当パネル、下部の777装飾・払い出し口、赤い球形レバーを備えています。画面全体になじむよう、ガラス面は深い紫、金属部分は紫がかったシルバー、細い装飾は落ち着いた金色に調整しています。通常のスロット絵柄は `src/components/ClassicSlotSymbol.tsx`、筐体の色・寸法は `src/constants/cabinetTheme.ts` で管理しています。当選時に上部ランプが点灯し、CREDITS / PAID は実際の残高・還元コインに連動します。レバー操作中はスクロールを停止し、終了・キャンセル時に戻します。

デザインの変更に際して、抽選確率・倍率・保存データの形式は維持しています。レポートの履歴は画面の雰囲気に合わせたピクセル絵柄で表示します。

### ゲーム・データ

- 3リールの抽選、アニメーション、レバー操作、タップでのスピン、効果音
- 筐体本体を画面中央に配置し、右のレバーと同じ余白を左にも確保。実際の表示領域の幅に合わせて縮小
- 効果音のWAVを端末内に取得し、音声プレイヤーの準備完了後に再生。iOSの消音モードでも再生する設定を使用し、短い効果音の間も音声セッションを維持。再生・読み込みエラーはログに記録
- 残高不足の判定と無料の仮想コイン補充
- ベット・配当・支援先別寄付額・履歴を一括保存。保存成功後に演出を開始
- 再起動時に残高・累計・履歴を復元。読み込みエラー時は再試行を表示し、既存データを自動上書きしない
- 保存失敗時は画面の残高を更新せず、エラーを表示
- 実際のプレイ履歴による直近14日間の累計寄付グラフと収支表示
- 自分の貢献額をプロジェクトの達成状況に反映
- iPhone の幅に合わせたリールの縮小とセーフエリア対応

端末内デモでは他プレイヤーのランキングがサンプルです。API接続時はサーバーのランキング・統計を使用します。プロジェクトの初期達成額・活動情報は共通してサンプルです。端末内保存はアンインストール等で消える可能性があります。サーバーのデータを別端末で引き継ぐ場合はアカウント登録・ログインを使用します。

## 検証

```powershell
npm.cmd run typecheck
npm.cmd test
npx.cmd expo export --platform ios --output-dir dist/ios-validation
```

テストでは配当・寄付の合計、6支援先の確率、残高不足、保存・復元・ストレージエラー、不正な保存データ、日付境界に加え、音声の準備待ち・最初の再生・再再生・停止・解放・エラー後の再試行を検証します。音声の単体テストはネイティブAPIを模したもので、実機で音が聞こえるかの確認とは別です。iOS export は JavaScript とアセットのバンドル検証であり、署名済みアプリのビルドや実機確認とは別です。

音声APIの参考: [Expo Audio公式資料](https://docs.expo.dev/versions/latest/sdk/audio/)

実機では次を確認してください。

1. 支援先を選び、レバーとボタンの両方からスピンできる。
2. 連打しても同時に複数回のスピンが始まらない。
3. 演出中と演出終了後にアプリを終了して再起動し、残高・履歴・寄付が一致する。
4. レポートの最終日の累計と支援先別の合計が、累計寄付額と一致する。
5. 小さい iPhone でもリールとレバーが収まり、下部操作がホームインジケーターに重ならない。

## 今後の作業

- iPhone 実機での表示・効果音・バックグラウンド復帰の検証
- 保存先が使用不能・データ破損の場合の復旧導線
- 公開HTTPS APIへのデプロイ、DBバックアップ・復元、パスワード再設定メール
- GPS・地図機能（現在の「プロジェクト」画面は地域で絞り込む一覧）
- iOS 配布用の署名・ビルド・TestFlight 検証

バックエンドは NestJS / MySQL / TypeORM を採用しています。

保存 API の参考: [AsyncStorage 2.x 公式ドキュメント](https://react-native-async-storage.github.io/2.0/Usage/)
