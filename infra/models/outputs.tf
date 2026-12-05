output "bucket_name" {
  value = cloudflare_r2_bucket.models.name
}

output "public_origin" {
  value = "https://${cloudflare_r2_custom_domain.models.domain}"
}
