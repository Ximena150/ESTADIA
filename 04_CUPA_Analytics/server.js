import express from "express";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import path from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const port = Number(process.env.PORT || 3000);
const model = process.env.GEMINI_MODEL || "gemini-4-hydrogen";

app.use(express.json({ limit: "100kb" }));
app.use(express.static(__dirname, { dotfiles: "ignore", index: "index.html" }));

app.get("/api/health", (_req, res) => {
 res.json({ ok: true, apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY), model });
});


app.post("/api/executive-report", async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: "Falta configurar GEMINI_API_KEY en el archivo .env."
    });
  }

  const data = req.body;

  if (
    !data ||
    typeof data !== "object" ||
    !data.estructura ||
    !Array.isArray(data.resumenVariablesNumericas)
  ) {
    return res.status(400).json({
      error: "El resumen estadístico enviado no tiene el formato esperado."
    });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY
    });

    const instructions = `Eres un analista de datos institucional que redacta informes ejecutivos en español claro, formal y preciso para una organización de participación ciudadana.

    Redacta un informe completo con estas secciones:

    # Informe ejecutivo
    ## 1. Introducción y objetivo
    ## 2. Descripción y alcance de la base
    ## 3. Calidad y limitaciones de los datos
    ## 4. Metodología de análisis
    ## 5. Resultados estadísticos
    ## 6. Interpretación de la gráfica seleccionada
    ## 7. Hallazgos principales
    ## 8. Conclusiones
    ## 9. Recomendaciones

    Usa únicamente cifras incluidas en el resumen recibido.
    No inventes cifras, periodos, ubicaciones ni causas.
    Distingue hechos observados de posibles explicaciones.
    Si no se proporciona periodo, indícalo.
    No afirmes que los datos representan a toda la población sin evidencia.
    Evita repetir cifras sin interpretarlas.
    Redacta un documento sustantivo y profesional.`;

    const response = await ai.models.generateContent({
      model,
      contents:
        instructions +
        "\n\nDatos de CUPA Analytics:\n" +
        JSON.stringify(data, null, 2)
    });

    const report = response.text?.trim();

    if (!report) {
      return res.status(502).json({
        error: "Gemini no devolvió texto para el informe."
      });
    }

    return res.json({
      report,
      model
    });

  } catch (error) {
    console.error("Error de Gemini:", {
      message: error?.message,
      status: error?.status,
      code: error?.code
    });

    return res.status(500).json({
      error: "No se pudo generar el informe con Gemini. Revisa la terminal."
    });
  }
});


app.listen(port, () => {
  console.log(`CUPA Analytics disponible en http://localhost:${port}`);
  console.log(`Modelo configurado: ${model}`);
  if (!process.env.GEMINI_API_KEY) console.log("Falta GEMINI_API_KEY. Configura tu clave en .env.");
});
