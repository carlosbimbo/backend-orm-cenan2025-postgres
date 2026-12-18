const db = require("../config/db");
const { sanitizeEmptyValues } = require("../utils/sanitizeEmptyValues");

/**
 * Elimina propiedades con valores null, undefined o "".
 */
function cleanObject(obj) {
  return Object.fromEntries(
    Object.entries(obj).filter(
      ([, v]) => v !== null && v !== undefined && v !== ""
    )
  );
}

/**
 * Elimina secciones vacías u objetos vacíos.
 */
function cleanSection(section) {
  if (!section || Object.keys(section).length === 0) return undefined;
  if (Array.isArray(section) && section.length === 0) return undefined;
  return section;
}

const updateExpoPushTokenById = async (userId, expopushtoken) => {
  if (!userId) {
    throw new Error("El parámetro userId es obligatorio");
  }

  if (!expopushtoken) {
    throw new Error("El parámetro expopushtoken es obligatorio");
  }

  await db.User.update(
    { expopushtoken },
    {
      where: { id: userId },
      silent: false, 
    }
  );

  return await db.User.findByPk(userId, {
    attributes: ["id", "username", "expopushtoken", "updated_at"],
  });
};

const getAll = async () => {
  return await db.User.findAll();
};

const findUserById = async (id) => {
  return await db.User.findByPk(id);
};

const createUser = async (data) => {
  const cleanData = sanitizeEmptyValues(data);
  const newUser = await db.User.create(cleanData);
  return newUser;
};

const updateUser = async (data) => {
  const cleanData = sanitizeEmptyValues(data);  
  // Un celular que aún no tiene token (NULL) NO debe borrar el token que el servidor ya tiene: las notificaciones dejarían de llegar
  if (cleanData.expopushtoken === null || cleanData.expopushtoken === undefined) delete cleanData.expopushtoken;
  // Registro ampliado: una versión anterior de la app (que no envía estos campos) no debe borrar lo ya registrado
  for (const [col] of require("../config/usersColumns").COLUMNS) {
    if (cleanData[col] === null || cleanData[col] === undefined) delete cleanData[col];
  }
  const { id } = cleanData;
  if (!id) {
    throw new Error("El campo 'id' es obligatorio para actualizar un usuario");
  }
  
  await db.User.update(cleanData, {
    where: { id },
  });
  
  const updatedUser = await db.User.findByPk(id);
  return updatedUser;
};

const saveOrUpdateUser = async (data) => {
  try {
    const { username } = data;

    if (username === undefined || username === null) {
      throw new Error("El campo 'id' es obligatorio para guardar o actualizar el usuario");
    }

    //const existingUser = await findUserById(id);
    const existingUser = await findUserByName(username);
    console.log('existingUser saveorudp username2910: ',existingUser)
        
    if (existingUser) {
      const userId = existingUser.id;
      console.log('existingUser suxxxx userId: ',userId);

      const updatedData = { ...data, id: userId };
      console.log("🟡 Actualizando usuario existente con username:", username);
      return await updateUser(updatedData);
    } else {
      console.log("🟢 No se encontró usuario con username:", username, "→ creando nuevo registro");
      return await createUser(data);
    }

  } catch (error) {
    console.error("🔴 Error en saveOrUpdateUser:", error.message);
    throw error;
  }
};

const saveOrUpdateUserArray = async (dataArray) => {
  try {    
    if (!Array.isArray(dataArray)) {
      throw new Error("El parámetro recibido no es un array de Usuarios");
    }
    const results = [];    
    for (const data of dataArray) {
      try {
        const { id,username } = data;
        console.log("📦 Procesando registro:", data);
        console.log("🔑 ID:", id);

        if (id === undefined || id === null) {
          throw new Error("El campo 'id' es obligatorio para guardar o actualizar");
        }

        if (username === undefined || username === null) {
          throw new Error("El campo 'username' es obligatorio para guardar o actualizar el usuario");
        }

        const existingUser = await findUserByName(username);

        if (existingUser) {
          console.log("🟡 Actualizando Usuario existente con ID:", id);
          const updated = await updateUser(data);
          results.push({ id, action: "updated", data: updated });
        } else {
          console.log("🟢 Creando nuevo Usuario con ID:", id);
          const created = await createUser(data);
          results.push({ id, action: "created", data: created });
        }
      } catch (innerError) {
        // Si un registro falla, lo capturamos pero seguimos con los demás
        console.error("🔴 Error procesando registro:", innerError.message);
        results.push({ error: innerError.message, data });
      }
    }

    return results;
  } catch (error) {
    console.error("🔥 Error general en saveOrUpdateUserArray:", error.message);
    throw error;
  }
};

