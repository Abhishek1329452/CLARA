import { DataTypes, Model, Sequelize } from 'sequelize';

export interface UserAttributes {
  id: string;
  clerk_id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  role: 'patient' | 'doctor' | 'admin' | 'researcher';
  profile_image_url?: string;
  phone_number?: string;
  organization?: string;
  specialization?: string;
  license_number?: string;
  preferences: Record<string, any>;
  language: string;
  timezone: string;
  last_active: Date;
  is_active: boolean;
}

export interface UserCreationAttributes extends Omit<UserAttributes, 'id'> {}

export class User extends Model<UserAttributes, UserCreationAttributes> implements UserAttributes {
  public id!: string;
  public clerk_id!: string;
  public email!: string;
  public first_name?: string;
  public last_name?: string;
  public role!: 'patient' | 'doctor' | 'admin' | 'researcher';
  public profile_image_url?: string;
  public phone_number?: string;
  public organization?: string;
  public specialization?: string;
  public license_number?: string;
  public preferences!: Record<string, any>;
  public language!: string;
  public timezone!: string;
  public last_active!: Date;
  public is_active!: boolean;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

export const initUserModel = (sequelize: Sequelize) => {
  User.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      clerk_id: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        validate: {
          isEmail: true,
        },
      },
      first_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      last_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      role: {
        type: DataTypes.ENUM('patient', 'doctor', 'admin', 'researcher'),
        allowNull: false,
        defaultValue: 'patient',
      },
      profile_image_url: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      phone_number: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      organization: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      specialization: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      license_number: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      preferences: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
      },
      language: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'en',
      },
      timezone: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'UTC',
      },
      last_active: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      sequelize,
      modelName: 'User',
      tableName: 'users',
    }
  );
};