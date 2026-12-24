# Product principles

What this library is for and how to choose when two good things conflict. [DESIGN.md](../DESIGN.md) explains the method, [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) the interface, [SCHEMA.md](../SCHEMA.md) the format and [architecture.md](architecture.md) how content gets in. This page does not repeat them.

## Who it is for

- **Financial crime risk teams**, who take it as an input to their own risk assessment, control design and monitoring scenarios.
- **Consumer bank product owners and assessors**, who use the Product mapper to see which typologies are relevant to a product and its channels.
- **Reviewers and contributors**, who check an entry against its source, correct it, or find out whether it already exists.

They arrive with a typology, a red flag or a control in mind and need to get from it to the other two quickly, then judge how far to trust what they read.

## What makes it good

1. **Honest about its own status.** The library is an unreviewed AI draft. Every page says so, every export says so, and nothing in the interface makes it look more certain than it is. Only a human reviewer can change an entry's status.
2. **Every new indicator can be traced.** It names a real publication, with its date, link and a short verbatim quote. A reader should be able to open the source and find the words.
3. **An input, never a verdict.** No scores, ratings, rankings of risk, or claims about any institution. Signal strength and fit are indicative, and the wording says so wherever they appear.
4. **One idea, one entry.** Link an existing indicator or control before adding another. A smaller catalogue without duplicates beats a larger one.
5. **Readable in both directions.** Typology to indicator to control, and back again, in a click or two.
6. **Private by default.** Mapper answers stay in the reader's browser and page address. Nothing is collected.
7. **Works where people are.** Phone, desktop, keyboard and screen reader get the same content. Links people have saved keep working, including addresses from older versions of the site.

## Scope

**Markets.** Australia, the United Kingdom, the United States, the European Union, Hong Kong, Singapore and New Zealand, with international bodies such as FATF, INTERPOL and UNODC. The enabled entries in [`sources/registry.yaml`](../sources/registry.yaml) are the working list, and a change of scope is made there.

**A source from outside those markets** can support an entry as a second source. It cannot be the only evidence for one.

**Sources.** Public and authoritative: regulators, financial intelligence units, law enforcement, sanctions authorities, standard setters and governments. Nothing internal to any employer or institution, and no customer or case data.

**Consumer bank view.** Seven products and four channels, defined in [`vocab.yaml`](../vocab.yaml).

## Evidence rules

- **Say only what the source says.** Do not add a rationale, threshold or example the publication does not give, or join two separate red flags into one.
- **Quote exactly**, from the official version in English where there is one.
- **Keep the kind of evidence straight.** A single court case or penalty is a case study, not a published red flag. A regulator's concern about conduct is not proof of money laundering or fraud.
- **Check it applies to a bank.** The pattern should be something a financial institution could observe. An operator's own control failure is a different thing, and is labelled as one.
- **If the source cannot be found again, take the entry out** and record why in [CHANGELOG.md](../CHANGELOG.md), so it can come back when the source does.
- **If a source could not be opened, say so** in its citation tag. Do not quote it.

## When principles conflict

- Evidence beats coverage. A gap is better than an entry nobody can support.
- Accuracy beats neat wording. Keep a regulator's qualifier even when it reads awkwardly.
- Clarity for a first-time reader beats density for an expert.
- A working saved link beats a tidier address.
