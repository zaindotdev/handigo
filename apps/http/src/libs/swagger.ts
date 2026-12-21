import swaggerAutogen from "swagger-autogen";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "fs";
import { resolve, join } from "path";
import { tmpdir } from "os";
import { z } from "zod";
import * as validationSchemas from "validations";

const PREFIX = "/api/v1";
const routesDir = resolve(import.meta.dir, "../routes");
const out = resolve(import.meta.dir, "swagger-output.json");
const serverUrl =
  process.env.NODE_ENV === "production"
    ? "https://handigo.me"
    : "http://localhost:8000";
const BODY_METHODS = new Set(["post", "put", "patch"]);
const mounts: [string, string, string][] = [
  ["healthcheck", "healthcheck.routes.ts", "Healthcheck"],
  ["auth", "auth.routes.ts", "Auth"],
  ["customer", "customer-profile.routes.ts", "Customer"],
  ["technician", "technician-profile.routes.ts", "Technician"],
  ["service-categories", "service-category.routes.ts", "Service Categories"],
  ["service-requests", "service-request.routes.ts", "Service Requests"],
  ["bids", "bid.routes.ts", "Bids"],
  ["conversations", "conversation.routes.ts", "Conversations"],
  ["contracts", "contract.routes.ts", "Contracts"],
  ["disputes", "dispute.routes.ts", "Disputes"],
  ["admin", "admin.routes.ts", "Admin"],
  ["addresses", "address.routes.ts", "Addresses"],
  ["geocoding", "geocoding.routes.ts", "Geocoding"],
  ["notifications", "notification.routes.ts", "Notifications"],
  ["ratings", "rating.routes.ts", "Ratings"],
  ["reports", "report.routes.ts", "Reports"],
];

type RouteCall = {
  method: string;
  path: string;
  bodySchema?: string;
  paramsSchema?: string;
  isUpload: boolean;
  uploadField?: { name: string; multiple: boolean };
  protected: boolean;
};

