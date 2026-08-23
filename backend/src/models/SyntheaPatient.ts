import { DataTypes, Model, Sequelize } from 'sequelize';

export interface SyntheaPatientAttributes {
  id: string;
  fhir_id: string;
  source: 'synthea_fhir' | 'synthea_bulk';
  demographics: {
    identifier: Array<{
      system: string;
      value: string;
    }>;
    name: Array<{
      use?: string;
      family: string;
      given: string[];
    }>;
    gender: 'male' | 'female' | 'other' | 'unknown';
    birthDate: string;
    age?: number;
    deceasedBoolean?: boolean;
    deceasedDateTime?: string;
    address?: Array<{
      use?: string;
      line: string[];
      city: string;
      state: string;
      postalCode: string;
      country: string;
    }>;
    maritalStatus?: {
      coding: Array<{
        system: string;
        code: string;
        display: string;
      }>;
    };
    extensions?: Record<string, any>;
  };
  conditions: Array<{
    id: string;
    clinicalStatus: {
      coding: Array<{
        system: string;
        code: string;
      }>;
    };
    category?: Array<{
      coding: Array<{
        system: string;
        code: string;
        display: string;
      }>;
    }>;
    code: {
      coding: Array<{
        system: string;
        code: string;
        display: string;
      }>;
      text: string;
    };
    onsetDateTime?: string;
    recordedDate?: string;
    severity?: string;
    notes?: string;
  }>;
  observations: Array<{
    id: string;
    status: string;
    category?: Array<{
      coding: Array<{
        system: string;
        code: string;
        display: string;
      }>;
    }>;
    code: {
      coding: Array<{
        system: string;
        code: string;
        display: string;
      }>;
      text: string;
    };
    effectiveDateTime?: string;
    issued?: string;
    valueQuantity?: {
      value: number;
      unit: string;
      system: string;
      code: string;
    };
    valueCodeableConcept?: {
      coding: Array<{
        system: string;
        code: string;
        display: string;
      }>;
    };
    valueString?: string;
    interpretation?: string;
    referenceRange?: Array<{
      low?: { value: number; unit: string };
      high?: { value: number; unit: string };
      text?: string;
    }>;
  }>;
  medications: Array<{
    id: string;
    status: string;
    intent: string;
    medicationCodeableConcept: {
      coding: Array<{
        system: string;
        code: string;
        display: string;
      }>;
      text: string;
    };
    authoredOn?: string;
    dosageInstruction?: Array<{
      text?: string;
      timing?: any;
      doseAndRate?: Array<{
        doseQuantity?: {
          value: number;
          unit: string;
          system: string;
          code: string;
        };
      }>;
    }>;
  }>;
  procedures?: Array<{
    id: string;
    status: string;
    code: {
      coding: Array<{
        system: string;
        code: string;
        display: string;
      }>;
      text: string;
    };
    performedDateTime?: string;
    outcome?: string;
  }>;
  encounters?: Array<{
    id: string;
    status: string;
    class: {
      system: string;
      code: string;
      display: string;
    };
    type?: Array<{
      coding: Array<{
        system: string;
        code: string;
        display: string;
      }>;
    }>;
    period?: {
      start?: string;
      end?: string;
    };
    reasonCode?: Array<{
      coding: Array<{
        system: string;
        code: string;
        display: string;
      }>;
    }>;
  }>;
  synthetic_markers: {
    is_cancer_patient: boolean;
    cancer_types?: string[];
    realistic_score: number;
    data_completeness_score: number;
    clinical_relevance_score: number;
  };
  import_metadata: {
    imported_at: string;
    import_batch_id: string;
    source_dataset: string;
    validation_status: 'pending' | 'validated' | 'failed';
    validation_errors?: string[];
  };
}

export interface SyntheaPatientCreationAttributes extends Omit<SyntheaPatientAttributes, 'id'> {}

export class SyntheaPatient extends Model<SyntheaPatientAttributes, SyntheaPatientCreationAttributes> implements SyntheaPatientAttributes {
  public id!: string;
  public fhir_id!: string;
  public source!: SyntheaPatientAttributes['source'];
  public demographics!: SyntheaPatientAttributes['demographics'];
  public conditions!: SyntheaPatientAttributes['conditions'];
  public observations!: SyntheaPatientAttributes['observations'];
  public medications!: SyntheaPatientAttributes['medications'];
  public procedures?: SyntheaPatientAttributes['procedures'];
  public encounters?: SyntheaPatientAttributes['encounters'];
  public synthetic_markers!: SyntheaPatientAttributes['synthetic_markers'];
  public import_metadata!: SyntheaPatientAttributes['import_metadata'];

  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

export const initSyntheaPatientModel = (sequelize: Sequelize) => {
  SyntheaPatient.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      fhir_id: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      source: {
        type: DataTypes.ENUM('synthea_fhir', 'synthea_bulk'),
        allowNull: false,
      },
      demographics: {
        type: DataTypes.JSON,
        allowNull: false,
      },
      conditions: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      observations: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      medications: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      procedures: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
      },
      encounters: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
      },
      synthetic_markers: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {
          is_cancer_patient: false,
          realistic_score: 0,
          data_completeness_score: 0,
          clinical_relevance_score: 0,
        },
      },
      import_metadata: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {
          validation_status: 'pending',
        },
      },
    },
    {
      sequelize,
      modelName: 'SyntheaPatient',
      tableName: 'synthea_patients',
      indexes: [
        {
          fields: ['fhir_id'],
        },
        {
          fields: ['source'],
        },
        {
          fields: ['synthetic_markers'],
          using: 'gin', // For JSON searches
        },
      ],
    }
  );
};