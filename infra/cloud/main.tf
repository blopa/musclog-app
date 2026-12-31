# Path B, as infra/premium: wrangler uploads the Worker code and keeps its secrets; Terraform owns
# everything around the script. There is deliberately NO cloudflare_workers_script resource and NO
# secret resource of any kind, so no secret can reach the state. The resources below reference the
# script by name, so the first `wrangler deploy` comes before the first full apply
# (scripts/cloud-deploy.sh does D1 and KV first).

locals {
  is_production = var.environment == "production"

  # Must equal `name` of [env.production] / [env.staging] in services/cloud-worker/wrangler.toml.
  worker_name = local.is_production ? "musclog-cloud" : "musclog-cloud-staging"
  # Must equal `database_name` of the same environment in wrangler.toml.
  d1_name = local.is_production ? "musclog-cloud-db" : "musclog-cloud-staging-db"
  # The namespace behind the OAUTH_KV binding of the same environment.
  oauth_kv_title = local.is_production ? "musclog-cloud-oauth" : "musclog-cloud-staging-oauth"
}

# "eu" keeps the stored data in the European Union. Cloudflare accepts it only
# at creation, so a database made without it has to be replaced, not edited.
resource "cloudflare_d1_database" "db" {
  account_id   = var.account_id
  name         = local.d1_name
  jurisdiction = "eu"

  lifecycle {
    prevent_destroy = true
  }
}

resource "cloudflare_workers_kv_namespace" "oauth" {
  account_id   = var.account_id
  title        = local.oauth_kv_title
  jurisdiction = "eu"

  lifecycle {
    prevent_destroy = true
  }
}

# Production only. Never api.musclog.app (Barcode API) or ai.musclog.app (Iron); see variables.tf.
resource "cloudflare_workers_custom_domain" "worker" {
  count = local.is_production ? 1 : 0

  account_id = var.account_id
  zone_id    = var.zone_id
  hostname   = var.custom_hostname
  service    = local.worker_name
}

# Production: workers.dev off. Staging runs on workers.dev. Preview URLs are off in both
# (wrangler's `workers_dev = false` does not disable them).
resource "cloudflare_workers_script_subdomain" "worker" {
  account_id       = var.account_id
  script_name      = local.worker_name
  enabled          = !local.is_production
  previews_enabled = false
}

# Production only: there are 5 cron triggers per account and the Iron Worker's two environments
# use 4 (docs/CLOUD_PLAN.md).
resource "cloudflare_workers_cron_trigger" "worker" {
  count = local.is_production ? 1 : 0

  account_id  = var.account_id
  script_name = local.worker_name
  schedules = [
    { cron = "15 3 * * *" },
  ]
}

# Alerts. Same two account-level types as infra/premium, with the same caveat: NOT VERIFIED that
# either works on the Free plan with a real account; if the apply is refused, delete the resource
# and rely on the smoke test.
resource "cloudflare_notification_policy" "incident" {
  count = var.alert_email == "" ? 0 : 1

  account_id  = var.account_id
  name        = "${local.worker_name}: Cloudflare incidents"
  description = "Cloudflare platform incidents (Workers, D1 outages)."
  alert_type  = "incident_alert"
  enabled     = true

  mechanisms = {
    email = [{ id = var.alert_email }]
  }
}

# Certificate events for the custom domain. Production only.
resource "cloudflare_notification_policy" "certificate" {
  count = var.alert_email != "" && local.is_production ? 1 : 0

  account_id  = var.account_id
  name        = "${local.worker_name}: Universal SSL events"
  description = "Certificate issuance and renewal events for ${var.custom_hostname}."
  alert_type  = "universal_ssl_event_type"
  enabled     = true

  mechanisms = {
    email = [{ id = var.alert_email }]
  }
}
