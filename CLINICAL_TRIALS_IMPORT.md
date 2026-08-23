# Clinical Trials Import System

A comprehensive system for importing clinical trials data from ClinicalTrials.gov into your local Supabase database. This enables direct patient matching without external redirects and provides a robust, queryable dataset for your CLARA application.

## 🎯 Overview

This system provides two main import modes:

1. **Oncology-focused**: Imports cancer, oncology, and related studies for quick setup
2. **Comprehensive**: Imports all clinical trials with flexible filtering options

## 🚀 Quick Start

### Prerequisites
- Node.js and npm installed
- Supabase project configured (see `.env` file)
- Internet connection for API access

### Quick Oncology Import (Recommended)
```bash
# Import 500 oncology studies for testing
npm run import-trials-oncology-quick

# Check status
npm run trials-status
```

## 📚 Available Commands

### Oncology-Focused Import
```bash
# Quick import (500 oncology studies)
npm run import-trials-oncology-quick

# Full oncology import (all cancer studies - may take hours)
npm run import-trials-oncology-full

# Custom oncology import
npm run import-trials-oncology -- --limit 1000 --batch-size 50

# Check oncology import status
npm run import-trials-oncology -- status
```

### Comprehensive Import
```bash
# Sample import (1000 studies)
npm run import-trials-all-sample

# Active studies only
npm run import-trials-all-active

# Custom import with filters
npm run import-trials-all -- --conditions "diabetes,heart disease" --limit 2000

# Import by specific criteria
npm run import-trials-all -- by-condition --conditions "breast cancer,lung cancer"

# Check database status
npm run trials-status
```

## 🛠️ Command Line Options

### Oncology Import Options
```bash
tsx src/scripts/importClinicalTrialsOncology.ts [options]

Options:
  -l, --limit <number>      Maximum number of studies to import
  -b, --batch-size <number> Batch size for API requests (default: 50)
  --no-verify              Skip verification after import
```

### Comprehensive Import Options
```bash
tsx src/scripts/importClinicalTrialsAll.ts [options]

Options:
  -l, --limit <number>           Maximum number of studies to import
  -b, --batch-size <number>      Batch size for API requests (default: 100)
  -c, --conditions <conditions>  Filter by conditions (comma-separated)
  -p, --phases <phases>          Filter by phases (comma-separated)
  -s, --statuses <statuses>      Filter by statuses (comma-separated)
  --no-verify                    Skip verification after import
```

## 📊 Database Schema

The system uses your existing `clinical_trials` table with these key fields:

```sql
clinical_trials (
  id UUID PRIMARY KEY,
  nct_id VARCHAR(50) UNIQUE NOT NULL,
  title TEXT NOT NULL,
  status VARCHAR(50) NOT NULL,
  conditions JSONB DEFAULT '[]',
  interventions JSONB DEFAULT '[]',
  eligibility_criteria TEXT,
  structured_criteria JSONB,
  locations JSONB DEFAULT '[]',
  sponsors JSONB DEFAULT '[]',
  study_type VARCHAR(50) DEFAULT 'INTERVENTIONAL',
  phase VARCHAR(20),
  enrollment INTEGER DEFAULT 0,
  last_updated TIMESTAMP WITH TIME ZONE,
  url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
)
```

## 🔄 Import Process

### 1. Data Fetching
- Connects to ClinicalTrials.gov API v2
- Supports pagination for large datasets
- Implements rate limiting (1 second between requests)
- Handles API errors gracefully

### 2. Data Transformation
- Converts API response to database format
- Normalizes status values
- Extracts structured criteria from text
- Formats JSON fields properly

### 3. Database Operations
- Uses upsert operations (INSERT ... ON CONFLICT)
- Handles duplicate NCT IDs automatically
- Provides transaction safety
- Logs errors for debugging

### 4. Verification
- Counts total studies imported
- Analyzes data quality metrics
- Reports phase distribution
- Calculates success rates

## 📈 Progress Tracking

Real-time progress display includes:
- Studies processed vs total
- Processing rate (studies/minute)
- Error count
- Estimated time remaining
- Last processed NCT ID

Example output:
```
📈 1,250/5,000 (25.0%) | ❌ 12 | ⚡ 45.3/min | ⏱️ ETA: 1h 23m | 📋 NCT04567890
```

## ✅ Data Quality Metrics

The system provides comprehensive quality assessment:

### Quality Score Components
- **Data Completeness** (30%): Studies with condition data
- **Active Studies Ratio** (25%): Recruiting/active studies
- **Recent Updates** (20%): Recently updated studies
- **Import Success Rate** (25%): Error-free imports

### Quality Thresholds
- **90%+**: Excellent quality
- **75-89%**: Good quality
- **<75%**: Needs improvement

## 🎯 Filtering Options

### By Medical Condition
```bash
# Single condition
npm run import-trials-all -- by-condition --conditions "breast cancer"

# Multiple conditions
npm run import-trials-all -- by-condition --conditions "lung cancer,breast cancer,melanoma"
```

### By Study Status
```bash
# Active studies only
npm run import-trials-all -- --statuses "RECRUITING,ACTIVE_NOT_RECRUITING"

# Completed studies
npm run import-trials-all -- --statuses "COMPLETED"
```

