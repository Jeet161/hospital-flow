
Object.defineProperty(exports, "__esModule", { value: true });

const {
  PrismaClientKnownRequestError,
  PrismaClientUnknownRequestError,
  PrismaClientRustPanicError,
  PrismaClientInitializationError,
  PrismaClientValidationError,
  getPrismaClient,
  sqltag,
  empty,
  join,
  raw,
  skip,
  Decimal,
  Debug,
  objectEnumValues,
  makeStrictEnum,
  Extensions,
  warnOnce,
  defineDmmfProperty,
  Public,
  getRuntime,
  createParam,
} = require('./runtime/wasm.js')


const Prisma = {}

exports.Prisma = Prisma
exports.$Enums = {}

/**
 * Prisma Client JS version: 6.4.1
 * Query Engine version: a9055b89e58b4b5bfb59600785423b1db3d0e75d
 */
Prisma.prismaVersion = {
  client: "6.4.1",
  engine: "a9055b89e58b4b5bfb59600785423b1db3d0e75d"
}

Prisma.PrismaClientKnownRequestError = PrismaClientKnownRequestError;
Prisma.PrismaClientUnknownRequestError = PrismaClientUnknownRequestError
Prisma.PrismaClientRustPanicError = PrismaClientRustPanicError
Prisma.PrismaClientInitializationError = PrismaClientInitializationError
Prisma.PrismaClientValidationError = PrismaClientValidationError
Prisma.Decimal = Decimal

/**
 * Re-export of sql-template-tag
 */
Prisma.sql = sqltag
Prisma.empty = empty
Prisma.join = join
Prisma.raw = raw
Prisma.validator = Public.validator

/**
* Extensions
*/
Prisma.getExtensionContext = Extensions.getExtensionContext
Prisma.defineExtension = Extensions.defineExtension

/**
 * Shorthand utilities for JSON filtering
 */
Prisma.DbNull = objectEnumValues.instances.DbNull
Prisma.JsonNull = objectEnumValues.instances.JsonNull
Prisma.AnyNull = objectEnumValues.instances.AnyNull

Prisma.NullTypes = {
  DbNull: objectEnumValues.classes.DbNull,
  JsonNull: objectEnumValues.classes.JsonNull,
  AnyNull: objectEnumValues.classes.AnyNull
}





/**
 * Enums
 */
exports.Prisma.TransactionIsolationLevel = makeStrictEnum({
  ReadUncommitted: 'ReadUncommitted',
  ReadCommitted: 'ReadCommitted',
  RepeatableRead: 'RepeatableRead',
  Serializable: 'Serializable'
});

exports.Prisma.DepartmentScalarFieldEnum = {
  id: 'id',
  code: 'code',
  name: 'name',
  sortOrder: 'sortOrder',
  defaultServiceMinutes: 'defaultServiceMinutes',
  createdAt: 'createdAt'
};

exports.Prisma.CounterScalarFieldEnum = {
  id: 'id',
  departmentId: 'departmentId',
  label: 'label',
  status: 'status',
  doctorName: 'doctorName',
  doctorAvailable: 'doctorAvailable',
  specialty: 'specialty',
  onEmergencyLeave: 'onEmergencyLeave',
  createdAt: 'createdAt'
};

exports.Prisma.VisitScalarFieldEnum = {
  id: 'id',
  visitNumber: 'visitNumber',
  status: 'status',
  patientName: 'patientName',
  patientPhone: 'patientPhone',
  treatmentReason: 'treatmentReason',
  trackerLinkHash: 'trackerLinkHash',
  trackerLinkExpiresAt: 'trackerLinkExpiresAt',
  createdAt: 'createdAt',
  closedAt: 'closedAt'
};

exports.Prisma.TokenScalarFieldEnum = {
  id: 'id',
  visitId: 'visitId',
  departmentId: 'departmentId',
  number: 'number',
  seq: 'seq',
  state: 'state',
  counterId: 'counterId',
  assignedDoctorName: 'assignedDoctorName',
  treatmentNotes: 'treatmentNotes',
  requeueCount: 'requeueCount',
  createdAt: 'createdAt',
  calledAt: 'calledAt',
  startedAt: 'startedAt',
  completedAt: 'completedAt'
};

exports.Prisma.WaitEstimateScalarFieldEnum = {
  tokenId: 'tokenId',
  minutes: 'minutes',
  status: 'status',
  computedAt: 'computedAt',
  stale: 'stale'
};

