import { useState } from "react";

export const useSecurity = () => {
  const [loading, setLoading] = useState(false);

  const getSecurityData = async () => {
    setLoading(true);
    try {
      // 1. Captura as coordenadas (Latitude/Longitude)
      const coords = await new Promise<GeolocationPosition>(
        (resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject);
        },
      );

      // 2. Captura o IP Público (via API externa simples)
      const ipResponse = await fetch("https://api.ipify.org?format=json");
      const ipData = await ipResponse.json();

      return {
        lat: coords.coords.latitude,
        lng: coords.coords.longitude,
        ip: ipData.ip,
        timestamp: new Date().toISOString(),
      };
    } catch {
      alert(
        "Para bater o ponto, você precisa permitir o acesso à localização.",
      );
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { getSecurityData, loading };
};