const deleteUser = async (id) => {              
  await db.User.destroy({
    where: { id: id },
  });
};

const findUserByName = async (username) => {
  console.log('username : ' + username )
  return await db.User.findOne({
    where: {
      username: username,
    }
  });
};

//comment 19052026
/*
const findUserByUserandPassword = async (username,password) => {
  console.log('username : ' + username + ' - password : ' + password )
  return await db.User.findOne({
    where: {
      username: username,
      password: password,
    }
  });
};
*/

const { where, fn, col } = db.Sequelize;
const findUserByUserandPassword = async (username, password) => {
  const cleanUsername = username.trim().toLowerCase();

  return await db.User.findOne({
    where: {
      [db.Sequelize.Op.and]: [
        where(fn('lower', col('username')), cleanUsername),
        { password }
      ]
    }
  });
};

/*
const findUserByUserandPassword = async (username, password) => {
  console.log('usernamezz : ' + username + ' - password : ' + password); 
  const cleanUsername = username.trim().toLowerCase();
  return await db.User.findOne({
    where: {
      username: db.Sequelize.where(
        db.Sequelize.fn('lower', Sequelize.col('username')),
        cleanUsername
      ),
      password: password,
    }
  });
};
*/

const execquery = async () => {
  //const newUser = await db.sequelize.query("SELECT * FROM User", { type: QueryTypes.SELECT });
  //return newUser[0];
  //return await db.sequelize.query("SELECT * FROM User", { type: QueryTypes.SELECT });

  //salioo 03022024
  //const newUser = await db.sequelize.query("SELECT * FROM User where Id = $Id", { bind: { Id: 3 },type: db.sequelize.QueryTypes.SELECT });
  //return newUser;

  const newUser = await db.sequelize.query("exec SP_AUTH_LOGIN_USER_01 $Id,$name ", { bind: { id: 3,name: 'Wilder Chaveta22' },type: db.sequelize.QueryTypes.SELECT });
  return newUser;

};

