import { DataTypes, Model, Sequelize } from 'sequelize';

export interface UploadedFileAttributes {
  id: string;
  patient_id: string | null;
  filename: string;
  original_name?: string;
  file_type?: 'fhir_json' | 'fhir_xml' | 'pdf_pathology_report' | 'handwritten_prescription' | 'pdf_medical_record' | 'image_document' | 'dicom' | 'lab_report' | 'genomic_data';
  file_size: number;
  mime_type: string;
  file_path: string;
  upload_date: Date;
  processing_status: 'pending' | 'processing' | 'completed' | 'failed';
  extracted_data?: Record<string, any>;
  confidence_score?: number;
  extraction_errors?: string[];
  processing_result?: {
    extracted_text?: string;
    structured_data?: Record<string, any>;
    confidence_scores?: Record<string, number>;
    detected_language?: string;
    ocr_confidence?: number;
  };
  metadata?: {
    upload_source?: 'drag_drop' | 'voice_input' | 'api_upload';
    user_annotations?: string[];
    processing_time_ms?: number;
    file_hash?: string;
  };
  fhir_data?: {
    resource_type?: string;
    patient_reference?: string;
    observations?: Array<Record<string, any>>;
    conditions?: Array<Record<string, any>>;
    medications?: Array<Record<string, any>>;
  };
  pathology_data?: {
    specimen_type?: string;
    diagnosis?: string;
    tumor_markers?: Record<string, any>;
    histology?: string;
    grade?: string;
    stage?: string;
    biomarkers?: Array<Record<string, any>>;
    recommendations?: string[];
  };
  prescription_data?: {
    medications?: Array<{
      name: string;
      dosage?: string;
      frequency?: string;
      route?: string;
      duration?: string;
      instructions?: string;
    }>;
    prescriber?: {
      name?: string;
      license?: string;
      contact?: string;
    };
    pharmacy_instructions?: string;
    date_prescribed?: string;
    refills?: number;
  };
}

export interface UploadedFileCreationAttributes extends Omit<UploadedFileAttributes, 'id'> {}

export class UploadedFile extends Model<UploadedFileAttributes, UploadedFileCreationAttributes> implements UploadedFileAttributes {
  public id!: string;
  public patient_id!: string | null;
  public filename!: string;
  public original_name?: string;
  public file_type?: UploadedFileAttributes['file_type'];
  public file_size!: number;
  public mime_type!: string;
  public file_path!: string;
  public upload_date!: Date;
  public processing_status!: UploadedFileAttributes['processing_status'];
  public extracted_data?: Record<string, any>;
  public confidence_score?: number;
  public extraction_errors?: string[];
  public processing_result?: UploadedFileAttributes['processing_result'];
  public metadata?: UploadedFileAttributes['metadata'];
  public fhir_data?: UploadedFileAttributes['fhir_data'];
  public pathology_data?: UploadedFileAttributes['pathology_data'];
  public prescription_data?: UploadedFileAttributes['prescription_data'];

  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

export const initUploadedFileModel = (sequelize: Sequelize) => {
  UploadedFile.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      patient_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: 'patients',
          key: 'id',
        },
      },
      filename: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      original_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      file_type: {
        type: DataTypes.ENUM(
          'fhir_json',
          'fhir_xml',
          'pdf_pathology_report',
          'handwritten_prescription',
          'pdf_medical_record',
          'image_document',
          'dicom',
          'lab_report',
          'genomic_data'
        ),
        allowNull: true,
      },
      upload_date: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      extracted_data: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      confidence_score: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      extraction_errors: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
      },
      file_size: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      mime_type: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      file_path: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      processing_status: {
        type: DataTypes.ENUM('pending', 'processing', 'completed', 'failed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      processing_result: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      metadata: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: {
          upload_source: 'api_upload',
          user_annotations: [],
        },
      },
      fhir_data: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      pathology_data: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      prescription_data: {
        type: DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'UploadedFile',
      tableName: 'uploaded_files',
      indexes: [
        {
          fields: ['patient_id'],
        },
        {
          fields: ['file_type'],
        },
        {
          fields: ['processing_status'],
        },
      ],
    }
  );
};