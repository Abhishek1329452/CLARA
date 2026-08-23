# CLARA Data Import System

Complete data import system for CLARA that fetches real medical data from 3 APIs and stores in Supabase database for offline demo use.

## 🎯 Overview

This system imports:
- **500+ Clinical Trials** from ClinicalTrials.gov API
- **100+ Synthetic Patients** from Synthea/SMART FHIR
- **Biomarker Data** for cancer patients from TCIA
- **Lab Results** for comprehensive patient profiles

All data is stored locally in Supabase for fast, offline demo functionality.

## 📊 Data Sources

### 1. Clinical Trials (ClinicalTrials.gov API v2)
- **Source**: https://clinicaltrials.gov/api/v2/studies
- **Conditions**: Glioblastoma, Breast Cancer, NSCLC, Melanoma, Pancreatic Cancer
- **Processing**: AI-powered eligibility criteria parsing with Gemini
- **Storage**: `clinical_trials` table with structured criteria

### 2. Patients (SMART on FHIR)
- **Source**: https://r4.smarthealthit.org/Patient
- **Data**: Demographics, conditions, medications, procedures
- **Processing**: FHIR bundle processing + synthetic cancer data generation
- **Storage**: `patients` table with comprehensive medical history

### 3. Biomarkers (TCIA Collections)
- **Source**: TCIA API + synthetic generation
- **Collections**: TCGA-GBM, TCGA-BRCA, TCGA-LUAD, TCGA-SKCM
- **Data**: MGMT, IDH1, EGFR, HER2, PD-L1, BRAF mutations
- **Storage**: `cancer_biomarkers` table

### 4. Lab Results
- **Data**: Blood counts, chemistry panels, tumor markers
- **Tests**: Hemoglobin, WBC, Creatinine, CEA, CA-125, PSA
- **Storage**: `lab_results` table

## 🚀 Quick Start

### Prerequisites
```bash
# Environment variables in backend/.env
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_KEY=your_service_key
GEMINI_API_KEY=your_gemini_key
```

### 1. Quick Import (5-10 minutes)
```bash
cd backend
npm run import-quick
```

### 2. Full Import (30-60 minutes)
```bash
cd backend
npm run import-all
```

### 3. Test System
```bash
cd backend
npm run test-system
```

## 📁 File Structure

```
backend/src/
├── database/
│   └── schema.sql              # Complete database schema
├── scripts/
│   ├── importAllData.ts        # Master orchestration script
│   ├── importClinicalTrials.ts # ClinicalTrials.gov import
│   ├── importPatients.ts       # SMART FHIR patient import
│   ├── importBiomarkers.ts     # Biomarker data generation
│   └── testSystem.ts           # Comprehensive system testing
├── routes/
│   └── dataImportRoutes.ts     # API endpoints for imported data
├── config/
│   └── supabase.ts             # Supabase client configuration
└── services/
    └── clinicalTrialsService.ts # Updated to use local data first
```

## 🔧 Available Scripts

### Data Import
```bash
npm run import-all      # Full import: 500+ trials, 100+ patients
npm run import-quick    # Quick demo: 200+ trials, 25+ patients  
npm run import-trials   # Clinical trials only
npm run import-patients # Patients only
npm run import-biomarkers # Biomarkers only
npm run setup-db        # Setup database schema
```

### Testing & Validation
```bash
npm run test-system     # Run all system tests
npm run dev            # Start backend server
```

## 📡 API Endpoints

### Data Import Management
```
GET  /api/data-import/stats           # Import statistics
GET  /api/data-import/trials          # All imported trials (paginated)
GET  /api/data-import/patients        # All imported patients (paginated)
POST /api/data-import/match           # Match patient to trials
GET  /api/data-import/biomarkers/:id  # Patient biomarker data
POST /api/data-import/run             # Trigger new import
```

### Trial Search (Local First)
```
GET  /api/trials/search               # Search imported trials first
GET  /api/trials/:nctId               # Get trial details
GET  /api/trials/:nctId/similar       # Find similar trials
```

## 🗄️ Database Schema

### Core Tables
- **clinical_trials**: Trial data with AI-parsed eligibility
- **patients**: Patient demographics and medical history
- **cancer_biomarkers**: Molecular and genetic biomarkers
- **lab_results**: Laboratory test results
- **matching_results**: Trial-patient matching results

