variable "environment" {
  description = "Deployment environment (staging or production)"
  type        = string
  default     = "production"
}

variable "domain_name" {
  description = "Root custom domain managed in Cloudflare (e.g. kovastudio.com)"
  type        = string
  default     = "example.com"
}

variable "cloudflare_zone_id" {
  description = "Cloudflare Zone ID for the root domain"
  type        = string
  default     = ""
}

variable "render_backend_cname" {
  description = "Render service hostname (e.g. kova-api.onrender.com)"
  type        = string
  default     = "kova-api.onrender.com"
}

variable "vercel_cname_target" {
  description = "Vercel DNS target hostname"
  type        = string
  default     = "cname.vercel-dns.com"
}

variable "github_repository" {
  description = "GitHub repository in owner/repo format"
  type        = string
  default     = "owner/kova-shop"
}
