import swaggerJSDoc from "swagger-jsdoc";

const swaggerSpec = swaggerJSDoc({
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Payflow Hub API",
      version: "1.0.0"
    }
  },
  apis: []
});

export default swaggerSpec;
