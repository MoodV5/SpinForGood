@extends('admin.layout')
@section('title', '管理者アカウントの再設定')
@section('content')
<div class="page-heading"><div><div class="eyebrow">03 / YOUR ACCOUNT</div><h1>管理者設定<span class="heading-dot">.</span></h1><p class="lead">現在ログインしている管理者の登録情報を再設定できます。</p></div></div>
<section class="panel form-panel account-panel" aria-labelledby="account-title"><div class="section-kicker">ADMINISTRATOR ACCOUNT</div><h2 id="account-title">アカウントの再設定</h2>
    <p class="form-note">再設定後は、この管理者の全端末のログインが無効になります。新しい情報でもう一度ログインしてください。</p>
    <form method="post" action="{{ route('admin.account.update') }}" class="stack">@csrf @method('PATCH')<input type="hidden" name="version" value="{{ $administrator->version }}">
        <label>表示名<input name="name" maxlength="40" value="{{ old('name', $administrator->name) }}" autocomplete="nickname" required></label>
        <label>メールアドレス<input type="email" name="email" maxlength="254" value="{{ old('email', $administrator->email) }}" autocomplete="username" required></label>
        <label>現在のパスワード<input type="password" name="current_password" autocomplete="current-password" required></label>
        <label>新しいパスワード<input type="password" name="password" minlength="10" maxlength="128" autocomplete="new-password" placeholder="10文字以上で入力" required></label>
        <label>新しいパスワードの確認<input type="password" name="password_confirmation" minlength="10" maxlength="128" autocomplete="new-password" required></label>
        <label>変更理由<input name="reason" maxlength="300" value="{{ old('reason') }}" placeholder="例：定期的なパスワード変更" required></label>
        <button class="button primary" type="submit">管理者アカウントを再設定する <span aria-hidden="true">→</span></button>
    </form>
</section>
@endsection
