import { NextRequest, NextResponse } from "next/server";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logging";
import { ZodError } from "zod";

export interface RouteContext {
  params?: Promise<Record<string, string | string[] | undefined>>;
}

export type RouteHandler<T = unknown> = (
  req: NextRequest,
  context: { requestId: string; params: Record<string, string | string[] | undefined> }
) => Promise<T>;

export function handleRoute<T>(handler: RouteHandler<T>) {
  return async (req: NextRequest, context?: any): Promise<NextResponse> => {
    const requestId = req.headers.get("x-request-id") || crypto.randomUUID();
    const startTime = Date.now();
    const route = req.nextUrl.pathname;

    let params: Record<string, string | string[] | undefined> = {};
    if (context?.params) {
      params = await context.params;
    }

    try {
      const result = await handler(req, { requestId, params });
      const durationMs = Date.now() - startTime;
      logger.info({ requestId, route, method: req.method, durationMs, status: 200 }, "Request succeeded");

      if (result instanceof Response) {
        result.headers.set("x-request-id", requestId);
        return result as unknown as NextResponse;
      }

      return NextResponse.json(result, {
        headers: { "x-request-id": requestId },
      });
    } catch (err: unknown) {
      const durationMs = Date.now() - startTime;

      if (err instanceof AppError) {
        logger.warn(
          { requestId, route, method: req.method, durationMs, code: err.code, status: err.statusCode, message: err.message },
          "Handled AppError"
        );
        return NextResponse.json(
          {
            error: {
              code: err.code,
              message: err.message,
              requestId,
              details: err.details,
            },
          },
          { status: err.statusCode, headers: { "x-request-id": requestId } }
        );
      }

      if (err instanceof ZodError) {
        logger.warn(
          { requestId, route, method: req.method, durationMs, status: 400, issues: err.issues },
          "Validation failure"
        );
        return NextResponse.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "Input validation failed",
              requestId,
              details: err.flatten(),
            },
          },
          { status: 400, headers: { "x-request-id": requestId } }
        );
      }

      logger.error(
        { requestId, route, method: req.method, durationMs, error: err instanceof Error ? err.message : String(err) },
        "Unhandled internal error"
      );

      return NextResponse.json(
        {
          error: {
            code: "INTERNAL_ERROR",
            message: "An internal server error occurred",
            requestId,
          },
        },
        { status: 500, headers: { "x-request-id": requestId } }
      );
    }
  };
}