const getUserDataByUsername = async (username) => {
  try {

    const cleanUsername = username.trim().toLowerCase();

    const user = await db.User.findOne({
      where: db.Sequelize.where(
        db.Sequelize.fn('lower', db.Sequelize.col('username')),
        cleanUsername
      ),
    /*const user = await db.User.findOne({
      where: { username },*/
      include: [
        { model: db.T05_etapagesta, as: "etapasGestacionales", required: false, separate: true },
        { model: db.T05_regisevent, as: "registroEventos", required: false, separate: true },
        { model: db.T05_suplement, as: "registroSuplementos", required: false, separate: true },
        { model: db.T05_agenda_gestacional, as: "agendaGestacional", required: false, separate: true },
        { model: db.T05_dias_gestacion, as: "diasGestacion", required: false, separate: true },
        { model: db.T05_regishemoglo, as: "registroHemoglo", required: false, separate: true },
        { model: db.T05_valoracionmenu, as: "valoracionMenu", required: false, separate: true },
      ],
    });

    if (!user) return null;

    const userInfo = {
      usuarios: [
        cleanObject({
          id: user.id,
          username: user.username,
          password: user.password,
          dni: user.dni,
          nombape: user.nombape,
          lati: user.lati,
          longi: user.longi,
          altura: user.altura,
          lati_viv: user.lati_viv,
          longi_viv: user.longi_viv,
          altura_viv: user.altura_viv,
          profileImage: user.profileImage ?? user.profileimage,
          email: user.email,
          feccre_movil: user.feccre_movil,
          horacre_movil: user.horacre_movil,
          fecupd_movil: user.fecupd_movil,
          horaupd_movil: user.horaupd_movil,
          appversion: user.appversion,
          // registro ampliado
          nrotelef: user.nrotelef,
          fecnaci: user.fecnaci,
          nivelestudio: user.nivelestudio,
          trabaja: user.trabaja,
          ccdd: user.ccdd,
          ccpp: user.ccpp,
          ccdi: user.ccdi,
          anexo: user.anexo,
          direcuser: user.direcuser,
          donde_vive: user.donde_vive,
          nombre_eess: user.nombre_eess,
          nro_emba: user.nro_emba,
          nro_hijovivos: user.nro_hijovivos,
          emba_deseado: user.emba_deseado,
          tiene_pareja: user.tiene_pareja,
          nrosem_primer_controlgesta: user.nrosem_primer_controlgesta,
          descrip_suple: user.descrip_suple,
          compro_suple: user.compro_suple,
          nomb_suple_compro: user.nomb_suple_compro,
        }),
      ],
      _cantidad: user ? 1 : 0,
    };   
    
    const etapaGesta =
      user.etapasGestacionales && user.etapasGestacionales.length > 0
        ? {
            etapagesta: user.etapasGestacionales.map((g) =>
              cleanObject({
                id: g.id,
                opcgesta: g.opcgesta,
                fur: g.fur,
                fec_proba_parto: g.fec_proba_parto,
                eco_nro_sem_emb: g.eco_nro_sem_emb,
                eco_nro_dias_emb: g.eco_nro_dias_emb,
                hemoglo: g.hemoglo,
                calcu_nrosema: g.calcu_nrosema,
                calcu_nrodias: g.calcu_nrodias,
                calcu_nrodias_parto: g.calcu_nrodias_parto,
                calcu_fecaprox_parto: g.calcu_fecaprox_parto,
                eco_fechaori: g.eco_fechaori,
                nroseman_real: g.nroseman_real,
                feccre_movil: g.feccre_movil,
                horacre_movil: g.horacre_movil,
                fecupd_movil: g.fecupd_movil,
                horaupd_movil: g.horaupd_movil,
                appversion: g.appversion,
              })
            ),
            _cantidad: user.etapasGestacionales.length,
          }
        : undefined; 
    
    const eventos =
      user.registroEventos && user.registroEventos.length > 0
        ? {
            eventos: user.registroEventos.map((e) =>
              cleanObject({
                ideven: e.ideven,
                iduser: e.iduser,
                tipo: e.tipo,
                fecha: e.fecha,
                hora: e.hora,
                descrip: e.descrip,
                alarma: e.alarma,
                estado: e.estado,
              })
            ),
            _cantidad: user.registroEventos.length,
          }
        : undefined;

  const hemoglobinas =
      user.registroHemoglo && user.registroHemoglo.length > 0
        ? {
              hemoglobinas: user.registroHemoglo.map((e) =>
                cleanObject({
                  idh: e.idh,
                  iduser: e.iduser,
                  hemo: e.hemo,
                  fecha: e.fecha,
                  hora: e.hora,
                  lat: e.lat,
                  long: e.long,
                  altu: e.altu,
                  estado: e.estado,
                  obs: e.obs,
                  feccre_movil: e.feccre_movil,
                  horacre_movil: e.horacre_movil,                  
                  appversion: e.appversion,
                })
              ),
              _cantidad: user.registroHemoglo.length,
            }
          : undefined;
    
    const suplementos =
      user.registroSuplementos && user.registroSuplementos.length > 0
        ? {
            suplement: user.registroSuplementos.map((s) =>
              cleanObject({
                idsuple: s.idsuple,
                iduser: s.iduser,
                fecha: s.fecha,
                tipo_suple: s.tipo_suple,
                foto: s.foto,
                nro_sema: s.nro_sema,
                destinationUri: s.destinationuri ?? s.destinationUri,
                feccre_movil: s.feccre_movil,
                horacre_movil: s.horacre_movil,
                fecupd_movil: s.fecupd_movil,
                horaupd_movil: s.horaupd_movil,
                appversion: s.appversion,
              })
            ),
            _cantidad: user.registroSuplementos.length,
          }
        : undefined;
    
    const agendaGestacional =
      user.agendaGestacional && user.agendaGestacional.length > 0
        ? {
              agendaGestacional: user.agendaGestacional.map((a) =>
                cleanObject({
                  id: a.id,
                  nrosem: a.nrosem,
                  fec_marker: a.fec_marker,
                })
              ),
              _cantidad: user.agendaGestacional.length,
            }
          : undefined;    
          
        const diasGestacion =
          user.diasGestacion && user.diasGestacion.length > 0
            ? {
              diasGestacion: user.diasGestacion.map((d) =>
                    cleanObject({
                      id_diasg: d.id_diasg,
                      iduser: d.iduser,
                      nroseman: d.nroseman,
                      fec_seman: d.fec_seman,
                      fec_diagesta: d.fec_diagesta,
                      feccre_movil: d.feccre_movil,
                      horacre_movil: d.horacre_movil,                   
                      appversion: d.appversion,
                      video_asignado: d.video_asignado,                    
                    })
                  ),
                  _cantidad: user.diasGestacion.length,
                }
              : undefined;
            
    const valoraMenu =
        user.valoracionMenu && user.valoracionMenu.length > 0
          ? {
            valoracionMenu: user.valoracionMenu.map((d) =>
                  cleanObject({
                    iduser: d.iduser,
                    idmenu: d.idmenu,
                    flag_valora: d.flag_valora,
                    feccre_movil: d.feccre_movil,
                    horacre_movil: d.horacre_movil,
                    fecupd_movil: d.fecupd_movil,
                    horaupd_movil: d.horaupd_movil,                   
                    appversion: d.appversion,                                     
                  })
                ),
                _cantidad: user.valoracionMenu.length,
              }
            : undefined;

    const CENAN2025 = cleanObject({
      ...(etapaGesta && { t_05_etapa_gestacional: etapaGesta }),
      ...(userInfo && { users: userInfo }),
      ...(eventos && { t_05_registro_eventos: eventos }),
      ...(hemoglobinas && { t_05_registro_hemoglobina: hemoglobinas }),      
      ...(suplementos && { t_05_registro_suplementos: suplementos }),
      ...(agendaGestacional && { t_05_agenda_gestacional: agendaGestacional }),
      ...(diasGestacion && { t_05_dias_gestacion: diasGestacion }),
      ...(valoraMenu && { t_05_valoracion_ruleta_menu: valoraMenu }),
    });

    return { CENAN2025 };
  } catch (error) {
    console.error("❌ Error al obtener datos del usuario:", error);
    throw new Error("Error interno al obtener los datos del usuario");
  }
};

