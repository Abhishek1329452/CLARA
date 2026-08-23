import { DataTypes, Model, Sequelize } from 'sequelize';

export interface PatientAttributes {
  id: string;
  user_id: string;
  patient_id: string;
  demographics: {
    age: number;
    gender: 'male' | 'female' | 'other';
    race?: string;
    ethnicity?: string;
    height?: number; // cm
    weight?: number; // kg
    bmi?: number;
    blood_type?: string;
    emergency_contact?: {
      name: string;
      phone: string;
      relationship: string;
    };
  };
  medical_history: {
    conditions: Array<{
      name: string;
      icd_code?: string;
      diagnosis_date: string;
      status: 'active' | 'resolved' | 'chronic';
      severity?: 'mild' | 'moderate' | 'severe';
      notes?: string;
    }>;
    surgeries?: Array<{
      procedure: string;
      date: string;
      outcome: string;
      surgeon?: string;
      facility?: string;
    }>;
    allergies?: Array<{
      allergen: string;
      reaction: string;
      severity: 'mild' | 'moderate' | 'severe';
    }>;
    family_history?: Array<{
      relation: string;
      condition: string;
      age_at_diagnosis?: number;
    }>;
    performance_status?: {
      ecog_score?: number;
      karnofsky_score?: number;
      assessment_date: string;
    };
  };
  lab_results?: Array<{
    test_name: string;
    value: number | string;
    unit?: string;
    reference_range?: string;
    status: 'normal' | 'high' | 'low' | 'critical';
    test_date: string;
    lab_name?: string;
  }>;
  medications?: Array<{
    name: string;
    dosage: string;
    frequency: string;
    start_date: string;
    end_date?: string;
    prescriber?: string;
    indication: string;
  }>;
  imaging_data?: Array<{
    type: string;
    date: string;
    findings: string;
    facility?: string;
    radiologist?: string;
  }>;
  genomic_data?: {
    mutations: string[];
    biomarkers: Record<string, any>;
    sequencing_date?: string;
  };
  consent_status: {
    research_participation: boolean;
    data_sharing: boolean;
    contact_permission: boolean;
    updated_at: string;
  };
}

export interface PatientCreationAttributes extends Omit<PatientAttributes, 'id'> {}

export class Patient extends Model<PatientAttributes, PatientCreationAttributes> implements PatientAttributes {
  public id!: string;
  public user_id!: string;
  public patient_id!: string;
  public demographics!: PatientAttributes['demographics'];
  public medical_history!: PatientAttributes['medical_history'];
  public lab_results?: PatientAttributes['lab_results'];
  public medications?: PatientAttributes['medications'];
  public imaging_data?: PatientAttributes['imaging_data'];
  public genomic_data?: PatientAttributes['genomic_data'];
  public consent_status!: PatientAttributes['consent_status'];

  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

export const initPatientModel = (sequelize: Sequelize) => {
  Patient.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
      },
      patient_id: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      demographics: {
        type: DataTypes.JSON,
        allowNull: false,
      },
      medical_history: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {
          conditions: [],
          surgeries: [],
          allergies: [],
          family_history: [],
        },
      },
      lab_results: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
      },
      medications: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
      },
      imaging_data: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
      },
      genomic_data: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      consent_status: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {
          research_participation: false,
          data_sharing: false,
          contact_permission: false,
          updated_at: new Date().toISOString(),
        },
      },
    },
    {
      sequelize,
      modelName: 'Patient',
      tableName: 'patients',
    }
  );
};