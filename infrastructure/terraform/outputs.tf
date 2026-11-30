output "expected_endpoints" {
  description = "Expected production service URLs once DNS records are active"
  value = {
    storefront      = "https://${var.domain_name}"
    admin_dashboard = "https://admin.${var.domain_name}"
    backend_api     = "https://api.${var.domain_name}"
    health_check    = "https://api.${var.domain_name}/health"
    readiness_check = "https://api.${var.domain_name}/health/ready"
  }
}
