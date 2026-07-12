# Security policy

## Reporting a vulnerability

Please use the repository's **Security → Report a vulnerability** form to open a private GitHub
Security Advisory. Do not include generated passwords, usernames, email addresses, forbidden
fragments, clipboard contents, or other secrets in a report. A minimal rule configuration with
placeholder values and clear reproduction steps is preferred.

Please avoid filing a public issue until the report has been reviewed. You can expect an initial
acknowledgement within seven days; remediation and disclosure timing depend on impact and the
complexity of a safe fix.

## In scope

- predictable output caused by incorrect use of Web Crypto;
- a generated result that bypasses the independent validator;
- password or forbidden-fragment data reaching persistent storage, the URL, logs, or the network;
- script injection or an unexpected external resource request in the deployed application;
- a rule-analysis error that silently produces a non-compliant result.

## Usually not a vulnerability

- a target website rejecting a character or rule it did not document;
- access by a malicious browser extension, compromised device, screen recorder, or system
  clipboard manager;
- password reuse or disclosure after a user copies the result;
- general advice about password length without a concrete implementation flaw.

## Data and threat boundary

Generation, analysis, and validation run in the current browser tab. Passwords and temporary
forbidden fragments are never intentionally written to localStorage, sessionStorage, IndexedDB,
cookies, URLs, analytics, telemetry, or application logs. Only appearance preference and user
saved rule presets may be stored locally; saved presets strip forbidden fragments.

The application does not claim to protect page content from software that already controls the
browser or operating system. It never reads the clipboard and cannot promise to clear clipboard
history after a user copies a password.

When `crypto.getRandomValues()` is unavailable, generation stops. There is no weaker random
fallback.
