import { handleRoute } from "@/lib/http";

export const GET = handleRoute(async () => {
  return {
    status: "ok",
    service: "hospitalflow",
    timestamp: new Date().toISOString(),
  };
});
