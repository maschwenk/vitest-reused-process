1846 files measured in 31 processes (1846 file-to-file transitions); 377 left something in the first table.
Tracker cost per file: median 30.1 ms, p95 45.5 ms, max 77.2 ms, total 58.3 s; median 19695 properties recorded; 0 snapshots hit the property limit.

## Left for the next file, not put back by the reset (15)

| path | change | files | not reset | example |
| --- | --- | --- | --- | --- |
| `handles.Timeout` | resized | 345 | 323 | nodes/Airtable/test/v2/node/record/create.test.ts: 0 → 1 |
| `globalThis.fetch` | replaced (mock) | 33 | 2 | nodes/Gitlab/__tests__/Gitlab.issue.test.ts: [function fetchProxy] → [function fetch] |
| `npm:@mswjs/interceptors/lib/node/presets/node.cjs {["0"].subscriptions, ["2"].subscriptions}` | replaced | 31 | 31 | nodes/Gitlab/__tests__/Gitlab.issue.test.ts: [object Array] → [object Array] |
| `npm:@mswjs/interceptors/lib/node/presets/node.cjs["1"].readyState` | replaced | 19 | 19 | nodes/Gitlab/__tests__/Gitlab.issue.test.ts: "INACTIVE" → "DISPOSING" |
| `npm:iconv-lite.encodings` | replaced | 15 | 15 | nodes/Slack/test/v2/node/file/upload.test.ts: null → [object Object] |
| `npm:iconv-lite._codecDataCache.utf8` | added | 11 | 11 | nodes/Slack/test/v2/node/file/upload.test.ts: ∅ → [object InternalCodec] |
| `npm:moment-timezone.tz._zones.america_new_york` | replaced | 7 | 7 | nodes/Google/Calendar/test/GoogleCalendarTrigger.node.test.ts: "America/New_York\|LMT EST EDT EWT EPT\|4U.2 50 40 40 40\|0121212121212121212121... → [object Object] |
| `npm:moment-timezone.tz._zones.etc_utc` | replaced | 4 | 4 | nodes/Google/Calendar/test/GenericFunctions.test.ts: "Etc/UTC\|UTC\|0\|0\|\|" → [object Object] |
| `npm:moment-timezone.tz._zones.europe_berlin` | replaced | 3 | 3 | nodes/Schedule/test/ScheduleTrigger.node.test.ts: "Europe/Berlin\|LMT CET CEST CEMT\|-R.s -10 -20 -30\|012121212121212321212321212... → [object Object] |
| `npm:moment-timezone.tz._zones.utc` | added | 3 | 3 | nodes/Google/Calendar/test/GenericFunctions.test.ts: ∅ → [object Object] |
| `globalThis[Symbol(pgPromiseDatabasePool)]` | added | 2 | 2 | nodes/Postgres/test/transport/ssh-tunnel.test.ts: ∅ → [object Object] |
| `npm:moment-timezone.tz._zones.america_los_angeles` | replaced | 2 | 2 | nodes/Google/Drive/test/GoogleDriveTrigger.node.test.ts: "America/Los_Angeles\|LMT PST PDT PWT PPT\|7Q.W 80 70 70 70\|0121213412121212121... → [object Object] |
| `npm:moment-timezone {.tz._zones.america_edmonton, .tz._zones.america_inuvik, .tz._zones.america_vancouver, .tz._zones.america_winnipeg}` | replaced | 1 | 1 | nodes/Schedule/test/GenericFunctions.timezone.test.ts: "America/Edmonton\|LMT MST MDT MWT MPT CST\|7x.Q 70 60 60 60 60\|012121212121213... → [object Object] |
| `npm:moment-timezone.tz._zones` | added | 1 | 1 | nodes/DateTime/test/node/DateTime.test.ts: added 3 keys (.us_hawaii .us_pacific .utc) |
| `npm:moment-timezone.tz._zones.pacific_honolulu` | replaced | 1 | 1 | nodes/DateTime/test/node/DateTime.test.ts: "Pacific/Honolulu\|LMT HST HDT HWT HPT HST\|av.q au 9u 9u 9u a0\|01213415\|-3061s... → [object Object] |

