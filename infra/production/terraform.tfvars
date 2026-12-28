app_name                      = "thorstensauter-website"
location                      = "westeurope"
env                           = "prod"
resource_id                   = "001"
cloudflare_zone_name          = "thorstensauter.dev"
redirect_app_name             = "thorstensauter-redirect"
redirect_cloudflare_zone_name = "thorstensauter.com"
tags = {
  environment = "Production"
  managed-by  = "Terraform"
  project     = "Personal Website"
}
