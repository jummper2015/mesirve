const dateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Havana",
});

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/Havana",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Fecha y hora actuales en La Habana, sin depender de la zona del server. */
export function havanaNow() {
  const now = new Date();
  return {
    date: dateFmt.format(now),
    time: timeFmt.format(now),
  };
}

/** Fecha de hoy en La Habana, en formato YYYY-MM-DD. */
export function havanaToday() {
  return havanaNow().date;
}

/** Suma días a una fecha YYYY-MM-DD sin depender de la zona horaria del server. */
export function addDays(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
