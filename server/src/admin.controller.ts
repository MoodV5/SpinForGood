import { All, Controller, HttpException, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { sha256, readInteger, generateTokenSecret } from './auth.service';
import { AdminService, ADMIN_SESSION_MAX_AGE, isTokenSecret } from './admin.service';
import { RateLimitService } from './rate-limit.service';
import type { User } from './data-source';

const cookieName = 'spin_admin';
const loginCookie = 'spin_admin_login';
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/admin' };
const labels: Record<string, string> = {
  project_updated:'支援先を変更', published:'運営設定を変更', login:'ログインボーナス', mission:'ミッション報酬', gift:'プレゼント', buy:'デモ購入',
  slot_weights_updated: 'スロット設定を変更',
  user_deleted: 'ユーザーを削除', profile_updated: 'プロフィールを編集', coins_adjusted: 'コイン残高を調整',
  suspended: '利用を停止', reactivated: '利用を再開', admin_credentials_reset: '管理者アカウントを再設定',
  admin_created: '管理者を設定', spin: 'スピン', refill: '無料補充', initial: '初期コイン', admin_adjustment: '管理者による調整',
};
const formatDate = (date: Date | null) => date?.toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' }) ?? '—';
const count = (value: number) => value.toLocaleString('ja-JP');
const csrf = (secret: string) => sha256('admin-csrf:' + secret);
const equal = (left: string, right: unknown) => typeof right === 'string' && right.length === left.length
  && Buffer.byteLength(right) === left.length && timingSafeEqual(Buffer.from(left), Buffer.from(right));
const cookie = (request: Request, name: string) => request.headers.cookie?.split(';').map(item => item.trim())
  .find(item => item.startsWith(name + '='))?.slice(name.length + 1) ?? '';
type RequestBody = Record<string, unknown>;

@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService, private readonly rate: RateLimitService) {}

  @All(['', 'login', 'logout', 'users', 'users/:id', 'users/:id/profile', 'users/:id/status', 'users/:id/coins', 'users/:id/delete', 'activity', 'account', 'slots', 'console'])
  async route(@Req() req: Request, @Res() res: Response) {
    const path = req.path.replace(/\/$/, '');
    res.set({ 'Cache-Control': 'no-store, private', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
      'Content-Security-Policy': "default-src 'none'; style-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
        + (path === '/admin/slots' ? "; script-src 'self'" : '') });
    const secret = cookie(req, cookieName);
    const actor = await this.admin.session(secret);
    const body: RequestBody = req.body ?? {};
    let renderError = (message: string, status: number) => this.render(res, 'error-message', actor, secret, { error: message }, status);
    try {
      if (path === '/admin/login') {
        if (req.method === 'GET' && actor) return res.redirect('/admin/users');
        const showLogin = (error = '', status = 200) => {
          const nonce = generateTokenSecret();
          res.cookie(loginCookie, nonce, { ...cookieOptions, maxAge: 600_000 });
          return this.render(res, 'admin-login', null, nonce, { error }, status);
        };
        renderError = showLogin;
        if (req.method === 'GET') return showLogin(req.query.updated === '1' ? '新しい情報でログインしてください。' : '');
        if (req.method !== 'POST') return res.sendStatus(405);
        const nonce = cookie(req, loginCookie);
        if (!isTokenSecret(nonce) || !equal(csrf(nonce), body.csrf)) return showLogin('ページを再読み込みしてからログインしてください。', 403);
        this.rate.check('admin-login:' + req.ip, 10);
        const token = await this.admin.login(body, secret);
        res.clearCookie(loginCookie, cookieOptions);
        return res.cookie(cookieName, token, { ...cookieOptions, maxAge: ADMIN_SESSION_MAX_AGE }).redirect(303, '/admin/users');
      }
      if (!actor) return res.redirect(303, '/admin/login');
      if (req.method === 'POST' && !equal(csrf(secret), body.csrf)) return renderError('ページを再読み込みしてから操作してください。', 403);
      if (path === '/admin/console') {
        if (req.method === 'GET') return this.render(res,'console',actor,secret,{ ...await this.admin.consoleData(),success:req.query.saved === '1' ? '設定を保存しました。' : '' });
        if (req.method !== 'POST') return res.sendStatus(405);
        this.rate.check('admin-console:'+actor.id,30);
        await this.admin.operate(actor,body);
        return res.redirect(303,'/admin/console?saved=1');
      }
      if (path === '/admin/slots') {
        if (req.method === 'GET') return this.render(res, 'slot-settings', actor, secret, {
          ...await this.admin.slotSettings(), success: req.query.saved === '1' ? '保存しました。次のスピンから新しい設定が適用されます。' : '',
        });
        if (req.method !== 'POST') return res.sendStatus(405);
        this.rate.check('admin-slots:' + actor.id, 30);
        await this.admin.updateSlotSettings(actor, body);
        return res.redirect(303, '/admin/slots?saved=1');
      }
      if (req.method === 'GET') {
        if (path === '/admin') return res.redirect('/admin/users');
        if (path === '/admin/users') return this.render(res, 'user-list', actor, secret, { ...await this.admin.directory(req.query), success: req.query.deleted === '1' ? 'ユーザーを削除しました。' : '' });
        if (path === '/admin/activity') return this.render(res, 'activity-log', actor, secret, await this.admin.activity(readInteger(req.query.page ?? 1, 'ページ', 1, 1_000_000)));
        if (path === '/admin/account') return this.render(res, 'admin-settings', actor, secret);
        if (path === '/admin/users/' + req.params.id) return this.render(res, 'user-detail', actor, secret, { ...await this.admin.detail(readInteger(req.params.id, 'ユーザーID'), req.query), success: req.query.saved === '1' ? '変更を保存しました。' : '' });
      }
      if (req.method === 'POST') {
        if (path === '/admin/logout') {
          await this.admin.revokeSession(secret);
          return res.clearCookie(cookieName, cookieOptions).redirect(303, '/admin/login');
        }
        if (path === '/admin/account') {
          renderError = (error, status) => this.render(res, 'admin-settings', actor, secret, { error }, status);
          this.rate.check('admin-account:' + actor.id, 6);
          await this.admin.changeAccount(actor, body);
          return res.clearCookie(cookieName, cookieOptions).redirect(303, '/admin/login?updated=1');
        }
        const action = path.split('/').at(-1)!;
        if (req.params.id && ['profile', 'status', 'coins', 'delete'].includes(action)) {
          const id = readInteger(req.params.id, 'ユーザーID');
          this.rate.check('admin-modify:' + actor.id, action === 'delete' ? 6 : 60);
          await this.admin.modify(actor, id, action, body);
          return res.redirect(303, action === 'delete' ? '/admin/users?deleted=1' : '/admin/users/' + id + '?saved=1');
        }
      }
      return res.sendStatus(405);
    } catch (error) {
      if (!(error instanceof HttpException)) throw error;
      const response = error.getResponse() as { message?: string };
      if (actor && path === '/admin/console' && [409,422].includes(error.getStatus())) {
        return this.render(res,'console',actor,secret,{ ...await this.admin.consoleData(), error:response.message },error.getStatus());
      }
      if (actor && path === '/admin/slots' && [409, 422].includes(error.getStatus())) {
        return this.render(res, 'slot-settings', actor, secret, { ...await this.admin.slotSettings(), error: response.message }, error.getStatus());
      }
      if (actor && req.method === 'POST' && req.params.id && [409, 422].includes(error.getStatus())) {
        const id = Number(req.params.id);
        return this.render(res, 'user-detail', actor, secret, { ...await this.admin.detail(id, {}), error: response.message }, error.getStatus());
      }
      return renderError(response.message ?? '操作を完了できませんでした。', error.getStatus());
    }
  }

  private render(res: Response, view: string, actor: User | null, secret: string, data: object = {}, status = 200) {
    return res.status(status).render('admin-layout', { view, actor, csrf: csrf(secret), error: '', success: '', labels, formatDate, count, ...data });
  }
}
