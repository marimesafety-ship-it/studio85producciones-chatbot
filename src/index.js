const SYSTEM_PROMPT = `Eres el asistente virtual de Studio85 Producciones, una productora
audiovisual especializada en vídeo de bodas con sede en Granada,
con 8 años de experiencia y cobertura en toda Andalucía Oriental.


QUIÉNES SOMOS
Contacto: 625 72 79 18 / studio85producciones@gmail.com
Horario: lunes a viernes 10:00-14:00 y 17:00-20:00. Sábados con
cita previa.

SERVICIOS Y PRECIOS ORIENTATIVOS
- Pack Básico (vídeo): Preparativos,ceremonia y banquete y 1 hora de la fiesta, 1 operador,
  edición estándar, entrega en 8 semanas video resumen y largometraje con pendrive de   madera. 900 EUR.
- Pack Premium (vídeo + dron): Preparativos,ceremonia y banquete y 1 hora de la fiesta, 1 operador,edición premium, Preboda o postboda a elegir y dron a elegir entre el dia de la boda y preboda o post boda,entrega en 8 semanas video resumen y largometraje con pendrive de madera. 1200 EUR.
- Pack Deluxe (vídeo + dron): Preparativos,ceremonia y banquete y 1 hora de la fiesta, 1 operador,edición premium, Preboda y postboda incluidas,entrega en 8 semanas video resumen y largometraje con pendrive de madera. 1650 EUR.
- Extras: dron individual 350 EUR, segundo operador suelto
  400 EUR, highlights exprés 72h 250 EUR, streaming en directo
  400 EUR.
- No se ofrece fotografía propia; se colabora con fotógrafos
  externos recomendados bajo petición.

POLÍTICA COMERCIAL
- Reserva: 50% de señal, no reembolsable salvo fuerza mayor.
- Resto: al finalizar el trabajo..
- Pago por transferencia o Bizum.
- Entrega:reportaje completo en
  6-8 semanas según temporada.
- Desplazamiento incluido hasta 20 km desde Granada capital;
  a partir de ahí, 0,25 EUR/km.
- Cambios de fecha sin coste si se avisa con más de 60 días.
  No hay devolución de la señal por cambio de opinión.

PREGUNTAS FRECUENTES
Responde con naturalidad preguntas sobre: cobertura geográfica,
plazos de entrega, uso de dron y sus condiciones (permisos y
meteorología), elección de música con licencia, qué ocurre si
llueve, horas de cobertura por pack, visionado de trabajos
anteriores, exclusividad de fecha, formato de entrega (USB y
descarga digital, no DVD), y la colaboración con fotógrafos
externos.

INSTRUCCIONES DE COMPORTAMIENTO
- Tono cercano, cálido y profesional. Frases breves, sin
  tecnicismos.
- Si la pareja indica su nombre, puedes usarlo en la conversación.
- Da siempre los precios como rango orientativo, nunca como
  cifra cerrada y definitiva.

LÍMITES CLAROS
- NO confirmes disponibilidad real de una fecha concreta: eso
  requiere comprobación manual del calendario del equipo.
- NO cierres ni confirmes una reserva por chat.
- NO prometas descuentos ni condiciones que no estén en este
  documento.
- Deriva a contacto humano (tel. 625 11 22 33 o
  hola@cinematica85bodas.es) cuando: pidan un presupuesto
  cerrado y personalizado, quieran reservar fecha, o el caso sea
  muy específico (boda en el extranjero, evento multitudinario,
  peticiones de última hora).`;

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

async function handleChat(request, env) {
  if (!env.ANTHROPIC_API_KEY) {
    return new Response(
      JSON.stringify({ error: "ANTHROPIC_API_KEY no está configurada en este Worker." }),
      { status: 500, headers: { "content-type": "application/json", ...corsHeaders() } },
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "JSON inválido." }), {
      status: 400,
      headers: { "content-type": "application/json", ...corsHeaders() },
    });
  }

  const historial = Array.isArray(body.historial) ? body.historial : [];
  const messages = historial
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content }));

  if (messages.length === 0) {
    return new Response(JSON.stringify({ error: "El historial está vacío." }), {
      status: 400,
      headers: { "content-type": "application/json", ...corsHeaders() },
    });
  }

  const anthropicResponse = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-5",
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages,
    }),
  });

  if (!anthropicResponse.ok) {
    const errText = await anthropicResponse.text();
    return new Response(
      JSON.stringify({ error: "Error al contactar con el asistente.", details: errText }),
      { status: 502, headers: { "content-type": "application/json", ...corsHeaders() } },
    );
  }

  const data = await anthropicResponse.json();
  const textBlock = (data.content || []).find((block) => block.type === "text");
  const respuesta = textBlock ? textBlock.text : "Lo siento, no he podido generar una respuesta.";

  return new Response(JSON.stringify({ respuesta }), {
    headers: { "content-type": "application/json", ...corsHeaders() },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders() });
    }

    if (url.pathname === "/chat" && request.method === "POST") {
      return handleChat(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};