exports.Prisma.StaffUserScalarFieldEnum = {
  id: 'id',
  username: 'username',
  passwordHash: 'passwordHash',
  role: 'role',
  departmentId: 'departmentId',
  active: 'active',
  failedLogins: 'failedLogins',
  lockedUntil: 'lockedUntil',
  createdAt: 'createdAt'
};

exports.Prisma.SessionScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  expiresAt: 'expiresAt',
  revokedAt: 'revokedAt',
  createdAt: 'createdAt'
};

exports.Prisma.IdempotencyKeyScalarFieldEnum = {
  key: 'key',
  route: 'route',
  requestHash: 'requestHash',
  responseStatus: 'responseStatus',
  responseBody: 'responseBody',
  createdAt: 'createdAt',
  expiresAt: 'expiresAt'
};

exports.Prisma.AuditEventScalarFieldEnum = {
  id: 'id',
  at: 'at',
  actorUserId: 'actorUserId',
  actorRole: 'actorRole',
  action: 'action',
  tokenId: 'tokenId',
  departmentId: 'departmentId',
  fromState: 'fromState',
  toState: 'toState',
  requestId: 'requestId',
  metadata: 'metadata'
};

exports.Prisma.RateLimitScalarFieldEnum = {
  key: 'key',
  windowStart: 'windowStart',
  count: 'count'
};

exports.Prisma.SortOrder = {
  asc: 'asc',
  desc: 'desc'
};

exports.Prisma.NullableJsonNullValueInput = {
  DbNull: Prisma.DbNull,
  JsonNull: Prisma.JsonNull
};

exports.Prisma.QueryMode = {
  default: 'default',
  insensitive: 'insensitive'
};

exports.Prisma.NullsOrder = {
  first: 'first',
  last: 'last'
};

exports.Prisma.JsonNullValueFilter = {
  DbNull: Prisma.DbNull,
  JsonNull: Prisma.JsonNull,
  AnyNull: Prisma.AnyNull
};
exports.DepartmentCode = exports.$Enums.DepartmentCode = {
  R: 'R',
  C: 'C',
  L: 'L',
  P: 'P',
  K: 'K'
};

exports.CounterStatus = exports.$Enums.CounterStatus = {
  OPEN: 'OPEN',
  CLOSED: 'CLOSED'
};

exports.VisitStatus = exports.$Enums.VisitStatus = {
  OPEN: 'OPEN',
  CLOSED: 'CLOSED'
};

exports.TokenState = exports.$Enums.TokenState = {
  WAITING: 'WAITING',
  CALLED: 'CALLED',
  IN_SERVICE: 'IN_SERVICE',
  COMPLETED: 'COMPLETED',
  NO_SHOW: 'NO_SHOW'
};

exports.WaitEstimateStatus = exports.$Enums.WaitEstimateStatus = {
  OK: 'OK',
  LOW_CONFIDENCE: 'LOW_CONFIDENCE',
  UNAVAILABLE: 'UNAVAILABLE'
};

exports.StaffRole = exports.$Enums.StaffRole = {
  RECEPTION: 'RECEPTION',
  DEPARTMENT: 'DEPARTMENT',
  ADMIN: 'ADMIN'
};

exports.Prisma.ModelName = {
  Department: 'Department',
  Counter: 'Counter',
  Visit: 'Visit',
  Token: 'Token',
  WaitEstimate: 'WaitEstimate',
  StaffUser: 'StaffUser',
  Session: 'Session',
  IdempotencyKey: 'IdempotencyKey',
  AuditEvent: 'AuditEvent',
  RateLimit: 'RateLimit'
};
/**
 * Create the Client
 */
