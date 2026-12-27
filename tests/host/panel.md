# Session panel checks

Run `npm run build` after changing `client/messages.json` or `rules/core.json`.
The generated block in `client/index.js` is part of the web entry point.
`npm test` checks that the committed block matches the approved catalog.
`npm run release` regenerates it before packing.

## Browser

Install Chromium with `npx playwright-core install chromium`, then run
`npm run test:ui`. This uses real React and Chromium at 320 CSS pixels
with simulated slot, session, form and RPC services. It also checks the five
rule rows at 800 CSS pixels for a shared description column and vertically
centered labels. The narrow layout stacks the description under the rule.
Job and reply fields and the fixed and trial values are asserted by column. It does not connect
to an account. The test switches sessions while a reply is pending.
It also exercises rejected and unsuccessful RPCs, wrong session IDs, malformed reports, late-update examples, cost comparisons, a
five-second deadline, retry, late replies, and empty responses in six languages.

## Host

With both local archives in dist, run from the repository root:

```powershell
npm run release
pwsh -NoProfile -File tests/host/smoke.ps1 -WithPanel -Previous dist/dsh-blindspot-1.20.0.tgz -ReportDir dist/host
```

The isolated install probe loads the bundled DSH Connection service and
calls the owner route through its shared handler with two live sessions.
Check `checks.install.panel` in the report. Without `-WithPanel`, headless
profiles may report `no-connection`. This is not a panel pass.

The 0.3.0-rc.4 package contracts and 0.4.0-alpha.1 desktop bundle expose
`conversation.session.panel.section`, session bindings with an event source
and owner-only exact Fetch routes. Contract inspection does not establish
end-to-end desktop rendering. The desktop acceptance check is to open the
Session panel after a Unicode truncation request, compare the evidence with
`/blindspot results`, then switch to a session without a finding. No previous
evidence should be visible.

## Release check on the DSH web profile

Use a clean temporary DSH_HOME and DSH_AGENTS_HOME, bind only to loopback,
and install the local archive with `dsh plugin --profile web add` using
`--offline --ignore-scripts`. Check `dsh plugin --profile web peers check`.
The web profile must load the settings without a Cordis undeclared-service
warning. Toggle Extended diagnostics, restart, verify the saved state and
restore it. The panel must obtain sessions only through its optional
Cordis injection. The settings section must also load without that service.

For the offline panel fixture, attach a test agent to the isolated workspace,
emit a Unicode truncation request and a matching assistant message containing
a fenced `new Intl.Segmenter()`. Do not run a slash command. Open the session
panel. Expect the diagnostic at block 1, line 1, column 1, then switch to a new
session and verify the old finding disappears. This tests the web client,
not the desktop shell or the provider's generation quality.
