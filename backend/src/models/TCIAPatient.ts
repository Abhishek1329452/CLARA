import { DataTypes, Model, Sequelize } from 'sequelize';

export interface TCIAPatientAttributes {
  id: string;
  tcia_patient_id: string;
  collection: string;
  patient_info: {
    PatientID: string;
    Collection: string;
    PatientName?: string;
    PatientBirthDate?: string;
    PatientSex?: string;
    EthnicGroup?: string;
    PatientAge?: string;
    BodyPartExamined?: string;
    StudyDescription?: string;
    Modality?: string;
  };
  studies: Array<{
    StudyInstanceUID: string;
    StudyDate?: string;
    StudyDescription?: string;
    AdmittingDiagnosesDescription?: string;
    StudyID?: string;
    PatientAge?: string;
    Modality?: string;
    BodyPartExamined?: string;
    SeriesCount?: number;
    ImageCount?: number;
  }>;
  series_data?: Array<{
    SeriesInstanceUID: string;
    SeriesDescription?: string;
    SeriesDate?: string;
    SeriesTime?: string;
    Modality?: string;
    BodyPartExamined?: string;
    ImageCount?: number;
    ProtocolName?: string;
  }>;
  clinical_data?: {
    // Cancer diagnosis information
    DiagnosisAge?: number;
    DaysToLastFollowup?: number;
    DaysToLastKnownDiseaseStatus?: number;
    DaysToRecurrence?: number;
    LastKnownDiseaseStatus?: string;
    NewTumorEventAfterInitialTreatment?: string;
    PersonNeoplasmCancerStatus?: string;
    PriorDiagnosis?: string;

    // Biomarker data (critical for CLARA training)
    biomarkers?: {
      MGMT_PromoterStatus?: string;
      IDH1_Status?: string;
      ATRX_Status?: string;
      TP53_Status?: string;
      TERT_PromoterStatus?: string;
      EGFR_Status?: string;
      PD_L1_Expression?: string;
      BRCA1_Status?: string;
      BRCA2_Status?: string;
      HER2_Status?: string;
      ER_Status?: string;
      PR_Status?: string;
      Ki67_Index?: number;
    };

    // Tumor characteristics
    tumor_info?: {
      Grade?: string;
      Histology?: string;
      TumorLocation?: string;
      TumorSize?: string;
      TumorStage?: string;
      NodalStage?: string;
      MetastasisStage?: string;
      TNM_Stage?: string;
    };

    // Treatment history
    treatments?: {
      RadiationTherapy?: string;
      Chemotherapy?: string;
      Surgery?: string;
      Immunotherapy?: string;
      TargetedTherapy?: string;
      HormonalTherapy?: string;
    };

    // Performance status
    performance_status?: {
      KPS_Score?: number;
      ECOG_Score?: number;
      assessment_date?: string;
    };

    // Laboratory values
    lab_values?: {
      Hemoglobin?: number;
      WBC_Count?: number;
      Platelet_Count?: number;
      Creatinine?: number;
      LDH?: number;
      Albumin?: number;
      Bilirubin?: number;
      ALT?: number;
      AST?: number;
    };

    // Pathology reports
    pathology?: {
      PathologyReport?: string;
      MolecularFindings?: string;
      IHC_Results?: Record<string, any>;
      genetic_analysis?: Record<string, any>;
    };
  };
  cancer_type: string;
  imaging_summary: {
    total_studies: number;
    total_series: number;
    total_images: number;
    modalities: string[];
    study_date_range?: {
      earliest?: string;
      latest?: string;
    };
    body_parts_examined: string[];
  };
  data_quality: {
    completeness_score: number;
    biomarker_availability: string[];
    clinical_data_richness: number;
    imaging_data_quality: number;
  };
  training_value: {
    high_priority: boolean;
    biomarker_rich: boolean;
    complete_clinical_data: boolean;
    rare_cancer_type: boolean;
    unique_characteristics: string[];
  };
  import_metadata: {
    imported_at: string;
    import_batch_id: string;
    tcia_api_version: string;
    last_updated_from_tcia?: string;
    validation_status: 'pending' | 'validated' | 'failed';
    validation_notes?: string[];
  };
}

export interface TCIAPatientCreationAttributes extends Omit<TCIAPatientAttributes, 'id'> {}

export class TCIAPatient extends Model<TCIAPatientAttributes, TCIAPatientCreationAttributes> implements TCIAPatientAttributes {
  public id!: string;
  public tcia_patient_id!: string;
  public collection!: string;
  public patient_info!: TCIAPatientAttributes['patient_info'];
  public studies!: TCIAPatientAttributes['studies'];
  public series_data?: TCIAPatientAttributes['series_data'];
  public clinical_data?: TCIAPatientAttributes['clinical_data'];
  public cancer_type!: string;
  public imaging_summary!: TCIAPatientAttributes['imaging_summary'];
  public data_quality!: TCIAPatientAttributes['data_quality'];
  public training_value!: TCIAPatientAttributes['training_value'];
  public import_metadata!: TCIAPatientAttributes['import_metadata'];

  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

export const initTCIAPatientModel = (sequelize: Sequelize) => {
  TCIAPatient.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      tcia_patient_id: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      collection: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      patient_info: {
        type: DataTypes.JSON,
        allowNull: false,
      },
      studies: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      series_data: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
      },
      clinical_data: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      cancer_type: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      imaging_summary: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {
          total_studies: 0,
          total_series: 0,
          total_images: 0,
          modalities: [],
          body_parts_examined: [],
        },
      },
      data_quality: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {
          completeness_score: 0,
          biomarker_availability: [],
          clinical_data_richness: 0,
          imaging_data_quality: 0,
        },
      },
      training_value: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {
          high_priority: false,
          biomarker_rich: false,
          complete_clinical_data: false,
          rare_cancer_type: false,
          unique_characteristics: [],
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
      modelName: 'TCIAPatient',
      tableName: 'tcia_patients',
      indexes: [
        {
          fields: ['tcia_patient_id', 'collection'],
          unique: true,
        },
        {
          fields: ['collection'],
        },
        {
          fields: ['cancer_type'],
        },
        {
          fields: ['training_value'],
          using: 'gin', // For JSON searches
        },
        {
          fields: ['clinical_data'],
          using: 'gin', // For biomarker searches
        },
      ],
    }
  );
};