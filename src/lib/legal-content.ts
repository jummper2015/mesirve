import type { Locale } from "@/i18n/routing";

export type LegalSection = {
  title: string;
  body: string[];
};

export type LegalDoc = {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
  contactTitle: string;
  contactBody: string;
};

const TERMS: Record<Locale, LegalDoc> = {
  es: {
    title: "Términos de servicio",
    updated: "Última actualización: 29 de noviembre de 2026",
    intro:
      "Estos términos explican cómo funciona MESIRVE: compras desde tu país, pagas en tu moneda y nosotros coordinamos la entrega en Granma, Cuba. Al crear una cuenta o hacer un pedido, aceptas estas reglas.",
    sections: [
      {
        title: "Quiénes somos",
        body: [
          "MESIRVE es una plataforma para comprar productos y combos desde el exterior y entregarlos a una persona en Granma, Cuba. No somos una tienda física ni un servicio de mensajería internacional: coordinamos la compra, el pago y la entrega local.",
          "El comprador y el destinatario pueden ser personas distintas. El comprador es quien crea la cuenta y paga; el destinatario es quien recibe en Cuba.",
        ],
      },
      {
        title: "Tu cuenta",
        body: [
          "Para comprar necesitas una cuenta registrada con un email válido. Puedes crear una con email y contraseña o continuar con Google. Debes mantener tus datos actualizados y custodiar tu contraseña.",
          "Podemos pedirte que verifiques tu email con un código de 6 dígitos. Si detectamos uso fraudulento, intentos de suplantación o incumplimiento de estos términos, podemos suspender la cuenta y cancelar pedidos afectados.",
        ],
      },
      {
        title: "Productos, combos y disponibilidad",
        body: [
          "El catálogo lo administra MESIRVE y puede cambiar sin aviso. Las fotos son referenciales: el empaque o la presentación pueden variar según el proveedor local.",
          "La disponibilidad se confirma al preparar el pedido. Si un producto no está disponible, te propondremos una alternativa o cancelaremos la parte afectada y coordinaremos el reembolso correspondiente.",
        ],
      },
      {
        title: "Precios y moneda",
        body: [
          "Los precios base se guardan en dólares estadounidenses (USD). La tienda puede mostrar una conversión a otra moneda usando una tasa manual que actualizamos periódicamente; la tasa aplicable se muestra antes de confirmar el pedido.",
          "El monto final a pagar y la moneda del método de pago se muestran en el checkout. Si la tasa cambia después de crear el pedido, el pedido conserva la tasa con la que fue creado.",
        ],
      },
      {
        title: "Pedidos y entrega",
        body: [
          "Entregamos únicamente dentro de Granma, Cuba, en las zonas y franjas publicadas. No realizamos entregas fuera de esa provincia.",
          "El comprador debe indicar un destinatario, teléfono y dirección correctos. El courier puede llamar al destinatario para coordinar la entrega. Si los datos son incorrectos o nadie recibe, el pedido puede devolverse o reprogramarse; los costos adicionales corren por cuenta del comprador.",
          "Los tiempos de entrega son estimados y pueden verse afectados por clima, transporte, cortes de energía o causas ajenas a MESIRVE.",
        ],
      },
      {
        title: "Pagos",
        body: [
          "Aceptamos transferencias y comprobantes según los métodos publicados. No aceptamos tarjetas, Apple Pay, PayPal ni pagos con SMS. El pedido queda pendiente hasta que el pago sea revisado y aprobado manualmente.",
          "El comprobante debe coincidir con el monto, la moneda y el titular indicado. Un comprobante alterado, duplicado o ilegible puede provocar el rechazo del pedido y, si corresponde, el bloqueo de la cuenta.",
        ],
      },
      {
        title: "Cancelaciones y reembolsos",
        body: [
          "Puedes solicitar la cancelación antes de que empecemos a preparar el pedido. Una vez iniciada la preparación, la cancelación depende del estado de los productos y de los costos ya incurridos.",
          "Si cancelamos por falta de disponibilidad o por un error nuestro, reembolsamos el monto correspondiente por el mismo medio de pago, salvo que acordemos otra cosa. Los tiempos de acreditación dependen del banco o proveedor de pago.",
        ],
      },
      {
        title: "Uso aceptable",
        body: [
          "No puedes usar MESIRVE para fraude, suplantación, lavado de dinero, compra de bienes ilegales, abuso de reembolsos ni para interferir con la plataforma. Tampoco puedes extraer datos, automatizar pedidos masivos o intentar acceder a cuentas ajenas.",
        ],
      },
      {
        title: "Propiedad intelectual",
        body: [
          "La marca MESIRVE, los textos, el diseño y los elementos gráficos de la plataforma son nuestros o se usan con autorización. No puedes copiarlos, modificarlos ni usarlos comercialmente sin permiso escrito.",
        ],
      },
      {
        title: "Responsabilidad",
        body: [
          "Hacemos un esfuerzo razonable para que el catálogo, los precios y las entregas sean correctos. No respondemos por daños indirectos, lucro cesante ni por retrasos causados por fuerza mayor, autoridades o terceros ajenos a nuestro control.",
          "Nada en estos términos limita los derechos que la ley de consumo de tu país te reconozca de forma obligatoria.",
        ],
      },
      {
        title: "Cambios y contacto",
        body: [
          "Podemos actualizar estos términos para reflejar cambios operativos o legales. Publicaremos la versión vigente en esta página y, si el cambio es relevante, avisaremos por email o en la cuenta.",
          "Para dudas sobre un pedido, un pago o estos términos, escríbenos desde la página de contacto. Responderemos en horario laboral.",
        ],
      },
    ],
    contactTitle: "¿Necesitas ayuda?",
    contactBody:
      "Escríbenos por WhatsApp desde la página de contacto e incluye el código de tu pedido (por ejemplo, MS-2026-000123).",
  },
  en: {
    title: "Terms of service",
    updated: "Last updated: November 29, 2026",
    intro:
      "These terms explain how MESIRVE works: you buy from your country, pay in your currency, and we coordinate delivery in Granma, Cuba. By creating an account or placing an order, you accept these rules.",
    sections: [
      {
        title: "Who we are",
        body: [
          "MESIRVE is a platform to buy products and combos from abroad and deliver them to someone in Granma, Cuba. We are not a physical store or an international courier: we coordinate the purchase, payment and local delivery.",
          "The buyer and the recipient can be different people. The buyer creates the account and pays; the recipient receives in Cuba.",
        ],
      },
      {
        title: "Your account",
        body: [
          "You need a registered account with a valid email to buy. You can create one with email and password or continue with Google. Keep your details up to date and protect your password.",
          "We may ask you to verify your email with a 6-digit code. If we detect fraud, impersonation or a breach of these terms, we may suspend the account and cancel affected orders.",
        ],
      },
      {
        title: "Products, combos and availability",
        body: [
          "MESIRVE manages the catalog and may change it without notice. Photos are for reference: packaging or presentation may vary depending on the local supplier.",
          "Availability is confirmed when we prepare the order. If a product is unavailable, we will offer an alternative or cancel the affected part and coordinate the corresponding refund.",
        ],
      },
      {
        title: "Prices and currency",
        body: [
          "Base prices are stored in US dollars (USD). The store may show a conversion to another currency using a manual rate that we update periodically; the applicable rate is shown before you confirm the order.",
          "The final amount and payment currency are shown at checkout. If the rate changes after the order is created, the order keeps the rate it was created with.",
        ],
      },
      {
        title: "Orders and delivery",
        body: [
          "We deliver only within Granma, Cuba, in the published zones and time windows. We do not deliver outside that province.",
          "The buyer must provide a correct recipient, phone number and address. The courier may call the recipient to coordinate delivery. If the details are wrong or nobody receives, the order may be returned or rescheduled; additional costs are the buyer's responsibility.",
          "Delivery times are estimates and may be affected by weather, transport, power outages or causes beyond MESIRVE's control.",
        ],
      },
      {
        title: "Payments",
        body: [
          "We accept transfers and payment proofs according to the published methods. We do not accept cards, Apple Pay, PayPal or SMS payments. The order remains pending until the payment is manually reviewed and approved.",
          "The proof must match the amount, currency and account holder. An altered, duplicated or unreadable proof may cause the order to be rejected and, where appropriate, the account to be blocked.",
        ],
      },
      {
        title: "Cancellations and refunds",
        body: [
          "You can request cancellation before we start preparing the order. Once preparation has started, cancellation depends on the status of the products and costs already incurred.",
          "If we cancel due to unavailability or our error, we refund the corresponding amount through the same payment method, unless we agree otherwise. Crediting times depend on the bank or payment provider.",
        ],
      },
      {
        title: "Acceptable use",
        body: [
          "You may not use MESIRVE for fraud, impersonation, money laundering, illegal goods, refund abuse or to interfere with the platform. You may not scrape data, automate bulk orders or attempt to access other people's accounts.",
        ],
      },
      {
        title: "Intellectual property",
        body: [
          "The MESIRVE brand, texts, design and graphic elements of the platform are ours or used with permission. You may not copy, modify or use them commercially without written permission.",
        ],
      },
      {
        title: "Liability",
        body: [
          "We make a reasonable effort to keep the catalog, prices and deliveries accurate. We are not liable for indirect damages, lost profits or delays caused by force majeure, authorities or third parties outside our control.",
          "Nothing in these terms limits any consumer rights that are mandatory under the law of your country.",
        ],
      },
      {
        title: "Changes and contact",
        body: [
          "We may update these terms to reflect operational or legal changes. We will publish the current version on this page and, if the change is relevant, notify you by email or in your account.",
          "For questions about an order, a payment or these terms, write to us from the contact page. We reply during business hours.",
        ],
      },
    ],
    contactTitle: "Need help?",
    contactBody:
      "Message us on WhatsApp from the contact page and include your order code (for example, MS-2026-000123).",
  },
};

