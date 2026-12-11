@extends('admin.layout')
@section('title', '管理者ログイン')
@section('body-class', 'login-page')
@section('login', 'true')
@section('content')
<div class="login-wrap">
    <a class="brand" href="{{ route('admin.login') }}"><span class="pixel-heart" aria-hidden="true">♥</span><span>SpinForGood<span class="mint">.</span><small>CONTROL ROOM</small></span></a>
    <div class="eyebrow">A LITTLE CARE, BEHIND EVERY SPIN.</div>
    <h1>いいことがめぐる、<br>その舞台裏へ。</h1>
    <p class="lead">ユーザーとプレイデータを、ひとつの場所で。</p>
    <section class="panel login-panel" aria-labelledby="login-title">
        <div class="section-kicker">STAFF ACCESS</div><h2 id="login-title">管理者ログイン</h2>
        <form method="post" action="{{ route('admin.login.store') }}" class="stack">@csrf
            <label>メールアドレス<input type="email" name="email" value="{{ old('email') }}" autocomplete="username" placeholder="admin@example.com" maxlength="254" required autofocus></label>
            <label>パスワード<input type="password" name="password" autocomplete="current-password" placeholder="パスワードを入力" maxlength="128" required></label>
            <button type="submit" class="button primary wide">管理画面にログイン<span aria-hidden="true">→</span></button>
        </form>
    </section>
    <p class="login-note">管理者として設定されたアカウントでログインしてください。</p>
</div>
@endsection