const config = {
  "generator": {
    "name": "client",
    "provider": {
      "fromEnvVar": null,
      "value": "prisma-client-js"
    },
    "output": {
      "value": "E:\\hospital management\\lib\\generated\\client",
      "fromEnvVar": null
    },
    "config": {
      "engineType": "library"
    },
    "binaryTargets": [
      {
        "fromEnvVar": null,
        "value": "windows",
        "native": true
      }
    ],
    "previewFeatures": [
      "driverAdapters"
    ],
    "sourceFilePath": "E:\\hospital management\\prisma\\schema.prisma",
    "isCustomOutput": true
  },
  "relativeEnvPaths": {
    "rootEnvPath": "../../../.env",
    "schemaEnvPath": "../../../.env"
  },
  "relativePath": "../../../prisma",
  "clientVersion": "6.4.1",
  "engineVersion": "a9055b89e58b4b5bfb59600785423b1db3d0e75d",
  "datasourceNames": [
    "db"
  ],
  "activeProvider": "postgresql",
  "postinstall": false,
  "inlineDatasources": {
    "db": {
      "url": {
        "fromEnvVar": "DATABASE_URL",
        "value": null
      }
    }
  },
  "inlineSchema": "datasource db {\n  provider  = \"postgresql\"\n  url       = env(\"DATABASE_URL\")\n  directUrl = env(\"DIRECT_URL\")\n}\n\ngenerator client {\n  provider        = \"prisma-client-js\"\n  previewFeatures = [\"driverAdapters\"]\n  output          = \"../lib/generated/client\"\n}\n\nenum DepartmentCode {\n  R // Registration\n  C // Consultation\n  L // Lab\n  P // Pharmacy\n  K // Checkout\n}\n\nenum CounterStatus {\n  OPEN\n  CLOSED\n}\n\nenum VisitStatus {\n  OPEN\n  CLOSED\n}\n\nenum TokenState {\n  WAITING\n  CALLED\n  IN_SERVICE\n  COMPLETED\n  NO_SHOW\n}\n\nenum WaitEstimateStatus {\n  OK\n  LOW_CONFIDENCE\n  UNAVAILABLE\n}\n\nenum StaffRole {\n  RECEPTION\n  DEPARTMENT\n  ADMIN\n}\n\nmodel Department {\n  id                    String         @id @default(uuid())\n  code                  DepartmentCode @unique\n  name                  String         @unique\n  sortOrder             Int            @default(0)\n  defaultServiceMinutes Int            @default(5)\n  createdAt             DateTime       @default(now()) @db.Timestamptz()\n\n  counters    Counter[]\n  tokens      Token[]\n  auditEvents AuditEvent[]\n\n  @@map(\"departments\")\n}\n\nmodel Counter {\n  id               String        @id @default(uuid())\n  departmentId     String\n  label            String\n  status           CounterStatus @default(OPEN)\n  doctorName       String?\n  doctorAvailable  Boolean       @default(true)\n  specialty        String? // e.g. \"Cardiology\", \"Emergency Relief\", \"Pediatrics\"\n  onEmergencyLeave Boolean       @default(false)\n  createdAt        DateTime      @default(now()) @db.Timestamptz()\n\n  department Department @relation(fields: [departmentId], references: [id], onDelete: Cascade)\n  tokens     Token[]\n\n  @@index([departmentId, status])\n  @@map(\"counters\")\n}\n\nmodel Visit {\n  id                   String      @id @default(uuid())\n  visitNumber          String      @unique // V-000123\n  status               VisitStatus @default(OPEN)\n  patientName          String?\n  patientPhone         String?\n  treatmentReason      String? // e.g. \"Chest pain & ECG check\", \"General health checkup\"\n  trackerLinkHash      String      @unique\n  trackerLinkExpiresAt DateTime    @db.Timestamptz()\n  createdAt            DateTime    @default(now()) @db.Timestamptz()\n  closedAt             DateTime?   @db.Timestamptz()\n\n  tokens Token[]\n\n  @@index([status, createdAt])\n  @@map(\"visits\")\n}\n\nmodel Token {\n  id                 String     @id @default(uuid())\n  visitId            String\n  departmentId       String\n  number             String // e.g. R-014, C-022\n  seq                Int\n  state              TokenState @default(WAITING)\n  counterId          String?\n  assignedDoctorName String? // Doctor patient is meeting\n  treatmentNotes     String? // Clinical purpose or instructions\n  requeueCount       Int        @default(0)\n  createdAt          DateTime   @default(now()) @db.Timestamptz()\n  calledAt           DateTime?  @db.Timestamptz()\n  startedAt          DateTime?  @db.Timestamptz()\n  completedAt        DateTime?  @db.Timestamptz()\n\n  visit        Visit         @relation(fields: [visitId], references: [id], onDelete: Cascade)\n  department   Department    @relation(fields: [departmentId], references: [id], onDelete: Restrict)\n  counter      Counter?      @relation(fields: [counterId], references: [id], onDelete: SetNull)\n  waitEstimate WaitEstimate?\n  auditEvents  AuditEvent[]\n\n  @@unique([departmentId, seq])\n  @@index([departmentId, state, createdAt])\n  @@index([departmentId, completedAt])\n  @@index([visitId, state])\n  @@map(\"tokens\")\n}\n\nmodel WaitEstimate {\n  tokenId    String             @id\n  minutes    Int?\n  status     WaitEstimateStatus @default(OK)\n  computedAt DateTime           @default(now()) @db.Timestamptz()\n  stale      Boolean            @default(false)\n\n  token Token @relation(fields: [tokenId], references: [id], onDelete: Cascade)\n\n  @@map(\"wait_estimates\")\n}\n\nmodel StaffUser {\n  id           String    @id @default(uuid())\n  username     String    @unique\n  passwordHash String\n  role         StaffRole\n  departmentId String?\n  active       Boolean   @default(true)\n  failedLogins Int       @default(0)\n  lockedUntil  DateTime? @db.Timestamptz()\n  createdAt    DateTime  @default(now()) @db.Timestamptz()\n\n  sessions Session[]\n\n  @@map(\"staff_users\")\n}\n\nmodel Session {\n  id        String    @id @default(uuid())\n  userId    String\n  expiresAt DateTime  @db.Timestamptz()\n  revokedAt DateTime? @db.Timestamptz()\n  createdAt DateTime  @default(now()) @db.Timestamptz()\n\n  user StaffUser @relation(fields: [userId], references: [id], onDelete: Cascade)\n\n  @@index([userId, expiresAt])\n  @@map(\"sessions\")\n}\n\nmodel IdempotencyKey {\n  key            String\n  route          String\n  requestHash    String\n  responseStatus Int\n  responseBody   String   @db.Text\n  createdAt      DateTime @default(now()) @db.Timestamptz()\n  expiresAt      DateTime @db.Timestamptz()\n\n  @@id([key, route])\n  @@index([expiresAt])\n  @@map(\"idempotency_keys\")\n}\n\nmodel AuditEvent {\n  id           String      @id @default(uuid())\n  at           DateTime    @default(now()) @db.Timestamptz()\n  actorUserId  String?\n  actorRole    String\n  action       String\n  tokenId      String?\n  departmentId String?\n  fromState    TokenState?\n  toState      TokenState?\n  requestId    String?\n  metadata     Json?\n\n  token      Token?      @relation(fields: [tokenId], references: [id], onDelete: SetNull)\n  department Department? @relation(fields: [departmentId], references: [id], onDelete: SetNull)\n\n  @@index([at])\n  @@index([departmentId, at])\n  @@map(\"audit_events\")\n}\n\nmodel RateLimit {\n  key         String   @id\n  windowStart DateTime @db.Timestamptz()\n  count       Int      @default(0)\n\n  @@index([windowStart])\n  @@map(\"rate_limits\")\n}\n",
  "inlineSchemaHash": "ed49d9a378685bf344d390b637f8c5aa202932524472ce3ee8bc029f0c45a20c",
  "copyEngine": true
}
config.dirname = '/'

