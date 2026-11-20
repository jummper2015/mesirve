/** Enlace de WhatsApp con el mensaje ya escrito. Sin número válido no hay pedido. */
export function whatsappUrl(number: string, lines: string[]) {
  const digits = number.replace(/\D/g, "");
  const text = lines.filter(Boolean).join("\n");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/** Número público de la tienda, con respaldo mientras el cliente no lo confirme. */
export function storeWhatsAppNumber() {
  return process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim() || "5350000000";
}
