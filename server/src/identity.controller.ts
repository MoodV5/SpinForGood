import { Controller, Get, Ip, Param, Query, Req, Res } from '@nestjs/common';
import { type JsonWebKey, createHash, createPublicKey, randomBytes, verify } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { Request, Response } from 'express';
import { generateTokenSecret, invalidInput, sha256 } from './auth.service';
import { RateLimitService } from './rate-limit.service';

const providers = {
  google: {
    issuer: 'https://accounts.google.com',
    auth: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    keys: 'https://www.googleapis.com/oauth2/v3/certs',
  },
  apple: {
    issuer: 'https://appleid.apple.com',
    auth: 'https://appleid.apple.com/auth/authorize',
    token: 'https://appleid.apple.com/auth/token',
    keys: 'https://appleid.apple.com/auth/keys',
  },
};
function config(name: string) {
  if (name !== 'apple' && name !== 'google') return null;
  const client_id = process.env[name.toUpperCase() + '_CLIENT_ID'];
  const client_secret = process.env[name.toUpperCase() + '_CLIENT_SECRET'];
  const base = process.env.PUBLIC_API_URL?.replace(/\/$/, '');
  if (!client_id || !client_secret || !base?.startsWith('https://')) return null;
  return { ...providers[name], client_id, client_secret, redirect_uri: base + '/auth/browser/' + name + '/callback' };
}

export function verifiedSubject(
  jwt: string,
  issuer: string,
  audience: string,
  nonce: string,
  keys: Array<JsonWebKey & { kid: string }>,
) {
  const parts = jwt.split('.');
  if (parts.length !== 3) throw new Error('Invalid token');
  const [header, claims, signature] = parts;
  const h = JSON.parse(Buffer.from(header, 'base64url').toString());
  const jwk = keys.find((k) => k.kid === h.kid && k.kty === 'RSA');
  if (
    h.alg !== 'RS256' ||
    !jwk ||
    !verify(
      'RSA-SHA256',
      Buffer.from(header + '.' + claims),
      createPublicKey({ key: jwk, format: 'jwk' }),
      Buffer.from(signature, 'base64url'),
    )
  )
    throw new Error('Invalid signature');
  const c = JSON.parse(Buffer.from(claims, 'base64url').toString());
  if (
    c.iss !== issuer ||
    c.aud !== audience ||
    c.nonce !== nonce ||
    !Number.isFinite(c.exp) ||
    c.exp <= Date.now() / 1000 ||
    !Number.isFinite(c.iat) ||
    c.iat > Date.now() / 1000 + 60 ||
    typeof c.sub !== 'string' ||
    !c.sub
  )
    throw new Error('Invalid claims');
  return sha256(issuer + '|' + c.sub);
}

const cookieName = '__Host-spin-login';
const cookieOptions = { secure: true, httpOnly: true, sameSite: 'lax' as const, path: '/' };
@Controller('api/v1/auth')
export class IdentityController {
  constructor(
    private readonly db: DataSource,
    private readonly rate: RateLimitService,
  ) {}

  @Get('providers')
  enabled() {
    return Object.keys(providers).filter(config);
  }

  @Get('browser/:provider')
  begin(@Param('provider') name: string, @Res() res: Response) {
    const provider = config(name);
    if (!provider) return invalidInput('このログイン方法は未設定です。');
    const secret = generateTokenSecret();
    const query = new URLSearchParams({
      client_id: provider.client_id,
      redirect_uri: provider.redirect_uri,
      response_type: 'code',
      nonce: sha256('nonce' + secret),
      state: sha256(name + secret),
    });
    if (name === 'google') {
      query.set('scope', 'openid');
      query.set('code_challenge_method', 'S256');
      query.set('code_challenge', createHash('sha256').update(secret).digest('base64url'));
    } else query.set('response_mode', 'query');
    res
      .set('Cache-Control', 'no-store')
      .cookie(cookieName, secret, { ...cookieOptions, maxAge: 600000 })
      .redirect(provider.auth + '?' + query);
  }

  @Get('browser/:provider/callback')
  async callback(
    @Param('provider') name: string,
    @Query('code') code: string,
    @Query('state') state: string,
    @Req() req: Request,
    @Res() res: Response,
    @Ip() ip: string,
  ) {
    res.set({
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    });
    this.rate.check('oidc:' + ip, 20);
    const provider = config(name);
    const secret = req.headers.cookie
      ?.split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith(cookieName + '='))
      ?.slice(cookieName.length + 1);
    if (!provider || !secret || state !== sha256(name + secret) || typeof code !== 'string')
      return invalidInput('ログインをやり直してください。');
    res.clearCookie(cookieName, cookieOptions);
    try {
      const body = new URLSearchParams({
        client_id: provider.client_id,
        client_secret: provider.client_secret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: provider.redirect_uri,
      });
      if (name === 'google') body.set('code_verifier', secret);
      const exchange = await fetch(provider.token, { method: 'POST', body, signal: AbortSignal.timeout(10000) });
      if (!exchange.ok) throw new Error();
      const token = (await exchange.json()) as { id_token: string };
      const jwks = (await (await fetch(provider.keys, { signal: AbortSignal.timeout(8000) })).json()) as {
        keys: Array<JsonWebKey & { kid: string }>;
      };
      const identity = verifiedSubject(
        token.id_token,
        provider.issuer,
        provider.client_id,
        sha256('nonce' + secret),
        jwks.keys,
      );
      const handoff = randomBytes(16).toString('hex');
      await this.db.query('DELETE FROM login_codes WHERE expires_at < UTC_TIMESTAMP()');
      await this.db.query('INSERT INTO login_codes VALUES (?,?,UTC_TIMESTAMP()+INTERVAL 3 MINUTE)', [
        sha256(handoff),
        identity,
      ]);
      return res
        .type('text')
        .send(
          'SpinForGood に戻り、次のコードを貼り付けてください。3分間有効です。他人に渡さないでください。\n\n' + handoff,
        );
    } catch {
      return res.status(400).type('text').send('ログインを完了できませんでした。アプリからやり直してください。');
    }
  }
}
