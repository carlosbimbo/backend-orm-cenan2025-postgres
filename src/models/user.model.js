const { DataTypes } = require("sequelize");

module.exports = model;

function model(sequelize) {
  const attributes = {
    id: {
      type: DataTypes.UUID,      
      primaryKey: true,
    },
    username: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
    },
    password: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    dni: {
      type: DataTypes.STRING(8),
      allowNull: true,
    },
    nombape: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    lati: {
      type: DataTypes.DOUBLE,
      allowNull: true,
      validate: {
        min: -90,
        max: 90,
      },
    },
    longi: {
      type: DataTypes.DOUBLE,
      allowNull: true,
      validate: {
        min: -180,
        max: 180,
      },
    },
    altura: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    lati_viv: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    longi_viv: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    altura_viv: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    profileImage: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    expopushtoken: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },   
    email: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },   
    feccre_movil: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },   
    horacre_movil: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },   
    fecupd_movil: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },   
    horaupd_movil: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },   
    appversion: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },
    // ---- Registro ampliado de la gestante (todas aceptan NULL: las usuarias anteriores quedan sin estos datos) ----
    nrotelef: { type: DataTypes.STRING(100), allowNull: true },
    fecnaci: { type: DataTypes.STRING(10), allowNull: true },
    nivelestudio: { type: DataTypes.INTEGER, allowNull: true },
    trabaja: { type: DataTypes.INTEGER, allowNull: true },
    ccdd: { type: DataTypes.STRING(2), allowNull: true },
    ccpp: { type: DataTypes.STRING(2), allowNull: true },
    ccdi: { type: DataTypes.STRING(2), allowNull: true },
    anexo: { type: DataTypes.STRING(100), allowNull: true },
    direcuser: { type: DataTypes.STRING(500), allowNull: true },
    donde_vive: { type: DataTypes.INTEGER, allowNull: true },
    nombre_eess: { type: DataTypes.STRING(100), allowNull: true },
    nro_emba: { type: DataTypes.INTEGER, allowNull: true },
    nro_hijovivos: { type: DataTypes.INTEGER, allowNull: true },
    emba_deseado: { type: DataTypes.INTEGER, allowNull: true },
    tiene_pareja: { type: DataTypes.INTEGER, allowNull: true },
    nrosem_primer_controlgesta: { type: DataTypes.INTEGER, allowNull: true },
    descrip_suple: { type: DataTypes.STRING(200), allowNull: true },
    compro_suple: { type: DataTypes.INTEGER, allowNull: true },
    nomb_suple_compro: { type: DataTypes.STRING(100), allowNull: true },
  };

  const options = {
    freezeTableName: true, 
    timestamps: true,    
    tableName: "users",
    schema: "public",    
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  };

  return sequelize.define("users", attributes, options);
}
