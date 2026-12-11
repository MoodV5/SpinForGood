@extends('admin.layout')
@section('title', $user->name.'の詳細')
@section('content')
<a class="back-link" href="{{ route('admin.users') }}">← ユーザー一覧に戻る</a>
<div class="page-heading"><div><div class="eyebrow">02 / PLAYER PROFILE</div><h1>ユーザー詳細<span class="heading-dot">.</span></h1><p class="lead">プロフィールとプレイの記録を確認・管理できます。</p></div><a class="button secondary" href="{{ route('admin.users.show', $user) }}">↻ データを更新</a></div>
<section class="panel identity-panel"><span class="avatar large">{{ mb_substr($user->name, 0, 1) }}</span><div class="identity-copy"><div class="identity-title"><h2>{{ $user->name }}</h2><span class="badge {{ $user->is_guest ? 'guest' : 'registered' }}">{{ $user->is_admin ? '管理者' : ($user->is_guest ? 'ゲスト' : '登録済み') }}</span><span class="state {{ $user->is_suspended ? 'suspended' : '' }}">{{ $user->is_suspended ? '停止中' : '利用中' }}</span></div><p>{{ $user->email ?? 'メールアドレス未登録' }}</p><small>USER #{{ $user->id }} <span>·</span> {{ $user->created_at->timezone('Asia/Tokyo')->format('Y.m.d H:i') }} 登録</small></div></section>
<section class="stats-grid detail-stats" aria-label="ユーザーの統計">
    <article class="stat-card"><div class="stat-label">所持コイン</div><div class="stat-value yellow">{{ number_format($user->coins) }}<small>枚</small></div></article>
    <article class="stat-card"><div class="stat-label">累計寄付コイン</div><div class="stat-value mint">{{ number_format($user->total_donated) }}<small>枚</small></div></article>
    <article class="stat-card"><div class="stat-label">累計スピン</div><div class="stat-value">{{ number_format($user->total_spins) }}<small>回</small></div></article>
    <article class="stat-card"><div class="stat-label">当たり回数</div><div class="stat-value">{{ number_format($user->total_wins) }}<small>回</small></div></article>
</section>
<nav class="section-nav" aria-label="ユーザー詳細の各項目"><a href="#profile">プロフィール</a><a href="#coins">コイン調整</a><a href="#spins">プレイ履歴</a><a href="#ledger">コイン履歴</a><a href="#audit">変更履歴</a></nav>
<div class="edit-grid">
    <section class="panel form-panel" id="profile" aria-labelledby="profile-heading"><div class="section-kicker">PROFILE</div><h2 id="profile-heading">プロフィール編集</h2>
        @if($user->is_admin)
        <p class="form-note">管理者の登録情報は、本人の「管理者設定」またはPC上の管理者再設定コマンドから変更してください。</p>
        @if(auth('admin')->id() === $user->id)<a class="button secondary" href="{{ route('admin.account') }}">管理者設定を開く →</a>@endif
        @else
        <form method="post" action="{{ route('admin.users.update', $user) }}" class="stack">@csrf @method('PATCH')<input type="hidden" name="version" value="{{ $user->version }}">
            <label>表示名<input name="name" value="{{ old('name', $user->name) }}" maxlength="40" required></label>
            @if(! $user->is_guest)<label>メールアドレス<input type="email" name="email" value="{{ old('email', $user->email) }}" maxlength="254" required></label>@else<p class="form-note">メールアドレス・パスワードは、アプリの新規登録から設定できます。</p>@endif
            <label>変更理由<textarea name="reason" maxlength="300" rows="2" placeholder="例：本人からの依頼で表示名を修正" required>{{ old('reason') }}</textarea></label>
            <button class="button secondary" type="submit">プロフィールを保存 <span aria-hidden="true">→</span></button>
        </form>
        @endif
    </section>
    <section class="panel form-panel" id="coins" aria-labelledby="coins-heading"><div class="section-kicker">VIRTUAL CREDITS</div><h2 id="coins-heading">コイン残高の調整</h2><p class="form-note">現在の残高 <strong class="yellow">{{ number_format($user->coins) }} 枚</strong>。調整はコイン履歴と変更履歴に記録されます。</p>
        <form method="post" action="{{ route('admin.users.coins', $user) }}" class="stack">@csrf<input type="hidden" name="version" value="{{ $user->version }}"><input type="hidden" name="request_id" value="{{ old('request_id', (string) Illuminate\Support\Str::uuid()) }}">
            <label>調整する枚数<input type="number" name="amount" value="{{ old('amount') }}" min="-1000000" max="1000000" step="1" placeholder="例：100 または -100" required></label><p class="input-hint">正の数で追加、負の数で減算します。0枚は指定できません。</p>
            <label>調整理由<textarea name="reason" maxlength="300" rows="2" placeholder="例：不具合で消失した100コインを補填" required>{{ old('reason') }}</textarea></label>
            <label class="checkbox-label"><input type="checkbox" name="confirm_adjustment" value="1" required><span>対象ユーザー・枚数・調整理由を確認しました</span></label>
            <button class="button primary" type="submit">コインを調整する <span aria-hidden="true">→</span></button>
        </form>
    </section>
