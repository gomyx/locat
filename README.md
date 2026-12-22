# locat

HTTP security header checker: locat requests a URL and grades the response headers that protect browsers from common attacks.

## Scope

It reads headers and cookies from one request and follows redirects. It does not crawl, inject or probe, so running it against a site you do not own is no more intrusive than visiting it.

## Usage

```sh
locat https://example.org
locat --policy strict --json https://staging.internal/login
```

## Checks

| Header | What is flagged |
|---|---|
| Strict-Transport-Security | absent, short max-age, missing subdomains |
| Content-Security-Policy | `unsafe-inline`, wildcard sources, no `object-src` |
| X-Content-Type-Options | anything other than `nosniff` |
| Referrer-Policy | values that leak full URLs |
| Set-Cookie | missing Secure, HttpOnly or SameSite |

## Why each finding has a sentence

A letter grade alone tempts people to paste headers until the score improves. Every finding therefore states the attack it enables in one sentence, so that `max-age=300` reads as a downgrade window reopening every five minutes. You can then decide whether the risk applies to your page at all.

## Redirect handling

Headers on the intermediate responses matter. If the plain HTTP address redirects to a different host before upgrading to HTTPS, the original name never receives a transport security policy, and locat points at the specific hop.

## Policies

`baseline` suits public content sites. `strict` expects a nonce or hash based content policy, preload eligible transport security and isolation headers for cross origin documents. A custom file can raise or lower any rule, which is useful when an embedded widget forces an exception you have already reviewed and accepted.

## Output and exit codes

The terminal report lists failures first and passing checks last. JSON output carries the raw header values for diffing between environments. Exit status is 0 when nothing failed, 1 when a rule did and 2 when the request itself did not complete, including certificate errors, which are reported in full and never bypassed.

## Behind a proxy

`HTTPS_PROXY` is respected, and headers added by a corporate middlebox are indistinguishable from real ones, so audit from outside when you can.

## Comparing environments

Pass two addresses with `--diff` and only the headers that differ are shown. This is the quickest way to notice that a content delivery network strips a policy which the application server sends correctly, a fault that no amount of reading the application code will reveal.

## Trying a policy safely

A content security policy added all at once tends to break something. `--suggest` prints a report-only starting policy built from the script, style and image origins found in the returned page. Treat it as a draft, because resources loaded later by script cannot be seen from a single response.

## Cookies

Session cookies are recognised by common names and by the absence of an expiry. Analytics cookies that scripts must read are reported at a lower level, since marking them HttpOnly would break their purpose.

## Rate of use

One request per address is polite enough for scheduled monitoring, such as a nightly run that alerts when a header disappears after a configuration change.
