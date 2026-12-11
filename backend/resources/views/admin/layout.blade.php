<!doctype html>
<html lang="ja">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>@yield('title', 'ユーザー管理') · SpinForGood</title>
    <link rel="stylesheet" href="{{ asset('admin.css') }}">
</head>
<body class="@yield('body-class')">
    @if(! View::hasSection('login'))
    <aside class="sidebar">
        <a class="brand" href="{{ route('admin.users') }}"><span class="pixel-heart" aria-hidden="true">♥</span><span>SpinForGood<span class="mint">.</span><small>CONTROL ROOM</small></span></a>
        <div class="sidebar-label">WORKSPACE</div>
        <nav class="sidebar-nav" aria-label="管理メニュー">
            <a class="nav-link {{ request()->routeIs('admin.users*') ? 'active' : '' }}" href="{{ route('admin.users') }}"><span aria-hidden="true">◎</span>ユーザー管理<span class="nav-arrow">↗</span></a>
            <a class="nav-link {{ request()->routeIs('admin.activity') ? 'active' : '' }}" href="{{ route('admin.activity') }}"><span aria-hidden="true">≡</span>操作履歴<span class="nav-arrow">↗</span></a>
            <a class="nav-link {{ request()->routeIs('admin.account*') ? 'active' : '' }}" href="{{ route('admin.account') }}"><span aria-hidden="true">⚙</span>管理者設定<span class="nav-arrow">↗</span></a>
        </nav>
        <div class="sidebar-bottom"><span class="status-dot"></span>仮想コインのデモ環境<p>SMALL SPIN. BIG HEART.</p></div>
    </aside>
    @endif
    <div class="app-shell">
        @if(! View::hasSection('login'))
        <header class="topbar"><span class="topbar-label">SPINFORGOOD <span>/</span> ADMINISTRATION</span><div class="admin-tools"><span class="admin-name">{{ auth('admin')->user()?->name }}</span><form method="post" action="{{ route('admin.logout') }}">@csrf<button class="button text small" type="submit">ログアウト ↗</button></form></div></header>
        @endif
        <main id="main" class="main-content">
            @if(session('success'))<div class="notice success" role="status"><span aria-hidden="true">✓</span>{{ session('success') }}</div>@endif
            @if($errors->any())<div class="notice error" role="alert"><strong>入力内容を確認してください。</strong><ul>@foreach($errors->all() as $error)<li>{{ $error }}</li>@endforeach</ul></div>@endif
            @yield('content')
        </main>
        @if(! View::hasSection('login'))<footer class="page-footer"><span>SpinForGood / 管理コンソール</span><span>表示時刻：日本時間 · 実際の送金は行いません</span></footer>@endif
    </div>
</body>
</html>
