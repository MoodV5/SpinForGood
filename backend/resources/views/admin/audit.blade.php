@extends('admin.layout')
@section('title', '管理者の操作履歴')
@section('content')
<div class="page-heading"><div><div class="eyebrow">04 / ACTIVITY LOG</div><h1>操作履歴<span class="heading-dot">.</span></h1><p class="lead">削除済みユーザーを含む、管理者による変更の記録です。</p></div><a class="button secondary" href="{{ route('admin.activity') }}">↻ 履歴を更新</a></div>
<section class="panel history-panel"><div class="panel-heading"><div><div class="section-kicker">ADMINISTRATOR ACTIVITY</div><h2>すべての変更履歴</h2></div><span class="muted small-copy">{{ number_format($audits->total()) }} 件</span></div><div class="audit-list">
    @forelse($audits as $audit)
        <article class="audit-item"><div class="audit-top"><strong>{{ ['profile_updated' => 'プロフィールを編集', 'coins_adjusted' => 'コイン残高を調整', 'suspended' => '利用を停止', 'reactivated' => '利用を再開', 'user_deleted' => 'ユーザーを削除', 'admin_credentials_reset' => '管理者アカウントを再設定'][$audit->action] ?? $audit->action }}</strong><time>{{ $audit->created_at->timezone('Asia/Tokyo')->format('Y.m.d H:i') }}</time></div>
        <p>@if(isset($subjects[$audit->user_id]))<a class="detail-link" href="{{ route('admin.users.show', $audit->user_id) }}">{{ $subjects[$audit->user_id]->name }} / #{{ $audit->user_id }} ↗</a>@else<span class="muted">削除済みユーザー #{{ $audit->user_id }}</span>@endif</p>
        <p>{{ $audit->reason }}</p><span class="muted small-copy">担当：{{ $audit->administrator->name }}</span><details><summary>変更内容を表示</summary><pre>{{ json_encode($audit->details, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) }}</pre></details></article>
    @empty<div class="empty-cell">管理者による変更はまだありません。</div>@endforelse
    </div>@include('admin.pagination', ['paginator' => $audits, 'anchor' => 'activity'])
</section>
@endsection