const PRIVACY: Record<Locale, LegalDoc> = {
  es: {
    title: "Política de privacidad",
    updated: "Última actualización: 29 de noviembre de 2026",
    intro:
      "Esta política explica qué datos usa MESIRVE, para qué los usa y cómo puedes ejercer tus derechos. La escribimos en lenguaje claro porque queremos que sepas exactamente qué pasa con tu información.",
    sections: [
      {
        title: "Quién es el responsable",
        body: [
          "MESIRVE es responsable de los datos que recopila a través de esta tienda. Para consultas de privacidad, escríbenos desde la página de contacto.",
        ],
      },
      {
        title: "Datos que recopilamos",
        body: [
          "Datos de cuenta: nombre, email, teléfono, país, idioma y moneda preferida. Si entras con Google, recibimos tu nombre y email básicos; no recibimos tu contraseña de Google.",
          "Datos de pedido: nombre y contacto del comprador, nombre, teléfono y dirección del destinatario, productos, importes, método de pago y comprobantes que subas.",
          "Datos técnicos: dirección IP, navegador, dispositivo, fecha de acceso y registros de seguridad. También guardamos datos en tu navegador (carrito, favoritos, moneda y búsquedas recientes) para que la tienda funcione.",
        ],
      },
      {
        title: "Para qué usamos los datos",
        body: [
          "Para crear y proteger tu cuenta, procesar pedidos, revisar pagos, coordinar entregas, responder consultas, prevenir fraude y cumplir obligaciones legales o contables.",
          "No vendemos tus datos ni los usamos para publicidad de terceros. Si en el futuro activamos analíticas o marketing, lo avisaremos y pediremos el consentimiento cuando corresponda.",
        ],
      },
      {
        title: "Con quién los compartimos",
        body: [
          "Compartimos solo lo necesario con proveedores que nos ayudan a operar: Supabase (autenticación, base de datos y almacenamiento), Vercel (alojamiento), Cloudinary (imágenes), proveedores de email, WhatsApp o Telegram para avisos, y Google cuando eliges entrar con Google.",
          "También podemos compartir datos con autoridades o asesores cuando la ley lo exija o para defender un derecho. Algunos proveedores pueden estar fuera de tu país; en ese caso aplicamos las garantías contractuales disponibles.",
        ],
      },
      {
        title: "Cuánto tiempo los conservamos",
        body: [
          "Conservamos los datos de la cuenta mientras esté activa y durante el tiempo necesario para atender obligaciones legales, contables o reclamaciones. Los pedidos y comprobantes se conservan el tiempo necesario para auditoría y soporte.",
          "Si pides eliminar tu cuenta, borraremos o anonimizaremos los datos que no estemos obligados a conservar. Los registros de pedidos pueden mantenerse de forma agregada o con los datos mínimos exigidos por ley.",
        ],
      },
      {
        title: "Tus derechos",
        body: [
          "Puedes pedir acceso, corrección, eliminación, oposición o portabilidad de tus datos, y retirar un consentimiento cuando la base sea el consentimiento. Escríbenos desde la página de contacto e indica el email de tu cuenta.",
          "Responderemos dentro de un plazo razonable. Si no estás conforme, puedes acudir a la autoridad de protección de datos que corresponda en tu país.",
        ],
      },
      {
        title: "Cookies y almacenamiento local",
        body: [
          "Usamos cookies necesarias para mantener la sesión y almacenamiento local para el carrito, los favoritos, la moneda y las búsquedas recientes. Sin ellas, la tienda no puede recordar tu compra.",
          "No usamos cookies publicitarias de terceros en esta versión. Puedes borrar el almacenamiento local desde tu navegador, aunque perderás el carrito y los favoritos guardados en ese dispositivo.",
        ],
      },
      {
        title: "Seguridad",
        body: [
          "Usamos conexiones cifradas, control de acceso, políticas de base de datos y almacenamiento privado para los comprobantes. Ningún sistema es infalible, pero revisamos y limitamos el acceso a los datos personales.",
        ],
      },
      {
        title: "Menores de edad",
        body: [
          "La tienda está dirigida a personas con capacidad legal para contratar. No recopilamos intencionalmente datos de menores. Si crees que un menor nos dio datos sin autorización, escríbenos y los eliminaremos.",
        ],
      },
      {
        title: "Cambios y contacto",
        body: [
          "Podemos actualizar esta política cuando cambie la operación o la ley. Publicaremos la versión vigente aquí y, si el cambio es importante, te avisaremos por email o en tu cuenta.",
          "Para ejercer tus derechos o hacer una pregunta de privacidad, usa la página de contacto e incluye el email de tu cuenta.",
        ],
      },
    ],
    contactTitle: "Privacidad y tus datos",
    contactBody:
      "Escríbenos desde la página de contacto con el asunto “Privacidad” y el email de tu cuenta. No envíes contraseñas ni datos de tarjetas.",
  },
  en: {
    title: "Privacy policy",
    updated: "Last updated: November 29, 2026",
    intro:
      "This policy explains what data MESIRVE uses, why we use it and how you can exercise your rights. We wrote it in plain language because we want you to know exactly what happens to your information.",
    sections: [
      {
        title: "Who is responsible",
        body: [
          "MESIRVE is responsible for the data collected through this store. For privacy questions, write to us from the contact page.",
        ],
      },
      {
        title: "Data we collect",
        body: [
          "Account data: name, email, phone, country, language and preferred currency. If you sign in with Google, we receive your basic name and email; we do not receive your Google password.",
          "Order data: buyer name and contact details, recipient name, phone and address, products, amounts, payment method and any proofs you upload.",
          "Technical data: IP address, browser, device, access time and security logs. We also store data in your browser (cart, favorites, currency and recent searches) so the store works.",
        ],
      },
      {
        title: "Why we use it",
        body: [
          "To create and protect your account, process orders, review payments, coordinate deliveries, answer questions, prevent fraud and comply with legal or accounting obligations.",
          "We do not sell your data or use it for third-party advertising. If we enable analytics or marketing in the future, we will notify you and ask for consent where required.",
        ],
      },
      {
        title: "Who we share it with",
        body: [
          "We share only what is necessary with providers that help us operate: Supabase (authentication, database and storage), Vercel (hosting), Cloudinary (images), email, WhatsApp or Telegram providers for updates, and Google when you choose to sign in with Google.",
          "We may also share data with authorities or advisors when required by law or to defend a right. Some providers may be outside your country; in that case we apply the available contractual safeguards.",
        ],
      },
      {
        title: "How long we keep it",
        body: [
          "We keep account data while the account is active and for as long as needed to meet legal, accounting or claim obligations. Orders and proofs are kept for the time needed for audit and support.",
          "If you ask us to delete your account, we will delete or anonymize data we are not required to keep. Order records may be kept in aggregate form or with the minimum data required by law.",
        ],
      },
      {
        title: "Your rights",
        body: [
          "You can request access, correction, deletion, objection or portability of your data, and withdraw consent where consent is the legal basis. Write to us from the contact page and include your account email.",
          "We will respond within a reasonable period. If you are not satisfied, you can contact the data protection authority that applies in your country.",
        ],
      },
      {
        title: "Cookies and local storage",
        body: [
          "We use necessary cookies to keep your session and local storage for the cart, favorites, currency and recent searches. Without them, the store cannot remember your purchase.",
          "We do not use third-party advertising cookies in this version. You can clear local storage from your browser, but you will lose the cart and favorites saved on that device.",
        ],
      },
      {
        title: "Security",
        body: [
          "We use encrypted connections, access controls, database policies and private storage for proofs. No system is infallible, but we review and limit access to personal data.",
        ],
      },
      {
        title: "Minors",
        body: [
          "The store is intended for people with legal capacity to contract. We do not intentionally collect data from minors. If you believe a minor gave us data without authorization, write to us and we will delete it.",
        ],
      },
      {
        title: "Changes and contact",
        body: [
          "We may update this policy when our operations or the law change. We will publish the current version here and, if the change is important, notify you by email or in your account.",
          "To exercise your rights or ask a privacy question, use the contact page and include your account email.",
        ],
      },
    ],
    contactTitle: "Privacy and your data",
    contactBody:
      "Write to us from the contact page with the subject “Privacy” and your account email. Do not send passwords or card details.",
  },
};

export function getTerms(locale: Locale): LegalDoc {
  return TERMS[locale];
}

export function getPrivacy(locale: Locale): LegalDoc {
  return PRIVACY[locale];
}
