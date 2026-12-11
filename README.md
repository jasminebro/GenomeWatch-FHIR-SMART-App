# GenomeWatch

GenomeWatch is a SMART on FHIR **Genomic & Phenotypic Case Dashboard** for genetics professionals. It brings a patient’s primary genomic finding, standardized phenotype and disease context, and ClinGen gene–disease evidence into one review screen.

## Highlights

- Review hereditary cancer reports, genomic variants, phenotypes, and ClinGen evidence in one dashboard.
- See reported medication use, allergies, and gene–drug effects alongside the patient’s genomic findings.
- Try a fictional case with simulated one-year heart disease and type 2 diabetes risk.
- Create a SMART Health Link and scan its QR code to open the encrypted summary in a compatible viewer.

## Launch and test

### 1. Open GenomeWatch

Start at the [GenomeWatch dashboard](https://jasminebro.github.io/GenomeWatch-FHIR-SMART-App/). Use a modern browser with internet access. The hosted app reflects the latest successful GitHub Pages deployment.

To run the repository checkout locally with Python 3:

```sh
git clone https://github.com/jasminebro/GenomeWatch-FHIR-SMART-App.git
cd GenomeWatch-FHIR-SMART-App
python3 -m http.server 3000 --bind 127.0.0.1
```

Then open [the local dashboard](http://127.0.0.1:3000/). If you already have a checkout, run the server command from its root.

### 2. Review the synthetic case and share it

1. On the dashboard, select **View synthetic case**, or open the [hosted synthetic case](https://jasminebro.github.io/GenomeWatch-FHIR-SMART-App/?demo=1) directly. No sign-in is needed.
2. Confirm that you see **Jordan Williams**, a hereditary cancer report with a PTEN finding, pharmacogenomics, and the simulated Clinical ML assessment.
3. Under **SMART Health Link**, directly below the patient details, select **Create health link**. After the upload succeeds, you should see a QR code and **Open shared summary**.
4. Scan the QR code with another device or select **Open shared summary**. Check the viewer for **Genomic findings and hereditary cancer tests**, **Pharmacogenomics**, and **Simulated Clinical ML assessment**.

### 3. Test SMART authorization and FHIR retrieval

Use the **SMART Health IT R4 sandbox** in **Patient Standalone** mode. The app sets the launcher, public client ID `my_web_app`, and callback automatically. Reviewers do not need to enter a client secret, register an app, or configure the launcher manually.

1. Open the dashboard without `?demo=1`. If the synthetic case is open, select **Exit synthetic case**.
2. Select **Sign in** to open the [SMART Health IT launcher](https://launch.smarthealthit.org/). Select any patient from the sandbox list, leave the preset demonstration password in place, and select **Login**. On **Authorize App Launch**, select **Approve**.
3. A successful launch returns to GenomeWatch and shows the selected patient’s name, demographics, and available clinical sections. Different sandbox patients have different records. The bundled synthetic case is the reliable path for reviewing all genomics and Clinical ML features.
4. After the dashboard loads, select **Create health link** and then **Open shared summary** to check the available sandbox data in the viewer.

To browse more sandbox patients, select **Choose a sandbox patient → Browse patients**, allow the popup, choose a patient, and submit the selection. This uses the same Patient Standalone launch. The public sandbox can delete imported records, so reviewers do not need a Jordan Williams record there to complete these steps.

## Requirement 1 · Working app and clear purpose

GenomeWatch is a case review dashboard for genetics professionals. The starter app showed patient demographics, allergies, medications, and selected results and could share a patient summary. GenomeWatch adds hereditary cancer results, genomic variants, phenotype and family history, ClinGen evidence, immunizations, and pharmacogenomics. It also adds a synthetic Clinical ML demonstration and includes the available new dashboard content in the shared summary.

## Requirement 2 · FHIR data retrieval and use

The SMART client reads the authorized `Patient` with `client.patient.read()` and searches for `DiagnosticReport`, `Observation`, `Condition`, `FamilyMemberHistory`, `AllergyIntolerance`, `MedicationRequest`, `MedicationStatement`, and `Immunization` with `?patient=<authorized-patient-id>`. A separate Observation search uses a `code` filter for the supported height, blood pressure, HDL, and LDL results.

A report’s `result` references connect it to Observations. The app follows linked findings through `hasMember` or `derivedFrom` where applicable and uses medication references or inline coding to display names. HPO and MONDO coding identifies phenotype and disease context. PGx Observations link drug interpretations to genomic findings through `derivedFrom` when the referenced finding is available.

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

## Requirement 3 · SMART workflow and settings

| Public setting | Value |
| --- | --- |
| Launcher and FHIR version | [SMART Health IT](https://launch.smarthealthit.org/) with R4 |
| Launch mode | Patient Standalone |
| OAuth client ID | `my_web_app` |
| Redirect URI | App `index.html` on the same site, such as `https://jasminebro.github.io/GenomeWatch-FHIR-SMART-App/index.html` |
| Scopes | `launch/patient openid fhirUser` plus `patient/<resource>.read` for Patient and the eight resource types listed above |
| SDK | SMART on FHIR JavaScript client `fhirclient@3.0.1` |

The launch page builds the sandbox issuer and calls `FHIR.oauth2.authorize()`. The sandbox supplies the selected patient and returns an authorization code. On the callback page, `FHIR.oauth2.ready()` completes authorization and provides a client that reads the selected patient’s permitted data.

## Requirement 4 · Accurate and understandable information

For a SMART session, GenomeWatch reads patient-scoped FHIR R4 resources. Genomic results depend on the server’s profiles, data, and granted scopes. Report-linked variants take precedence over standalone variant Observations. Unsupported or missing data is surfaced in the dashboard. The synthetic case is separate from the signed-in record and uses illustrative ClinGen metadata.

Hereditary cancer reports are recognized from the report name or coding display. The dashboard displays the lab’s conclusion and reported classifications, including uncertain findings when recorded. Missing reports or variant details do not establish a negative result.

The pharmacogenomics section shows the laboratory’s reported gene–drug effects when the FHIR result includes an assessed medication and interpretation. Related genomic findings appear when their Observations can be resolved. The dashboard does not calculate medication risk or dosing from a raw variant. The synthetic case demonstrates a fictional medication list, a medication allergy, and a DPYD–capecitabine finding. [HL7 Genomics Reporting](https://hl7.org/fhir/uv/genomics-reporting/)

For a live case with HGNC and MONDO identifiers, **View ClinGen Evidence** opens ClinGen. To populate the evidence card, download the [ClinGen gene–disease validity CSV](https://search.clinicalgenome.org/kb/downloads) and load it in the card. The file is read locally in the browser and matched by both identifiers.

The shared document includes available allergies, medications, problems, immunizations, and supported recent observations as FHIR entries. Supplemental sections contain the displayed hereditary cancer, genomic, phenotype, family history, pharmacogenomics, and ClinGen information as readable FHIR narrative. The fictional case includes its labeled Clinical ML assessment. Signed-in records never receive synthetic risk results.

## Requirement 5 · Responsible development

Use fictional or sandbox records only. The synthetic case is bundled with the app, and the demo’s ClinGen labels and Clinical ML inputs are illustrative. The app uses a public OAuth client without an embedded client secret. The browser encrypts the document with a fresh key before uploading ciphertext. The upload management token is absent from the generated link. Anyone holding the link or QR code can open the summary, so share it only with the intended recipient.

The app is a teaching prototype. It depends on sandbox availability, supported FHIR profiles, granted scopes, and the public hosting and viewer services. The summary uses an IPS-style FHIR document structure and has not undergone formal IPS profile validation.

### Clinical ML demonstration

Open **View synthetic case** and scroll to **Clinical ML · One-year risk**. The example uses an A1c of **6.1%**, calcium of **10.4 mg/dL**, total cholesterol of **300 mg/dL**, HDL of **61 mg/dL**, and LDL of **207 mg/dL**. The additional inputs are fictional age, systolic blood pressure, BMI, and smoking status. The two risk cards offer steps to discuss with a clinician and follow over the next year. Calcium is shown separately for clinical follow-up.

The component fits two binary logistic regression models in the browser. A fixed-seed simulation generates 1,800 fictional records and labels whether each outcome occurred within 12 months using invented relationships. Batch gradient descent fits a weighted sum of scaled features. A sigmoid maps the sum to a score between 0 and 1. This algorithm was chosen for its transparent coefficients and support for binary outcomes.

| Model | Inputs |
| --- | --- |
| Heart disease | Age, LDL, HDL, systolic blood pressure, current smoking |
| Type 2 diabetes | Age, A1c, BMI |

Total cholesterol and calcium are displayed for context and do not enter either model. Teaching cutoffs map the scores to lower, moderate, and elevated categories at 0.05 and 0.15. Neither the model nor these cutoffs were calibrated or validated against patient outcomes. The app applies them only to the synthetic case. It does not use or share signed-in patient data for risk scoring.

This educational risk assessment is intended to encourage early prevention. An assessment and following its action steps cannot guarantee that disease will be prevented within one year or at any time. [CDC heart disease prevention](https://www.cdc.gov/heart-disease/prevention/index.html) · [CDC diabetes prevention](https://www.cdc.gov/diabetes-prevention/programs/index.html)

## Requirement 6 · Kill the Clipboard

GenomeWatch meets this requirement through **Create health link**. In either the synthetic case or a signed-in SMART sandbox session, the patient can package the available results into one encrypted summary. The recipient scans the QR code or opens the SMART Health Link in a compatible viewer. The viewer retrieves, decrypts, and displays the summary without anyone having to copy and paste individual results.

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

See the [SMART Health Link sequence diagram and walkthrough](SMART-HEALTH-LINK.md) and [To Do](TODO.md) for follow-up work.
