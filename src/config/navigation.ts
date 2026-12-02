// C-17: la palabra de autorización ya no vive en el código (ni en el bundle del cliente).
// Configúrala como variable de entorno de servidor SOFIAA_AUTH_WORD (marcada Sensitive).
export const AUTH_WORD = (process.env.SOFIAA_AUTH_WORD ?? "").toLowerCase();

export const DESTINATIONS: Record<string, { label: string; url: string; free: boolean }> = {
  portfolio: { label: "Portfolio de Abrahan",  url: "https://benjacobcurrutia.myportfolio.com/",                                                            free: true  },
  linkedin:  { label: "LinkedIn de Abrahan",   url: "https://www.linkedin.com/in/abrahan-benjacob-cruz-urrutia-53181373/",                                  free: true  },
  facebook:  { label: "Facebook de Abrahan",   url: "https://www.facebook.com/share/1LMR9YGjn6/?mibextid=wwXIfr",                                          free: true  },
  instagram: { label: "Instagram de Abrahan",  url: "https://www.instagram.com/benjacob_urrutia?igsh=NHhpemk3bHhwOWY3&utm_source=qr",                      free: true  },
};

export const INTERNAL_ROUTES: Record<string, string> = {
  "/":                  "Chat principal SOFIAA",
  "/servicios":         "Servicios (SOFIAA LAB, PASCALL, BERRYWORKS)",
  "/quienes-somos":     "Quiénes somos",
  "/contacto":          "Contacto",
  "/tec-bi":            "TEC BI — Dashboard principal",
  "/tec-bi/proyectos":  "TEC BI — Proyectos",
  "/tec-bi/briefs":     "TEC BI — Briefs",
  "/tec-bi/empleados":  "TEC BI — Empleados",
  "/tec-bi/proveedores":"TEC BI — Proveedores",
  "/tec-bi/clientes":   "TEC BI — Clientes Internos",
  "/tec-bi/evaluaciones":"TEC BI — Evaluaciones",
  "/tec-bi/analisis":   "TEC BI — Análisis de Costos",
  "/tec-bi/roi":        "TEC BI — Simulador ROI",
  "/por-que-sofiaa":   "Por qué SOFIAA — Diferenciación vs IA Comercial",
};

// C-17: NAV_INSTRUCTIONS eliminado (no se usaba y contenía la palabra de autorización en claro).

