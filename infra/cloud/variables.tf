variable "account_id" {
  type        = string
  description = "Cloudflare account id (not a secret)."
}

variable "zone_id" {
  type        = string
  description = "Zone id of musclog.app. The zone and every existing record stay unmanaged."
}

variable "environment" {
  type        = string
  description = "staging or production. One encrypted local state per environment (tofu workspace)."

  validation {
    condition     = contains(["staging", "production"], var.environment)
    error_message = "environment must be \"staging\" or \"production\"."
  }
}

variable "custom_hostname" {
  type        = string
  default     = "cloud.musclog.app"
  description = "Production hostname of the Worker. NEVER api.musclog.app (the live Barcode API) or ai.musclog.app (the Iron Worker)."

  validation {
    condition     = !contains(["api.musclog.app", "ai.musclog.app"], var.custom_hostname)
    error_message = "api.musclog.app and ai.musclog.app are live services and must never point at the Cloud Worker."
  }
}

variable "alert_email" {
  type        = string
  default     = ""
  description = "Email for Cloudflare notification policies. Empty disables them."
}
