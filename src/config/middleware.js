/** @format */

const cors = require("cors");
const cookieParser = require("cookie-parser");
const bodyParser = require("body-parser");
const swaggerUi = require("swagger-ui-express");

const swaggerFile = require('../doc/swagger-output.json')


const configureMiddleware = (app) => {
  app.use(cors({
    origin: "*",
    methods: "GET,POST,PUT,DELETE,PATCH,OPTIONS",
    allowedHeaders: "Content-Type, Authorization"
  }));
  app.use(cookieParser());
  app.use(bodyParser.json({ limit: "10mb" }));
  app.use(bodyParser.urlencoded({ extended: true, limit: "10mb" }));

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerFile))

};

module.exports = configureMiddleware;
