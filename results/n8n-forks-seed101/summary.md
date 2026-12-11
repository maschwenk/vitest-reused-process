1868 files measured in 12 processes (1868 file-to-file transitions); 330 left something in the first table.
Tracker cost per file: median 29.6 ms, p95 46.2 ms, max 253.9 ms, total 58.3 s; median 22078 properties recorded; 0 snapshots hit the property limit.

## Left for the next file, not put back by the reset (24)

| path | change | files | not reset | example |
| --- | --- | --- | --- | --- |
| `handles.Timeout` | resized | 279 | 264 | nodes/Airtable/test/v2/node/record/create.test.ts: 0 → 1 |
| `process._events` | listeners | 29 | 29 | nodes/Microsoft/Excel/test/v2/node/table/append.test.ts: error:1,internalMessage:1,message:2,newListener:3,removeListener:2,uncaughtException:1,unhandledRejection:1,warning:1 → error:1,exit:1,internalMessage:1,message:2,newListener:3,removeListener:2,uncaughtException:1,unhandledRejection:1,warning:1 |
| `globalThis.Date` | replaced | 17 | 17 | utils/__tests__/connection-pool-manager.test.ts: [function Date] → [function ClockDate] |
| `globalThis {.clearImmediate, .clearInterval, .clearTimeout, .Intl, … 8 in all}` | replaced | 13 | 13 | utils/__tests__/connection-pool-manager.test.ts: [function clearImmediate] → [function clearImmediate] |
| `process.hrtime` | replaced | 13 | 13 | utils/__tests__/connection-pool-manager.test.ts: [function hrtime] → [function hrtime] |
| `globalThis.fetch` | replaced (mock) | 11 | 11 | credentials/test/MicrosoftExcelOAuth2Api.credentials.test.ts: [function fetchProxy] → [function fetch] |
| `globalThis {.Headers, .Request, .Response}` | replaced | 9 | 9 | credentials/test/MicrosoftExcelOAuth2Api.credentials.test.ts: [function Headers] → [function Headers] |
| `globalThis {[Symbol(client-request-interceptor)], [Symbol(fetch)], [Symbol(nock-interceptor)]}` | removed | 9 | 9 | credentials/test/MicrosoftExcelOAuth2Api.credentials.test.ts: [object ClientRequestInterceptor] → ∅ |
| `node:http {.ClientRequest, .get, .request}` | replaced | 9 | 9 | credentials/test/MicrosoftExcelOAuth2Api.credentials.test.ts: [function OverriddenClientRequest] → [function ClientRequest] |
| `node:https {.get, .request}` | replaced | 9 | 9 | credentials/test/MicrosoftExcelOAuth2Api.credentials.test.ts: [function get] → [function get] |
| `npm:@mswjs/interceptors/lib/node/presets/node.cjs {["0"].emitter.events.[[size]], ["2"].emitter.events.[[size]]}` | resized | 9 | 9 | credentials/test/MicrosoftExcelOAuth2Api.credentials.test.ts: 2 → 0 |
| `npm:@mswjs/interceptors/lib/node/presets/node.cjs {["0"].readyState, ["0"].subscriptions, ["1"].readyState, ["2"].readyState, … 5 in all}` | replaced | 9 | 9 | credentials/test/MicrosoftExcelOAuth2Api.credentials.test.ts: "APPLIED" → "DISPOSED" |
| `npm:iconv-lite.encodings` | replaced | 7 | 7 | nodes/Files/ConvertToFile/test/ConvertToFile.node.test.ts: null → [object Object] |
| `npm:iconv-lite._codecDataCache.utf8` | added | 6 | 6 | nodes/Microsoft/SharePoint/test/file/update.test.ts: ∅ → [object InternalCodec] |
| `npm:moment-timezone.tz._zones.america_new_york` | replaced | 5 | 5 | nodes/Google/Calendar/test/GoogleCalendarTrigger.node.test.ts: "America/New_York\|LMT EST EDT EWT EPT\|4U.2 50 40 40 40\|0121212121212121212121... → [object Object] |
| `npm:moment-timezone.tz._zones.etc_utc` | replaced | 4 | 4 | nodes/Google/Calendar/test/GoogleCalendarTrigger.node.test.ts: "Etc/UTC\|UTC\|0\|0\|\|" → [object Object] |
| `npm:iconv-lite._codecDataCache` | added | 3 | 3 | nodes/Files/ConvertToFile/test/ConvertToFile.node.test.ts: added 3 keys (.ascii .utf8 .iso88591) |
| `npm:moment-timezone.tz._zones.europe_berlin` | replaced | 3 | 3 | nodes/Google/Calendar/test/node/event.update.test.ts: "Europe/Berlin\|LMT CET CEST CEMT\|-R.s -10 -20 -30\|012121212121212321212321212... → [object Object] |
| `npm:moment-timezone.tz._zones.utc` | added | 3 | 3 | nodes/Google/Calendar/test/GoogleCalendarTrigger.node.test.ts: ∅ → [object Object] |
| `globalThis[Symbol(pgPromiseDatabasePool)]` | added | 2 | 2 | nodes/Postgres/test/transport/configurePostgres.test.ts: ∅ → [object Object] |
| `npm:moment-timezone.tz._zones.america_los_angeles` | replaced | 2 | 2 | nodes/Google/Drive/test/GoogleDriveTrigger.node.test.ts: "America/Los_Angeles\|LMT PST PDT PWT PPT\|7Q.W 80 70 70 70\|0121213412121212121... → [object Object] |
| `npm:moment-timezone {.tz._zones.america_edmonton, .tz._zones.america_inuvik, .tz._zones.america_vancouver, .tz._zones.america_winnipeg}` | replaced | 1 | 1 | nodes/Schedule/test/GenericFunctions.timezone.test.ts: "America/Edmonton\|LMT MST MDT MWT MPT CST\|7x.Q 70 60 60 60 60\|012121212121213... → [object Object] |
| `npm:moment-timezone.tz._zones` | added | 1 | 1 | nodes/DateTime/test/node/DateTime.test.ts: added 3 keys (.us_hawaii .us_pacific .utc) |
| `npm:moment-timezone.tz._zones.pacific_honolulu` | replaced | 1 | 1 | nodes/DateTime/test/node/DateTime.test.ts: "Pacific/Honolulu\|LMT HST HDT HWT HPT HST\|av.q au 9u 9u 9u a0\|01213415\|-3061s... → [object Object] |

