# CLARA Medical Data Pipeline Guide

## Overview
This comprehensive ETL (Extract, Transform, Load) pipeline integrates multiple medical data sources into your CLARA application, providing robust clinical trials data, biomarker information, and synthetic patient data for testing.

## 🚀 Quick Start

### 1. Install Dependencies
```bash
cd backend
npm install
```

### 2. Run Quick Test Pipeline
```bash
npm run etl quick
```

### 3. Check System Status
```bash
npm run etl-status
```

## 📊 Data Sources Supported

### 1. ClinicalTrials.gov API
- **Source**: Official US clinical trials registry
- **Data**: Live clinical trial information
- **Rate Limit**: Built-in rate limiting (1 req/sec)
- **Coverage**: 400,000+ trials worldwide

### 2. Web Scraping (Optional)
- **Sources**: Medical research websites
- **Data**: Additional trial information
- **Usage**: Disabled by default (requires careful rate limiting)

### 3. Synthetic Data Generation
- **Purpose**: Testing and development
- **Data**: AI-generated FHIR-compliant patient/trial data
- **Usage**: Perfect for demo environments

### 4. Biomarker Database
- **Content**: Common cancer biomarkers (PD-L1, EGFR, BRCA1, etc.)
- **Purpose**: Enhanced trial matching
- **Integration**: Automatic during ETL process

## 🛠️ ETL Commands

### Full Pipeline
```bash
# Complete ETL with all sources
npm run etl full

# Quick test (limited data)
npm run etl quick

# Clinical trials only
npm run etl trials

# Synthetic data only
npm run etl synthetic
```

### Pipeline Management
```bash
# Check system status
npm run etl status

# View detailed CLI options
npm run etl --help

# Clear all ETL data (WARNING: Destructive)
npm run etl clear --confirm
```

### Custom Configuration
```bash
# Specify number of trials per condition
npm run etl full --trials-per-condition 50

# Enable AI parsing of eligibility criteria
npm run etl full --enable-ai-parsing

# Generate more synthetic data
npm run etl synthetic --patients 500 --trials 200
```

## 📁 Pipeline Architecture

### ETL Modules
```
src/scripts/etl/
├── masterETL.ts          # Main orchestrator
├── clinicalTrialsAPI.ts  # ClinicalTrials.gov integration
├── webScraping.ts        # Web scraping utilities
└── dataValidation.ts     # Quality checks & validation
```

### Database Models
```
src/models/
├── ClinicalTrial.ts      # Enhanced trial model
├── Biomarker.ts          # Biomarker definitions
├── DataSource.ts         # ETL source tracking
└── Patient.ts            # Patient model (existing)
```

### Services
```
src/services/
├── clinicalTrialsService.ts  # Trial search & matching (existing)
└── matchingEngine.ts         # Patient-trial matching (existing)
```

## 🔧 Configuration Options

### Environment Variables
```bash
# Required
GEMINI_API_KEY=your_api_key_here

# Optional
ETL_BATCH_SIZE=25
ETL_ENABLE_AI_PARSING=true
ETL_RATE_LIMIT_MS=1000
```

### Pipeline Configuration
```typescript
const config = {
  sources: {
    clinicalTrialsGov: {
      enabled: true,
      trialsPerCondition: 100,
      phases: ['PHASE1', 'PHASE2', 'PHASE3'],
      countries: ['United States', 'Canada']
    },
    webScraping: {
      enabled: false, // Use carefully
      sources: ['nciTrials'],
      maxTrialsPerSource: 20
    },
    synthetic: {
      enabled: true,
      patientCount: 100,
      trialCount: 50
    }
  },
  processing: {
    batchSize: 25,
    enableAIParsing: true,
    validateData: true
  }
};
```

## 📈 Data Quality & Validation

### Validation Features
- **Schema Validation**: Zod-based data validation
- **Quality Scoring**: Completeness and accuracy metrics
- **Error Handling**: Graceful failure handling
- **Rate Limiting**: Respectful API usage

### Quality Metrics
- Validation error rate
- Data completion percentage
- Processing time statistics
- Source reliability tracking

### Quality Report Example
```
📊 Data Quality Report:
   • Total records processed: 1,250
   • Validation error rate: 2.4%
   • Average completion rate: 87.3%
   • Average processing time: 145.2ms
   • Warning count: 12

💡 Recommendations:
   1. Data completeness is above 85% - excellent quality
   2. Consider optimizing AI parsing for speed
```

## 🔍 Using the Data in Your Application

### Search Clinical Trials
```typescript
import { clinicalTrialsService } from '../services/clinicalTrialsService.js';

// Search trials by condition
const results = await clinicalTrialsService.searchTrials({
  condition: 'breast cancer',
  phase: ['PHASE2', 'PHASE3'],
  status: ['RECRUITING'],
  page: 1,
  limit: 20
});

console.log(`Found ${results.total} trials`);
```

