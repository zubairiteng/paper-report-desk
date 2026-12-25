# Live desk for Edge

Use only with authorized documents and permission from your institution. The GitHub Pages site includes a manual desk. The live desk runs on your PC. Keep Edge, the controller tab, server and tunnel running and the computer awake.

## Pair once

1. Install Node 24 and cloudflared. Download the source to a trusted local directory. Run Start Desk.cmd.
2. In a second terminal from the same directory run `node pair.mjs instructor@example.edu First Last` with the exact account address and names. This creates a local configuration and shortcuts. Re-pair after rotating keys.
3. In Edge extensions, enable Developer mode, load the unpacked extension folder, and open Paper Report Desk from the extensions menu. Optional Gmail access allows the extension to run on mail.google.com across signed-in mailboxes. The code targets the paired account. Disable Gmail from the controller to revoke access.
4. Open local/Local.url on the PC or use local/Remote-link.txt privately on a trusted device. Treat that link as a password. The URL changes each time the tunnel starts. Never enter your key on an expired tunnel address. Use a managed HTTPS domain for durable deployment. Cloudflare terminates HTTPS and handles the traffic.
5. Pick one PDF under 25 MB, click Submit for both reports, then watch the progress. The desk uses the paired name as author and a unique Desk ID as title. Check the Turnitin receipt before retrying an interrupted job.

## Behavior and limits

The controller checks the exact User Info address. It expects the English classic instructor UI, four IISAT sources and the native No Repository option. Missing settings stop upload. No Repository prevents matching against the paper later. Turnitin may keep records. The PC relay keeps one paper in memory, drops the source at completion, and expires results after an hour. Active jobs expire after 90 minutes. Closing the relay loses them. Downloaded or emailed copies persist separately.

Saved browser autofill and a fresh, unambiguous Gmail code may allow automatic login. Complete sign-in manually if necessary. No passwords or codes go to the relay. Report retrieval monitors a matching title for up to 30 minutes. Some viewer versions, oversized files, native downloads or unavailable AI reports require manual import in the controller. Gmail delivery is attempted for both reports together under 23.5 MB with permission. Verify the recipient, attachments and Sent before resending.

Stop the terminal with Ctrl+C. To rotate access, stop the service, move both .txt files out of relay/.private to a secure location, restart and pair again. Reload the extension. Never publish local/, extension/config.js, or relay/.private. Test the server with node --test relay/relay.test.mjs.
