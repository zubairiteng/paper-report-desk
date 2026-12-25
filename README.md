# Paper Report Desk

For the live Edge controller, private upload portal and Gmail option see [Live setup](LIVE.md). The following instructions cover the separate manual mode.

## Manual mode

Open index.html directly in a modern browser or serve it as a static site. No build, app server, tracking, remote dependencies or account setup. An independent manual organizer for authorized instructors.

1. Select or drop one Word (.doc or .docx) or PDF paper per case. Confirm your plan and click Open Turnitin to sign in separately. The PDF stays here. Manage papers lets you add or switch papers.
2. Follow the [official Quick Submit instructions](https://guides.turnitin.com/hc/en-us/articles/22046016193165-Quick-submit). Select every available database and explicitly select No Repository. Stop if unavailable. Upload directly on Turnitin and confirm manually, then record that action here.
3. The timer is advisory. Check your inbox on Turnitin manually. Download the Similarity and AI writing reports there and select each in the correct slot. If unavailable, mark AI unavailable. Choosing another file replaces that slot.
4. Export the ZIP. The original is excluded unless checked. Under Original paper & email, Compose opens your mail client. Manually attach the archive and verify the recipient and permission to share.

## Privacy and limits

Only generic source belongs in the public repository. Never commit papers, reports or credentials. The host receives ordinary page requests. The desk keeps File references in tab memory only and never uploads PDFs. Reload or clear cases to discard them. Downloaded files remain on your device. Use a trusted device. External links open independent services. No Repository concerns indexing and does not guarantee zero retention.

Local staging accepts up to 200 MB (200,000,000 bytes) per file. Reports remain PDF only. The desk checks file markers, including the legacy DOC container signature and a DOCX ZIP document entry near the end. This cannot validate contents and unusual packages may fail. Large files use bounded reads and streamed ZIP checksums.

At 100,000,000 bytes the desk warns and blocks starting the manual flow. Reduce the source below 100 MB first. DOC is a Similarity format only. Save as DOCX or PDF for AI eligibility. Other conditions apply. See [submission requirements](https://guides.turnitin.com/hc/en-us/articles/22047038689037-File-requirements-for-submitting-your-assignment-to-Turnitin) and [AI requirements](https://guides.turnitin.com/hc/en-us/articles/28234943089933-File-requirements-for-an-AI-Writing-Report). ZIP export needs free memory. Extension and PDF header/trailer checks cannot detect all corruption, malicious files, mismatched papers, report authenticity or service eligibility. Only use trusted PDFs. No scores are inferred. No automatic email, scraping, polling or Turnitin connection.

## Testing

Install Python, Playwright for Python, ReportLab and Edge, then run python test_desk.py from this directory. An optional first argument accepts a deployed URL. Synthetic blank sample documents with text are created in memory. Tests check gates, invalid and duplicate files, case switching, mobile width, network requests and archive bytes.

## Future integration

Only with institutional approval, a licensed [TCA configuration](https://developers.turnitin.com/turnitin-core-api/best-practice/exposing-tca-settings) and authenticated private backend. Keep keys server-side. Confirm approved non-indexing maps to No Repository, verify all enabled search repositories and fail closed if unavailable. Review consent, access controls, retention and deletion before handling documents. Use supported status events and authorized report endpoints only. [AI writing access](https://helpcenter.turnitin.com/hc/en-us/articles/49302416618637-How-do-I-display-and-access-the-AI-Writing-score-in-a-custom-API-integration) remains instructor viewer/manual download with no direct TCA AI score retrieval.
Edge staging tests use synthetic PDF marker fixtures at 99,999,999, 100,000,000, 200,000,000 and 200,000,001 bytes, plus DOC and DOCX container fixtures. They verify the local cap, provider warning, report restrictions and original bytes in ZIP. Sign-in is stubbed. These tests do not establish Turnitin eligibility.

