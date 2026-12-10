# GenomeWatch

GenomeWatch is a SMART on FHIR **Genomic & Phenotypic Case Dashboard** for genetics professionals. It brings a patient’s primary genomic finding, standardized phenotype and disease context, and ClinGen gene–disease evidence into one review screen.

## Highlights

- Review hereditary cancer reports, genomic variants, phenotypes, and ClinGen evidence in one dashboard.
- See reported medication use, allergies, and gene–drug effects alongside the patient’s genomic findings.
- Try a fictional case with simulated one-year heart disease and type 2 diabetes risk.
- Create a SMART Health Link and scan its QR code to open the encrypted summary in a compatible viewer.

## Launch and test

### Open the synthetic case

If GitHub Pages is enabled, open the [hosted synthetic case](https://jasminebro.github.io/GenomeWatch-FHIR-SMART-App/?demo=1). It requires no sign-in. The hosted site reflects the deployed branch.

To test the exact checkout, use Python 3 and a modern browser with internet access. From a terminal, run:

```sh
git clone https://github.com/jasminebro/GenomeWatch-FHIR-SMART-App.git
cd GenomeWatch-FHIR-SMART-App
python3 -m http.server 3000 --bind 127.0.0.1
```

Open [the local synthetic case](http://127.0.0.1:3000/?demo=1). If you already have the checkout, start the server from its root.

1. Review Jordan Williams’s hereditary cancer, pharmacogenomics, and Clinical ML sections.
2. Select **Create health link** under **SMART Health Link**, directly below the synthetic patient details. The link and QR code appear after the encrypted summary uploads.
3. Scan the QR code with another device, or select **Open shared summary** on the same device.
4. In the viewer, check **Genomic findings and hereditary cancer tests**, **Pharmacogenomics**, and **Simulated Clinical ML assessment**.

### Test the SMART sign-in route

1. Open the [local dashboard](http://127.0.0.1:3000/) and select **Sign in** or **Choose a sandbox patient**.
2. Use a SMART Health IT R4 sandbox patient. Review the results returned for that patient. If you load a matching ClinGen CSV, do so before creating the link.
3. Select **Create health link**, open the viewer, and check that the document reflects the sandbox patient’s available data.

Use fictional or sandbox data only with the public demo hosting service. Anyone with the link or QR code can open the summary. See [How the SMART Health Link works](SMART-HEALTH-LINK.md) for the sequence diagram and demonstration walkthrough.

## Dashboard data

| Section | Source and fields |
| --- | --- |
| Patient | FHIR Patient name, date of birth, age, and administrative sex |
| Genetic test | DiagnosticReport test, report date, status, conclusion, and source when available |
| Genomic finding | Variant and linked interpretation Observations with HGNC gene, transcript, HGVS coding and protein changes, zygosity, classification, and interpretation date |
| Phenotype profile | HPO-coded Observations with presence and onset where recorded |
| Disease & clinical context | MONDO-coded disease, recorded Conditions, FamilyMemberHistory, and an OMIM link when coded |
| ClinGen evidence | HGNC and MONDO pair, validity classification, expert panel, evaluation date, and source |
| Hereditary cancer test results | Recognized hereditary cancer DiagnosticReports with status, date, lab conclusion, linked variants, and report attachments |
| Pharmacogenomics | Active MedicationStatements and medication orders, medication-category allergies, and reported Therapeutic Implication Observations |
| Clinical ML | Synthetic one-year risk categories for heart disease and type 2 diabetes, with prevention steps and a model explanation |
| Patient record & sharing | Allergies, medications, immunizations, height, blood pressure, HDL, LDL, and SMART Health Link |

For a SMART session, GenomeWatch reads patient-scoped FHIR R4 resources. Genomic results depend on the server’s profiles, data, and granted scopes. Report-linked variants take precedence over standalone variant Observations. Unsupported or missing data is surfaced in the dashboard. The synthetic case is separate from the signed-in record and uses illustrative ClinGen metadata.

Hereditary cancer reports are recognized from the report name or coding display. The dashboard displays the lab’s conclusion and reported classifications, including uncertain findings when recorded. Missing reports or variant details do not establish a negative result.

The pharmacogenomics section shows the laboratory’s reported gene–drug effects when the FHIR result includes an assessed medication and interpretation. Related genomic findings appear when their Observations can be resolved. The dashboard does not calculate medication risk or dosing from a raw variant. The synthetic case demonstrates a fictional medication list, a medication allergy, and a DPYD–capecitabine finding. [HL7 Genomics Reporting](https://hl7.org/fhir/uv/genomics-reporting/)

For a live case with HGNC and MONDO identifiers, **View ClinGen Evidence** opens ClinGen. To populate the evidence card, download the [ClinGen gene–disease validity CSV](https://search.clinicalgenome.org/kb/downloads) and load it in the card. The file is read locally in the browser and matched by both identifiers.

The shared document includes available allergies, medications, problems, immunizations, and supported recent observations as FHIR entries. Supplemental sections contain the displayed hereditary cancer, genomic, phenotype, family history, pharmacogenomics, and ClinGen information as readable FHIR narrative. The fictional case includes its labeled Clinical ML assessment. Signed-in records never receive synthetic risk results.

## Clinical ML demonstration

Open **View synthetic case** and scroll to **Clinical ML · One-year risk**. The example uses an A1c of **6.1%**, calcium of **10.4 mg/dL**, total cholesterol of **300 mg/dL**, HDL of **61 mg/dL**, and LDL of **207 mg/dL**. The additional inputs are fictional age, systolic blood pressure, BMI, and smoking status. The two risk cards offer steps to discuss with a clinician and follow over the next year. Calcium is shown separately for clinical follow-up.

The component fits two binary logistic regression models in the browser. A fixed-seed simulation generates 1,800 fictional records and labels whether each outcome occurred within 12 months using invented relationships. Batch gradient descent fits a weighted sum of scaled features. A sigmoid maps the sum to a score between 0 and 1. This algorithm was chosen for its transparent coefficients and support for binary outcomes.

| Model | Inputs |
| --- | --- |
| Heart disease | Age, LDL, HDL, systolic blood pressure, current smoking |
| Type 2 diabetes | Age, A1c, BMI |

Total cholesterol and calcium are displayed for context and do not enter either model. Teaching cutoffs map the scores to lower, moderate, and elevated categories at 0.05 and 0.15. Neither the model nor these cutoffs were calibrated or validated against patient outcomes. The app applies them only to the synthetic case. It does not use or share signed-in patient data for risk scoring.

This educational risk assessment is intended to encourage early prevention. An assessment and following its action steps cannot guarantee that disease will be prevented within one year or at any time. [CDC heart disease prevention](https://www.cdc.gov/heart-disease/prevention/index.html) · [CDC diabetes prevention](https://www.cdc.gov/diabetes-prevention/programs/index.html)

## Publish and verify

In GitHub **Settings → Pages → Build and deployment**, select **Deploy from a branch**, then **main** and **/(root)**. GitHub Pages serves the static files directly.

| Route | Purpose |
| --- | --- |
| `/` | GenomeWatch dashboard and SMART callback |
| `/?demo=1` | Synthetic case dashboard |
| `/launch.html` | Standalone SMART patient sign-in |
| `/launch/launch.html` | Sandbox patient picker |
| `/health.html` | Static hosting smoke check |

For GitHub project sites, append each route to the project’s base URL. After deploying, open the synthetic case, then confirm sandbox sign-in and test creating and opening a SMART Health Link with a sandbox patient.

See [To Do](TODO.md) for follow-up work.
