import { DataTypes, Model, Sequelize } from 'sequelize';

export interface BiomarkerAttributes {
  id: string;
  name: string;
  category: 'protein' | 'gene' | 'mutation' | 'expression' | 'other';
  description?: string;
  test_method?: string;
  normal_range?: {
    min?: number;
    max?: number;
    unit?: string;
    interpretation?: string;
  };
  clinical_significance: string[];
  associated_conditions: string[];
  therapeutic_targets: string[];
  synonyms: string[];
  external_ids: {
    hgnc_id?: string;
    ncbi_gene_id?: string;
    uniprot_id?: string;
    cosmic_id?: string;
  };
  references: Array<{
    pmid?: string;
    doi?: string;
    title?: string;
    authors?: string;
  }>;
  last_updated: string;
}

export interface BiomarkerCreationAttributes extends Omit<BiomarkerAttributes, 'id'> {}

export class Biomarker extends Model<BiomarkerAttributes, BiomarkerCreationAttributes> implements BiomarkerAttributes {
  public id!: string;
  public name!: string;
  public category!: BiomarkerAttributes['category'];
  public description?: string;
  public test_method?: string;
  public normal_range?: BiomarkerAttributes['normal_range'];
  public clinical_significance!: string[];
  public associated_conditions!: string[];
  public therapeutic_targets!: string[];
  public synonyms!: string[];
  public external_ids!: BiomarkerAttributes['external_ids'];
  public references!: BiomarkerAttributes['references'];
  public last_updated!: string;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

export const initBiomarkerModel = (sequelize: Sequelize) => {
  Biomarker.init(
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
      category: {
        type: DataTypes.ENUM('protein', 'gene', 'mutation', 'expression', 'other'),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      test_method: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      normal_range: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      clinical_significance: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      associated_conditions: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      therapeutic_targets: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      synonyms: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      external_ids: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
      },
      references: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      last_updated: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      sequelize,
      modelName: 'Biomarker',
      tableName: 'biomarkers',
    }
  );
};