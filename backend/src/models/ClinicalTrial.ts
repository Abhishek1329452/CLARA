import { DataTypes, Model, Sequelize } from 'sequelize';

export interface ClinicalTrialAttributes {
  id: string;
  nct_id: string;
  title: string;
  brief_summary: string;
  detailed_description?: string;
  status: 'NOT_YET_RECRUITING' | 'RECRUITING' | 'ACTIVE_NOT_RECRUITING' | 'COMPLETED' | 'SUSPENDED' | 'TERMINATED' | 'WITHDRAWN';
  phase?: string;
  study_type: string;
  conditions: string[];
  interventions: Array<{
    type: string;
    name: string;
    description?: string;
  }>;
  eligibility_criteria: {
    inclusion_criteria: string[];
    exclusion_criteria: string[];
    minimum_age?: string;
    maximum_age?: string;
    gender: 'All' | 'Male' | 'Female';
    healthy_volunteers: boolean;
  };
  structured_criteria?: {
    age_range: { min?: number; max?: number };
    biomarkers: string[];
    performance_status?: string;
    prior_treatments?: string[];
    comorbidities?: string[];
  };
  locations: Array<{
    facility: string;
    city: string;
    state?: string;
    country: string;
    status: string;
    contact?: {
      name: string;
      phone?: string;
      email?: string;
    };
  }>;
  sponsors: Array<{
    name: string;
    type: 'Lead Sponsor' | 'Collaborator';
  }>;
  primary_outcomes: Array<{
    measure: string;
    time_frame: string;
    description?: string;
  }>;
  secondary_outcomes?: Array<{
    measure: string;
    time_frame: string;
    description?: string;
  }>;
  enrollment: number;
  start_date?: string;
  completion_date?: string;
  last_update_date: string;
  url: string;
  source: 'clinicaltrials.gov' | 'manual' | 'other';
  keywords: string[];
  cancer_specific?: {
    cancer_type: string;
    stage: string[];
    histology?: string[];
    molecular_targets?: string[];
  };
}

export interface ClinicalTrialCreationAttributes extends Omit<ClinicalTrialAttributes, 'id'> {}

export class ClinicalTrial extends Model<ClinicalTrialAttributes, ClinicalTrialCreationAttributes> implements ClinicalTrialAttributes {
  public id!: string;
  public nct_id!: string;
  public title!: string;
  public brief_summary!: string;
  public detailed_description?: string;
  public status!: ClinicalTrialAttributes['status'];
  public phase?: string;
  public study_type!: string;
  public conditions!: string[];
  public interventions!: ClinicalTrialAttributes['interventions'];
  public eligibility_criteria!: ClinicalTrialAttributes['eligibility_criteria'];
  public structured_criteria?: ClinicalTrialAttributes['structured_criteria'];
  public locations!: ClinicalTrialAttributes['locations'];
  public sponsors!: ClinicalTrialAttributes['sponsors'];
  public primary_outcomes!: ClinicalTrialAttributes['primary_outcomes'];
  public secondary_outcomes?: ClinicalTrialAttributes['secondary_outcomes'];
  public enrollment!: number;
  public start_date?: string;
  public completion_date?: string;
  public last_update_date!: string;
  public url!: string;
  public source!: ClinicalTrialAttributes['source'];
  public keywords!: string[];
  public cancer_specific?: ClinicalTrialAttributes['cancer_specific'];

  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

export const initClinicalTrialModel = (sequelize: Sequelize) => {
  ClinicalTrial.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      nct_id: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      title: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      brief_summary: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      detailed_description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM(
          'NOT_YET_RECRUITING',
          'RECRUITING',
          'ACTIVE_NOT_RECRUITING',
          'COMPLETED',
          'SUSPENDED',
          'TERMINATED',
          'WITHDRAWN'
        ),
        allowNull: false,
      },
      phase: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      study_type: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      conditions: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      interventions: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      eligibility_criteria: {
        type: DataTypes.JSON,
        allowNull: false,
      },
      structured_criteria: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      locations: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      sponsors: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      primary_outcomes: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      secondary_outcomes: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
      },
      enrollment: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      start_date: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      completion_date: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      last_update_date: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      url: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      source: {
        type: DataTypes.ENUM('clinicaltrials.gov', 'manual', 'other'),
        allowNull: false,
        defaultValue: 'clinicaltrials.gov',
      },
      keywords: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      cancer_specific: {
        type: DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'ClinicalTrial',
      tableName: 'clinical_trials',
    }
  );
};