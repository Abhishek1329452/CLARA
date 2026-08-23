import { DataTypes, Model, Sequelize } from 'sequelize';

export interface MatchingResultAttributes {
  id: string;
  patient_id: string;
  trial_id: string;
  confidence_score: number;
  matching_criteria: Array<{
    criterion: string;
    patient_value: string | number;
    trial_requirement: string;
    match_type: 'exact' | 'range' | 'semantic' | 'inferred';
    confidence: number;
    explanation: string;
  }>;
  excluded_criteria: Array<{
    criterion: string;
    reason: string;
    severity: 'minor' | 'major' | 'absolute';
    patient_value?: string | number;
    trial_requirement?: string;
  }>;
  ai_explanation: string;
  recommendation: 'highly_suitable' | 'suitable' | 'marginal' | 'not_suitable';
  temporal_factors: {
    urgency_score: number;
    timeline_compatibility: boolean;
    seasonal_considerations?: string;
  };
  missing_data_analysis: {
    critical_missing: string[];
    recommended_tests: string[];
    confidence_impact: number;
  };
  risk_assessment: {
    eligibility_risk: 'low' | 'medium' | 'high';
    safety_considerations: string[];
    contraindications: string[];
  };
  contact_information?: {
    coordinator_name: string;
    coordinator_phone?: string;
    coordinator_email?: string;
    next_steps: string;
  };
}

export interface MatchingResultCreationAttributes extends Omit<MatchingResultAttributes, 'id'> {}

export class MatchingResult extends Model<MatchingResultAttributes, MatchingResultCreationAttributes> implements MatchingResultAttributes {
  public id!: string;
  public patient_id!: string;
  public trial_id!: string;
  public confidence_score!: number;
  public matching_criteria!: MatchingResultAttributes['matching_criteria'];
  public excluded_criteria!: MatchingResultAttributes['excluded_criteria'];
  public ai_explanation!: string;
  public recommendation!: MatchingResultAttributes['recommendation'];
  public temporal_factors!: MatchingResultAttributes['temporal_factors'];
  public missing_data_analysis!: MatchingResultAttributes['missing_data_analysis'];
  public risk_assessment!: MatchingResultAttributes['risk_assessment'];
  public contact_information?: MatchingResultAttributes['contact_information'];

  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

export const initMatchingResultModel = (sequelize: Sequelize) => {
  MatchingResult.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      patient_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'patients',
          key: 'id',
        },
      },
      trial_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'clinical_trials',
          key: 'id',
        },
      },
      confidence_score: {
        type: DataTypes.FLOAT,
        allowNull: false,
        validate: {
          min: 0.0,
          max: 1.0,
        },
      },
      matching_criteria: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      excluded_criteria: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      ai_explanation: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      recommendation: {
        type: DataTypes.ENUM('highly_suitable', 'suitable', 'marginal', 'not_suitable'),
        allowNull: false,
      },
      temporal_factors: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {
          urgency_score: 0.5,
          timeline_compatibility: true,
        },
      },
      missing_data_analysis: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {
          critical_missing: [],
          recommended_tests: [],
          confidence_impact: 0,
        },
      },
      risk_assessment: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {
          eligibility_risk: 'medium',
          safety_considerations: [],
          contraindications: [],
        },
      },
      contact_information: {
        type: DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'MatchingResult',
      tableName: 'matching_results',
      indexes: [
        {
          fields: ['patient_id'],
        },
        {
          fields: ['trial_id'],
        },
        {
          fields: ['confidence_score'],
        },
        {
          fields: ['recommendation'],
        },
      ],
    }
  );
};