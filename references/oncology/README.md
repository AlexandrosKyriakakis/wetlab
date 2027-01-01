# KEYNOTE-177 · What changed with longer follow-up?

**One trial, three reports, two survival outcomes.** The first report showed a difference in time alive without the cancer worsening. The planned comparison of overall survival remained inconclusive. Longer follow-up allowed a new estimate of survival in the same groups. None of these findings establishes a cure.

The five chapters are a guide to published group statistics. Their numbers mark stops in the reading. All source IDs below refer to [the local source index](index.json).

## 0 · Who is represented?

KEYNOTE-177 (NCT02563002) randomly assigned **307 people** with previously untreated metastatic colorectal cancer of a particular kind, MSI-H or dMMR. Metastatic means the cancer has spread. MSI-H describes many changes in repeated stretches of DNA. Deficient mismatch repair, or dMMR, describes a problem correcting copying errors. The findings apply to this study population. [oncology-02 · first sentence of Findings for the two group sizes](https://pubmed.ncbi.nlm.nih.gov/35427471/) · [oncology-08 · original trial report](https://pubmed.ncbi.nlm.nih.gov/33264544/) · [oncology-13 · MSI-H](https://www.cancer.gov/publications/dictionaries/cancer-terms/def/msi-h-cancer) · [oncology-14 · dMMR](https://www.cancer.gov/publications/dictionaries/cancer-terms/def/dmmr) · [oncology-15 · metastasis](https://www.cancer.gov/publications/dictionaries/cancer-terms/def/metastasis)

## 1–3 · What did each report establish?

Each column follows the original assignment, even when people later changed treatment. Both clocks start at random assignment. **Progression-free survival (PFS)** ends at the first documented worsening of cancer or death, whichever comes first. **Overall survival (OS)** ends at death from any cause. The **median** is when the estimated share alive without progression (PFS) or alive (OS) falls to 50%. [oncology-04 · PFS](https://www.cancer.gov/publications/dictionaries/cancer-terms/def/progression-free-survival) · [oncology-05 · OS](https://www.cancer.gov/publications/dictionaries/cancer-terms/def/overall-survival) · [oncology-09 · median](https://www.cancer.gov/publications/dictionaries/cancer-terms/def/median-overall-survival)

| Report | Measure | Pembrolizumab (153) | Chemotherapy (154) |
|---|---|---:|---:|
| [1 · FDA, 29 June 2020 · oncology-01](https://www.fda.gov/drugs/drug-approvals-and-databases/fda-approves-pembrolizumab-first-line-treatment-msi-hdmmr-colorectal-cancer) | Median PFS, months (95% confidence interval) | 16.5 (5.4–32.4) | 8.2 (6.1–10.2) |
| [2 · Planned final OS analysis, May 2022 · oncology-02](https://pubmed.ncbi.nlm.nih.gov/35427471/) | Median OS, months | Not reached | 36.7 |
| [3 · Extended follow-up, March 2025 · oncology-03](https://pubmed.ncbi.nlm.nih.gov/39631622/) | Median OS, months | 77.5 | 36.7 |
| Same extended follow-up | Estimated alive at five years | 54.8% | 44.2% |

**1 · Planned PFS result.** The [19 February 2020 data](https://ascopubs.org/doi/10.1200/JCO.2020.38.18_suppl.LBA4) met the trial’s statistical criterion for PFS. The FDA reported a two-sided p value of 0.0004. The difference between the two medians was **8.3 months**. It cannot tell us how much time a particular person gained. Overall survival data were still immature.

**2 · Planned OS result.** With data through 19 February 2021, the one-sided p value of **0.0359** exceeded the prespecified threshold of **0.0246**. The reading shows **0.036 > 0.025**, the rounded figures in the abstract. The planned test failed to establish superiority. Equality also remains unproven. “Not reached” means follow-up had yet to establish the halfway point. The local record preserves this as `null`. [oncology-07 · full report, Findings and Figure 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC9533375/)

**3 · Exploratory OS estimate.** The later paper used data through 17 July 2023, with median follow-up of 73.3 months. It appeared online on 2 December 2024 and in the March 2025 issue. The five-year survival estimates differ by **10.6 percentage points**. Multiplying these estimates by group size cannot recover exact counts. The [authors’ discussion](https://doi.org/10.1016/j.annonc.2024.11.012) identifies this as a post hoc analysis. The planned test stands.

### Why the distinction matters

- The hazard ratio summarizes relative event rates over follow-up. The reported ratios and 95% confidence intervals were **0.60 (0.45–0.80)** for initial PFS, **0.74 (0.53–1.03)** for planned OS and **0.73 (0.53–0.99)** for later OS. Even though the later interval ends below 1, that extra look cannot replace the planned test.
- At the planned analysis, 93 of 154 people assigned to chemotherapy had later received immunotherapy. At extended follow-up, that count was 57 within the trial plus 39 outside it, or **96 of 154 (62% rounded)**. The comparison therefore describes the original assignments with subsequent changes included. It cannot isolate what would have happened had everyone stayed on only the initially assigned treatment. [Earlier count](https://pubmed.ncbi.nlm.nih.gov/35427471/) · [Later count](https://pubmed.ncbi.nlm.nih.gov/39631622/)

## 4 · Does being alive mean being cured?

People can be alive at five years even if their cancer has progressed. They can also have cancer that has remained stable. Cure implies cancer has gone and will never return. Group statistics over a finite period cannot settle that question or predict an individual outcome. [oncology-06 · NCI on prognosis, remission and cure](https://www.cancer.gov/about-cancer/diagnosis-staging/prognosis)

## Record and inspiration

[oncology-10 · record.json](record.json) is the exhibit’s transcription of aggregate results. Its three sections point to oncology-01, oncology-02 and oncology-03. The original 2020 paper (oncology-08) documents the population, and oncology-07 supplies more detail for oncology-02. The DOI in oncology-10 leads to the extended paper only. [trial-data.js](../../src/trial-data.js) exposes the record and [reading.js](../../src/reading.js) checks the arithmetic and presents the chapters. No individual records enter the reading.

[oncology-11 · Insilico Medicine tour](https://www.youtube.com/watch?v=OPFx08L3lR0) inspired the colorectal cancer topic. [oncology-12 · Ginkgo Bioworks](https://www.ginkgo.bio/) informed the distinction between asking a question and interpreting an answer. Neither supplies clinical evidence for this reading.

### Check the figures in the film

[Figure 1B of the full follow-up article](https://www.annalsofoncology.org/article/S0923-7534%2824%2904949-4/fulltext) shows overall survival. See Statistical analysis for the exploratory nature of that comparison and Table 1 for treatment changes. The later report and its abstract share the same data. The full text of the planned report supplies the additional digits preserved under `planned.fullText`.

The local guide links the NIST/SEMATECH handbook for the [definition of a p value](https://www.itl.nist.gov/div898/handbook/prc/section1/prc131.htm) and the [general interpretation of confidence levels](https://www.itl.nist.gov/div898/handbook/eda/section3/eda352.htm). The latter page illustrates a mean. This reading transcribes the intervals around each median directly from the FDA. The [five calculations](../../src/reading-checks.js) use published group summaries. They cannot reproduce a survival analysis from individual records.

## Where the illustrations come from

The optional introduction uses general background material alongside the trial report. These sources have different roles.

- **Two names.** [NCI dictionary, oncology-18](https://www.cancer.gov/publications/dictionaries/cancer-terms/def/pembrolizumab) and [NCI medicine page, oncology-25](https://www.cancer.gov/about-cancer/treatment/drugs/pembrolizumab) identify pembrolizumab, Keytruda and the PD-1 target. The [monoclonal antibody guide, oncology-21](https://www.cancer.gov/about-cancer/treatment/types/immunotherapy/monoclonal-antibodies) explains the protein category.
- **Healthy donor.** NIAID / NIH, [Healthy Human T Cell, oncology-23](https://commons.wikimedia.org/wiki/File:Healthy_Human_T_Cell.jpg), 24 May 2010. This [local copy](healthy-t-cell.jpg) is a scanning electron micrograph at 1,884 × 1,884 pixels. Its Commons record identifies it as a US government public-domain image. It comes from a healthy donor outside KEYNOTE-177. See the [NCI definition of a T cell, oncology-20](https://www.cancer.gov/publications/dictionaries/cancer-terms/def/t-cell).
- **Two diagrams.** Moneta’s original symbols explain roles described by [NCI, oncology-19](https://www.cancer.gov/about-cancer/treatment/types/immunotherapy/checkpoint-inhibitors). The images do not represent molecular geometry, predict response or use a participant’s sample. [NCI, oncology-26](https://www.cancer.gov/about-cancer/treatment/types/immunotherapy) discusses the possibility of immune effects on healthy tissue.
- **History.** The [Nobel Assembly, oncology-24](https://www.nobelprize.org/uploads/2018/10/press-medicine2018.pdf) describes the discovery of PD-1 in 1992. See [page 3 of the press release](https://www.nobelprize.org/uploads/2018/10/press-medicine2018.pdf#page=3). The 2018 prize recognised work by James Allison and Tasuku Honjo. The [trial article, oncology-08](https://pubmed.ncbi.nlm.nih.gov/33264544/) appeared in 2020.
- **The group.** The [FDA summary, oncology-01](https://www.fda.gov/drugs/drug-approvals-and-databases/fda-approves-pembrolizumab-first-line-treatment-msi-hdmmr-colorectal-cancer) identifies the population. [NCI, oncology-22](https://www.cancer.gov/about-cancer/treatment/types/biomarker-testing-cancer-treatment) explains why a marker cannot guarantee an individual outcome.
