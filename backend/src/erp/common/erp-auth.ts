import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';

export type ErpRole = 'SUPER_ADMIN' | 'COMPANY_ADMIN' | 'ACCOUNTANT' | 'OPERATOR';
export const ERP_ROLES: ErpRole[] = ['SUPER_ADMIN', 'COMPANY_ADMIN', 'ACCOUNTANT', 'OPERATOR'];

export type ErpPermission =
  | 'masters.read'
  | 'masters.write'
  | 'production.write'
  | 'production.read'
  | 'vouchers.read'
  | 'vouchers.write'
  | 'reports.financial'
  | 'users.manage'
  /** Financial years, year-end close, period lock, accounting policies (GST, warnings, production cost mode). */
  | 'accounts.admin'
  /** Audit trail. */
  | 'audit.read';

/** Every permission that exists (extra grants on a user must be one of these). */
export const ERP_PERMISSIONS: ErpPermission[] = ['masters.read', 'masters.write', 'production.write', 'production.read', 'vouchers.read', 'vouchers.write', 'reports.financial', 'users.manage', 'accounts.admin', 'audit.read'];

/** Session cookie (httpOnly, so page scripts cannot read the token). */
export const SESSION_COOKIE = 'qd_session';
/** Header the web app sends on every request; a cookie-only request that changes data must carry it (CSRF guard). */
export const CSRF_HEADER = 'x-requested-with';

/** Role → permissions. users.permissions can grant extra ones per user. */
export const ROLE_PERMISSIONS: Record<ErpRole, ErpPermission[]> = {
  SUPER_ADMIN: ['masters.read', 'masters.write', 'production.write', 'production.read', 'vouchers.read', 'vouchers.write', 'reports.financial', 'users.manage', 'accounts.admin', 'audit.read'],
  COMPANY_ADMIN: ['masters.read', 'masters.write', 'production.write', 'production.read', 'vouchers.read', 'vouchers.write', 'reports.financial', 'users.manage', 'accounts.admin', 'audit.read'],
  ACCOUNTANT: ['masters.read', 'masters.write', 'production.write', 'production.read', 'vouchers.read', 'vouchers.write', 'reports.financial', 'audit.read'],
  // Operators enter production / blasting logs and see the yield report; no ledgers, vouchers or balance sheet.
  OPERATOR: ['masters.read', 'production.write', 'production.read'],
};

/** What every ERP request handler receives. companyId is the ACTIVE company: all queries filter by it. */
export interface ErpUser {
  userId: string;
  username: string;
  role: ErpRole;
  companyId: string;
  homeCompanyId: string;
  permissions: string[];
}

export interface ErpTokenPayload {
  sub: string;
  typ: 'erp';
  companyId: string;
}

const PERMS_KEY = 'erp_permissions';
const PUBLIC_KEY = 'erp_public';

export const RequirePermission = (...perms: ErpPermission[]) => SetMetadata(PERMS_KEY, perms);
export const ErpPublic = () => SetMetadata(PUBLIC_KEY, true);

export const CurrentErpUser = createParamDecorator((_: unknown, ctx: ExecutionContext): ErpUser => {
  return ctx.switchToHttp().getRequest().erpUser;
});

export function hasPermission(user: Pick<ErpUser, 'role' | 'permissions'>, perm: ErpPermission) {
  return ROLE_PERMISSIONS[user.role]?.includes(perm) || user.permissions.includes(perm);
}

/**
 * Verifies the Bearer token, then reloads the user from the database on every request so that
 * deactivating a user or changing their role takes effect immediately (no stale JWT claims).
 * Non-super-admins are always pinned to their own company whatever the token says.
 */
@Injectable()
export class ErpAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers?.authorization;
    const bearer = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    // The web app uses the httpOnly session cookie; API clients and scripts use a Bearer token.
    const cookie: string | undefined = req.cookies?.[SESSION_COOKIE];
    const token = bearer ?? cookie;
    if (!token) throw new UnauthorizedException('Login required.');
    // A cookie is sent by the browser automatically, so a cookie-only request that changes data must also
    // carry the app's custom header (another site cannot add it without a CORS preflight, which is refused).
    if (!bearer && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !req.headers?.[CSRF_HEADER]) {
      throw new ForbiddenException('Missing request header. Reload the page and try again.');
    }

    let payload: ErpTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<ErpTokenPayload>(token);
    } catch {
      throw new UnauthorizedException('Session expired or invalid. Please log in again.');
    }
    if (payload.typ !== 'erp') throw new UnauthorizedException('Not an ERP session.');

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) throw new UnauthorizedException('User is inactive or no longer exists.');
    const role = user.roleType as ErpRole;
    if (!ERP_ROLES.includes(role)) throw new ForbiddenException('This user has no ERP role.');

    const companyId = role === 'SUPER_ADMIN' ? payload.companyId : user.companyId;
    req.erpUser = {
      userId: user.id,
      username: user.username,
      role,
      companyId,
      homeCompanyId: user.companyId,
      permissions: user.permissions ?? [],
    } satisfies ErpUser;

    const required = this.reflector.getAllAndOverride<ErpPermission[]>(PERMS_KEY, targets) ?? [];
    const missing = required.filter((p) => !hasPermission(req.erpUser, p));
    if (missing.length) throw new ForbiddenException(`Your role (${role}) cannot do this (needs ${missing.join(', ')}).`);
    return true;
  }
}