//retrieve userdata by email 04072026
const getUserDataByEmail = async (email) => {
  try {

    const cleanEmail = email.trim().toLowerCase();

    const user = await db.User.findOne({
      where: db.Sequelize.where(
        db.Sequelize.fn('lower', db.Sequelize.col('email')),
        cleanEmail
      ),
    /*const user = await db.User.findOne({
      where: { username },*/
      // separate: true (igual que getUserDataByUsername): consultas separadas en vez de un JOIN gigante. El JOIN fallaba con
      // "operator does not exist: uuid = text" (t_05_valoracion_ruleta_menu.iduser es texto y users.id es uuid) y además
      // multiplicaba las filas (eventos x suplementos x hemoglobinas...).
      include: [
        { model: db.T05_etapagesta, as: "etapasGestacionales", required: false, separate: true },
        { model: db.T05_regisevent, as: "registroEventos", required: false, separate: true },
        { model: db.T05_suplement, as: "registroSuplementos", required: false, separate: true },
        { model: db.T05_agenda_gestacional, as: "agendaGestacional", required: false, separate: true },
        { model: db.T05_dias_gestacion, as: "diasGestacion", required: false, separate: true },
        { model: db.T05_regishemoglo, as: "registroHemoglo", required: false, separate: true },
        { model: db.T05_valoracionmenu, as: "valoracionMenu", required: false, separate: true },
      ],
    });

    if (!user) return null;

    const userInfo = {
      usuarios: [
        cleanObject({
          id: user.id,
          username: user.username,
          password: user.password,
          dni: user.dni,
          nombape: user.nombape,
          lati: user.lati,
          longi: user.longi,
          altura: user.altura,
          lati_viv: user.lati_viv,
          longi_viv: user.longi_viv,
          altura_viv: user.altura_viv,
          profileImage: user.profileImage ?? user.profileimage,
          email: user.email,
          feccre_movil: user.feccre_movil,
          horacre_movil: user.horacre_movil,
          fecupd_movil: user.fecupd_movil,
          horaupd_movil: user.horaupd_movil,
          appversion: user.appversion,
          // registro ampliado
          nrotelef: user.nrotelef,
          fecnaci: user.fecnaci,
          nivelestudio: user.nivelestudio,
          trabaja: user.trabaja,
          ccdd: user.ccdd,
          ccpp: user.ccpp,
          ccdi: user.ccdi,
          anexo: user.anexo,
          direcuser: user.direcuser,
          donde_vive: user.donde_vive,
          nombre_eess: user.nombre_eess,
          nro_emba: user.nro_emba,
          nro_hijovivos: user.nro_hijovivos,
          emba_deseado: user.emba_deseado,
          tiene_pareja: user.tiene_pareja,
          nrosem_primer_controlgesta: user.nrosem_primer_controlgesta,
          descrip_suple: user.descrip_suple,
          compro_suple: user.compro_suple,
          nomb_suple_compro: user.nomb_suple_compro,
        }),
      ],
      _cantidad: user ? 1 : 0,
    };   
    
    const etapaGesta =
      user.etapasGestacionales && user.etapasGestacionales.length > 0
        ? {
            etapagesta: user.etapasGestacionales.map((g) =>
              cleanObject({
                id: g.id,
                opcgesta: g.opcgesta,
                fur: g.fur,
                fec_proba_parto: g.fec_proba_parto,
                eco_nro_sem_emb: g.eco_nro_sem_emb,
                eco_nro_dias_emb: g.eco_nro_dias_emb,
                hemoglo: g.hemoglo,
                calcu_nrosema: g.calcu_nrosema,
                calcu_nrodias: g.calcu_nrodias,
                calcu_nrodias_parto: g.calcu_nrodias_parto,
                calcu_fecaprox_parto: g.calcu_fecaprox_parto,
                eco_fechaori: g.eco_fechaori,
                nroseman_real: g.nroseman_real,
                feccre_movil: g.feccre_movil,
                horacre_movil: g.horacre_movil,
                fecupd_movil: g.fecupd_movil,
                horaupd_movil: g.horaupd_movil,
                appversion: g.appversion,
              })
            ),
            _cantidad: user.etapasGestacionales.length,
          }
        : undefined; 
    
    const eventos =
      user.registroEventos && user.registroEventos.length > 0
        ? {
            eventos: user.registroEventos.map((e) =>
              cleanObject({
                ideven: e.ideven,
                iduser: e.iduser,
                tipo: e.tipo,
                fecha: e.fecha,
                hora: e.hora,
                descrip: e.descrip,
                alarma: e.alarma,
                estado: e.estado,
              })
            ),
            _cantidad: user.registroEventos.length,
          }
        : undefined;

  const hemoglobinas =
      user.registroHemoglo && user.registroHemoglo.length > 0
        ? {
              hemoglobinas: user.registroHemoglo.map((e) =>
                cleanObject({
                  idh: e.idh,
                  iduser: e.iduser,
                  hemo: e.hemo,
                  fecha: e.fecha,
                  hora: e.hora,
                  lat: e.lat,
                  long: e.long,
                  altu: e.altu,
                  estado: e.estado,
                  obs: e.obs,
                  feccre_movil: e.feccre_movil,
                  horacre_movil: e.horacre_movil,                  
                  appversion: e.appversion,
                })
              ),
              _cantidad: user.registroHemoglo.length,
            }
          : undefined;
    
    const suplementos =
      user.registroSuplementos && user.registroSuplementos.length > 0
        ? {
            suplement: user.registroSuplementos.map((s) =>
              cleanObject({
                idsuple: s.idsuple,
                iduser: s.iduser,
                fecha: s.fecha,
                tipo_suple: s.tipo_suple,
                foto: s.foto,
                nro_sema: s.nro_sema,
                destinationUri: s.destinationuri ?? s.destinationUri,
                feccre_movil: s.feccre_movil,
                horacre_movil: s.horacre_movil,
                fecupd_movil: s.fecupd_movil,
                horaupd_movil: s.horaupd_movil,
                appversion: s.appversion,
              })
            ),
            _cantidad: user.registroSuplementos.length,
          }
        : undefined;
    
    const agendaGestacional =
      user.agendaGestacional && user.agendaGestacional.length > 0
        ? {
              agendaGestacional: user.agendaGestacional.map((a) =>
                cleanObject({
                  id: a.id,
                  nrosem: a.nrosem,
                  fec_marker: a.fec_marker,
                })
              ),
              _cantidad: user.agendaGestacional.length,
            }
          : undefined; 

    const diasGestacion =
        user.diasGestacion && user.diasGestacion.length > 0
          ? {
              diasGestacion: user.diasGestacion.map((d) =>
                  cleanObject({
                    id_diasg: d.id_diasg,
                    iduser: d.iduser,
                    nroseman: d.nroseman,
                    fec_seman: d.fec_seman,
                    fec_diagesta: d.fec_diagesta,
                    feccre_movil: d.feccre_movil,
                    horacre_movil: d.horacre_movil,                   
                    appversion: d.appversion,
                    video_asignado: d.video_asignado,
                  })
                ),
                _cantidad: user.diasGestacion.length,
              }
            : undefined;

    const valoraMenu =
            user.valoracionMenu && user.valoracionMenu.length > 0
              ? {
                valoracionMenu: user.valoracionMenu.map((d) =>
                      cleanObject({
                        iduser: d.iduser,
                        idmenu: d.idmenu,
                        flag_valora: d.flag_valora,
                        feccre_movil: d.feccre_movil,
                        horacre_movil: d.horacre_movil,
                        fecupd_movil: d.fecupd_movil,
                        horaupd_movil: d.horaupd_movil,                   
                        appversion: d.appversion,                                     
                      })
                    ),
                    _cantidad: user.valoracionMenu.length,
                  }
                : undefined;            

    const CENAN2025 = cleanObject({
      ...(etapaGesta && { t_05_etapa_gestacional: etapaGesta }),
      ...(userInfo && { users: userInfo }),
      ...(eventos && { t_05_registro_eventos: eventos }),
      ...(hemoglobinas && { t_05_registro_hemoglobina: hemoglobinas }),      
      ...(suplementos && { t_05_registro_suplementos: suplementos }),
      ...(agendaGestacional && { t_05_agenda_gestacional: agendaGestacional }),
      ...(diasGestacion && { t_05_dias_gestacion: diasGestacion }),
      ...(valoraMenu && { t_05_valoracion_ruleta_menu: valoraMenu }),
    });

    return { CENAN2025 };
  } catch (error) {
    console.error("❌ Error al obtener datos del usuario por email:", error);
    throw new Error("Error interno al obtener los datos del usuario por email");
  }
};
//fin retrieve userdata by email 04072026