### By Study Phase
```bash
# Phase III trials
npm run import-trials-all -- --phases "PHASE3"

# Multiple phases
npm run import-trials-all -- --phases "PHASE2,PHASE3"
```

## 🔍 Verification and Status

### Check Database Status
```bash
npm run trials-status
```

Output includes:
- Total studies count
- Active studies count
- Studies with conditions
- Recently updated studies
- Phase distribution
- Data quality health metrics

### Manual Verification
```javascript
import ClinicalTrialsApiClient from './src/services/clinicalTrialsApiClient.js';

const client = new ClinicalTrialsApiClient();
const verification = await client.verifyImport();
console.log(verification);
```

## 🚨 Error Handling

### Common Issues and Solutions

#### API Rate Limiting
- **Issue**: HTTP 429 errors
- **Solution**: Increase delay between requests, reduce batch size
- **Command**: `--batch-size 25` (instead of default 50/100)

#### Network Timeouts
- **Issue**: Request timeouts
- **Solution**: Check internet connection, try smaller batches
- **Retry**: Re-run import (uses upsert, safe to retry)

#### Supabase Connection Issues
- **Issue**: Database connection errors
- **Solution**: Check `.env` variables, verify Supabase project status
- **Verify**: `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`

#### Memory Issues
- **Issue**: Out of memory during large imports
- **Solution**: Use smaller batch sizes, run imports in segments
- **Command**: `--batch-size 25 --limit 5000`

### Error Recovery
All imports are **idempotent** - you can safely re-run them:
```bash
# If import fails, simply re-run the same command
npm run import-trials-oncology-quick

# Or continue with a limit
npm run import-trials-oncology -- --limit 10000
```

## 📊 Performance Guidelines

### Recommended Settings

#### For Testing/Development
```bash
npm run import-trials-oncology-quick  # 500 studies, ~5-10 minutes
```

#### For Production Setup
```bash
# Start with oncology (faster, focused)
npm run import-trials-oncology-full   # All cancer studies, ~30-60 minutes

# Then expand to other conditions
npm run import-trials-all -- by-condition --conditions "heart disease,diabetes"
```

#### For Complete Database
```bash
# Full import (may take 4-8 hours for 300k+ studies)
npm run import-trials-all
```

### Performance Expectations
- **API Limit**: 1000 studies per request
- **Rate Limit**: 1 request per second
- **Typical Speed**: 30-60 studies/minute
- **Full Dataset**: 300,000+ studies (4-8 hours)
- **Oncology Dataset**: 50,000+ studies (1-2 hours)

## 🔧 Configuration

### Environment Variables
Ensure these are set in your `.env` file:
```bash
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_KEY=your_service_role_key
```

### API Client Configuration
Located in `src/services/clinicalTrialsApiClient.ts`:
```typescript
private readonly baseUrl = 'https://clinicaltrials.gov/api/v2';
private readonly defaultPageSize = 100;
private readonly requestDelay = 1000; // 1 second between requests
```

## 📝 Maintenance

### Regular Updates
To keep your data fresh:
```bash
# Monthly full oncology refresh
npm run import-trials-oncology-full

# Weekly active studies update
npm run import-trials-all-active

# Check what needs updating
npm run trials-status
```

### Data Cleanup
The database schema includes automatic cleanup:
- Old search history (1 year)
- AI processing logs (6 months)
- Audit logs (2 years)

## 🔗 Integration

### Using Imported Data
After import, update your `supabaseAdmin.ts` to query the local database:

```typescript
// Replace external API calls with local queries
export async function searchTrials(query: string, filters: any = {}, limit: number = 50) {
  const { data, error } = await supabaseAdmin
    .from('clinical_trials')
    .select('*')
    .ilike('title', `%${query}%`)
    .limit(limit);

  if (error) throw error;
  return { trials: data, total_count: data.length };
}
```

### Frontend Integration
Your frontend can now query trials directly without ClinicalTrials.gov redirects:
```typescript
// Before: External redirect
window.open(`https://clinicaltrials.gov/study/${nctId}`, '_blank');

// After: Local data with optional external link
const trial = await getTrialByNctId(nctId);
// Display local data immediately
// Optional: Provide external link for full details
```

## 🛡️ Security Notes

- **Service Key**: Keep `SUPABASE_SERVICE_KEY` secure
- **Rate Limiting**: Respects ClinicalTrials.gov API limits
- **Data Privacy**: No patient data is imported, only public trial information
- **Row Level Security**: Existing RLS policies remain active

## 📈 Monitoring

### Success Metrics
- Import completion rate > 95%
- Data quality score > 85%
- Active studies ratio > 40%
- Recent updates > 5%

### Alerts to Monitor
- Failed imports (network/API issues)
- Low data quality scores
- Unusual error rates
- Stale data (no updates for 30+ days)

## 🆘 Support

### Getting Help
1. Check this documentation
2. Review error logs from import commands
3. Verify Supabase connection and permissions
4. Test with small batches first

### Common Solutions
- **Slow imports**: Reduce batch size
- **Memory issues**: Add limits, restart Node.js
- **API errors**: Wait and retry, check ClinicalTrials.gov status
- **Database errors**: Verify Supabase configuration

This system provides a robust foundation for local clinical trials data management, enabling fast patient matching without external dependencies while maintaining data freshness through regular updates.