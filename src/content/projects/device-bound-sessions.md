---
title: AspNetCore.DeviceBoundSessions
summary: Device Bound Session Credentials for ASP.NET Core, so a stolen session cookie stops working within minutes.
order: 1
stack: [C#, ASP.NET Core]
links:
  - label: Source on GitHub
    url: https://github.com/ThorstenSauter/AspNetCore.DeviceBoundSessions
---

Device Bound Session Credentials (DBSC) tie a login session to the device it started on. The browser keeps a key pair in the device's TPM and proves it still has the key whenever the short-lived session cookie is renewed.

Microsoft shipped an experimental package for this with .NET 11 RC1 and removed it before RC2. This community fork keeps it available until official support returns.