### Key Features
- Full-text search on trial conditions
- JSONB storage for flexible medical data
- Comprehensive indexing for performance
- Row-level security for multi-tenant use

## 🧪 Sample Data Examples

### Clinical Trial
```json
{
  "nct_id": "NCT05123456",
  "title": "Phase 2 Study of Drug X in Glioblastoma",
  "conditions": ["Glioblastoma", "Brain Tumor"],
  "status": "RECRUITING",
  "structured_eligibility": {
    "inclusion_criteria": ["Age 18-75", "Confirmed GBM"],
    "biomarker_requirements": [
      {"biomarker": "MGMT methylation", "status": "required"}
    ]
  }
}
```

### Patient
```json
{
  "patient_id": "PATIENT_001",
  "demographics": {
    "age": 45,
    "gender": "female"
  },
  "medical_history": {
    "cancer_type": "Glioblastoma",
    "cancer_stage": "IV",
    "ecog_performance_status": 1
  }
}
```

### Biomarkers
```json
{
  "patient_id": "PATIENT_001",
  "mgmt_methylation_status": "Methylated",
  "idh1_mutation_status": "Wildtype",
  "pd_l1_expression": 75.5
}
```

## 🎯 Matching Algorithm

### Simple Matching Logic
1. **Cancer Type Compatibility**: Match patient cancer type to trial conditions
2. **Biomarker Requirements**: Check required/excluded biomarkers
3. **Performance Status**: ECOG/Karnofsky score requirements
4. **Age Eligibility**: Age range compatibility
5. **Previous Treatments**: Treatment history considerations

### Advanced Features
- AI-powered eligibility parsing
- Semantic condition matching
- Confidence scoring (0-100)
- Exclusion reason analysis

## 📈 Performance & Monitoring

### Import Statistics
- **Clinical Trials**: ~150 per condition = 500+ total
- **Patients**: 100+ with complete medical histories
- **Biomarkers**: Generated for all cancer patients
- **Lab Results**: 10+ tests per patient

### System Tests
```bash
npm run test-system
```
Tests cover:
- Database connectivity
- API endpoints
- Data integrity
- End-to-end workflows

## 🚨 Troubleshooting

### Common Issues

1. **Environment Variables Missing**
   ```bash
   # Check .env file exists with all required vars
   SUPABASE_URL=...
   SUPABASE_SERVICE_KEY=...
   GEMINI_API_KEY=...
   ```

2. **Database Connection Failed**
   ```bash
   # Test Supabase connection
   npm run test-system
   ```

3. **Import Timeouts**
   ```bash
   # Use quick import for faster testing
   npm run import-quick
   ```

4. **No Data in Database**
   ```bash
   # Check import logs and re-run
   npm run import-quick
   npm run test-system
   ```

### Rate Limiting
- ClinicalTrials.gov: 1000 requests/hour
- SMART FHIR: No explicit limits
- Gemini AI: Built-in delays (1s between calls)

## 🔮 Future Enhancements

### Data Sources
- [ ] Add more cancer types (colorectal, prostate, ovarian)
- [ ] Real imaging data from TCIA
- [ ] Genomic data integration
- [ ] Real-world evidence data

### Features
- [ ] Advanced matching algorithms
- [ ] Machine learning predictions
- [ ] Data quality scoring
- [ ] Automated data updates

### Performance
- [ ] Incremental imports
- [ ] Data compression
- [ ] Search optimization
- [ ] Caching strategies

## 📞 Support

For issues or questions:
1. Check the troubleshooting section
2. Run system tests: `npm run test-system`
3. Review import logs in console output
4. Verify environment configuration

## 🏗️ Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│ Frontend        │    │ Backend API      │    │ Data Sources    │
│                 │    │                  │    │                 │
│ • React App     │◄──►│ • Express Server │◄──►│ • ClinicalTrials│
│ • API Calls     │    │ • Import Scripts │    │ • SMART FHIR    │
│ • UI Components │    │ • Matching Logic │    │ • TCIA          │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │ Supabase DB     │
                       │                 │
                       │ • Clinical Data │
                       │ • Patient Data  │
                       │ • Biomarkers    │
                       │ • Lab Results   │
                       └─────────────────┘
```

This system provides CLARA with a robust, scalable foundation for clinical trial matching using real medical data while maintaining fast, offline demo capabilities.