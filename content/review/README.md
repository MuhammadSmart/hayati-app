# Review
Items waiting for a human reader. The reader checks every claim against the named source, then sets
"publicationStatus": "approved" (and, if they checked everything, "verificationStatus": "editorial-checked" with
"review": {"by", "date", "evidence"}). Then: node tools/content/publish.mjs content/review/<file>.json <package>.
Rejected items move to ../archive/ with "publicationStatus": "rejected".