## Left when a package first loaded in the process (its import's doing, in whichever file loaded it) (13)

| path | change | files | not reset | first loaded with | example |
| --- | --- | --- | --- | --- | --- |
| `globalThis {.__addDisposableResource, .__assign, .__asyncDelegator, .__asyncGenerator, … 32 in all}` | added | 31 | 31 | npm:lodash/get.js, npm:lodash/has.js, npm:lodash/isEqual.js | nodes/Airtable/test/v2/node/record/create.test.ts: ∅ → [function __addDisposableResource] |
| `globalThis.lc_block_translators_registry` | added | 31 | 31 | npm:axios, npm:ssh2, npm:asn1 | nodes/Airtable/test/v2/node/record/create.test.ts: ∅ → [object Map] |
| `globalThis.pgPromiseAssert` | added | 9 | 9 | npm:pg-promise, npm:assert-options, npm:pg-minify | nodes/Postgres/test/v2/resourceMapping.test.ts: ∅ → [function anonymous] |
| `globalThis.awslambda` | added | 5 | 5 | npm:snowflake-sdk, npm:bignumber.js, npm:fast-xml-parser | nodes/Snowflake/__tests__/executeQuery.test.ts: ∅ → [object Object] |
| `globalThis["__core-js_shared__"]` | added | 3 | 3 | npm:iso-639-1 | nodes/Google/Perspective/test/perspective.workflow.test.ts: ∅ → [object Object] |
| `npm:iconv-lite._codecDataCache` | added | 3 | 3 | npm:ics, npm:yup, npm:nanoclone | nodes/Files/ConvertToFile/test/ConvertToFile.node.test.ts: added 3 keys (.ascii .utf8 .iso88591) |
| `node:crypto.constants.defaultCipherList` | replaced | 2 | 2 | npm:mssql, npm:@tediousjs/connection-string, npm:tarn | nodes/Microsoft/Sql/test/utils.test.ts: [accessor get=[function get] set=[function set]] → "TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:TLS_AES_128_GCM_SHA256:E... |
| `npm:debug.debug.formatters` | added | 2 | 2 | npm:simple-git/dist/index.mjs, npm:@simple-git/args-pathspec/dist/index.mjs, npm:@simple-git/argv-parser/dist/index.mjs | nodes/Git/test/Git.node.security.test.ts: added 2 keys (.L .B) |
| `npm:iconv-lite._codecDataCache.iso88591` | added | 2 | 2 | npm:lodash/isPlainObject.js, npm:@mozilla/readability, npm:cheerio | nodes/HttpRequest/test/encoding/HttpRequest.test.ts: ∅ → [object SBCSCodec] |
| `Error.__BluebirdErrorTypes__` | added | 1 | 1 | npm:promise-ftp, npm:@icetee/ftp, npm:bluebird | nodes/Ftp/__test__/Ftp.node.test.ts: ∅ → [object Object] |
| `globalThis.publishBatch` | added | 1 | 1 | npm:@kafkajs/confluent-schema-registry, npm:mappersmith, npm:mappersmith/middleware/retry/v2/index.js | nodes/Kafka/test/KafkaTrigger.node.test.ts: ∅ → [function publishBatch] |
| `globalThis.regeneratorRuntime` | added | 1 | 1 | npm:mqtt, npm:mqtt-packet, npm:bl | nodes/MQTT/test/GenericFunctions.test.ts: ∅ → [object Object] |
| `npm:moment-timezone {.tz._zones.asia_tokyo, .tz._zones.europe_prague}` | replaced | 1 | 1 | npm:rrule | nodes/Google/Calendar/test/GenericFunctions.test.ts: "Asia/Tokyo\|LMT JST JDT\|-9i.X -90 -a0\|0121212121\|-3jE90 2qSo0 Rc0 1lc0 14o0 1... → [object Object] |

## Numbers that only grew (counters, timestamps, registry sizes) (1)

| path | change | files | not reset | example |
| --- | --- | --- | --- | --- |
| `Error.stackTraceLimit` | replaced | 1 | 1 | nodes/Ftp/__test__/Ftp.node.test.ts: 10 → 16 |

