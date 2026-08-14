import swaggerJsdoc from "swagger-jsdoc";

const port = process.env.PORT ?? "3000";

export const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Event Platform API",
      version: "1.0.0",
      description: "API para gerenciamento de eventos",
    },
    servers: [{ url: `http://localhost:${port}` }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
  },
  apis: [
    "./src/interfaces/http/routes/*.ts",
    "./src/interfaces/http/controllers/*.ts",
  ],
});