</div>
@if(! $user->is_admin)
<section class="panel status-panel" aria-labelledby="status-heading"><div><div class="section-kicker">ACCOUNT STATUS</div><h2 id="status-heading">{{ $user->is_suspended ? '利用を再開する' : 'アカウントの利用停止' }}</h2><p class="form-note">{{ $user->is_suspended ? '利用を再開すると、ログイン・プレイができるようになります。' : '停止するとログイン・プレイができなくなります。データは保持され、あとから再開できます。' }}</p></div><form method="post" action="{{ route('admin.users.status', $user) }}" class="stack">@csrf<input type="hidden" name="version" value="{{ $user->version }}"><input type="hidden" name="suspended" value="{{ $user->is_suspended ? 0 : 1 }}"><label>変更理由<input name="reason" maxlength="300" required placeholder="利用状態を変更する理由"></label><label class="checkbox-label"><input type="checkbox" name="confirm_status" value="1" required><span>対象ユーザーと利用状態の変更を確認しました</span></label><button type="submit" class="button {{ $user->is_suspended ? 'secondary' : 'danger' }}">{{ $user->is_suspended ? '利用を再開する' : 'このユーザーの利用を停止する' }}</button></form></section>
@endif
<section class="panel history-panel" id="spins" aria-labelledby="spins-heading"><div class="panel-heading"><div><div class="section-kicker">PLAY HISTORY</div><h2 id="spins-heading">プレイ履歴</h2></div><span class="muted small-copy">{{ number_format($spins->total()) }} 件</span></div><div class="table-scroll"><table><caption class="sr-only">プレイ履歴</caption><thead><tr><th>日時</th><th>支援先</th><th class="number">ベット</th><th class="number">還元</th><th class="number">寄付</th><th>結果</th></tr></thead><tbody>@forelse($spins as $spin)<tr><td class="date">{{ $spin->created_at->timezone('Asia/Tokyo')->format('Y.m.d H:i') }}</td><td>{{ $spin->project_name }}</td><td class="number">{{ number_format($spin->bet) }}</td><td class="number yellow">{{ number_format($spin->payout) }}</td><td class="number mint">{{ number_format($spin->donation) }}</td><td><span class="badge {{ ($spin->result['isWin'] ?? false) ? 'registered' : 'guest' }}">{{ ($spin->result['isWin'] ?? false) ? '当たり' : 'はずれ' }}</span></td></tr>@empty<tr><td colspan="6" class="empty-cell">プレイ履歴はまだありません。</td></tr>@endforelse</tbody></table></div>@include('admin.pagination', ['paginator' => $spins, 'anchor' => 'spins'])</section>
<section class="panel history-panel" id="ledger" aria-labelledby="ledger-heading"><div class="panel-heading"><div><div class="section-kicker">CREDIT LEDGER</div><h2 id="ledger-heading">コイン履歴</h2></div><span class="muted small-copy">{{ number_format($transactions->total()) }} 件</span></div><div class="table-scroll"><table><caption class="sr-only">コイン履歴</caption><thead><tr><th>日時</th><th>内容</th><th class="number">増減</th><th class="number">操作後の残高</th></tr></thead><tbody>@forelse($transactions as $transaction)<tr><td class="date">{{ $transaction->created_at->timezone('Asia/Tokyo')->format('Y.m.d H:i') }}</td><td>{{ ['initial' => '初期コイン', 'spin' => 'スピン', 'refill' => '無料補充', 'admin_adjustment' => '管理者による調整'][$transaction->type] ?? $transaction->type }}</td><td class="number {{ $transaction->amount >= 0 ? 'mint' : 'pink' }}">{{ $transaction->amount > 0 ? '+' : '' }}{{ number_format($transaction->amount) }}</td><td class="number">{{ number_format($transaction->balance_after) }}</td></tr>@empty<tr><td colspan="4" class="empty-cell">コイン履歴はまだありません。</td></tr>@endforelse</tbody></table></div>@include('admin.pagination', ['paginator' => $transactions, 'anchor' => 'ledger'])</section>
<section class="panel history-panel" id="audit" aria-labelledby="audit-heading"><div class="panel-heading"><div><div class="section-kicker">ACTIVITY LOG</div><h2 id="audit-heading">管理者による変更履歴</h2></div><span class="muted small-copy">{{ number_format($audits->total()) }} 件</span></div><div class="audit-list">@forelse($audits as $audit)<article class="audit-item"><div class="audit-top"><strong>{{ ['profile_updated' => 'プロフィールを編集', 'coins_adjusted' => 'コイン残高を調整', 'suspended' => '利用を停止', 'reactivated' => '利用を再開', 'admin_credentials_reset' => '管理者アカウントを再設定'][$audit->action] ?? $audit->action }}</strong><time>{{ $audit->created_at->timezone('Asia/Tokyo')->format('Y.m.d H:i') }}</time></div><p>{{ $audit->reason }}</p><span class="muted small-copy">担当：{{ $audit->administrator->name }}</span><details><summary>変更内容を表示</summary><pre>{{ json_encode($audit->details, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) }}</pre></details></article>@empty<div class="empty-cell">管理者による変更はまだありません。</div>@endforelse</div>@include('admin.pagination', ['paginator' => $audits, 'anchor' => 'audit'])</section>
@if(! $user->is_admin)
<section class="panel status-panel deletion-panel" aria-labelledby="delete-heading"><div><div class="section-kicker">DELETE ACCOUNT</div><h2 id="delete-heading">ユーザーを完全に削除する</h2><p class="form-note">ユーザー #{{ $user->id }}「{{ $user->name }}」のアカウント・プレイ履歴・コイン履歴を削除します。ログインも無効になり、元に戻せません。集計値も変わります。管理者の操作記録は保持します。</p></div>
    <form method="post" action="{{ route('admin.users.destroy', $user) }}" class="stack">@csrf @method('DELETE')<input type="hidden" name="version" value="{{ $user->version }}">
        <label>削除理由<textarea name="reason" maxlength="300" rows="2" placeholder="削除する理由" required></textarea></label>
        <label>確認用ユーザーID<input type="number" name="confirm_user_id" min="1" step="1" placeholder="{{ $user->id }} を入力" required></label>
        <label>管理者のパスワード<input type="password" name="current_password" autocomplete="current-password" required></label>
        <label class="checkbox-label"><input type="checkbox" name="confirm_deletion" value="1" required><span>このユーザーと履歴を完全に削除することを確認しました</span></label>
        <button type="submit" class="button danger">このユーザーを完全に削除する</button>
    </form>
</section>
@endif
@endsection