## Put back by the reset (15)

| path | change | files | not reset | example |
| --- | --- | --- | --- | --- |
| `process._events` | listeners | 685 | 0 | nodes/Totp/test/Totp.node.test.ts: error:1,internalMessage:1,message:2,newListener:3,removeListener:2,uncaughtException:1,unhandledRejection:1,warning:1 → error:1,exit:1,internalMessage:1,message:2,newListener:3,removeListener:2,uncaughtException:1,unhandledRejection:1,warning:1 |
| `globalThis {.Headers, .Request, .Response}` | replaced | 31 | 0 | nodes/Gitlab/__tests__/Gitlab.issue.test.ts: [function Headers] → [function Headers] |
| `globalThis {[Symbol(client-request-interceptor)], [Symbol(fetch)], [Symbol(nock-interceptor)]}` | removed | 31 | 0 | nodes/Gitlab/__tests__/Gitlab.issue.test.ts: [object ClientRequestInterceptor] → ∅ |
| `node:http {.ClientRequest, .get, .request}` | replaced | 31 | 0 | nodes/Gitlab/__tests__/Gitlab.issue.test.ts: [function OverriddenClientRequest] → [function ClientRequest] |
| `node:https {.get, .request}` | replaced | 31 | 0 | nodes/Gitlab/__tests__/Gitlab.issue.test.ts: [function get] → [function get] |
| `npm:@mswjs/interceptors/lib/node/presets/node.cjs {["0"].emitter.events.[[size]], ["2"].emitter.events.[[size]]}` | resized | 31 | 0 | nodes/Gitlab/__tests__/Gitlab.issue.test.ts: 2 → 0 |
| `npm:@mswjs/interceptors/lib/node/presets/node.cjs {["0"].readyState, ["2"].readyState}` | replaced | 31 | 0 | nodes/Gitlab/__tests__/Gitlab.issue.test.ts: "APPLIED" → "DISPOSED" |
| `globalThis.Date` | replaced | 10 | 0 | nodes/Aws/S3/test/V1/AwsS3.node.test.ts: [function Date] → [function ClockDate] |
| `globalThis {.clearImmediate, .clearInterval, .clearTimeout, .Intl, … 8 in all}` | replaced | 8 | 0 | nodes/Aws/S3/test/V1/AwsS3.node.test.ts: [function clearImmediate] → [function clearImmediate] |
| `process.hrtime` | replaced | 8 | 0 | nodes/Aws/S3/test/V1/AwsS3.node.test.ts: [function hrtime] → [function hrtime] |
| `npm:moment {.tz, .updateOffset}` | replaced | 5 | 0 | nodes/Snowflake/__tests__/executeQuery.test.ts: [function tz] → [function tz] |
| `npm:moment-timezone {.fn.local, .fn.tz, .fn.utc, .fn.utcOffset, … 8 in all}` | replaced | 5 | 0 | nodes/Snowflake/__tests__/executeQuery.test.ts: [function anonymous] → [function anonymous] |
| `npm:moment-timezone.momentProperties.[[size]]` | resized | 5 | 0 | nodes/Snowflake/__tests__/executeQuery.test.ts: 2 → 4 |
| `npm:moment.momentProperties.[[size]]` | resized | 5 | 0 | nodes/Snowflake/__tests__/executeQuery.test.ts: 2 → 4 |
| `handles.Immediate` | resized | 1 | 0 | nodes/EditImage/test/EditImageV2.test.ts: 0 → 2 |

## Changed at nearly every transition (per-file setup, the harness or the app) (2)

| path | change | files | not reset | example |
| --- | --- | --- | --- | --- |
| `BigInt.prototype.toJSON` | added,replaced | 1713 | 1713 | nodes/Airtable/test/v2/node/record/create.test.ts: ∅ → [function anonymous] |
| `npm:zod/v4/index.js.globalRegistry._map.[[size]]` | resized | 1682 | 1682 | nodes/Databricks/test/lakebaseUpdate.test.ts: 6 → 12 |
