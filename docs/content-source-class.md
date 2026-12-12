# The trusted source class

Quick facts (tag `quick-fact`) skip the human reader. This is what stands in its place: a source gate that classifies the
publisher of every source and refuses anything outside the class below. The machine-readable list is
`content/source-class.json`; the gate is `tools/content/source-gate.mjs`; `content:validate` runs it, so CI fails on a
shipped quick fact whose source fails.

## The rule

A quick fact ships only when its source link names a publisher in the trusted list. Wikipedia in any language is never a
source. A fact whose only support is outside the class does not ship, even when the fact is true: it waits in
`content/review` for a better source, not for a reader.

A publisher is added to the list by the owner's decision, recorded in `content/source-class.json` with the class it
belongs to and one line saying why. It must be one of:

- a government department or regulator (consumerfinance.gov, ftc.gov, moneysmart.gov.au);
- a national agency (ncsc.gov.uk, nhs.uk, cdc.gov, cisa.gov) or an international body (who.int);
- a central bank (stlouisfed.org);
- a university (harvard.edu, osu.edu, uchicago.edu, chicagobooth.edu);
- a standards body or professional scientific society (psychologicalscience.org);
- an established institutional publisher (gottman.com);
- an established reference work for language (merriam-webster.com).

Never added, whatever they say: news desks, content farms, aggregators, blogs, social posts, self-published sites, and
Wikipedia in any language. A source string that carries a rejected host anywhere fails, even if a trusted host is also in
it, so a Wikipedia link cannot ride along beside a Merriam-Webster one.

## The list as it stands

| domain | class | publisher |
| --- | --- | --- |
| consumerfinance.gov | government-regulator | Consumer Financial Protection Bureau (US) |
| ftc.gov | government-regulator | Federal Trade Commission (US), including consumer.ftc.gov |
| moneysmart.gov.au | government-regulator | Moneysmart, Australian Securities and Investments Commission |
| cisa.gov | national-agency | Cybersecurity and Infrastructure Security Agency (US) |
| cdc.gov | national-agency | Centers for Disease Control and Prevention (US) |
| ncsc.gov.uk | national-agency | National Cyber Security Centre (UK) |
| nhs.uk | national-agency | National Health Service (UK) |
| who.int | international-body | World Health Organization |
| stlouisfed.org | central-bank | Federal Reserve Bank of St. Louis |
| harvard.edu | university | Harvard University |
| osu.edu | university | The Ohio State University |
| uchicago.edu | university | University of Chicago, including Chicago Booth |
| chicagobooth.edu | university | University of Chicago Booth School of Business |
| psychologicalscience.org | scientific-society | Association for Psychological Science |
| gottman.com | institutional-publisher | The Gottman Institute |
| merriam-webster.com | language-reference | Merriam-Webster |

Explicitly rejected: `wikipedia.org` (every language), and `englishclub.com` (a commercial English-learning site, not a
reference work or an institution; the thirteen facts that cite it wait for a Merriam-Webster or university source).

## What the gate does with each verdict

- A shipped item (in `content/packages`, or `publicationStatus` published or approved) that fails is an error:
  `content:validate` fails and prints the item id and the source string.
- A review item that fails is held back, which is the point. It is printed with its id and source and does not fail the
  build, because the queue is where a fact waits for a better source.

Every rejection is printed with the item id and its source string, never only counted.
