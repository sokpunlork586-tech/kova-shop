# Cloudflare DNS, CDN & Security Configuration

Cloudflare sits in front of KOVA's Vercel and Render deployments to terminate TLS, enforce WAF rules, rate-limit authentication endpoints, and unify subdomains under a single apex domain.

## 1. Recommended DNS Records

| Type | Name | Target | Proxy Status | Purpose |
|---|---|---|---|---|
| `CNAME` / `A` | `@` or `shop` | `cname.vercel-dns.com` | DNS Only (during Vercel verify) or Proxied (Full Strict) | Customer Storefront (`frontend/`) |
| `CNAME` | `admin` | `cname.vercel-dns.com` | DNS Only (during Vercel verify) or Proxied (Full Strict) | Admin Dashboard (`admin-dashboard/`) |
| `CNAME` | `api` | `<render-service>.onrender.com` | Proxied (orange cloud) | FastAPI Backend (`backend/`) |

> **Cookie Benefit:** Hosting `admin.yourdomain.com` and `api.yourdomain.com` under the same root domain allows `COOKIE_SAMESITE=lax` with `COOKIE_SECURE=true` (stronger CSRF protection than `SameSite=None` across separate `.vercel.app` and `.onrender.com` domains).

## 2. SSL / TLS & Edge Security

- **SSL/TLS Encryption Mode**: `Full (strict)` (never `Flexible`) so Cloudflare <-> Vercel/Render origin traffic remains end-to-end encrypted.
- **Always Use HTTPS**: Enabled.
- **Minimum TLS Version**: `TLS 1.2` (`TLS 1.3` enabled).
- **HSTS**: Enable with `max-age=31536000; includeSubDomains` once HTTPS on all subdomains is verified.
- **Automatic HTTPS Rewrites**: Enabled.

## 3. Recommended WAF & Rate Limiting Rules

1. **Auth Brute-Force Protection (Edge Layer)**:
   - Expression: `(http.host eq "api.yourdomain.com" and http.request.uri.path in {"/api/auth/login" "/api/auth/forgot-password" "/api/auth/register"})`
   - Action: Rate limit (e.g., 10 requests / 1 minute per IP) -> Block / Managed Challenge (complements FastAPI's built-in in-app rate limiter and DB lockout).
2. **Webhook Bypass (ABA PayWay)**:
   - Ensure `/api/payments/webhooks/aba` is NOT blocked by Bot Fight Mode or JS Challenges so bank callbacks arrive reliably (authenticity is verified server-side via `X-PayWay-HMAC-SHA512`).
3. **Cache Bypass for Dynamic API**:
   - Cache Rule for `api.yourdomain.com/*`: `Bypass cache` on all `/api/*` and `/health*` endpoints.