config.runtimeDataModel = JSON.parse("{\"models\":{\"Department\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"code\",\"kind\":\"enum\",\"type\":\"DepartmentCode\"},{\"name\":\"name\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"sortOrder\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"defaultServiceMinutes\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"counters\",\"kind\":\"object\",\"type\":\"Counter\",\"relationName\":\"CounterToDepartment\"},{\"name\":\"tokens\",\"kind\":\"object\",\"type\":\"Token\",\"relationName\":\"DepartmentToToken\"},{\"name\":\"auditEvents\",\"kind\":\"object\",\"type\":\"AuditEvent\",\"relationName\":\"AuditEventToDepartment\"}],\"dbName\":\"departments\"},\"Counter\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"departmentId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"label\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"status\",\"kind\":\"enum\",\"type\":\"CounterStatus\"},{\"name\":\"doctorName\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"doctorAvailable\",\"kind\":\"scalar\",\"type\":\"Boolean\"},{\"name\":\"specialty\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"onEmergencyLeave\",\"kind\":\"scalar\",\"type\":\"Boolean\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"department\",\"kind\":\"object\",\"type\":\"Department\",\"relationName\":\"CounterToDepartment\"},{\"name\":\"tokens\",\"kind\":\"object\",\"type\":\"Token\",\"relationName\":\"CounterToToken\"}],\"dbName\":\"counters\"},\"Visit\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"visitNumber\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"status\",\"kind\":\"enum\",\"type\":\"VisitStatus\"},{\"name\":\"patientName\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"patientPhone\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"treatmentReason\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"trackerLinkHash\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"trackerLinkExpiresAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"closedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"tokens\",\"kind\":\"object\",\"type\":\"Token\",\"relationName\":\"TokenToVisit\"}],\"dbName\":\"visits\"},\"Token\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"visitId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"departmentId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"number\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"seq\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"state\",\"kind\":\"enum\",\"type\":\"TokenState\"},{\"name\":\"counterId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"assignedDoctorName\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"treatmentNotes\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"requeueCount\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"calledAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"startedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"completedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"visit\",\"kind\":\"object\",\"type\":\"Visit\",\"relationName\":\"TokenToVisit\"},{\"name\":\"department\",\"kind\":\"object\",\"type\":\"Department\",\"relationName\":\"DepartmentToToken\"},{\"name\":\"counter\",\"kind\":\"object\",\"type\":\"Counter\",\"relationName\":\"CounterToToken\"},{\"name\":\"waitEstimate\",\"kind\":\"object\",\"type\":\"WaitEstimate\",\"relationName\":\"TokenToWaitEstimate\"},{\"name\":\"auditEvents\",\"kind\":\"object\",\"type\":\"AuditEvent\",\"relationName\":\"AuditEventToToken\"}],\"dbName\":\"tokens\"},\"WaitEstimate\":{\"fields\":[{\"name\":\"tokenId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"minutes\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"status\",\"kind\":\"enum\",\"type\":\"WaitEstimateStatus\"},{\"name\":\"computedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"stale\",\"kind\":\"scalar\",\"type\":\"Boolean\"},{\"name\":\"token\",\"kind\":\"object\",\"type\":\"Token\",\"relationName\":\"TokenToWaitEstimate\"}],\"dbName\":\"wait_estimates\"},\"StaffUser\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"username\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"passwordHash\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"role\",\"kind\":\"enum\",\"type\":\"StaffRole\"},{\"name\":\"departmentId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"active\",\"kind\":\"scalar\",\"type\":\"Boolean\"},{\"name\":\"failedLogins\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"lockedUntil\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"sessions\",\"kind\":\"object\",\"type\":\"Session\",\"relationName\":\"SessionToStaffUser\"}],\"dbName\":\"staff_users\"},\"Session\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"userId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"expiresAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"revokedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"user\",\"kind\":\"object\",\"type\":\"StaffUser\",\"relationName\":\"SessionToStaffUser\"}],\"dbName\":\"sessions\"},\"IdempotencyKey\":{\"fields\":[{\"name\":\"key\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"route\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"requestHash\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"responseStatus\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"responseBody\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"expiresAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":\"idempotency_keys\"},\"AuditEvent\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"at\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"actorUserId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"actorRole\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"action\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"tokenId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"departmentId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"fromState\",\"kind\":\"enum\",\"type\":\"TokenState\"},{\"name\":\"toState\",\"kind\":\"enum\",\"type\":\"TokenState\"},{\"name\":\"requestId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"metadata\",\"kind\":\"scalar\",\"type\":\"Json\"},{\"name\":\"token\",\"kind\":\"object\",\"type\":\"Token\",\"relationName\":\"AuditEventToToken\"},{\"name\":\"department\",\"kind\":\"object\",\"type\":\"Department\",\"relationName\":\"AuditEventToDepartment\"}],\"dbName\":\"audit_events\"},\"RateLimit\":{\"fields\":[{\"name\":\"key\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"windowStart\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"count\",\"kind\":\"scalar\",\"type\":\"Int\"}],\"dbName\":\"rate_limits\"}},\"enums\":{},\"types\":{}}")
defineDmmfProperty(exports.Prisma, config.runtimeDataModel)
config.engineWasm = {
  getRuntime: () => require('./query_engine_bg.js'),
  getQueryEngineWasmModule: async () => {
    const loader = (await import('#wasm-engine-loader')).default
    const engine = (await loader).default
    return engine 
  }
}
config.compilerWasm = undefined

config.injectableEdgeEnv = () => ({
  parsed: {
    DATABASE_URL: typeof globalThis !== 'undefined' && globalThis['DATABASE_URL'] || typeof process !== 'undefined' && process.env && process.env.DATABASE_URL || undefined
  }
})

if (typeof globalThis !== 'undefined' && globalThis['DEBUG'] || typeof process !== 'undefined' && process.env && process.env.DEBUG || undefined) {
  Debug.enable(typeof globalThis !== 'undefined' && globalThis['DEBUG'] || typeof process !== 'undefined' && process.env && process.env.DEBUG || undefined)
}

const PrismaClient = getPrismaClient(config)
exports.PrismaClient = PrismaClient
Object.assign(exports, Prisma)

