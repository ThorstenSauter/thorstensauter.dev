---
title: Binding sessions to a device with ASP.NET Core and Entra External ID
searchTitle: Device Bound Session Credentials in ASP.NET Core
description: Device Bound Session Credentials make a stolen cookie useless on another device. Three problems I ran into when I added them to a real application.
published: 2026-12-28
tags: [dotnet, aspnetcore, security, entra-id, weltladen]
draft: true
---

In September 2026, Andrew Lock published [an introduction to Device Bound Session Credentials](https://andrewlock.net/understanding-device-bound-session-credentials) and I was curious how to set it up in ASP.NET Core. Two days later, my first version was running on a staging environment, but not without its issues.

While cookie theft is a serious issue, I was more interested in trying to implement this hardening technology in a real application, and I had a good candidate: the member area I built for the [Eine-Welt-Laden](https://eineweltladen-villingen.de), a fair trade shop in Villingen run by volunteers. Members use it to plan their shifts, organise events and manage the content of the public facing parts of the website.

## The problem with cookies

After you sign in, a website recognises you by your session cookie. Whoever is in possession of that cookie can impersonate you. Cookie stealer malware makes use of this by copying cookies from the browser, exfiltrating them and setting them on an attacker's system. Neither your password nor a second factor helps, because the sign-in has already happened.

Device Bound Session Credentials, or DBSC for short, tie the session to your device using asymmetric cryptography:

1. After you sign in, the browser creates a key pair, while the private key stays in secure hardware such as the TPM.
2. The server stores the public key and replaces the long-lived cookie with one that lasts only a few minutes.
3. When that cookie expires, the browser automatically renews it after proving that it still has access to the private key.

A copied cookie still works, but the limited lifetime of a few minutes severely limits the blast radius. And without access to the private key, it can't be renewed.

DBSC has limits, and the [specification](https://www.w3.org/TR/dbsc/) is open about them. It doesn't help while an attacker is active on your device, or if malware was already there when the session was registered. The specification is also still a draft, and so far only Chromium browsers like Google Chrome or Microsoft Edge on a desktop OS implement the creation and automatic renewal of DBSC cookies. Other browsers simply ignore the hints of the protocol and keep using the normal cookie.

## The setup

The identity provider for members signing in is Microsoft Entra External ID. It supports local accounts, but also allows for social logins should the general public be required to create an account in the future.

The backend for frontend pattern (BFF) is used for the sign in flow. The frontend is a static site, and the API is a separate ASP.NET Core application on another subdomain. The API handles the entire sign-in and then sets an `HttpOnly` cookie, so no ID or access tokens ever reach the browser and thus are not accessible via JavaScript.

It turned out to be a good starting point for DBSC, because there is exactly one cookie to protect. In the simplest case, it takes one more call:

```csharp
builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie()
    .AddDeviceBoundSession(CookieAuthenticationDefaults.AuthenticationScheme, options =>
    {
        options.ShortLivedCookieExpiration = TimeSpan.FromMinutes(10);
    });
```

This was not the simplest case.

## Problem 1: registration after a cross-site sign-in

By default, the server invites the browser to register a key in the same response that sets the session cookie. In an application with its own login form, that works.

With an external identity provider, that response is the callback from Entra ID, so the request comes from a different site. The browser treats the registration request that follows as cross-site too. My session cookie uses `SameSite=Lax`, so the browser doesn't send it along, and the registration fails with a 401 HTTP status code.

I found this through manual testing, before the first version went to staging. The solution is to send the invitation later, on the first request the frontend makes to the API after signing in. That request loads the member's profile, and it comes from the same site:

```csharp
if (!HttpMethods.IsGet(context.Request.Method) || context.Request.Path != "/api/v1/me")
{
    return false;
}

var fetchSite = context.Request.Headers["Sec-Fetch-Site"].ToString();
return fetchSite is "same-origin" or "same-site";
```

There's another reason to use exactly one endpoint. If several requests start at the same time, each of them could trigger a registration, and they would overwrite each other's cookies.

## Problem 2: signed out after only ten minutes

On staging, registration worked and everything looked fine. Ten minutes later, every request went out without a cookie, and I was sent back to the sign-in page.

The log showed that the browser had never even tried to refresh the session. The reason is in the specification: a request only triggers a refresh if it comes from the session's own origin or from a host the server has explicitly allowed. My frontend and API have different origins, and my list of allowed hosts was empty.

The fix is one setting:

```csharp
options.AllowedRefreshInitiators.Add("www.example.com");
```

This mistake is easy to miss, because it is only noticeable once the first short-lived cookie expires. That's why the API now refuses to start if DBSC is switched on and the list of allowed hosts is empty.

If you test DBSC, set the lifetime to a minute and wait, or be patient for longer than I was.

## Problem 3: the old session that wouldn't go away

The strangest one showed up two days later. Back then, administrators had to confirm a second factor for accessing certain protected pages. They entered the correct code, came back, and were asked for it again. And again, on every reload.

A look at the browser's cookies gave it away. After registration, there should only be the short-lived cookie. Here, there were two: the short-lived one and a new long-lived one.

Going back to Entra had created a new session that included the second factor. But the short-lived cookie always takes priority, and that one still belonged to the old session. Because the browser could prove that it had the key, it kept renewing the old session, exactly as designed.

So before a new session is created, the old binding has to go:

```csharp
await context.SignOutAsync("Cookies.Dbsc.Session");
await context.SignOutAsync("Cookies.Dbsc.Refresh");
```

On its next profile request, the browser registers again, this time for the new session. This matters whenever users can go through your identity provider a second time while they are still signed in.

This is no longer required, since shortly after all members were required to use MFA for signing in, but was a curious edge case nonetheless.

## Then the package disappeared

All of this was built using Microsoft's experimental package, which was published alongside .NET 11 RC1. Before releasing .NET 11 RC2 though, [Microsoft removed it](https://github.com/dotnet/aspnetcore/pull/69462) to rework it.

I on the other hand didn't want to give up a feature that worked and didn't want to rely on an abandoned dependency for a whole year. So I published [a community fork](https://github.com/ThorstenSauter/AspNetCore.DeviceBoundSessions) of the source code, while fixing only minor issues and keeping dependencies up to date. The API is the same, so switching to an official package later mostly means changing the package name and namespace. Once Microsoft ships a reworked version, I'd recommend using that instead.

## Was it worth it?

DBSC has been running in production since September, and no member has noticed. For a security feature, I'd say that's a good result.

If you want to try it, I'd suggest three things:

- **Add a switch** to turn it off without a new release. The specification is a draft, and support in browsers can change.
- **Test for longer than the cookie lives.** Two of my three problems only appeared after the first successful sign-in.
- **Visualize your sign-in flow first.** All three problems came from requests that crossed a boundary between sites or sessions, not from the cryptography.

For the protocol itself, you can read [Andrew Lock's introduction](https://andrewlock.net/understanding-device-bound-session-credentials) and his follow-up about [the support in ASP.NET Core](https://andrewlock.net/exploring-the-dotnet-11-preview-8-experimental-support-for-device-bound-session-credentials-in-aspnetcore).