//add 29092026
const updateExpoPushTokenByUsername = async (username, expopushtoken) => {
  if (!username) {
    throw new Error("El parámetro username es obligatorio");
  }

  if (!expopushtoken) {
    throw new Error("El parámetro expopushtoken es obligatorio");
  }

  const cleanUsername = username.trim().toLowerCase();

  const [affectedRows] = await db.User.update(
    { 
      expopushtoken,
      updated_at: db.Sequelize.literal("now() AT TIME ZONE 'America/Lima'")
    },
    {
      where: db.Sequelize.where(
        db.Sequelize.fn('lower', db.Sequelize.col('username')),
        cleanUsername
      ),
      silent: false,
    }
  );

  if (affectedRows === 0) {
    throw new Error("Usuario no encontrado o no se pudo actualizar");
  }

  return await db.User.findOne({
    where: db.Sequelize.where(
      db.Sequelize.fn('lower', db.Sequelize.col('username')),
      cleanUsername
    ),
    attributes: ["id", "username", "expopushtoken", "updated_at"],
  });
};

module.exports = {
  getAll,
  findUserById,
  createUser,
  updateUser,
  deleteUser,
  findUserByName,
  findUserByUserandPassword,
  execquery,
  saveOrUpdateUser,
  getUserDataByUsername,
  saveOrUpdateUserArray,
  updateExpoPushTokenById,
  getUserDataByEmail,
  updateExpoPushTokenByUsername,
};