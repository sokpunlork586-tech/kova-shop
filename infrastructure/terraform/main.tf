terraform {
  required_version = ">= 1.7.0"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 4.40"
    }
    vercel = {
      source  = "vercel/vercel"
      version = "~> 2.0"
    }
  }
}

# Set CLOUDFLARE_API_TOKEN and VERCEL_API_TOKEN via environment variables before running plan/apply.
provider "cloudflare" {}
provider "vercel" {}

# Future-ready DNS & Vercel resource definitions (uncomment when tokens & Zone IDs are provisioned)
#
# resource "vercel_project" "storefront" {
#   name             = "kova-storefront-${var.environment}"
#   framework        = "vite"
#   root_directory   = "frontend"
#   build_command    = "npm run build"
#   output_directory = "dist"
#   git_repository = {
#     type = "github"
#     repo = var.github_repository
#   }
# }
#
# resource "vercel_project" "admin_dashboard" {
#   name             = "kova-admin-${var.environment}"
#   framework        = "vite"
#   root_directory   = "admin-dashboard"
#   build_command    = "npm run build"
#   output_directory = "dist"
#   git_repository = {
#     type = "github"
#     repo = var.github_repository
#   }
# }
#
# resource "cloudflare_record" "api" {
#   zone_id = var.cloudflare_zone_id
#   name    = "api"
#   content = var.render_backend_cname
#   type    = "CNAME"
#   proxied = true
# }
#
# resource "cloudflare_record" "admin" {
#   zone_id = var.cloudflare_zone_id
#   name    = "admin"
#   content = var.vercel_cname_target
#   type    = "CNAME"
#   proxied = false
# }
