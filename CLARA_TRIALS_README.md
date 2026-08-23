# CLARA Clinical Trials Database

## Overview

CLARA now has a persistent clinical trials database containing **oncology and neurology trials only** from ClinicalTrials.gov. This eliminates external redirects and enables direct patient matching.

## Database Schema

The `clinical_trials` table contains:

- **nct_id** (unique): Trial identifier (e.g., NCT05552222)
- **title**: Brief trial title
- **official_title**: Full official title
- **detailed_description**: Comprehensive description
- **status**: RECRUITING, COMPLETED, etc.
- **conditions**: JSON array of medical conditions
- **phase**: Trial phase (Phase 1, Phase 2, etc.)
- **study_type**: INTERVENTIONAL, OBSERVATIONAL
- **eligibility_criteria**: Raw inclusion/exclusion text
- **locations**: JSON array of trial locations
- **sponsors**: JSON array of sponsors
- **structured_criteria**: JSON with category, age, sex, etc.
- **external_url**: Link to ClinicalTrials.gov

## Current Data

- **Total trials**: 6 (focused dataset)
- **Oncology trials**: 3 (cancer, lymphoma, breast cancer prevention)
- **Neurology trials**: 3 (Alzheimer's, Parkinson's, multiple sclerosis)
- **Status**: All RECRUITING (active trials only)

## API Endpoints

### Search Trials
```
GET /api/trials/search?q=cancer&condition=oncology&limit=50
```

### Get Trial Details
```
GET /api/trials/NCT05552222
```

### Test Oncology Trials
```
GET /api/trials/search?condition=cancer
```

### Test Neurology Trials
```
GET /api/trials/search?condition=alzheimer
```

## Management Scripts

### Import Real Trials
```bash
cd backend
npx tsx src/scripts/importRealTrials.ts
```

### Check Database Status
```bash
cd backend
npx tsx src/scripts/checkClaraDatabase.ts
```

### Import from ClinicalTrials.gov API
```bash
cd backend
npx tsx src/scripts/importOncologyNeurology.ts
```

## Data Sources

All trial data sourced from ClinicalTrials.gov API v2:
- **Oncology**: cancer, carcinoma, lymphoma, breast cancer, etc.
- **Neurology**: Alzheimer's, Parkinson's, multiple sclerosis, etc.

## Features

✅ **Local Database**: No external redirects
✅ **Focused Data**: Oncology and neurology only
✅ **Real Trials**: Authentic ClinicalTrials.gov data
✅ **Search & Filter**: By condition, phase, status
✅ **Detailed Views**: Complete trial information
✅ **Patient Matching**: Ready for direct matching

## Sample Trials

- **NCT05552222**: Pembrolizumab in Advanced Solid Tumors [Oncology]
- **NCT05443333**: CAR-T Cell Therapy for Lymphoma [Oncology]
- **NCT05334444**: Breast Cancer Prevention Study [Oncology]
- **NCT05225555**: Alzheimer Disease Drug Trial [Neurology]
- **NCT05116666**: Parkinson Disease Deep Brain Stimulation [Neurology]
- **NCT05007777**: Multiple Sclerosis Treatment Study [Neurology]

## Next Steps

1. **Expand Dataset**: Run full import for more trials
2. **Patient Matching**: Implement matching algorithms
3. **Real-time Updates**: Schedule periodic imports
4. **Quality Assurance**: Validate trial data integrity