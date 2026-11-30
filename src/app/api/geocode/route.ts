import { NextResponse } from "next/server";

import { getCustomerUser } from "@/lib/auth";

type NominatimResult = {
  display_name: string;
  lat: string;
  lon: string;
};

const privateHeaders = { "Cache-Control": "private, no-store" };

/**
 * Búsqueda de direcciones acotada a Granma.
 * Nominatim (OpenStreetMap) no requiere API key y funciona bien en Cuba.
 */
export async function GET(request: Request) {
  // Solo el checkout usa el buscador de direcciones, y el checkout exige
  // cuenta. Así evitamos que un anónimo abuse de Nominatim.
  const session = await getCustomerUser();
  if (!session) {
    return NextResponse.json(
      { results: [], error: "unauthorized" },
      { status: 401, headers: privateHeaders },
    );
  }

  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";

  if (query.length < 3) {
    return NextResponse.json({ results: [] }, { headers: privateHeaders });
  }

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "5");
  url.searchParams.set("countrycodes", "cu");
  url.searchParams.set("viewbox", "-78.2,20.75,-76.2,19.7");
  url.searchParams.set("bounded", "1");
  url.searchParams.set("accept-language", "es");

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "MESIRVE/1.0 (pedidos@mesirve.com)",
        Accept: "application/json",
      },
      next: { revalidate: 86400 },
    });

    if (!response.ok) {
      return NextResponse.json({ results: [] }, { headers: privateHeaders });
    }

    const data = (await response.json()) as NominatimResult[];

    return NextResponse.json(
      {
        results: data.map((result) => ({
          label: result.display_name,
          lat: Number(result.lat),
          lng: Number(result.lon),
        })),
      },
      { headers: privateHeaders },
    );
  } catch {
    return NextResponse.json({ results: [] }, { headers: privateHeaders });
  }
}
