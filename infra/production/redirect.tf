# Sends thorstensauter.com and www to thorstensauter.dev. The content is in redirect/ and is uploaded by
# deploy-production.yml after the apply.
module "redirect_static_web_app" {
  source               = "github.com/ThorstenSauter/cloudflare-azure-static-web-app?ref=1.2.0"
  name                 = "stapp-${var.redirect_app_name}-${var.env}-${var.resource_id}"
  resource_group_name  = azurerm_resource_group.main.name
  location             = azurerm_resource_group.main.location
  tags                 = var.tags
  cloudflare_zone_name = var.redirect_cloudflare_zone_name
  subdomains           = ["www"]
}
