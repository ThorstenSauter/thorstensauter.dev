variable "app_name" {
  type        = string
  description = "The application name used in created resource names."
}

variable "env" {
  type        = string
  description = "The shorthand name of the environment the infrastructure is deployed to."
}

variable "location" {
  type        = string
  description = "The Azure region in which the resources will be provisioned."
}

variable "resource_id" {
  type        = string
  description = "The id appended to resource names in order to make them unique."
}

variable "sku" {
  type        = string
  description = "The SKU Name for the static web app."
  default     = "Free"
  validation {
    condition     = contains(["Free", "Standard"], var.sku)
    error_message = "The SKU has to be one of 'Free' or 'Standard'."
  }
}

variable "tags" {
  type        = map(string)
  description = "The default tags for Azure resources."
}

variable "cloudflare_zone_name" {
  type        = string
  description = "The Cloudflare zone name (domain) used to look up the zone ID."
}

variable "redirect_app_name" {
  type        = string
  description = "The application name used in the resource name of the Static Web App that redirects to the website."
}

variable "redirect_cloudflare_zone_name" {
  type        = string
  description = "The Cloudflare zone name (domain) that redirects to the website."
}
