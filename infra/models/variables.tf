variable "account_id" {
  type        = string
  description = "Cloudflare account id (not a secret)."
}

variable "zone_id" {
  type        = string
  description = "Zone id of musclog.app. The zone and every existing record stay unmanaged."
}

variable "bucket_name" {
  type        = string
  default     = "musclog-models"
  description = "R2 bucket holding the on-device model files. Must equal R2_BUCKET of scripts/mirror-models-r2.sh."
}

variable "hostname" {
  type        = string
  default     = "models.musclog.app"
  description = "Public hostname of the bucket. Must equal LOCAL_MODEL_MIRROR_ORIGIN in constants/localModels.ts."

  validation {
    condition     = !contains(["api.musclog.app", "ai.musclog.app", "musclog.app"], var.hostname)
    error_message = "That hostname is already in use (Barcode API, Premium Worker or the website)."
  }
}
