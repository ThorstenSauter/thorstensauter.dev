---
title: MTA-STS for my personal domain
searchTitle: MTA-STS and SMTP DANE with Exchange Online
description: How MTA-STS protects email on its way to my domain, how I host and monitor it, and what changed when I added inbound SMTP DANE with Exchange Online.
published: 2026-12-29
tags: [email-security, azure, terraform, github-actions]
---

My interest in email security started with a score. [internet.nl](https://internet.nl/test-mail/) tests how well a domain's email is set up, and I was curious whether I could get this to 100% and make it into their [hall of fame](https://internet.nl/halloffame/mail/). This came as part of a larger push to improve the email security posture with the well established standards: SPF, DKIM, DMARC, MTA-STS and SMTP DANE.

The first three are about who may send email in your name. MTA-STS and DANE solve a different problem: they protect messages on their way *to* you. This post is about MTA-STS on my own domain, `thorstensauter.dev`, and about what happened when I enabled inbound SMTP DANE.

## The gap: encryption is optional

When one mail server delivers to another, the connection starts unencrypted. The receiving server offers encryption with `STARTTLS`, and the sender uses it if it sees the offer.

An attacker between the two servers can simply remove that offer. The sender then assumes that encryption isn't available and sends the message in plain text. The attacker can also fake the DNS answer and send the message to a different server.

## What MTA-STS does

With [MTA-STS](https://www.rfc-editor.org/rfc/rfc8461), your domain publishes a policy that says: only deliver to these servers, and only over a connection with a valid certificate. It takes two parts.

The first is a DNS record that tells senders there is a policy. The `id` changes whenever the policy does:

```text
_mta-sts.thorstensauter.dev  TXT  "v=STSv1; id=78065da6537d40a1ab1fb742d645b5ed;"
```

The second is a text file, served over HTTPS at `https://mta-sts.thorstensauter.dev/.well-known/mta-sts.txt`:

```text
version: STSv1
mode: enforce
mx: thorstensauter-dev.a-v1.mx.microsoft
max_age: 604800
```

In `testing` mode, senders deliver even if something is wrong. In `enforce` mode, they must not. They remember the policy for `max_age` seconds, which is a week here.

It makes sense to add [TLS-RPT](https://www.rfc-editor.org/rfc/rfc8460) (TLS Reporting) as well: it asks other mail servers to send you a daily summary of how many connections to your domain were secured successfully, and why the others failed. All it takes is one more DNS record, with the address for these reports:

```text
_smtp._tls.thorstensauter.dev  TXT  "v=TLSRPTv1; rua=mailto:tls-report@thorstensauter.dev"
```

MTA-STS has a weak spot: the very first contact. A sender that has never fetched your policy can be kept from finding it. After that, the remembered policy protects you.

## Hosting a text file properly

The policy is only four lines, but the web server behind it matters. It needs a valid certificate at all times, and it must answer without a redirect.

I chose to host the file on Azure Static Web Apps, which renews the certificate automatically and has a free plan that is more than enough for these purposes. The DNS records are served by Cloudflare. As I use the same setup for several domains, I made the process repeatable by turning it into a [Terraform module](https://github.com/ThorstenSauter/mta-sts-cloudflare-azure-static-web-app). As an example, this is the configuration for my domain:

```hcl
module "mta_sts" {
  source                    = "github.com/ThorstenSauter/mta-sts-cloudflare-azure-static-web-app?ref=3.1.2"
  domain                    = "thorstensauter.dev"
  azure_location            = var.location
  azure_resource_group_name = "rg-mta-sts-thorstensauter-dev-prod-001"
  azure_static_web_app_name = "stapp-mta-sts-thorstensauter-dev-prod-01"
  azure_tags                = var.tags
  mta_sts_mode              = "enforce"
  mx_hosts                  = ["thorstensauter-dev.a-v1.mx.microsoft"]
  rua                       = ["mailto:tls-report@thorstensauter.dev"]
}
```

The module defaults to `testing`, so the policy has to be explicitly turned to `enforce` once you are ready. On my own domain, I didn't stay in `testing` for long and I switched on the same day. If this setup was for a domain with more email traffic, I'd take more time and read the TLS reports first, because `enforce` can cost you email.

## Adding SMTP DANE

Setting up MTA-STS was the easy part. SMTP DANE was a bit more complicated, because it changed the mail server's name.

DANE has the same goal but works differently. The receiving domain publishes a fingerprint for its certificate in DNS, and DNSSEC protects that answer from being faked. This also closes the first-contact gap, because senders can trust the DNS answer. It's also the one that internet.nl looks at.

Exchange Online supports DANE for incoming email, but required switching to a new `.microsoft` address for the mail server. The old one ended in `mail.protection.outlook.com`, while the new one ends in `mx.microsoft`. And that is where the two standards meet: **if your MTA-STS policy is in `enforce` mode and doesn't list the new server, senders refuse to deliver to it.**

I made the switch in July 2024, in four steps:

1. Set the MTA-STS policy to `testing`.
2. Add the new MX record and list the new server in the policy.
3. Remove the old MX record.
4. Enable DANE, check that email arrives, and set the policy back to `enforce`.

I did all of this in one day, and nothing went wrong. By then, I had already made the same switch for several other domains. [Microsoft's instructions](https://learn.microsoft.com/en-us/purview/how-smtp-dane-works) are more careful, and I'd follow them for any domain that matters to other people: after step 1, wait until the old policy's `max_age` has passed. Until then, some senders may still remember that you were in `enforce` mode. The instructions also cover the PowerShell commands and the priorities of the two MX records.

Do you still need MTA-STS once you have DANE? I keep both, because not every sender supports DANE. For those that support both, the standard is clear: a valid MTA-STS policy must not override a failed DANE check.

## Checking it every day

A mistake in this setup is easy to miss. You can still send email, and you don't see the messages that never arrive. TLS reports help, but they come after the fact, and only from senders that support them.

My setup also changes often: Renovate keeps its dependencies up to date, so I deploy frequently. I wanted to be sure that no email gets lost because of a bad configuration. So I also created a [GitHub Action](https://github.com/ThorstenSauter/mta-sts-check-action) that looks at the domain the way a sending mail server does:

```yaml
- name: Validate MTA-STS configuration
  uses: ThorstenSauter/mta-sts-check-action@v1.0.2
  with:
    domain: thorstensauter.dev
```

It checks the DNS records, the policy file, the certificate and its expiry date, and whether the policy covers the domain's real mail servers. For my domain it runs every day. It hasn't found a real problem yet, and I can only hope it stays that way.

## If you want to set this up

1. Get SPF, DKIM and DMARC right first.
2. Publish TLS-RPT and an MTA-STS policy in `testing` mode.
3. Read the reports, then switch to `enforce`.
4. If your provider supports it, add DNSSEC and DANE.
5. Check the result automatically, and go back to `testing` before you change your mail servers.

And the score that started all this? I did reach the 100%.

The [module](https://github.com/ThorstenSauter/mta-sts-cloudflare-azure-static-web-app) and the [check](https://github.com/ThorstenSauter/mta-sts-check-action) are both open source. The check works no matter where you host your policy.