## Left when a package first loaded in the process (its import's doing, in whichever file loaded it) (13)

| path | change | files | not reset | first loaded with | example |
| --- | --- | --- | --- | --- | --- |
| `globalThis {.__addDisposableResource, .__assign, .__asyncDelegator, .__asyncGenerator, … 32 in all}` | added | 12 | 12 | npm:lodash/get.js, npm:lodash/has.js, npm:lodash/isEqual.js | nodes/Airtable/test/v2/node/record/create.test.ts: ∅ → [function __addDisposableResource] |
| `globalThis.lc_block_translators_registry` | added | 12 | 12 | npm:lodash/set.js, npm:uuid, npm:jsonrepair | nodes/Airtable/test/v2/node/record/create.test.ts: ∅ → [object Map] |
| `globalThis.pgPromiseAssert` | added | 8 | 8 | npm:pg-promise, npm:assert-options, npm:pg-minify | nodes/Postgres/test/v2/resourceMapping.test.ts: ∅ → [function anonymous] |
| `globalThis.awslambda` | added | 3 | 3 | npm:snowflake-sdk, npm:bignumber.js, npm:fast-xml-parser | nodes/Snowflake/__tests__/executeQuery.test.ts: ∅ → [object Object] |
| `globalThis["__core-js_shared__"]` | added | 3 | 3 | npm:iso-639-1 | nodes/Google/Perspective/test/perspective.workflow.test.ts: ∅ → [object Object] |
| `npm:moment {.tz, .updateOffset}` | replaced | 3 | 3 | npm:snowflake-sdk, npm:bignumber.js, npm:fast-xml-parser | nodes/Snowflake/__tests__/executeQuery.test.ts: [function tz] → [function tz] |
| `npm:moment-timezone {.fn.local, .fn.tz, .fn.utc, .fn.utcOffset, … 8 in all}` | replaced | 3 | 3 | npm:snowflake-sdk, npm:bignumber.js, npm:fast-xml-parser | nodes/Snowflake/__tests__/executeQuery.test.ts: [function anonymous] → [function anonymous] |
| `node:crypto.constants.defaultCipherList` | replaced | 2 | 2 | npm:mssql, npm:@tediousjs/connection-string, npm:tarn | nodes/Microsoft/Sql/test/utils.test.ts: [accessor get=[function get] set=[function set]] → "TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:TLS_AES_128_GCM_SHA256:E... |
| `npm:debug.debug.formatters` | added | 2 | 2 | npm:simple-git/dist/index.mjs, npm:@simple-git/args-pathspec/dist/index.mjs, npm:@simple-git/argv-parser/dist/index.mjs | nodes/Git/test/Git.node.test.ts: added 2 keys (.L .B) |
| `Error.__BluebirdErrorTypes__` | added | 1 | 1 | npm:promise-ftp, npm:@icetee/ftp, npm:bluebird | nodes/Ftp/__test__/Ftp.node.test.ts: ∅ → [object Object] |
| `globalThis.publishBatch` | added | 1 | 1 | npm:@kafkajs/confluent-schema-registry, npm:mappersmith, npm:mappersmith/middleware/retry/v2/index.js | nodes/Kafka/test/KafkaTrigger.node.test.ts: ∅ → [function publishBatch] |
| `globalThis.regeneratorRuntime` | added | 1 | 1 | npm:mqtt, npm:mqtt-packet, npm:bl | nodes/MQTT/test/GenericFunctions.test.ts: ∅ → [object Object] |
| `npm:moment-timezone {.tz._zones.asia_tokyo, .tz._zones.europe_prague}` | replaced | 1 | 1 | npm:rrule | nodes/Google/Calendar/test/GenericFunctions.test.ts: "Asia/Tokyo\|LMT JST JDT\|-9i.X -90 -a0\|0121212121\|-3jE90 2qSo0 Rc0 1lc0 14o0 1... → [object Object] |

## Numbers that only grew (counters, timestamps, registry sizes) (3)

| path | change | files | not reset | example |
| --- | --- | --- | --- | --- |
| `npm:moment-timezone.momentProperties.[[size]]` | resized | 3 | 3 | nodes/Snowflake/__tests__/executeQuery.test.ts: 2 → 4 |
| `npm:moment.momentProperties.[[size]]` | resized | 3 | 3 | nodes/Snowflake/__tests__/executeQuery.test.ts: 2 → 4 |
| `Error.stackTraceLimit` | replaced | 1 | 1 | nodes/Ftp/__test__/Ftp.node.test.ts: 10 → 16 |

## Put back by the reset (0)


## Changed at nearly every transition (per-file setup, the harness or the app) (2)

| path | change | files | not reset | example |
| --- | --- | --- | --- | --- |
| `BigInt.prototype.toJSON` | added,replaced | 1734 | 1734 | nodes/Airtable/test/v2/node/record/create.test.ts: ∅ → [function anonymous] |
| `npm:zod/v4/index.js.globalRegistry._map.[[size]]` | resized | 1722 | 1722 | nodes/Databricks/test/lakebaseUpdate.test.ts: 6 → 12 |
