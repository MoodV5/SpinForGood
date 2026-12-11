@extends('admin.layout')
@section('title', 'ユーザー管理')
@section('content')
<div class="page-heading"><div><div class="eyebrow">01 / PLAYERS & PEOPLE</div><h1>ユーザー管理<span class="heading-dot">.</span></h1><p class="lead">ひとりひとりのプレイと、小さな貢献を見守る。</p></div><a class="button secondary" href="{{ route('admin.users', request()->query()) }}">↻ 一覧を更新</a></div>
<section class="stats-grid" aria-label="全ユーザーの統計">
    <article class="stat-card"><div class="stat-label">総ユーザー数<span class="stat-icon mint">◎</span></div><div class="stat-value">{{ number_format($stats['total']) }}<small>人</small></div><p>登録 {{ number_format($stats['registered']) }} <span>/</span> ゲスト {{ number_format($stats['guests']) }}</p></article>
    <article class="stat-card"><div class="stat-label">累計スピン<span class="stat-icon lavender">↻</span></div><div class="stat-value">{{ number_format($stats['spins']) }}<small>回</small></div><p>すべてのプレイの合計</p></article>
    <article class="stat-card"><div class="stat-label">累計寄付コイン<span class="stat-icon yellow">♡</span></div><div class="stat-value yellow">{{ number_format($stats['donated']) }}<small>枚</small></div><p>仮想コインによる貢献</p></article>
    <article class="stat-card"><div class="stat-label">利用停止中<span class="stat-icon pink">Ⅱ</span></div><div class="stat-value">{{ number_format($stats['suspended']) }}<small>人</small></div><p>ログイン・プレイを停止</p></article>
</section>
<section class="panel users-panel" aria-labelledby="list-title">
    <div class="panel-heading"><div><span class="section-kicker">PLAYER DIRECTORY</span><h2 id="list-title">ユーザー一覧 <span class="count-badge">{{ number_format($users->total()) }}</span></h2></div><span class="muted small-copy">20件ずつ表示</span></div>
    <form method="get" action="{{ route('admin.users') }}" class="filters">
        <label class="search-field"><span>ユーザーを検索</span><input type="search" name="q" value="{{ $filters['q'] ?? '' }}" placeholder="名前・メールアドレス・ID" maxlength="100"></label>
        <label><span>種別</span><select name="type"><option value="">すべての種別</option value="registered" @selected(($filters['type'] ?? '') === 'registered')>登録ユーザー</option><option value="guest" @selected(($filters['type'] ?? '') === 'guest')>ゲスト</option><option value="admin" @selected(($filters['type'] ?? '') === 'admin')>管理者</option></select></label>
        <label><span>利用状態</span><select name="status"><option value="">すべての状態</option value="active" @selected(($filters['status'] ?? '') === 'active')>利用中</option><option value="suspended" @selected(($filters['status'] ?? '') === 'suspended')>停止中</option></select></label>
        <label><span>並び順</span><select name="sort"><option value="newest" @selected(($filters['sort'] ?? '') === 'newest')>登録が新しい順</option><option value="coins" @selected(($filters['sort'] ?? '') === 'coins')>コインが多い順</option><option value="donated" @selected(($filters['sort'] ?? '') === 'donated')>寄付が多い順</option><option value="spins" @selected(($filters['sort'] ?? '') === 'spins')>プレイが多い順</option></select></label>
        <button class="button primary" type="submit">検索</button><a class="reset-link" href="{{ route('admin.users') }}">クリア</a>
    </form>
    <div class="table-scroll"><table><caption class="sr-only">ユーザー一覧</caption><thead><tr><th>ユーザー</th><th>種別 / 状態</th><th class="number">所持コイン</th><th class="number">寄付コイン</th><th class="number">スピン</th><th>登録日</th><th><span class="sr-only">詳細</span></th></tr></thead><tbody>
    @forelse($users as $user)
        <tr><td><a class="user-cell" href="{{ route('admin.users.show', $user) }}"><span class="avatar {{ $user->is_guest ? 'guest-avatar' : '' }}">{{ mb_substr($user->name, 0, 1) }}</span><span><strong>{{ $user->name }}</strong><small>{{ $user->email ?? 'メール未登録' }} <span class="subtle">/ #{{ $user->id }}</span></small></span></a></td><td><div class="badges"><span class="badge {{ $user->is_admin ? 'admin' : ($user->is_guest ? 'guest' : 'registered') }}">{{ $user->is_admin ? '管理者' : ($user->is_guest ? 'ゲスト' : '登録済み') }}</span><span class="state {{ $user->is_suspended ? 'suspended' : '' }}">{{ $user->is_suspended ? '停止中' : '利用中' }}</span></div></td><td class="number"><span class="coin-mark">S</span> {{ number_format($user->coins) }}</td><td class="number mint">{{ number_format($user->total_donated) }}</td><td class="number">{{ number_format($user->total_spins) }}</td><td class="date">{{ $user->created_at->timezone('Asia/Tokyo')->format('Y.m.d') }}</td><td><a class="detail-link" aria-label="{{ $user->name }}の詳細" href="{{ route('admin.users.show', $user) }}">詳細 <span aria-hidden="true">↗</span></a></td></tr>
    @empty
        <tr><td colspan="7"><div class="empty-state"><span aria-hidden="true">◎</span><h3>{{ request()->hasAny(['q', 'type', 'status']) ? '条件に一致するユーザーがいません' : 'ユーザーはまだいません' }}</h3><p>検索条件を変えるか、アプリからアカウントを作成してください。</p><a href="{{ route('admin.users') }}" class="reset-link">すべてのユーザーを表示 →</a></div></td></tr>
    @endforelse
    </tbody></table></div>
    <div class="table-footer"><span>{{ $users->firstItem() ?? 0 }}–{{ $users->lastItem() ?? 0 }} / {{ number_format($users->total()) }} ユーザー</span><nav aria-label="ユーザー一覧のページ"><div class="pagination">@if($users->onFirstPage())<span class="page-link disabled">← 前へ</span>@else<a class="page-link" href="{{ $users->previousPageUrl() }}">← 前へ</a>@endif<span>{{ $users->currentPage() }} / {{ max(1, $users->lastPage()) }}</span>@if($users->hasMorePages())<a class="page-link" href="{{ $users->nextPageUrl() }}">次へ →</a>@else<span class="page-link disabled">次へ →</span>@endif</div></nav></div>
</section>
<div class="info-note"><span class="mint" aria-hidden="true">♡</span><p>ここで表示する寄付額・残高は仮想コインです。各ユーザーの詳細から、プロフィール・プレイ履歴・変更履歴を確認できます。</p></div>
@endsection
