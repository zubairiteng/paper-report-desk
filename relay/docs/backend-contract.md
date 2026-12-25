# Paper Report Desk relay

Run `node relay/server.mjs` with Node 24. No dependencies, environment variables or database migrations are required. The process binds to 127.0.0.1 port 45172. The first run creates two random private files under `relay/.private/`. Keep both off GitHub, outside synchronized folders and accessible only to the owner. To revoke access, stop the process and move both key files into secure offline storage before restarting and pairing again. Stop the tunnel and process to take the service offline. A restart discards all jobs.

Only expose through an HTTPS tunnel you trust. The operator can see traffic, including bearer tokens and PDFs. Do not use a shared host or place untrusted scripts on its origin. The desktop agent connects directly to the loopback address. The browser interface accepts the owner key via the URL fragment or unlock form, clears the fragment, and keeps the key in session storage until you lock or close the tab. Anyone with that key can read both reports and submit a paper through the paired agent. Keep the private link out of source, logs, and shared messages. On a public device, lock the desk and remove downloaded reports.

All API requests require `Authorization: Bearer <key>`. A single owner and agent share one job slot. Successful operations return JSON except the PDF routes. Progress and finish messages must contain only status text suitable for the owner. Never include tokens, mail contents, or page dumps.

| Owner route | Contract |
| --- | --- |
| GET /status | Returns online and job. Job is null or contains id, name, expires (epoch ms), message, claimed, done, similarity and ai. |
| POST /upload | Raw PDF, up to 25 MB. Set X-Filename to encodeURIComponent(filename). Returns 201 and id. Requires an agent heartbeat within 90 seconds. |
| GET /similarity/:id or /ai/:id | Download one available report as PDF. |
| DELETE /job/:id | Discard queued or completed job. An active submission cannot be recalled. |

| Agent route | Contract |
| --- | --- |
| GET /claim | Loopback only. Updates heartbeat and returns a job with id and name once, otherwise an empty object. |
| GET /paper/:id | Raw PDF after claim until finish or expiry. |
| POST /progress/:id | Raw UTF-8 text up to 2048 bytes. |
| POST /similarity/:id or /ai/:id | Raw report PDF up to 60 MB each. Identical retries succeed in the same slot. Conflicting writes fail. |
| POST /finish/:id | Raw UTF-8 status up to 2048 bytes, terminal even on failure. Releases paper immediately. |

The server checks PDF markers only. Use trusted files. The relay rejects more than 25 uploads per rolling day per process. Provider limits may differ. Requests have a 120 second receive timeout. Errors give JSON with an error field and HTTP 400, 401, 404, 409, 413, 422, 429, 500 or 503. After a timeout, check status and Quick Submit before retrying. Claims are never automatically requeued. If the agent closes, a job can remain claimed until its 90-minute expiry. Finished jobs expire after another hour or when cleared. RAM references are released, without a secure erase guarantee. This does not affect provider retention or download folders.

Run `node --test relay/relay.test.mjs` for the loopback synthetic contract test. It does not exercise a real browser session, email, tunnel or Turnitin.
