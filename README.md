# Paper Report Desk

A local, manual-assist organizer for authorized instructors. The instructor stays in control of sign-in, verification codes, every Turnitin action and email delivery.

## Use

Open index.html directly in a modern browser or use the static GitHub Pages site. No build, app server, tracking, remote dependencies or account setup is required.

1. Select or drop one Word (.doc or .docx) or PDF paper per case. Confirm your plan and click Open Turnitin to sign in separately. The file stays on your device. Manage papers lets you add or switch papers.
2. Follow the [official Quick Submit instructions](https://guides.turnitin.com/hc/en-us/articles/22046016193165-Quick-submit). Select every available database and explicitly select No Repository. Stop if unavailable. Upload directly on Turnitin and confirm manually, then record that action here.
3. The timer is advisory. Check your inbox on Turnitin manually. Download the Similarity and AI writing reports there and select each in the correct slot. If unavailable, mark AI unavailable. Choosing another file replaces that slot.
4. Export the ZIP. The original is excluded unless checked. Under Original paper & email, Compose opens your mail client. Manually attach the archive and verify the recipient and permission to share.

## Security and academic-integrity boundaries

This project deliberately provides **no browser controller, extension, relay, tunnel, OTP reader, background submission or automatic email sender**.

- The account owner signs in and enters any verification code directly on the provider's site. Never share passwords, verification codes or session cookies with this project or another person.
- The tool never submits to Turnitin. Automated or bot-like submissions, submitting for unauthorized third parties and credential sharing are prohibited by the [HEC Turnitin SOPs](https://www.hec.gov.pk/english/services/faculty/Plagiarism/Documents/Turnitin-SoPs.pdf). Only process documents you are expressly authorized to check.
- There is no anonymous public upload service. A public static link only opens this local organizer; it does not receive or transmit papers.
- No Repository controls indexing for that submission; it does not guarantee zero retention by the provider or the institution. Follow institutional retention, consent and privacy rules.
- No scores are inferred. Report PDFs come from the instructor's own manual download. Check the recipient, attachment and sharing permission before sending anything.

The live browser controller and Gmail automation that appeared in earlier history are retired because they do not meet these boundaries. They must not be restored or deployed.

## Privacy and limits

Only generic source belongs in the public repository. Never commit papers, reports, keys or credentials. The host receives ordinary page requests. The desk keeps File references in tab memory only and never uploads files. Reload or clear cases to discard them. Downloaded files remain on your device. Use a trusted device. External links open independent services.

Local staging accepts up to 200 MB (200,000,000 bytes) per file. Reports remain PDF only. The desk checks file markers, including the legacy DOC container signature and a DOCX ZIP document entry near the end. This cannot validate contents and unusual packages may fail. Large files use bounded reads and streamed ZIP checksums.

At 100,000,000 bytes the desk warns and blocks starting the manual flow. Reduce the source below 100 MB first. DOC is a Similarity format only. Save as DOCX or PDF for AI eligibility. Other conditions apply. See [submission requirements](https://guides.turnitin.com/hc/en-us/articles/22047038689037-File-requirements-for-submitting-your-assignment-to-Turnitin) and [AI requirements](https://guides.turnitin.com/hc/en-us/articles/28234943089933-File-requirements-for-an-AI-Writing-Report). ZIP export needs free memory. Extension and PDF header/trailer checks cannot detect all corruption, malicious files, mismatched papers, report authenticity or service eligibility. Only use trusted PDFs.

## Testing

Install Python, Playwright for Python, ReportLab and Edge, then run `python test_desk.py` from this directory. An optional first argument accepts a deployed URL. Synthetic blank sample documents with text are created in memory. Tests check gates, invalid and duplicate files, case switching, mobile width, network requests and archive bytes. Sign-in and Turnitin navigation are stubbed; no provider account is contacted.

## Future integration

Any future integration must have written institutional approval and a licensed [Turnitin Core API](https://developers.turnitin.com/turnitin-core-api/best-practice/exposing-tca-settings) configuration. Keep keys server-side, require authenticated authorized users, review consent and retention, and verify approved non-indexing and search-source settings with the institution. [AI writing access](https://helpcenter.turnitin.com/hc/en-us/articles/49302416618637-How-do-I-display-and-access-the-AI-Writing-score-in-a-custom-API-integration) still requires the authorized instructor to view/download the AI report; it is not directly retrievable through TCA.
