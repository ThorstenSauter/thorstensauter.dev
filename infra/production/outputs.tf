output "deployment_token" {
  description = "The deployment token used to deploy code from CI pipelines."
  value       = module.static_web_app.deployment_token
  sensitive   = true
}

output "redirect_deployment_token" {
  description = "The deployment token used to deploy the redirect from CI pipelines."
  value       = module.redirect_static_web_app.deployment_token
  sensitive   = true
}