function routeCalls(source: string): RouteCall[] {
  const calls: RouteCall[] = [];
  const routerHasAuthentication = /\brouter\.use\([^)]*\bauthenticate\b/.test(
    source,
  );
  const startPattern = /router\.(get|post|put|patch|delete)\s*\(/g;
  let match: RegExpExecArray | null;

  while ((match = startPattern.exec(source))) {
    let depth = 1;
    let cursor = startPattern.lastIndex;
    let quote: string | undefined;
    while (cursor < source.length && depth > 0) {
      const character = source[cursor++];
      if (quote) {
        if (character === "\\" && cursor < source.length) cursor++;
        else if (character === quote) quote = undefined;
        continue;
      }
      if (character === "'" || character === '"' || character === "`") {
        quote = character;
      } else if (character === "(") {
        depth++;
      } else if (character === ")") {
        depth--;
      }
    }

    const argumentsText = source.slice(startPattern.lastIndex, cursor - 1);
    const path = argumentsText.match(/^\s*["'`]([^"'`]*)["'`]/)?.[1];
    if (!path) continue;
    const method = match[1];
    if (!method) continue;

    const bodySchema = argumentsText.match(
      /\bvalidate\(\s*([A-Za-z_$][\w$]*)\s*\)/,
    )?.[1];
    const paramsSchema = argumentsText.match(
      /\bvalidateParams\(\s*([A-Za-z_$][\w$]*)\s*\)/,
    )?.[1];
    const uploadMatch = argumentsText.match(
      /\b(?:upload|uploadMessageAttachments)\.(single|array)\(\s*["'`]([^"'`]+)["'`]/,
    );
    const uploadMode = uploadMatch?.[1];
    const uploadName = uploadMatch?.[2];
    calls.push({
      method,
      path,
      bodySchema,
      paramsSchema,
      isUpload: Boolean(uploadMatch) || /\buploadMessageAttachments\b/.test(argumentsText),
      uploadField: uploadMode && uploadName
        ? { name: uploadName, multiple: uploadMode === "array" }
        : argumentsText.includes("uploadMessageAttachments")
          ? { name: "attachments", multiple: true }
          : undefined,
      protected: routerHasAuthentication || /\bauthenticate\b/.test(argumentsText),
    });
    startPattern.lastIndex = cursor;
  }
  return calls;
}

function openApiPath(path: string) {
  return path.replace(/:([A-Za-z_$][\w$]*)/g, "{$1}");
}

function schemaFor(name: string | undefined) {
  if (!name) return undefined;
  const schema = (validationSchemas as Record<string, unknown>)[name];
  if (!schema || typeof schema !== "object") {
    throw new Error(`Swagger schema "${name}" was not exported by validations`);
  }
  return schema as Parameters<typeof z.toJSONSchema>[0];
}

function exampleFor(name: string, schema: Record<string, unknown>): unknown {
  if (schema.example !== undefined) return schema.example;
  if (schema.const !== undefined) return schema.const;
  const enumValues = Array.isArray(schema.enum) ? schema.enum : undefined;
  if (enumValues?.length) return enumValues[0];
  if (schema.format === "email" || name.toLowerCase().includes("email")) {
    return "user@example.com";
  }
  if (schema.format === "uuid" || /(?:^|_)id(?:s)?$/i.test(name)) {
    return "00000000-0000-4000-8000-000000000001";
  }
  if (schema.format === "date-time") return "2026-01-01T12:00:00.000Z";
  if (schema.format === "password" || /password|token|secret/i.test(name)) {
    return "Password123!";
  }
  if (schema.type === "string") return "Example text";
  if (schema.type === "integer" || schema.type === "number") return 1;
  if (schema.type === "boolean") return true;
  if (schema.type === "array") {
    return [exampleFor(name, (schema.items ?? {}) as Record<string, unknown>)];
  }
  if (schema.type === "object" && schema.properties) {
    return Object.fromEntries(
      Object.entries(schema.properties as Record<string, Record<string, unknown>>)
        .map(([key, value]) => [key, exampleFor(key, value)]),
    );
  }
  return undefined;
}

function openApiSchema(schema: unknown): Record<string, unknown> {
  const jsonSchema = z.toJSONSchema(schema as Parameters<typeof z.toJSONSchema>[0], {
    target: "draft-7",
    unrepresentable: "any",
  }) as Record<string, unknown>;
  delete jsonSchema.$schema;
  const normalizeOpenApi = (value: unknown): void => {
    if (!value || typeof value !== "object") return;
    const object = value as Record<string, unknown>;
    if (object.const !== undefined) {
      object.enum = [object.const];
      delete object.const;
    }
    for (const child of Object.values(object)) normalizeOpenApi(child);
  };
  normalizeOpenApi(jsonSchema);
  if (jsonSchema.type === "object" && jsonSchema.properties) {
    jsonSchema.example = exampleFor(
      "request",
      jsonSchema as Record<string, unknown>,
    );
  }
  return jsonSchema;
}

function objectProperties(schema: Record<string, unknown>) {
  return (schema.properties ?? {}) as Record<string, Record<string, unknown>>;
}

function parametersFromSchema(
  schema: unknown,
  location: "path" | "query",
  routePath: string,
) {
  const jsonSchema = openApiSchema(schema);
  const properties = objectProperties(jsonSchema);
  const names =
    Object.keys(properties).length > 0
      ? Object.keys(properties)
      : [...routePath.matchAll(/:([A-Za-z_$][\w$]*)/g)]
          .map((item) => item[1])
          .filter((name): name is string => Boolean(name));
  const required = new Set((jsonSchema.required ?? []) as string[]);
  return names.map((name) => {
    const property = properties[name] ?? jsonSchema;
    return {
      name,
      in: location,
      required: location === "path" || required.has(name),
      schema: property,
      ...(property.example !== undefined
        ? { example: property.example }
        : { example: exampleFor(name, property) }),
    };
  });
}

function requestBody(call: RouteCall) {
  if (call.isUpload) {
    const schema = call.bodySchema ? openApiSchema(schemaFor(call.bodySchema)!) : {
      type: "object",
      properties: {},
    };
    const properties = objectProperties(schema);
    const uploadField = call.uploadField ?? { name: "file", multiple: false };
    properties[uploadField.name] = uploadField.multiple
      ? {
          type: "array",
          items: { type: "string", format: "binary" },
          description: "Uploaded files",
        }
      : {
          type: "string",
          format: "binary",
          description: "Uploaded file",
        };
    schema.properties = properties;
    schema.required = [
      ...new Set([
        ...((schema.required as string[] | undefined) ?? []),
        uploadField.name,
      ]),
    ];
    return {
      required: true,
      content: { "multipart/form-data": { schema } },
    };
  }
  const schema = call.bodySchema
    ? openApiSchema(schemaFor(call.bodySchema)!)
    : { type: "object", properties: {}, additionalProperties: false };
  return {
    required: true,
    content: { "application/json": { schema } },
  };
}

const tmp = mkdtempSync(join(tmpdir(), "swagger-"));
const paths: Record<string, any> = {};
const missing: string[] = [];

try {
  for (const [mount, file, tag] of mounts) {
    const source = readFileSync(join(routesDir, file), "utf8");
    const routeRegistry = new Map(
      routeCalls(source).map((call) => [
        `${call.method.toUpperCase()} ${PREFIX}/${mount}${openApiPath(call.path === "/" ? "" : call.path)}`,
        call,
      ]),
    );
    const tmpOut = join(tmp, `${mount}.json`);
    await swaggerAutogen({ openapi: "3.0.0" })(tmpOut, [join(routesDir, file)], {});
    const spec = JSON.parse(readFileSync(tmpOut, "utf8"));

    for (const [p, methods] of Object.entries<any>(spec.paths ?? {})) {
      const sub = p === "/" ? "" : p;
      const full = `${PREFIX}/${mount}${sub}`;
      const routeParameters: any[] = [];
      for (const [m, op] of Object.entries<any>(methods)) {
        if (m === "parameters") continue;
        if (!op.tags) op.tags = [tag];
        const call = routeRegistry.get(`${m.toUpperCase()} ${full}`);
        if (!call) {
          if (BODY_METHODS.has(m.toLowerCase())) {
            missing.push(`${m.toUpperCase()} ${full}`);
          }
          continue;
        }
        if (call.protected) {
          op.security = [{ bearerAuth: [] }];
        }
        if (call.paramsSchema) {
          routeParameters.push(
            ...parametersFromSchema(
              schemaFor(call.paramsSchema),
              "path",
              call.path,
            ),
          );
        }
        if (m.toLowerCase() === "get" || m.toLowerCase() === "delete") {
          if (call.bodySchema) {
            routeParameters.push(
              ...parametersFromSchema(
                schemaFor(call.bodySchema),
                "query",
                call.path,
              ),
            );
          }
        } else if (BODY_METHODS.has(m.toLowerCase())) {
          op.requestBody = requestBody(call);
          if (!call.bodySchema && !call.isUpload) {
            op.requestBody.description = "This endpoint does not require a request body.";
          }
        }
      }
      if (routeParameters.length) {
        methods.parameters = [
          ...(methods.parameters ?? []),
          ...routeParameters.filter(
            (parameter, index, all) =>
              all.findIndex(
                (candidate) =>
                  candidate.name === parameter.name &&
                  candidate.in === parameter.in,
              ) === index,
          ),
        ];
      }
      paths[full] = { ...(paths[full] ?? {}), ...methods };
    }

  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

writeFileSync(
  out,
  JSON.stringify(
    {
      openapi: "3.0.0",
      info: { title: "Handigo API", version: "1.0.0" },
      servers: [{ url: serverUrl }],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
            description:
              "Enter the access token only. Swagger UI adds the Bearer prefix automatically.",
          },
        },
      },
      paths,
    },
    null,
    2,
  ),
);

console.log("paths found:", Object.keys(paths).length);
console.log("\nBody endpoints without a schema:");
if (missing.length) {
  for (const key of missing) console.log("  ", key);
  process.exitCode = 1;
} else {
  console.log("  none");
}
