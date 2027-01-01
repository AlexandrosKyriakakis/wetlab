# Ivacaftor · Five ways to read the evidence

Why did an airway cell change its behavior while some inflammation persisted in a rat study? Each finding describes a different part of the picture. Read this case as a tour of published results. The numbers 0–4 are this exhibit’s labels. They have no correspondence to clinical trial phases.

These records span multiple research groups and years. A [cell paper](https://pubmed.ncbi.nlm.nih.gov/19846789/) appeared in 2009, the [FDA label](https://www.accessdata.fda.gov/drugsatfda_docs/label/2025/203188s042%2C207925s020lbl.pdf) records initial US approval in 2012, and the [structural study](https://pubmed.ncbi.nlm.nih.gov/31221859/) appeared in 2019. The 2021 model studies came later. A visitor following the five stops is moving between kinds of evidence, sometimes backward in time.

### 0 · What name belongs on the request?

A request for **VX-770** can be matched to **ivacaftor**, the active substance in **Kalydeco**. [PubChem compound 16220172](https://pubchem.ncbi.nlm.nih.gov/compound/16220172) supplies the identifiers. The [European Medicines Agency](https://www.ema.europa.eu/en/medicines/human/EPAR/kalydeco) distinguishes the product from its active ingredient. That distinction matters when comparing a paper about a molecule with a record about a medicine. There is no physical sample, supplier, purchase, or batch record in this exhibit.

### 1 · What is the target? Where does the molecule go?

CFTR is a protein that forms a channel in the cell surface. Chloride ions can move through it. [Liu and colleagues](https://pubmed.ncbi.nlm.nih.gov/31221859/) reported a structure showing ivacaftor bound to CFTR. The [FDA label, sections 12.1 and 12.3](https://www.accessdata.fda.gov/drugsatfda_docs/label/2025/203188s042%2C207925s020lbl.pdf) gives two further kinds of evidence. First, the molecule makes some versions of this channel more likely to open. Second, people’s bodies absorb, distribute, change and eliminate the drug. Researchers call these four questions **ADME**. This retrospective uses the label’s human data. The original early screening record is absent.

### 2 · What changes across a sheet of cells?

[Van Goor and colleagues](https://pubmed.ncbi.nlm.nih.gov/19846789/) saw higher chloride secretion in human airway cells with a specific combination of CFTR variants. A variant is a difference in the genetic instructions for the protein. Here the two labels were G551D and F508del. The signal still fell short of what the team saw in the comparison group without cystic fibrosis. A separate [nasal cell study](https://pubmed.ncbi.nlm.nih.gov/34009038/) recorded an electrical signal across a flat cell layer. The next stop examines the same nasal study from a different angle.

### 3 · Why look at a 3D model too?

An **organoid** is a small, three-dimensional cell structure that captures some features of a tissue. In the [nasal study, Figure 3B and the paragraph above it](https://pmc.ncbi.nlm.nih.gov/articles/PMC8321858/#F0003), researchers compared the electrical response of a cell sheet with swelling in matched organoids. Overall the signals tended to agree. In one person’s case, swelling better reflected the reported difference between ivacaftor alone and a combination. No single example establishes which model will perform best in another person.

An important counterexample appears in a [separate study](https://pubmed.ncbi.nlm.nih.gov/33278322/). Intestinal organoids carrying a different combination, G970R/F508del, showed no response to ivacaftor. Both the tissue and genetic background differed. The comparison cannot isolate a single explanation.

### 4 · What can an outside study tell us?

[Green and colleagues](https://pubmed.ncbi.nlm.nih.gov/33825507/) reported a partial reduction in airway inflammation in a rat model involving G551D. Under some conditions, inflammation persisted. Improving a channel’s function does not guarantee that a whole organ returns to normal. An animal finding also cannot determine an individual person’s outcome.

The authors’ [Study Approvals statement](https://pmc.ncbi.nlm.nih.gov/articles/PMC8285630/#sec2-8) identifies the University of Alabama at Birmingham’s institutional animal care and use committee. That review applied to the published study. The exhibit has no relationship with the researchers. A visitor can acknowledge reading the record. No new work is commissioned, authorized or predicted.

## What should the API return?

A defensible response for this case is **five evidence categories reviewed, findings vary by model, no new result generated**. A single yes or no would obscure the difference between binding, a partial response and absence of a response in another model. The optical demonstration has its own data and cannot establish any biological finding.

## Files and audit

- [stages.json](stages.json) contains five short cards and source identifiers for the local guide.
- [index.json](index.json) contains eight public records with locators, usage notes and links. The journal identifiers, dates and DOIs were cross-checked against Europe PMC metadata. The abstracts were reviewed with the matched-model figure discussion and the named institutional review statement.
- [ivacaftor.json](ivacaftor.json) contains the first four names and identifiers from [PubChem’s compound synonym record](https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/16220172/synonyms/JSON). Other documents are linked, with original summaries stored here.

This exhibit is for reading research. It provides no treatment guidance, real-world operating instructions, or prediction for a new molecule.
