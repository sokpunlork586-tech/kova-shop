# Infrastructure as Code (Terraform — Future-Ready)

This directory prepares declarative Terraform definitions for KOVA's Cloudflare DNS/SSL records and Vercel project definitions.

## Prerequisites

1. Install Terraform `>= 1.7.0`.
2. Export provider API tokens via environment variables (never commit `.tfvars` or state files):
   - `CLOUDFLARE_API_TOKEN`
   - `VERCEL_API_TOKEN`
3. Uncomment the resource blocks in `main.tf` and configure a remote encrypted state backend (e.g., Terraform Cloud or S3/R2) before applying in production.

## Usage

```bash
cd infrastructure/terraform
terraform init -backend=false
terraform validate
terraform plan -var="domain_name=yourdomain.com" -var="cloudflare_zone_id=YOUR_ZONE_ID"
```
