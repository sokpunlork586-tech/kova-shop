# Uptime Monitoring (UptimeRobot)

Configure three HTTP(s) monitors in UptimeRobot after production domains are live.

## Recommended Monitors

| Monitor Name | Target URL | Check Interval | Expected Status / Keyword |
|---|---|---|---|
| `KOVA Storefront` | `https://yourdomain.com/` | 5 min | HTTP `200` (Keyword: `KOVA`) |
| `KOVA Admin Portal` | `https://admin.yourdomain.com/` | 5 min | HTTP `200` (Keyword: `MinimalStore`) |
| `KOVA Backend Health` | `https://api.yourdomain.com/health` | 5 min | HTTP `200` (`"status":"healthy"`) |
| `KOVA API Readiness` (Optional) | `https://api.yourdomain.com/health/ready` | 5 min | HTTP `200` (`"status":"ready"`) |

## Alert Contacts

- Primary: Engineering email + Slack/Discord webhook channel.
- Secondary: SMS or PagerDuty escalation for sustained downtime (`>= 2` consecutive failed checks / `10` minutes).
- SSL Certificate Expiry Alert: Alert 14 days and 3 days prior to TLS expiration.

## Maintenance Windows

- Schedule UptimeRobot maintenance pauses during planned database migrations or Render plan upgrades to avoid false-positive pages.
