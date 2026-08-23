import { DataTypes, Model, Sequelize } from 'sequelize';

export interface DataSourceAttributes {
  id: string;
  name: string;
  type: 'api' | 'web_scraping' | 'manual' | 'file_upload' | 'synthetic';
  description?: string;
  base_url?: string;
  api_endpoint?: string;
  authentication?: {
    type?: 'api_key' | 'oauth' | 'basic_auth' | 'none';
    credentials?: any;
  };
  rate_limit?: {
    requests_per_second?: number;
    requests_per_hour?: number;
    delay_between_requests?: number;
  };
  data_format: 'json' | 'xml' | 'html' | 'csv' | 'fhir' | 'other';
  fields_mapping?: Record<string, string>;
  status: 'active' | 'inactive' | 'maintenance' | 'error';
  last_sync: string;
  next_sync?: string;
  sync_frequency?: 'hourly' | 'daily' | 'weekly' | 'monthly' | 'manual';
  total_records_imported: number;
  last_import_count: number;
  error_log?: Array<{
    timestamp: string;
    error: string;
    details?: any;
  }>;
  quality_metrics?: {
    success_rate: number;
    average_response_time: number;
    data_completeness: number;
    validation_error_rate: number;
  };
  configuration: any;
}

export interface DataSourceCreationAttributes extends Omit<DataSourceAttributes, 'id'> {}

export class DataSource extends Model<DataSourceAttributes, DataSourceCreationAttributes> implements DataSourceAttributes {
  public id!: string;
  public name!: string;
  public type!: DataSourceAttributes['type'];
  public description?: string;
  public base_url?: string;
  public api_endpoint?: string;
  public authentication?: DataSourceAttributes['authentication'];
  public rate_limit?: DataSourceAttributes['rate_limit'];
  public data_format!: DataSourceAttributes['data_format'];
  public fields_mapping?: Record<string, string>;
  public status!: DataSourceAttributes['status'];
  public last_sync!: string;
  public next_sync?: string;
  public sync_frequency?: DataSourceAttributes['sync_frequency'];
  public total_records_imported!: number;
  public last_import_count!: number;
  public error_log?: DataSourceAttributes['error_log'];
  public quality_metrics?: DataSourceAttributes['quality_metrics'];
  public configuration!: any;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

export const initDataSourceModel = (sequelize: Sequelize) => {
  DataSource.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      type: {
        type: DataTypes.ENUM('api', 'web_scraping', 'manual', 'file_upload', 'synthetic'),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      base_url: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      api_endpoint: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      authentication: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      rate_limit: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      data_format: {
        type: DataTypes.ENUM('json', 'xml', 'html', 'csv', 'fhir', 'other'),
        allowNull: false,
      },
      fields_mapping: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'maintenance', 'error'),
        allowNull: false,
        defaultValue: 'active',
      },
      last_sync: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      next_sync: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      sync_frequency: {
        type: DataTypes.ENUM('hourly', 'daily', 'weekly', 'monthly', 'manual'),
        allowNull: true,
      },
      total_records_imported: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      last_import_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      error_log: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
      },
      quality_metrics: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      configuration: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
      },
    },
    {
      sequelize,
      modelName: 'DataSource',
      tableName: 'data_sources',
    }
  );
};