### Patient-Trial Matching
```typescript
// Find matching trials for a patient
const matches = await clinicalTrialsService.findMatchingTrials({
  patientId: 'patient-uuid',
  conditions: ['breast cancer'],
  age: 45,
  gender: 'female',
  biomarkers: {
    'her2': { positive: true, value: '3+' },
    'er': { positive: true, value: '95%' }
  },
  preferredLocations: ['New York', 'Boston']
});

// Results include match scores and eligibility details
matches.forEach(match => {
  console.log(`${match.trial.title}: ${match.matchScore * 100}% match`);
  console.log(`Eligibility: ${match.eligibilityStatus}`);
});
```

### Access Biomarker Data
```typescript
import { Biomarker } from '../models/index.js';

// Get all biomarkers
const biomarkers = await Biomarker.findAll();

// Find biomarkers for specific condition
const breastCancerBiomarkers = await Biomarker.findAll({
  where: {
    associated_conditions: {
      [Op.contains]: ['breast cancer']
    }
  }
});
```

## 🔄 Scheduled ETL

### Setup Automated Sync
```typescript
import { MasterETLPipeline } from './etl/masterETL.js';

const pipeline = new MasterETLPipeline({
  ...config,
  schedule: {
    enabled: true,
    cronExpression: '0 2 * * *', // Daily at 2 AM
    incrementalSync: true
  }
});

pipeline.setupScheduledETL();
```

### Monitoring & Alerts
- Data source status tracking
- Error logging and reporting
- Quality degradation alerts
- Sync failure notifications

## 🚨 Important Considerations

### Rate Limiting
- ClinicalTrials.gov: 1 request/second (built-in)
- Web scraping: 2-3 seconds between requests
- AI parsing: 1 second between calls

### Data Usage Compliance
- Respect website robots.txt files
- Follow API terms of service
- Include proper attribution
- Implement appropriate caching

### Performance Optimization
- Use batch processing for large datasets
- Enable caching for frequently accessed data
- Monitor memory usage during ETL
- Implement incremental updates

## 🛡️ Error Handling & Recovery

### Robust Error Handling
- Network timeout recovery
- API rate limit handling
- Data validation failure recovery
- Partial success continuation

### Monitoring Tools
```bash
# View recent errors
npm run etl status

# Check data source health
npm run etl-status

# Monitor pipeline performance
npm run check-data
```

## 📚 Data Schema Reference

### Clinical Trial Enhanced Schema
```typescript
interface ClinicalTrial {
  id: string;
  nct_id: string;
  title: string;
  brief_summary: string;
  status: 'RECRUITING' | 'ACTIVE_NOT_RECRUITING' | ...;
  phase?: string;
  conditions: string[];
  eligibility_criteria: {
    inclusion_criteria: string[];
    exclusion_criteria: string[];
    minimum_age?: string;
    maximum_age?: string;
    gender: 'All' | 'Male' | 'Female';
  };
  structured_criteria?: {
    biomarker_requirements: BiomarkerRequirement[];
    performance_status?: PerformanceStatus;
    laboratory_requirements: LabRequirement[];
  };
  locations: Location[];
  sponsors: Sponsor[];
  // ... additional fields
}
```

### Biomarker Schema
```typescript
interface Biomarker {
  id: string;
  name: string;
  category: 'protein' | 'gene' | 'mutation' | 'expression';
  clinical_significance: string[];
  associated_conditions: string[];
  therapeutic_targets: string[];
  normal_range?: {
    min?: number;
    max?: number;
    unit?: string;
  };
}
```

## 🎯 Best Practices

### 1. Start Small
- Begin with `npm run etl quick`
- Verify data quality before scaling
- Monitor system performance

### 2. Incremental Updates
- Use scheduled incremental sync
- Focus on active/recruiting trials
- Update biomarker data monthly

### 3. Quality First
- Always validate imported data
- Monitor completion rates
- Review AI parsing accuracy

### 4. Respect External APIs
- Follow rate limits strictly
- Cache results appropriately
- Handle failures gracefully

## 🔧 Troubleshooting

### Common Issues

**ETL fails with timeout errors**
```bash
# Reduce batch size
npm run etl full --batch-size 10
```

**High validation error rate**
```bash
# Check data sources
npm run etl status

# Run validation report
npm run check-data
```

**Out of memory during large imports**
```bash
# Use quick mode for testing
npm run etl quick

# Process in smaller batches
npm run etl trials --max-trials 50
```

### Debug Mode
```bash
# Enable verbose logging
DEBUG=clara:etl npm run etl full

# Check individual data sources
npm run test-system
```

## 📞 Support & Maintenance

### Regular Maintenance Tasks
1. **Weekly**: Review ETL status and quality metrics
2. **Monthly**: Update biomarker database
3. **Quarterly**: Review and update data sources
4. **Annually**: Audit data compliance and usage

### Performance Monitoring
- Track ETL execution times
- Monitor database growth
- Review API usage patterns
- Assess data quality trends

This comprehensive pipeline provides your CLARA application with robust, high-quality medical data while maintaining performance, compliance, and reliability standards.