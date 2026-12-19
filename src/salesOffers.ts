const groups: [RegExp, string, string[]][] = [
  [/restaur|gastronom|caf[eé]|pizzeria|hamburgues|cervec|parrill|bar\b|bistro|helader|panader|confiter|sushi|rotiser|comida|pasteler|cantina|pub\b|chiviter|marisquer|food truck/, "Gastronomía", ["Menú con código QR","Reservas de mesa","Pedidos por WhatsApp","Formulario de contacto"]],
  [/peluquer|barber|estetic|belleza|manicur|unas\b|salon de belleza|estilista|maquill/, "Belleza y peluquería", ["Servicios y precios","Galería de trabajos","Reserva de turnos","Consultas por WhatsApp"]],
  [/veterin|clinica|consultorio|salud|medic|dental|odont|psicolog|fisioter|nutric|optica/, "Salud y consultorios", ["Especialidades y profesionales","Horarios y ubicación","Reserva de turnos","Consultas por WhatsApp"]],
  [/gimnas|fitness|pilates|yoga|bienestar|crossfit|entrena|deport/, "Gimnasios y bienestar", ["Horarios de clases","Reserva de clase de prueba","Consultas sobre planes","Inscripción online"]],
  [/academia|escuela|curso|clase|educa|instituto|colegio/, "Educación", ["Cursos y fechas","Inscripción a cursos","Pago de matrícula online","Consultas por WhatsApp"]],
  [/inmobili|bienes raices|real estate/, "Inmobiliarias", ["Propiedades con filtros","Agenda de visitas","Consultas por propiedad","Solicitud de tasación"]],
  [/hotel|hostal|posada|alojamiento|turis|cabana|hostel/, "Turismo y alojamiento", ["Habitaciones o experiencias","Tarifas","Consulta de disponibilidad","Reservas online"]],
  [/evento|salon|fiesta|catering/, "Eventos y salones", ["Galería y capacidad del espacio","Paquetes","Consulta de fechas","Presupuestos por WhatsApp"]],
  [/taller|mecanic|automotor|auto\b|autos\b|lavadero|neumatic|gomer/, "Automotores", ["Servicios del taller","Agenda de revisiones","Solicitud de presupuesto","Consultas por WhatsApp"]],
  [/domicilio|sanitari|electric|plomer|limpieza|jardiner|cerrajer|pintor|reparaci|mudanza/, "Servicios a domicilio", ["Zonas de atención","Presupuesto con fotos","Coordinación de visitas","Urgencias por WhatsApp"]],
  [/tienda|comercio|venta|ropa|boutique|calzado|muebler|ferreter|florer|librer|joyer|mercado|almacen|farmacia|shop/, "Tiendas y comercios", ["Catálogo de productos","Pedidos por WhatsApp","Carrito y pago online","Horarios y ubicación"]],
  [/profesional|abogad|contad|arquitec|estudio|consultor|ingenier|escriban|diseno|agencia|fotograf/, "Servicios profesionales", ["Servicios y especialidades","Portfolio de proyectos","Presupuestos por WhatsApp","Agenda de reuniones"]],
];
export function salesOffers(category: string, type?: string) {
  for (const value of [category, type]) {
    const text = (value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const match = groups.find(([pattern]) => pattern.test(text));
    if (match) return { name: match[1], options: match[2] };
  }
  return { name: category || type || "Otros servicios", options: ["Presentación de servicios","Consultas por WhatsApp","Reservas o turnos","Formulario de contacto"] };
}
