# Mirror of the on-device model files (docs/INFRASTRUCTURE.md -> Model mirror).

resource "cloudflare_r2_bucket" "models" {
  account_id = var.account_id
  name       = var.bucket_name

  lifecycle {
    prevent_destroy = true
  }
}

resource "cloudflare_r2_custom_domain" "models" {
  account_id  = var.account_id
  bucket_name = cloudflare_r2_bucket.models.name
  zone_id     = var.zone_id
  domain      = var.hostname
  enabled     = true
  min_tls     = "1.2"
}
